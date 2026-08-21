import { HttpStatus, Injectable } from '@nestjs/common';
import {
  AnswerStatus,
  AuditStatus,
  Prisma,
  ResponseAuthorRole,
  ReviewStatus,
} from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { AuditScopeService } from './audit-scope.service';
import { AuditScoringService } from './audit-scoring.service';
import { AuditStateService } from './audit-state.service';
import type {
  AuditResponseDto,
  AuditReviewDto,
  RequestAuditReviewDto,
} from './dto/audit-actions.dto';
import type { AuditEvaluationQueryDto } from './dto/audit-query.dto';

const cycleNames: Record<string, string> = {
  P: 'Planear',
  H: 'Hacer',
  V: 'Verificar',
  A: 'Actuar',
};

const personSelect = { id: true, firstName: true, lastName: true } as const;
const reviewInclude = {
  reviewer: { select: personSelect },
} satisfies Prisma.AuditItemReviewInclude;
const responseInclude = {
  author: { select: personSelect },
  reviews: {
    orderBy: { reviewedAt: 'desc' as const },
    include: reviewInclude,
  },
} satisfies Prisma.AuditItemResponseInclude;
const evaluationItemInclude = {
  responses: {
    orderBy: { version: 'desc' as const },
    take: 1,
    include: responseInclude,
  },
  evidences: {
    where: { archivedAt: null },
    select: { id: true },
  },
} satisfies Prisma.AuditItemInclude;

type EvaluationItem = Prisma.AuditItemGetPayload<{
  include: typeof evaluationItemInclude;
}>;
type ResponseWithRelations = Prisma.AuditItemResponseGetPayload<{
  include: typeof responseInclude;
}>;
type ReviewWithRelations = Prisma.AuditItemReviewGetPayload<{
  include: typeof reviewInclude;
}>;

