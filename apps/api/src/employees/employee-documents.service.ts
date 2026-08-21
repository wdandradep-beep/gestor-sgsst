import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import path from 'node:path';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { DOCUMENT_CATEGORIES } from './employee.constants';
import type {
  ArchiveEmployeeDocumentDto,
  CreateDocumentGrantDto,
  CreateEmployeeDocumentDto,
  EmployeeDocumentsQueryDto,
  RevokeDocumentGrantDto,
} from './dto/employee-document.dto';
import { dateOnly, documentStatus, optionalText, requiredText } from './employee.utils';

const documentInclude = {
  file: {
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      storageKey: true,
      sha256: true,
    },
  },
  uploader: { select: { id: true, firstName: true, lastName: true } },
  archivedByUser: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.EmployeeDocumentInclude;

type DocumentWithRelations = Prisma.EmployeeDocumentGetPayload<{
  include: typeof documentInclude;
}>;

@Injectable()
export class EmployeeDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
    private readonly storage: StorageService,
  ) {}

  async list(employeeId: string, query: EmployeeDocumentsQueryDto, user: AuthenticatedUser) {
    const employee = await this.employee(employeeId);
    const regularAccess = await this.hasScopedPermission(
      user.id,
      employee.companyId,
      'DOCUMENT_VIEW',
    );
    const grantFilter = regularAccess
      ? {}
      : {
          accessGrants: {
            some: {
              auditorUserId: user.id,
              revokedAt: null,
              validFrom: { lte: new Date() },
              OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
            },
          },
        };
    if (!regularAccess && !(await this.isScopedAuditor(user.id, employee.companyId))) {
      throw this.notFound();
    }

    const documents = await this.prisma.employeeDocument.findMany({
      where: {
        employeeId,
        companyId: employee.companyId,
        ...(query.includeArchived ? {} : { archivedAt: null }),
        ...grantFilter,
      },
      include: documentInclude,
      orderBy: { createdAt: 'desc' },
    });
    return documents.map((document) => this.toDto(document));
  }

  async upload(
    employeeId: string,
    dto: CreateEmployeeDocumentDto,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    const employee = await this.employee(employeeId);
    await this.access.assertAccess(user.id, employee.companyId, 'DOCUMENT_MANAGE');
    this.validateFile(file);
    const stored = await this.storage.saveEmployeeDocument(
      employee.companyId,
      employeeId,
      file,
    );

    try {
      const document = await this.prisma.$transaction(async (tx) => {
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
        const created = await tx.employeeDocument.create({
          data: {
            companyId: employee.companyId,
            employeeId,
            fileId: metadata.id,
            category: dto.category,
            description: optionalText(dto.description),
            documentDate: dto.documentDate ? dateOnly(dto.documentDate) : null,
            expirationDate: dto.expirationDate ? dateOnly(dto.expirationDate) : null,
            uploadedBy: user.id,
          },
          include: documentInclude,
        });
        await tx.auditLog.create({
          data: {
            companyId: employee.companyId,
            userId: user.id,
            entityType: 'EmployeeDocument',
            entityId: created.id,
            action: 'EMPLOYEE_DOCUMENT_UPLOADED',
            afterData: {
              employeeId,
              category: dto.category,
              originalName: file.originalname,
              expirationDate: dto.expirationDate ?? null,
            },
          },
        });
        return created;
      });
      return this.toDto(document);
    } catch (error: unknown) {
      await this.storage.delete(stored.storageKey).catch(() => undefined);
      throw error;
    }
  }

  async download(
    employeeId: string,
    documentId: string,
    user: AuthenticatedUser,
  ) {
    const document = await this.document(employeeId, documentId);
    const regularAccess = await this.hasScopedPermission(
      user.id,
      document.companyId,
      'DOCUMENT_VIEW',
    );
    let grantId: string | null = null;

    if (!regularAccess) {
      if (!(await this.isScopedAuditor(user.id, document.companyId))) {
        throw this.notFound();
      }
      const grant = await this.prisma.employeeDocumentAccessGrant.findFirst({
        where: {
          documentId,
          auditorUserId: user.id,
          companyId: document.companyId,
          revokedAt: null,
          validFrom: { lte: new Date() },
          OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
        },
        select: { id: true },
      });
      if (!grant) throw this.notFound();
      grantId = grant.id;
    }

    await this.prisma.auditLog.create({
      data: {
        companyId: document.companyId,
        userId: user.id,
        entityType: 'EmployeeDocument',
        entityId: document.id,
        action: 'EMPLOYEE_DOCUMENT_DOWNLOADED',
        metadata: { employeeId, grantId },
      },
    });

    return {
      absolutePath: this.storage.absolutePath(document.file.storageKey),
      originalName: document.file.originalName,
      mimeType: document.file.mimeType,
      sizeBytes: document.file.sizeBytes,
    };
  }

  async archive(
    employeeId: string,
    documentId: string,
    dto: ArchiveEmployeeDocumentDto,
    user: AuthenticatedUser,
  ) {
    const document = await this.document(employeeId, documentId);
    await this.access.assertAccess(user.id, document.companyId, 'DOCUMENT_MANAGE');
    if (document.archivedAt) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'DOCUMENT_ALREADY_ARCHIVED',
        'El soporte ya se encuentra archivado.',
      );
    }
    const reason = requiredText(dto.reason, 'motivo de archivo');
    const archivedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      const archived = await tx.employeeDocument.update({
        where: { id: documentId },
        data: { archivedAt, archivedBy: user.id, archiveReason: reason },
        include: documentInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: document.companyId,
          userId: user.id,
          entityType: 'EmployeeDocument',
          entityId: documentId,
          action: 'EMPLOYEE_DOCUMENT_ARCHIVED',
          reason,
          beforeData: { archivedAt: null },
          afterData: { archivedAt: archivedAt.toISOString() },
        },
      });
      return this.toDto(archived);
    });
  }

  async createGrant(
    employeeId: string,
    documentId: string,
    dto: CreateDocumentGrantDto,
    user: AuthenticatedUser,
  ) {
    const document = await this.document(employeeId, documentId);
    await this.access.assertAccess(user.id, document.companyId, 'DOCUMENT_MANAGE');
    const reason = requiredText(dto.reason, 'motivo de autorización');
    const auditorAssignment = await this.prisma.userRoleAssignment.findFirst({
      where: {
        userId: dto.auditorUserId,
        companyId: document.companyId,
        active: true,
        revokedAt: null,
        user: { status: 'ACTIVE', deletedAt: null },
        role: { code: 'AUDITOR', active: true },
      },
      select: { id: true },
    });
    if (!auditorAssignment) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'AUDITOR_NOT_AUTHORIZED_FOR_COMPANY',
        'El auditor no tiene una autorización activa para esta empresa.',
      );
    }
    const duplicate = await this.prisma.employeeDocumentAccessGrant.findFirst({
      where: {
        documentId,
        auditorUserId: dto.auditorUserId,
        revokedAt: null,
        OR: [{ validUntil: null }, { validUntil: { gte: new Date() } }],
      },
      select: { id: true },
    });
    if (duplicate) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'ACTIVE_DOCUMENT_GRANT_EXISTS',
        'El auditor ya tiene una autorización vigente para este soporte.',
      );
    }

    const validFrom = dto.validFrom ? dateOnly(dto.validFrom) : new Date();
    const validUntil = dto.validUntil
      ? new Date(`${dto.validUntil}T23:59:59.999Z`)
      : null;
    if (validUntil && validUntil < validFrom) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_GRANT_DATES',
        'La fecha final de autorización no puede ser anterior a la fecha inicial.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const grant = await tx.employeeDocumentAccessGrant.create({
        data: {
          documentId,
          auditorUserId: dto.auditorUserId,
          companyId: document.companyId,
          grantedBy: user.id,
          reason,
          validFrom,
          validUntil,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: document.companyId,
          userId: user.id,
          entityType: 'EmployeeDocumentAccessGrant',
          entityId: grant.id,
          action: 'EMPLOYEE_DOCUMENT_ACCESS_GRANTED',
          reason,
          afterData: {
            documentId,
            employeeId,
            auditorUserId: dto.auditorUserId,
            validFrom: validFrom.toISOString(),
            validUntil: validUntil?.toISOString() ?? null,
          },
        },
      });
      return grant;
    });
  }

  async revokeGrant(
    employeeId: string,
    documentId: string,
    grantId: string,
    dto: RevokeDocumentGrantDto,
    user: AuthenticatedUser,
  ) {
    const document = await this.document(employeeId, documentId);
    await this.access.assertAccess(user.id, document.companyId, 'DOCUMENT_MANAGE');
    const reason = requiredText(dto.reason, 'motivo de revocación');
    const grant = await this.prisma.employeeDocumentAccessGrant.findFirst({
      where: {
        id: grantId,
        documentId,
        companyId: document.companyId,
        revokedAt: null,
      },
    });
    if (!grant) throw this.notFound();
    const revokedAt = new Date();

    return this.prisma.$transaction(async (tx) => {
      const revoked = await tx.employeeDocumentAccessGrant.update({
        where: { id: grantId },
        data: { revokedAt, revokedBy: user.id, revokeReason: reason },
      });
      await tx.auditLog.create({
        data: {
          companyId: document.companyId,
          userId: user.id,
          entityType: 'EmployeeDocumentAccessGrant',
          entityId: grantId,
          action: 'EMPLOYEE_DOCUMENT_ACCESS_REVOKED',
          reason,
          beforeData: { revokedAt: null },
          afterData: { revokedAt: revokedAt.toISOString() },
        },
      });
      return revoked;
    });
  }

  private async employee(employeeId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!employee) throw this.notFound();
    return employee;
  }

  private async document(
    employeeId: string,
    documentId: string,
  ): Promise<DocumentWithRelations> {
    const document = await this.prisma.employeeDocument.findFirst({
      where: { id: documentId, employeeId, archivedAt: null },
      include: documentInclude,
    });
    if (!document) throw this.notFound();
    return document;
  }

  private validateFile(
    file: Express.Multer.File | undefined,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'DOCUMENT_FILE_REQUIRED',
        'Selecciona un archivo de soporte para continuar.',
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
        'INVALID_DOCUMENT_FORMAT',
        'El soporte debe ser PDF, JPG, JPEG, PNG o WEBP y tener un contenido válido.',
      );
    }
    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_DOCUMENT_SIZE',
        'El soporte no puede superar 10 MB.',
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

  private async hasScopedPermission(userId: string, companyId: string, permission: string) {
    return Boolean(
      await this.prisma.userRoleAssignment.findFirst({
        where: {
          userId,
          active: true,
          revokedAt: null,
          OR: [{ companyId: null }, { companyId }],
          role: {
            active: true,
            permissions: { some: { permission: { code: permission } } },
          },
        },
        select: { id: true },
      }),
    );
  }

  private async isScopedAuditor(userId: string, companyId: string) {
    return Boolean(
      await this.prisma.userRoleAssignment.findFirst({
        where: {
          userId,
          companyId,
          active: true,
          revokedAt: null,
          role: { code: 'AUDITOR', active: true },
        },
        select: { id: true },
      }),
    );
  }

  private toDto(document: DocumentWithRelations) {
    const category = document.category as keyof typeof DOCUMENT_CATEGORIES;
    return {
      id: document.id,
      employeeId: document.employeeId,
      companyId: document.companyId,
      category: document.category,
      categoryLabel: DOCUMENT_CATEGORIES[category] ?? document.category,
      description: document.description,
      documentDate: document.documentDate,
      expirationDate: document.expirationDate,
      documentStatus: documentStatus(document.expirationDate),
      file: {
        id: document.file.id,
        originalName: document.file.originalName,
        mimeType: document.file.mimeType,
        sizeBytes: document.file.sizeBytes.toString(),
      },
      uploadedBy: document.uploader,
      createdAt: document.createdAt,
      archivedAt: document.archivedAt,
      archivedBy: document.archivedByUser,
      archiveReason: document.archiveReason,
    };
  }

  private notFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'EMPLOYEE_DOCUMENT_NOT_FOUND',
      'El soporte solicitado no existe o no está disponible.',
    );
  }
}
