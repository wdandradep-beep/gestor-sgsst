import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { AuditTransitionDto } from './dto/audit-actions.dto';
import { AuditScopeService } from './audit-scope.service';
import { AuditScoringService } from './audit-scoring.service';

const transitions: Record<AuditStatus, readonly AuditStatus[]> = {
  DRAFT: [AuditStatus.IN_PROGRESS, AuditStatus.CANCELED],
  IN_PROGRESS: [AuditStatus.IN_REVIEW, AuditStatus.CANCELED],
  IN_REVIEW: [AuditStatus.FINALIZED, AuditStatus.IN_PROGRESS, AuditStatus.CANCELED],
  FINALIZED: [AuditStatus.REOPENED],
  REOPENED: [AuditStatus.IN_REVIEW, AuditStatus.CANCELED],
  CANCELED: [],
};

@Injectable()
export class AuditStateService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AuditScopeService,
    private readonly scoring: AuditScoringService,
  ) {}

  async transition(auditId: string, dto: AuditTransitionDto, user: AuthenticatedUser) {
    const permission =
      dto.toStatus === AuditStatus.REOPENED
        ? 'AUDIT_REOPEN'
        : dto.toStatus === AuditStatus.FINALIZED
          ? 'AUDIT_FINALIZE'
          : 'AUDIT_MANAGE';
    const audit = await this.scope.assertManager(auditId, user, permission);
    if (!transitions[audit.status].includes(dto.toStatus)) {
      throw this.invalidTransition();
    }

    const reason = dto.reason?.trim() || null;
    if (dto.toStatus === AuditStatus.REOPENED && !reason) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'REOPEN_REASON_REQUIRED',
        'Debes indicar el motivo para reabrir la auditoría.',
      );
    }
    if (dto.toStatus === AuditStatus.CANCELED && !reason) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'CANCEL_REASON_REQUIRED',
        'Debes indicar el motivo para cancelar la auditoría.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.audit.findFirst({
        where: { id: auditId, deletedAt: null },
      });
      if (!current) throw this.scope.notFound();
      if (current.rowVersion !== dto.expectedVersion) throw this.modified();
      if (current.status !== audit.status || !transitions[current.status].includes(dto.toStatus)) {
        throw this.invalidTransition();
      }

      const summary = await this.scoring.calculate(auditId, tx);
      if (dto.toStatus === AuditStatus.IN_REVIEW && summary.pendingItems > 0) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'AUDIT_INCOMPLETE',
          'La evaluación aún tiene ítems pendientes.',
          { pendingItems: summary.pendingItems },
        );
      }
      if (
        current.status === AuditStatus.IN_REVIEW &&
        dto.toStatus === AuditStatus.IN_PROGRESS &&
        summary.returned === 0
      ) {
        throw new AppException(
          HttpStatus.UNPROCESSABLE_ENTITY,
          'AUDIT_RETURNED_ITEMS_REQUIRED',
          'Debes devolver al menos un ítem antes de regresar la auditoría al Auditor.',
        );
      }
      if (dto.toStatus === AuditStatus.FINALIZED) {
        const ready =
          summary.pendingItems === 0 &&
          summary.pendingReview === 0 &&
          summary.returned === 0 &&
          summary.approved + summary.automaticNotApplicable === summary.totalItems;
        if (!ready) {
          throw new AppException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'AUDIT_NOT_READY_FOR_FINALIZATION',
            'La auditoría aún tiene elementos pendientes antes de finalizar.',
            {
              pendingItems: summary.pendingItems,
              pendingReview: summary.pendingReview,
              returned: summary.returned,
              approved: summary.approved,
              totalItems: summary.totalItems,
            },
          );
        }
      }

      const updated = await tx.audit.updateMany({
        where: { id: auditId, rowVersion: dto.expectedVersion, status: current.status },
        data: {
          status: dto.toStatus,
          rowVersion: { increment: 1 },
          ...(dto.toStatus === AuditStatus.FINALIZED ? { finishedAt: new Date() } : {}),
        },
      });
      if (updated.count !== 1) throw this.modified();

      await tx.auditStatusHistory.create({
        data: {
          auditId,
          fromStatus: current.status,
          toStatus: dto.toStatus,
          reason,
          changedBy: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: current.companyId,
          userId: user.id,
          entityType: 'Audit',
          entityId: auditId,
          action: `AUDIT_STATUS_${current.status}_TO_${dto.toStatus}`,
          reason,
          beforeData: {
            status: current.status,
            rowVersion: current.rowVersion,
            scoreTotal: current.scoreTotal.toString(),
          },
          afterData: {
            status: dto.toStatus,
            rowVersion: current.rowVersion + 1,
            scoreTotal: summary.technicalScorePercent,
          },
        },
      });

      return {
        id: auditId,
        fromStatus: current.status,
        status: dto.toStatus,
        rowVersion: current.rowVersion + 1,
        finishedAt:
          dto.toStatus === AuditStatus.FINALIZED
            ? new Date().toISOString()
            : current.finishedAt?.toISOString() ?? null,
        summary,
      };
    });
  }

  modified() {
    return new AppException(
      HttpStatus.CONFLICT,
      'RESOURCE_MODIFIED',
      'La información fue modificada por otro usuario. Actualiza los datos antes de continuar.',
    );
  }

  private invalidTransition() {
    return new AppException(
      HttpStatus.CONFLICT,
      'INVALID_AUDIT_TRANSITION',
      'No se puede realizar este cambio con el estado actual de la auditoría.',
    );
  }
}
