import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ApplicabilityMode,
  AnswerStatus,
  AuditStatus,
  Prisma,
  UserStatus,
} from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AppException } from '../common/errors/app.exception';
import { CompanyClassificationService } from '../company-classification/company-classification.service';
import { NormativeCatalogService } from '../normative/normative-catalog.service';
import { NormativeIntegrityService } from '../normative/normative-integrity.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditScopeService } from './audit-scope.service';
import { AuditScoringService } from './audit-scoring.service';
import { AuditStateService } from './audit-state.service';
import type { AssignAuditorDto, RevokeAuditAssignmentDto } from './dto/audit-actions.dto';
import type { AuditQueryDto } from './dto/audit-query.dto';
import type { CreateAuditDto } from './dto/create-audit.dto';

const statusLabels: Record<AuditStatus, string> = {
  DRAFT: 'Borrador',
  IN_PROGRESS: 'En progreso',
  IN_REVIEW: 'En revisión',
  FINALIZED: 'Finalizada',
  REOPENED: 'Reabierta',
  CANCELED: 'Cancelada',
};

@Injectable()
export class AuditsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AuditScopeService,
    private readonly classification: CompanyClassificationService,
    private readonly normative: NormativeCatalogService,
    private readonly integrity: NormativeIntegrityService,
    private readonly scoring: AuditScoringService,
    private readonly state: AuditStateService,
  ) {}

  async create(dto: CreateAuditDto, user: AuthenticatedUser) {
    const startDate = this.dateOnly(dto.startDate);
    const plannedEndDate = dto.plannedEndDate ? this.dateOnly(dto.plannedEndDate) : null;
    if (plannedEndDate && plannedEndDate < startDate) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_AUDIT_DATES',
        'La fecha prevista de finalización no puede ser anterior a la fecha de inicio.',
      );
    }

    return this.prisma.$transaction(
      async (tx) => {
        await this.scope.assertCompanyManager(dto.companyId, user, 'AUDIT_MANAGE', tx);
        const company = await tx.company.findFirst({
          where: { id: dto.companyId, active: true, deletedAt: null },
        });
        if (!company) throw this.scope.notFound();
        const duplicate = await tx.audit.findFirst({
          where: { companyId: dto.companyId, code: dto.code.trim(), deletedAt: null },
          select: { id: true },
        });
        if (duplicate) {
          throw new AppException(
            HttpStatus.CONFLICT,
            'AUDIT_CODE_ALREADY_EXISTS',
            'Ya existe una auditoría con este código para la empresa.',
          );
        }

        const classification = await this.classification.classify(
          company.declaredWorkerCount,
          company.riskClass,
          tx,
        );
        const validation = await this.integrity.validateVersion(
          classification.profile.normVersionId,
          tx,
        );
        if (!validation.valid) {
          throw new AppException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'NORMATIVE_CATALOG_INCONSISTENT',
            'El catálogo normativo presenta inconsistencias.',
            { issues: validation.issues },
          );
        }
        const catalog = await this.normative.resolveCatalog(
          {
            normVersionId: classification.profile.normVersionId,
            applicabilityProfileCode: classification.profile.code,
          },
          tx,
        );
        if (!catalog.profile || catalog.summary.totalItems === 0) {
          throw new AppException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'NORMATIVE_CATALOG_INCONSISTENT',
            'El catálogo normativo presenta inconsistencias.',
          );
        }

        const audit = await tx.audit.create({
          data: {
            companyId: company.id,
            normVersionId: catalog.version.id,
            applicabilityProfileId: catalog.profile.id,
            code: dto.code.trim(),
            name: dto.name.trim(),
            period: dto.period,
            area: this.optional(dto.area),
            objective: this.optional(dto.objective),
            scope: this.optional(dto.scope),
            initialNotes: this.optional(dto.initialNotes),
            startDate,
            plannedEndDate,
            status: AuditStatus.DRAFT,
            supervisorId: user.id,
            createdBy: user.id,
            declaredWorkersSnapshot: company.declaredWorkerCount,
            riskClassSnapshot: company.riskClass,
            companySnapshot: {
              legalName: company.legalName,
              tradeName: company.tradeName,
              documentType: company.documentType,
              documentNumber: company.documentNumber,
              declaredWorkerCount: company.declaredWorkerCount,
              riskClass: company.riskClass,
              catalogType: catalog.catalogType,
              technicalNoOfficial: catalog.catalogType === 'TECHNICAL_DEMO',
              norm: {
                id: catalog.norm.id,
                code: catalog.norm.code,
                name: catalog.norm.name,
              },
              version: {
                id: catalog.version.id,
                code: catalog.version.versionCode,
                name: catalog.version.name,
              },
              profile: {
                id: catalog.profile.id,
                code: catalog.profile.code,
                name: catalog.profile.name,
              },
            },
          },
        });

        let snapshotOrder = 1;
        const snapshotItems = catalog.cycles.flatMap((cycle) =>
          cycle.sections.flatMap((section) =>
            section.items.map((item) => ({
              auditId: audit.id,
              sourceNormItemId: item.id,
              phvaCodeSnapshot: cycle.code,
              sectionCodeSnapshot: section.code,
              sectionNameSnapshot: section.name,
              numeralSnapshot: item.numeral,
              titleSnapshot: item.title,
              criterionSnapshot: item.criterion,
              verificationModeSnapshot: item.verificationMode,
              weightSnapshot: item.weight,
              applicabilityMode:
                (item.applicabilityMode as ApplicabilityMode | null) ??
                ApplicabilityMode.MANUAL_EVALUATION,
              visibleInUi: true,
              mandatory: item.mandatory,
              currentAnswer:
                item.applicabilityMode === ApplicabilityMode.AUTO_NOT_APPLICABLE
                  ? AnswerStatus.NOT_APPLICABLE
                  : AnswerStatus.PENDING,
              currentScore: '0',
              sortOrder: snapshotOrder++,
            })),
          ),
        );
        await tx.auditItem.createMany({ data: snapshotItems });
        await tx.auditStatusHistory.create({
          data: {
            auditId: audit.id,
            fromStatus: AuditStatus.DRAFT,
            toStatus: AuditStatus.DRAFT,
            reason: 'Creación de la auditoría y congelación del snapshot.',
            changedBy: user.id,
          },
        });
        await tx.auditLog.create({
          data: {
            companyId: company.id,
            userId: user.id,
            entityType: 'Audit',
            entityId: audit.id,
            action: 'AUDIT_CREATED_WITH_NORMATIVE_SNAPSHOT',
            afterData: {
              code: audit.code,
              status: audit.status,
              declaredWorkersSnapshot: audit.declaredWorkersSnapshot,
              riskClassSnapshot: audit.riskClassSnapshot,
              profileCode: catalog.profile.code,
              normVersionId: catalog.version.id,
              totalItems: snapshotItems.length,
              catalogType: catalog.catalogType,
            },
          },
        });

        return {
          id: audit.id,
          code: audit.code,
          name: audit.name,
          status: audit.status,
          statusLabel: statusLabels[audit.status],
          rowVersion: audit.rowVersion,
          snapshot: {
            declaredWorkerCount: audit.declaredWorkersSnapshot,
            riskClass: audit.riskClassSnapshot,
            profile: catalog.profile,
            norm: catalog.norm,
            version: catalog.version,
            totalItems: snapshotItems.length,
            catalogType: catalog.catalogType,
          },
        };
      },
      { maxWait: 10_000, timeout: 60_000 },
    );
  }

  async list(query: AuditQueryDto, user: AuthenticatedUser) {
    const accessible = await this.scope.listWhere(user);
    const where: Prisma.AuditWhereInput = {
      deletedAt: null,
      AND: [
        accessible,
        ...(query.companyId ? [{ companyId: query.companyId }] : []),
        ...(query.status ? [{ status: query.status }] : []),
        ...(query.search
          ? [
              {
                OR: [
                  { code: { contains: query.search.trim(), mode: 'insensitive' as const } },
                  { name: { contains: query.search.trim(), mode: 'insensitive' as const } },
                ],
              },
            ]
          : []),
      ],
    };
    const orderBy = this.orderBy(query.sort);
    const [total, audits] = await Promise.all([
      this.prisma.audit.count({ where }),
      this.prisma.audit.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        include: {
          company: { select: { id: true, legalName: true, documentNumber: true } },
          assignments: {
            where: { active: true, revokedAt: null },
            take: 1,
            include: { user: { select: { id: true, firstName: true, lastName: true } } },
          },
        },
      }),
    ]);
    const items = await Promise.all(
      audits.map(async (audit) => ({
        id: audit.id,
        code: audit.code,
        name: audit.name,
        company: audit.company,
        startDate: audit.startDate,
        status: audit.status,
        statusLabel: statusLabels[audit.status],
        profile: this.snapshot(audit.companySnapshot).profile,
        norm: this.snapshot(audit.companySnapshot).norm,
        version: this.snapshot(audit.companySnapshot).version,
        catalogType: this.snapshot(audit.companySnapshot).catalogType,
        assignedAuditor: audit.assignments[0]?.user ?? null,
        rowVersion: audit.rowVersion,
        summary: await this.scoring.calculate(audit.id),
      })),
    );
    return {
      items,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.pageSize)),
      },
    };
  }

  async detail(auditId: string, user: AuthenticatedUser) {
    const access = await this.scope.assertView(auditId, user);
    const audit = await this.prisma.audit.findUniqueOrThrow({
      where: { id: auditId },
      include: {
        company: { select: { id: true, legalName: true, documentNumber: true } },
        assignments: {
          orderBy: { assignedAt: 'desc' },
          include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
        },
        statusHistory: {
          orderBy: { createdAt: 'asc' },
          include: { actor: { select: { id: true, firstName: true, lastName: true } } },
        },
      },
    });
    const snapshot = this.snapshot(audit.companySnapshot);
    const [summary, reviewRequest] = await Promise.all([
      this.scoring.calculate(auditId),
      this.prisma.auditLog.findFirst({
        where: { entityType: 'Audit', entityId: auditId, action: 'AUDIT_REVIEW_REQUESTED' },
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, firstName: true, lastName: true } } },
      }),
    ]);
    const globalReopen = await this.scope.hasGlobalPermission(user.id, 'AUDIT_REOPEN');
    return {
      id: audit.id,
      code: audit.code,
      name: audit.name,
      period: audit.period,
      area: audit.area,
      objective: audit.objective,
      scope: audit.scope,
      initialNotes: audit.initialNotes,
      company: audit.company,
      status: audit.status,
      statusLabel: statusLabels[audit.status],
      startDate: audit.startDate,
      plannedEndDate: audit.plannedEndDate,
      finishedAt: audit.finishedAt,
      rowVersion: audit.rowVersion,
      snapshot: {
        declaredWorkerCount: audit.declaredWorkersSnapshot,
        riskClass: audit.riskClassSnapshot,
        profile: snapshot.profile,
        norm: snapshot.norm,
        version: snapshot.version,
        catalogType: snapshot.catalogType,
        technicalNoOfficial: snapshot.technicalNoOfficial,
      },
      activeAssignment: this.assignmentDto(
        audit.assignments.find((assignment) => assignment.active && !assignment.revokedAt) ?? null,
      ),
      assignmentHistory: audit.assignments.map((assignment) => this.assignmentDto(assignment)),
      statusHistory: audit.statusHistory.map((entry) => ({
        id: entry.id,
        fromStatus: entry.fromStatus,
        toStatus: entry.toStatus,
        reason: entry.reason,
        changedBy: entry.actor,
        createdAt: entry.createdAt,
      })),
      latestReviewRequest: reviewRequest
        ? { requestedAt: reviewRequest.createdAt, requestedBy: reviewRequest.actor }
        : null,
      summary,
      actions: {
        canManage: access.global || access.companyManager,
        canAssign: (access.global || access.companyManager) && !this.locked(audit.status),
        canEvaluate:
          access.assignedAuditor &&
          this.evaluationStatus(audit.status),
        canReview:
          (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW,
        canFinalize:
          (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW,
        canReopen: globalReopen && audit.status === AuditStatus.FINALIZED,
      },
    };
  }

  async eligibleAuditors(auditId: string, user: AuthenticatedUser) {
    const audit = await this.scope.assertManager(auditId, user, 'AUDIT_MANAGE');
    const assignments = await this.prisma.userRoleAssignment.findMany({
      where: {
        companyId: audit.companyId,
        active: true,
        revokedAt: null,
        role: { code: 'AUDITOR', active: true },
        user: { status: UserStatus.ACTIVE, deletedAt: null },
      },
      include: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
      orderBy: { user: { firstName: 'asc' } },
    });
    return assignments.map(({ user: auditor }) => auditor);
  }

  async assign(auditId: string, dto: AssignAuditorDto, user: AuthenticatedUser) {
    await this.scope.assertManager(auditId, user, 'AUDIT_MANAGE');
    return this.prisma.$transaction(async (tx) => {
      const audit = await tx.audit.findFirst({ where: { id: auditId, deletedAt: null } });
      if (!audit) throw this.scope.notFound();
      if (this.locked(audit.status)) throw this.invalidAssignmentState();
      if (audit.rowVersion !== dto.expectedVersion) throw this.state.modified();
      const auditor = await tx.user.findFirst({
        where: {
          id: dto.auditorUserId,
          status: UserStatus.ACTIVE,
          deletedAt: null,
          roleAssignments: {
            some: {
              companyId: audit.companyId,
              active: true,
              revokedAt: null,
              role: { code: 'AUDITOR', active: true },
            },
          },
        },
        select: { id: true, firstName: true, lastName: true, email: true },
      });
      if (!auditor) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'AUDITOR_NOT_AUTHORIZED_FOR_COMPANY',
          'El usuario no es un Auditor activo y autorizado para esta empresa.',
        );
      }
      const active = await tx.auditAssignment.findMany({
        where: { auditId, active: true, revokedAt: null },
      });
      if (active.some((assignment) => assignment.userId === auditor.id)) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'AUDITOR_ALREADY_ASSIGNED',
          'El Auditor ya tiene una asignación activa para esta auditoría.',
        );
      }

      const changed = await tx.audit.updateMany({
        where: { id: auditId, rowVersion: dto.expectedVersion },
        data: { rowVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw this.state.modified();
      if (active.length > 0) {
        await tx.auditAssignment.updateMany({
          where: { id: { in: active.map(({ id }) => id) } },
          data: {
            active: false,
            revokedAt: new Date(),
            revokedBy: user.id,
            revokeReason: 'Reasignación de Auditor.',
          },
        });
      }
      const assignment = await tx.auditAssignment.create({
        data: {
          auditId,
          userId: auditor.id,
          assignedBy: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: audit.companyId,
          userId: user.id,
          entityType: 'AuditAssignment',
          entityId: assignment.id,
          action: active.length ? 'AUDIT_AUDITOR_REASSIGNED' : 'AUDIT_AUDITOR_ASSIGNED',
          afterData: { auditId, auditorUserId: auditor.id },
          metadata: { revokedAssignmentIds: active.map(({ id }) => id) },
        },
      });
      return {
        assignment: {
          id: assignment.id,
          auditId: assignment.auditId,
          auditor,
          assignmentRole: assignment.assignmentRole,
          active: assignment.active,
          assignedAt: assignment.assignedAt,
          revokedAt: assignment.revokedAt,
          revokeReason: assignment.revokeReason,
        },
        auditRowVersion: audit.rowVersion + 1,
      };
    });
  }

  async revokeAssignment(
    auditId: string,
    assignmentId: string,
    dto: RevokeAuditAssignmentDto,
    user: AuthenticatedUser,
  ) {
    await this.scope.assertManager(auditId, user, 'AUDIT_MANAGE');
    return this.prisma.$transaction(async (tx) => {
      const audit = await tx.audit.findFirst({ where: { id: auditId, deletedAt: null } });
      if (!audit) throw this.scope.notFound();
      if (audit.rowVersion !== dto.expectedVersion) throw this.state.modified();
      const assignment = await tx.auditAssignment.findFirst({
        where: { id: assignmentId, auditId, active: true, revokedAt: null },
      });
      if (!assignment) throw this.scope.notFound();
      const changed = await tx.audit.updateMany({
        where: { id: auditId, rowVersion: dto.expectedVersion },
        data: { rowVersion: { increment: 1 } },
      });
      if (changed.count !== 1) throw this.state.modified();
      const revokedAt = new Date();
      const revoked = await tx.auditAssignment.update({
        where: { id: assignment.id },
        data: {
          active: false,
          revokedAt,
          revokedBy: user.id,
          revokeReason: dto.reason.trim(),
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: audit.companyId,
          userId: user.id,
          entityType: 'AuditAssignment',
          entityId: assignment.id,
          action: 'AUDIT_AUDITOR_ASSIGNMENT_REVOKED',
          reason: dto.reason.trim(),
          beforeData: { active: true },
          afterData: { active: false, revokedAt: revokedAt.toISOString() },
        },
      });
      return {
        assignment: {
          id: revoked.id,
          auditId: revoked.auditId,
          userId: revoked.userId,
          assignmentRole: revoked.assignmentRole,
          active: revoked.active,
          assignedAt: revoked.assignedAt,
          revokedAt: revoked.revokedAt,
          revokeReason: revoked.revokeReason,
        },
        auditRowVersion: audit.rowVersion + 1,
      };
    });
  }

  private snapshot(value: Prisma.JsonValue) {
    const snapshot = value as Record<string, unknown>;
    return {
      profile: snapshot.profile ?? null,
      norm: snapshot.norm ?? null,
      version: snapshot.version ?? null,
      catalogType: snapshot.catalogType ?? 'OFFICIAL_SOURCE_PENDING',
      technicalNoOfficial: snapshot.technicalNoOfficial === true,
    };
  }

  private orderBy(sort: AuditQueryDto['sort']): Prisma.AuditOrderByWithRelationInput {
    if (sort === 'created_asc') return { createdAt: 'asc' };
    if (sort === 'start_desc') return { startDate: 'desc' };
    if (sort === 'start_asc') return { startDate: 'asc' };
    if (sort === 'name_asc') return { name: 'asc' };
    return { createdAt: 'desc' };
  }

  private assignmentDto(
    assignment:
      | {
          id: string;
          userId: string;
          assignmentRole: string;
          active: boolean;
          assignedAt: Date;
          revokedAt: Date | null;
          revokeReason: string | null;
          user: { id: string; firstName: string; lastName: string; email: string };
        }
      | null,
  ) {
    if (!assignment) return null;
    return {
      id: assignment.id,
      auditor: assignment.user,
      assignmentRole: assignment.assignmentRole,
      active: assignment.active,
      assignedAt: assignment.assignedAt,
      revokedAt: assignment.revokedAt,
      revokeReason: assignment.revokeReason,
    };
  }

  private dateOnly(value: string) {
    return new Date(`${value.slice(0, 10)}T00:00:00.000Z`);
  }

  private optional(value?: string) {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private locked(status: AuditStatus) {
    return status === AuditStatus.FINALIZED || status === AuditStatus.CANCELED;
  }

  private evaluationStatus(status: AuditStatus) {
    return status === AuditStatus.IN_PROGRESS || status === AuditStatus.REOPENED;
  }

  private invalidAssignmentState() {
    return new AppException(
      HttpStatus.CONFLICT,
      'INVALID_AUDIT_TRANSITION',
      'No se puede modificar la asignación con el estado actual de la auditoría.',
    );
  }
}