@Injectable()
export class AuditEvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AuditScopeService,
    private readonly scoring: AuditScoringService,
    private readonly state: AuditStateService,
  ) {}

  async evaluation(
    auditId: string,
    query: AuditEvaluationQueryDto,
    user: AuthenticatedUser,
  ) {
    const access = await this.scope.assertView(auditId, user);
    const audit = await this.prisma.audit.findUniqueOrThrow({
      where: { id: auditId },
      select: {
        id: true,
        code: true,
        name: true,
        status: true,
        rowVersion: true,
        companySnapshot: true,
        declaredWorkersSnapshot: true,
        riskClassSnapshot: true,
      },
    });
    const items = await this.prisma.auditItem.findMany({
      where: {
        auditId,
        visibleInUi: true,
        ...(query.cycle ? { phvaCodeSnapshot: query.cycle } : {}),
      },
      include: evaluationItemInclude,
      orderBy: { sortOrder: 'asc' },
    });
    const managerCanReview =
      (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW;
    const groups = new Map<
      string,
      Map<string, { code: string; name: string; items: Array<Record<string, unknown>> }>
    >();

    for (const item of items) {
      const response = item.responses[0] ?? null;
      const review = response?.reviews[0] ?? null;
      const auditorCanEdit =
        access.assignedAuditor &&
        this.isEvaluationStatus(audit.status) &&
        !(audit.status === AuditStatus.IN_PROGRESS && review?.status === ReviewStatus.APPROVED);
      const cycle =
        groups.get(item.phvaCodeSnapshot) ??
        new Map<
          string,
          { code: string; name: string; items: Array<Record<string, unknown>> }
        >();
      const section: {
        code: string;
        name: string;
        items: Array<Record<string, unknown>>;
      } = cycle.get(item.sectionCodeSnapshot) ?? {
        code: item.sectionCodeSnapshot,
        name: item.sectionNameSnapshot,
        items: [],
      };
      section.items.push(
        this.itemDto(item, {
          canEdit: auditorCanEdit || managerCanReview,
          canReview: managerCanReview && Boolean(response),
        }),
      );
      cycle.set(item.sectionCodeSnapshot, section);
      groups.set(item.phvaCodeSnapshot, cycle);
    }

    const summary = await this.scoring.calculate(auditId);
    return {
      audit: {
        id: audit.id,
        code: audit.code,
        name: audit.name,
        status: audit.status,
        rowVersion: audit.rowVersion,
      },
      snapshot: {
        declaredWorkerCount: audit.declaredWorkersSnapshot,
        riskClass: audit.riskClassSnapshot,
        ...this.publicSnapshot(audit.companySnapshot),
      },
      summary,
      cycles: ['P', 'H', 'V', 'A']
        .filter((code) => groups.has(code))
        .map((code) => ({
          code,
          name: cycleNames[code] ?? code,
          itemCount: [...groups.get(code)!.values()].reduce(
            (total, section) => total + section.items.length,
            0,
          ),
          scorePercent: summary.cycleScores[code as keyof typeof summary.cycleScores],
          sections: [...groups.get(code)!.values()],
        })),
      actions: {
        canRequestReview:
          access.assignedAuditor &&
          this.isEvaluationStatus(audit.status),
        canReview: managerCanReview,
      },
    };
  }

  async respond(
    auditId: string,
    itemId: string,
    dto: AuditResponseDto,
    user: AuthenticatedUser,
  ) {
    if (dto.answer === AnswerStatus.PENDING) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_AUDIT_RESPONSE',
        'Selecciona una respuesta válida antes de guardar.',
      );
    }
    const access = await this.scope.assertView(auditId, user);
    const audit = access.audit;
    const auditorAllowed =
      access.assignedAuditor &&
      this.isEvaluationStatus(audit.status);
    const managerAllowed =
      (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW;
    if (!auditorAllowed && !managerAllowed) throw this.editForbidden();

    const observation = dto.observation?.trim() || null;
    const justification = dto.justification?.trim() || null;
    if (dto.answer === AnswerStatus.NON_COMPLIES && !observation) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'OBSERVATION_REQUIRED',
        'Debes registrar una observación cuando el ítem no cumple.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const currentAudit = await tx.audit.findFirst({
        where: { id: auditId, status: audit.status, deletedAt: null },
        select: { id: true },
      });
      if (!currentAudit) throw this.editForbidden();
      const item = await tx.auditItem.findFirst({
        where: { id: itemId, auditId, visibleInUi: true },
        include: {
          responses: {
            orderBy: { version: 'desc' },
            take: 1,
            include: responseInclude,
          },
          evidences: { where: { archivedAt: null }, select: { id: true } },
        },
      });
      if (!item) throw this.itemNotFound();
      if (item.rowVersion !== dto.expectedVersion) throw this.state.modified();
      if (item.applicabilityMode === 'AUTO_NOT_APPLICABLE') {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'AUTOMATIC_NOT_APPLICABLE_LOCKED',
          'El ítem fue marcado automáticamente como No aplica y no admite edición manual.',
        );
      }
      const previous = item.responses[0] ?? null;
      const previousReview = previous?.reviews[0] ?? null;
      if (
        auditorAllowed &&
        audit.status === AuditStatus.IN_PROGRESS &&
        previousReview?.status === ReviewStatus.APPROVED
      ) {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'APPROVED_AUDIT_ITEM_LOCKED',
          'El ítem aprobado está bloqueado para el Auditor.',
        );
      }
      if (
        dto.answer === AnswerStatus.NOT_APPLICABLE &&
        !justification
      ) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'JUSTIFICATION_REQUIRED',
          'Debes justificar por qué este ítem no aplica.',
        );
      }

      const updated = await tx.auditItem.updateMany({
        where: { id: itemId, auditId, rowVersion: dto.expectedVersion },
        data: {
          currentAnswer: dto.answer,
          currentScore:
            dto.answer === AnswerStatus.COMPLIES ? item.weightSnapshot : new Prisma.Decimal(0),
          rowVersion: { increment: 1 },
        },
      });
      if (updated.count !== 1) throw this.state.modified();
      const response = await tx.auditItemResponse.create({
        data: {
          auditItemId: itemId,
          version: (previous?.version ?? 0) + 1,
          answer: dto.answer,
          observation,
          justification,
          score:
            dto.answer === AnswerStatus.COMPLIES ? item.weightSnapshot : new Prisma.Decimal(0),
          respondedBy: user.id,
          authorRole: await this.authorRole(user.id, audit.companyId, tx),
        },
        include: responseInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: audit.companyId,
          userId: user.id,
          entityType: 'AuditItemResponse',
          entityId: response.id,
          action: managerAllowed ? 'AUDIT_RESPONSE_MODIFIED_IN_REVIEW' : 'AUDIT_RESPONSE_CREATED',
          beforeData: previous
            ? { responseId: previous.id, version: previous.version, answer: previous.answer }
            : Prisma.JsonNull,
          afterData: {
            auditId,
            auditItemId: itemId,
            version: response.version,
            answer: response.answer,
          },
        },
      });
      const summary = await this.scoring.persist(auditId, tx);
      return {
        response: this.responseDto(response),
        itemRowVersion: item.rowVersion + 1,
        auditRowVersion: audit.rowVersion + 1,
        summary,
        warnings:
          dto.answer === AnswerStatus.COMPLIES && item.evidences?.length === 0
            ? ['El ítem cumple, pero todavía no tiene evidencia adjunta.']
            : [],
      };
    });
  }

  async history(auditId: string, itemId: string, user: AuthenticatedUser) {
    await this.scope.assertView(auditId, user);
    const item = await this.prisma.auditItem.findFirst({
      where: { id: itemId, auditId },
      select: { id: true },
    });
    if (!item) throw this.itemNotFound();
    const responses = await this.prisma.auditItemResponse.findMany({
      where: { auditItemId: itemId },
      orderBy: { version: 'desc' },
      include: responseInclude,
    });
    return responses.map((response) => ({
      ...this.responseDto(response),
      reviews: response.reviews.map((review) => this.reviewDto(review)),
    }));
  }

  async review(
    auditId: string,
    itemId: string,
    dto: AuditReviewDto,
    user: AuthenticatedUser,
  ) {
    if (dto.status !== ReviewStatus.APPROVED && dto.status !== ReviewStatus.RETURNED) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_REVIEW_STATUS',
        'Selecciona Aprobar o Devolver para revisar el ítem.',
      );
    }
    const audit = await this.scope.assertManager(auditId, user, 'AUDIT_REVIEW');
    if (audit.status !== AuditStatus.IN_REVIEW) throw this.editForbidden();
    const reason = dto.reason?.trim() || null;
    if (dto.status === ReviewStatus.RETURNED && !reason) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'REVIEW_REASON_REQUIRED',
        'Debes indicar el motivo para devolver el ítem.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const currentAudit = await tx.audit.findFirst({
        where: { id: auditId, status: AuditStatus.IN_REVIEW, deletedAt: null },
        select: { id: true },
      });
      if (!currentAudit) throw this.editForbidden();
      const item = await tx.auditItem.findFirst({
        where: { id: itemId, auditId },
        include: {
          responses: {
            orderBy: { version: 'desc' },
            take: 1,
            include: responseInclude,
          },
        },
      });
      if (!item) throw this.itemNotFound();
      if (item.rowVersion !== dto.expectedVersion) throw this.state.modified();
      const response = item.responses[0];
      if (!response) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'AUDIT_RESPONSE_NOT_FOUND',
          'El ítem no tiene una respuesta para revisar.',
        );
      }
      if (
        dto.status === ReviewStatus.APPROVED &&
        response.reviews.some((review) => review.status === ReviewStatus.APPROVED)
      ) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'AUDIT_RESPONSE_ALREADY_APPROVED',
          'La versión actual de la respuesta ya fue aprobada.',
        );
      }
      const changed = await tx.auditItem.updateMany({
        where: { id: itemId, auditId, rowVersion: dto.expectedVersion },
        data: { rowVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw this.state.modified();
      const review = await tx.auditItemReview.create({
        data: {
          auditItemId: itemId,
          responseId: response.id,
          status: dto.status,
          reason,
          reviewedBy: user.id,
        },
        include: reviewInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: audit.companyId,
          userId: user.id,
          entityType: 'AuditItemReview',
          entityId: review.id,
          action:
            dto.status === ReviewStatus.APPROVED
              ? 'AUDIT_ITEM_RESPONSE_APPROVED'
              : 'AUDIT_ITEM_RESPONSE_RETURNED',
          reason,
          afterData: {
            auditId,
            auditItemId: itemId,
            responseId: response.id,
            responseVersion: response.version,
            status: dto.status,
          },
        },
      });
      const summary = await this.scoring.persist(auditId, tx);
      return {
        review: this.reviewDto(review),
        itemRowVersion: item.rowVersion + 1,
        auditRowVersion: audit.rowVersion + 1,
        summary,
      };
    });
  }

  async requestReview(
    auditId: string,
    dto: RequestAuditReviewDto,
    user: AuthenticatedUser,
  ) {
    const access = await this.scope.assertView(auditId, user);
    if (!access.assignedAuditor) throw this.editForbidden();
    if (!this.isEvaluationStatus(access.audit.status)) {
      throw this.editForbidden();
    }
    const summary = await this.scoring.calculate(auditId);
    if (summary.pendingItems > 0) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'AUDIT_INCOMPLETE',
        'La evaluación aún tiene ítems pendientes.',
        { pendingItems: summary.pendingItems },
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.audit.updateMany({
        where: { id: auditId, rowVersion: dto.expectedVersion, status: access.audit.status },
        data: { rowVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw this.state.modified();
      const log = await tx.auditLog.create({
        data: {
          companyId: access.audit.companyId,
          userId: user.id,
          entityType: 'Audit',
          entityId: auditId,
          action: 'AUDIT_REVIEW_REQUESTED',
          metadata: { summary },
        },
      });
      return {
        requestedAt: log.createdAt,
        auditRowVersion: access.audit.rowVersion + 1,
        summary,
      };
    });
  }

  private itemDto(
    item: EvaluationItem,
    actions: { canEdit: boolean; canReview: boolean },
  ) {
    const response = item.responses[0] ?? null;
    const review = response?.reviews[0] ?? null;
    return {
      id: item.id,
      numeral: item.numeralSnapshot,
      title: item.titleSnapshot,
      criterion: item.criterionSnapshot,
      verificationMode: item.verificationModeSnapshot,
      weight: item.weightSnapshot.toString(),
      mandatory: item.mandatory,
      applicabilityMode: item.applicabilityMode,
      answer: item.currentAnswer,
      score: item.currentScore.toString(),
      rowVersion: item.rowVersion,
      latestResponse: response ? this.responseDto(response) : null,
      latestReview: review ? this.reviewDto(review) : null,
      evidenceCount: item.evidences.length,
      warnings:
        item.currentAnswer === AnswerStatus.COMPLIES && item.evidences.length === 0
          ? ['El ítem cumple, pero todavía no tiene evidencia adjunta.']
          : [],
      actions: {
        canEdit: actions.canEdit && item.applicabilityMode !== 'AUTO_NOT_APPLICABLE',
        canReview:
          actions.canReview &&
          item.applicabilityMode !== 'AUTO_NOT_APPLICABLE' &&
          review?.status !== ReviewStatus.APPROVED,
      },
    };
  }

  private responseDto(response: ResponseWithRelations) {
    return {
      id: response.id,
      version: response.version,
      answer: response.answer,
      observation: response.observation,
      justification: response.justification,
      score: response.score.toString(),
      authorRole: response.authorRole,
      respondedBy: response.author ?? null,
      createdAt: response.createdAt,
    };
  }

  private reviewDto(review: ReviewWithRelations) {
    return {
      id: review.id,
      responseId: review.responseId,
      status: review.status,
      reason: review.reason,
      reviewedBy: review.reviewer ?? null,
      reviewedAt: review.reviewedAt,
    };
  }

  private publicSnapshot(value: Prisma.JsonValue) {
    const snapshot = value as Record<string, unknown>;
    return {
      company: {
        legalName: snapshot.legalName ?? null,
        documentNumber: snapshot.documentNumber ?? null,
      },
      profile: snapshot.profile ?? null,
      norm: snapshot.norm ?? null,
      version: snapshot.version ?? null,
      catalogType: snapshot.catalogType ?? 'OFFICIAL_SOURCE_PENDING',
      technicalNoOfficial: snapshot.technicalNoOfficial === true,
    };
  }

  private async authorRole(
    userId: string,
    companyId: string,
    tx: Prisma.TransactionClient,
  ): Promise<ResponseAuthorRole> {
    const globalAdmin = await tx.userRoleAssignment.findFirst({
      where: {
        userId,
        companyId: null,
        active: true,
        revokedAt: null,
        role: { code: 'PLATFORM_ADMIN', active: true },
      },
      select: { id: true },
    });
    if (globalAdmin) return ResponseAuthorRole.PLATFORM_ADMIN;
    const supervisor = await tx.userRoleAssignment.findFirst({
      where: {
        userId,
        companyId,
        active: true,
        revokedAt: null,
        role: { code: 'SUPERVISOR', active: true },
      },
      select: { id: true },
    });
    if (supervisor) return ResponseAuthorRole.SUPERVISOR;
    return ResponseAuthorRole.AUDITOR;
  }

  private itemNotFound() {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'AUDIT_ITEM_NOT_FOUND',
      'No se encontró el ítem solicitado.',
    );
  }

  private isEvaluationStatus(status: AuditStatus) {
    return status === AuditStatus.IN_PROGRESS || status === AuditStatus.REOPENED;
  }

  private editForbidden() {
    return new AppException(
      HttpStatus.FORBIDDEN,
      'AUDIT_EDIT_FORBIDDEN',
      'No tienes permiso para modificar la auditoría en su estado actual.',
    );
  }
}
