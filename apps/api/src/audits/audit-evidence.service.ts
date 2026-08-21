import { HttpStatus, Injectable } from '@nestjs/common';
import { AuditStatus, Prisma } from '@prisma/client';
import path from 'node:path';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { AuditScopeService } from './audit-scope.service';
import type {
  ArchiveAuditEvidenceDto,
  AuditEvidenceDto,
} from './dto/audit-actions.dto';

const evidenceInclude = {
  file: {
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      storageKey: true,
    },
  },
  uploader: { select: { id: true, firstName: true, lastName: true } },
  archivedByUser: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.AuditEvidenceInclude;

type EvidenceWithRelations = Prisma.AuditEvidenceGetPayload<{
  include: typeof evidenceInclude;
}>;

@Injectable()
export class AuditEvidenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly scope: AuditScopeService,
    private readonly storage: StorageService,
  ) {}

  async list(auditId: string, itemId: string, user: AuthenticatedUser) {
    const access = await this.scope.assertView(auditId, user);
    await this.item(auditId, itemId);
    const evidences = await this.prisma.auditEvidence.findMany({
      where: { auditItemId: itemId, companyId: access.audit.companyId },
      include: evidenceInclude,
      orderBy: { createdAt: 'desc' },
    });
    return evidences.map((evidence) => this.toDto(evidence));
  }

  async upload(
    auditId: string,
    itemId: string,
    dto: AuditEvidenceDto,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    const access = await this.scope.assertView(auditId, user);
    const audit = access.audit;
    const auditorAllowed =
      access.assignedAuditor &&
      this.isEvaluationStatus(audit.status);
    const managerAllowed =
      (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW;
    if (!auditorAllowed && !managerAllowed) throw this.forbidden();
    this.validateFile(file);
    const item = await this.item(auditId, itemId);
    const latest = await this.prisma.auditItemResponse.findFirst({
      where: { auditItemId: itemId },
      orderBy: { version: 'desc' },
      select: { id: true },
    });
    const stored = await this.storage.saveAuditEvidence(
      audit.companyId,
      auditId,
      itemId,
      file,
    );

    try {
      const evidence = await this.prisma.$transaction(async (tx) => {
        const currentAudit = await tx.audit.findFirst({
          where: { id: auditId, status: audit.status, deletedAt: null },
          select: { id: true },
        });
        if (!currentAudit) throw this.forbidden();
        const metadata = await tx.file.create({
          data: {
            originalName: file.originalname,
            storageKey: stored.storageKey,
            mimeType: file.mimetype,
            sizeBytes: BigInt(file.size),
            sha256: stored.sha256,
            uploadedBy: user.id,
          },
        });
        const created = await tx.auditEvidence.create({
          data: {
            companyId: audit.companyId,
            auditItemId: item.id,
            responseId: latest?.id ?? null,
            fileId: metadata.id,
            description: dto.description?.trim() || null,
            uploadedBy: user.id,
          },
          include: evidenceInclude,
        });
        await tx.auditLog.create({
          data: {
            companyId: audit.companyId,
            userId: user.id,
            entityType: 'AuditEvidence',
            entityId: created.id,
            action: 'AUDIT_EVIDENCE_UPLOADED',
            afterData: {
              auditId,
              auditItemId: itemId,
              responseId: latest?.id ?? null,
              originalName: file.originalname,
              sizeBytes: file.size,
            },
          },
        });
        return created;
      });
      return this.toDto(evidence);
    } catch (error: unknown) {
      await this.storage.delete(stored.storageKey).catch(() => undefined);
      throw error;
    }
  }

  async download(
    auditId: string,
    itemId: string,
    evidenceId: string,
    user: AuthenticatedUser,
  ) {
    const access = await this.scope.assertView(auditId, user);
    const evidence = await this.evidence(
      auditId,
      itemId,
      evidenceId,
      access.audit.companyId,
      false,
    );
    await this.prisma.auditLog.create({
      data: {
        companyId: evidence.companyId,
        userId: user.id,
        entityType: 'AuditEvidence',
        entityId: evidence.id,
        action: 'AUDIT_EVIDENCE_DOWNLOADED',
        metadata: { auditId, auditItemId: itemId },
      },
    });
    return {
      absolutePath: this.storage.absolutePath(evidence.file.storageKey),
      originalName: evidence.file.originalName,
      mimeType: evidence.file.mimeType,
      sizeBytes: evidence.file.sizeBytes,
    };
  }

  async archive(
    auditId: string,
    itemId: string,
    evidenceId: string,
    dto: ArchiveAuditEvidenceDto,
    user: AuthenticatedUser,
  ) {
    const access = await this.scope.assertView(auditId, user);
    const audit = access.audit;
    const auditorAllowed =
      access.assignedAuditor &&
      this.isEvaluationStatus(audit.status);
    const managerAllowed =
      (access.global || access.companyManager) && audit.status === AuditStatus.IN_REVIEW;
    if (!auditorAllowed && !managerAllowed) throw this.forbidden();
    const evidence = await this.evidence(
      auditId,
      itemId,
      evidenceId,
      audit.companyId,
      false,
    );
    const archivedAt = new Date();
    return this.prisma.$transaction(async (tx) => {
      const archived = await tx.auditEvidence.update({
        where: { id: evidence.id },
        data: {
          archivedAt,
          archivedBy: user.id,
          archiveReason: dto.reason.trim(),
        },
        include: evidenceInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: evidence.companyId,
          userId: user.id,
          entityType: 'AuditEvidence',
          entityId: evidence.id,
          action: 'AUDIT_EVIDENCE_ARCHIVED',
          reason: dto.reason.trim(),
          beforeData: { archivedAt: null },
          afterData: { archivedAt: archivedAt.toISOString() },
          metadata: { auditId, auditItemId: itemId },
        },
      });
      return this.toDto(archived);
    });
  }

  private async item(auditId: string, itemId: string) {
    const item = await this.prisma.auditItem.findFirst({
      where: { id: itemId, auditId, visibleInUi: true },
      select: { id: true },
    });
    if (!item) throw this.notFound();
    return item;
  }

  private async evidence(
    auditId: string,
    itemId: string,
    evidenceId: string,
    companyId: string,
    includeArchived: boolean,
  ): Promise<EvidenceWithRelations> {
    const evidence = await this.prisma.auditEvidence.findFirst({
      where: {
        id: evidenceId,
        auditItemId: itemId,
        companyId,
        auditItem: { auditId },
        ...(includeArchived ? {} : { archivedAt: null }),
      },
      include: evidenceInclude,
    });
    if (!evidence) throw this.notFound();
    return evidence;
  }

  private validateFile(
    file: Express.Multer.File | undefined,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'EVIDENCE_FILE_REQUIRED',
        'Selecciona un archivo de evidencia para continuar.',
      );
    }
    const allowedMimeTypes = new Set([
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
    ]);
    const allowedExtensions = new Set(['.pdf', '.jpg', '.jpeg', '.png', '.webp']);
    if (
      !allowedMimeTypes.has(file.mimetype.toLowerCase()) ||
      !allowedExtensions.has(path.extname(file.originalname).toLowerCase()) ||
      !this.hasValidSignature(file)
    ) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_EVIDENCE_FORMAT',
        'La evidencia debe ser PDF, JPG, JPEG, PNG o WEBP y tener un contenido válido.',
      );
    }
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_EVIDENCE_SIZE',
        'La evidencia no puede superar 10 MB.',
      );
    }
  }

  private hasValidSignature(file: Express.Multer.File): boolean {
    const buffer = file.buffer;
    if (file.mimetype === 'application/pdf') {
      return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
    }
    if (file.mimetype === 'image/jpeg') {
      return buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
    }
    if (file.mimetype === 'image/png') {
      return buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'));
    }
    if (file.mimetype === 'image/webp') {
      return (
        buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buffer.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  }

  private toDto(evidence: EvidenceWithRelations) {
    return {
      id: evidence.id,
      auditItemId: evidence.auditItemId,
      responseId: evidence.responseId,
      description: evidence.description,
      file: {
        id: evidence.file.id,
        originalName: evidence.file.originalName,
        mimeType: evidence.file.mimeType,
        sizeBytes: evidence.file.sizeBytes.toString(),
      },
      uploadedBy: evidence.uploader,
      createdAt: evidence.createdAt,
      archivedAt: evidence.archivedAt,
      archivedBy: evidence.archivedByUser,
      archiveReason: evidence.archiveReason,
    };
  }

  private notFound() {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'AUDIT_EVIDENCE_NOT_FOUND',
      'La evidencia solicitada no existe o no está disponible.',
    );
  }

  private forbidden() {
    return new AppException(
      HttpStatus.FORBIDDEN,
      'AUDIT_EVIDENCE_FORBIDDEN',
      'No tienes permiso para modificar evidencias en el estado actual de la auditoría.',
    );
  }

  private isEvaluationStatus(status: AuditStatus) {
    return status === AuditStatus.IN_PROGRESS || status === AuditStatus.REOPENED;
  }
}
