import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import path from 'node:path';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { CompanyClassificationService } from '../company-classification/company-classification.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { normalizeDocument, normalizeOptional } from './company.utils';
import type { UpdateCompanyDto } from './dto/update-company.dto';

const companyInclude = {
  logoFile: {
    select: { id: true, originalName: true, mimeType: true, createdAt: true },
  },
} satisfies Prisma.CompanyInclude;

@Injectable()
export class CompaniesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
    private readonly classification: CompanyClassificationService,
    private readonly storage: StorageService,
  ) {}

  async getById(companyId: string, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, companyId, 'COMPANY_VIEW');
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, active: true, deletedAt: null },
      include: companyInclude,
    });

    if (!company) {
      throw this.notFound();
    }

    const canManage = await this.hasScopedPermission(user.id, companyId, 'COMPANY_MANAGE');
    return this.toDto(company, canManage);
  }

  async applicability(companyId: string, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, companyId, 'COMPANY_VIEW');
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, active: true, deletedAt: null },
      select: { declaredWorkerCount: true, riskClass: true },
    });

    if (!company) {
      throw this.notFound();
    }

    const result = await this.classification.classify(
      company.declaredWorkerCount,
      company.riskClass,
    );
    return { ...company, ...result };
  }

  async update(companyId: string, dto: UpdateCompanyDto, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, companyId, 'COMPANY_MANAGE');

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.company.findFirst({
            where: { id: companyId, active: true, deletedAt: null },
            include: companyInclude,
          });

          if (!current) {
            throw this.notFound();
          }

          if (current.rowVersion !== dto.expectedVersion) {
            throw this.modified();
          }

          const data = this.updateData(dto);
          const nextWorkerCount = dto.declaredWorkerCount ?? current.declaredWorkerCount;
          const nextRiskClass = dto.riskClass ?? current.riskClass;
          const criticalChange =
            nextWorkerCount !== current.declaredWorkerCount ||
            nextRiskClass !== current.riskClass;
          const beforeClassification = criticalChange
            ? await this.classification.classify(
                current.declaredWorkerCount,
                current.riskClass,
                tx,
              )
            : null;
          const afterClassification = await this.classification.classify(
            nextWorkerCount,
            nextRiskClass,
            tx,
          );

          const result = await tx.company.updateMany({
            where: { id: companyId, rowVersion: dto.expectedVersion },
            data: { ...data, rowVersion: { increment: 1 } },
          });

          if (result.count !== 1) {
            throw this.modified();
          }

          const updated = await tx.company.findUniqueOrThrow({
            where: { id: companyId },
            include: companyInclude,
          });

          await tx.auditLog.create({
            data: {
              companyId,
              userId: user.id,
              entityType: 'Company',
              entityId: companyId,
              action: criticalChange ? 'COMPANY_CLASSIFICATION_DATA_CHANGED' : 'COMPANY_UPDATED',
              beforeData: criticalChange
                ? {
                    declaredWorkerCount: current.declaredWorkerCount,
                    riskClass: current.riskClass,
                    profileCode: beforeClassification?.profile.code,
                  }
                : { rowVersion: current.rowVersion },
              afterData: criticalChange
                ? {
                    declaredWorkerCount: updated.declaredWorkerCount,
                    riskClass: updated.riskClass,
                    profileCode: afterClassification.profile.code,
                  }
                : { rowVersion: updated.rowVersion },
              metadata: {
                changedFields: Object.keys(data),
                affectsExistingAudits: false,
              },
            },
          });

          return {
            company: this.toDto(updated, true),
            applicability: {
              declaredWorkerCount: updated.declaredWorkerCount,
              riskClass: updated.riskClass,
              ...afterClassification,
            },
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new AppException(
            HttpStatus.CONFLICT,
            'COMPANY_ALREADY_EXISTS',
            'Ya existe una empresa registrada con este NIT o documento.',
          );
        }
        if (error.code === 'P2034') {
          throw this.modified();
        }
      }
      throw error;
    }
  }

  async uploadLogo(
    companyId: string,
    file: Express.Multer.File | undefined,
    user: AuthenticatedUser,
  ) {
    await this.access.assertAccess(user.id, companyId, 'COMPANY_MANAGE');
    this.validateLogo(file);
    const stored = await this.storage.saveCompanyLogo(companyId, file);
    let oldStorageKey: string | null = null;

    try {
      const saved = await this.prisma.$transaction(async (tx) => {
        const company = await tx.company.findFirst({
          where: { id: companyId, active: true, deletedAt: null },
          include: { logoFile: true },
        });

        if (!company) {
          throw this.notFound();
        }

        oldStorageKey = company.logoFile?.storageKey ?? null;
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

        await tx.company.update({
          where: { id: companyId },
          data: { logoFileId: metadata.id, rowVersion: { increment: 1 } },
        });

        if (company.logoFile) {
          await tx.file.delete({ where: { id: company.logoFile.id } });
        }

        await tx.auditLog.create({
          data: {
            companyId,
            userId: user.id,
            entityType: 'Company',
            entityId: companyId,
            action: 'COMPANY_LOGO_UPDATED',
            beforeData: { logoFileId: company.logoFileId },
            afterData: { logoFileId: metadata.id },
          },
        });

        return metadata;
      });

      if (oldStorageKey) {
        await this.storage.delete(oldStorageKey).catch((error: unknown) => {
          console.warn('No fue posible limpiar el logo anterior.', error);
        });
      }

      return {
        id: saved.id,
        originalName: saved.originalName,
        mimeType: saved.mimeType,
        logoUrl: `/api/v1/companies/${companyId}/logo`,
      };
    } catch (error: unknown) {
      await this.storage.delete(stored.storageKey).catch(() => undefined);
      throw error;
    }
  }

  async getLogo(companyId: string, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, companyId, 'COMPANY_VIEW');
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, active: true, deletedAt: null },
      select: { logoFile: true },
    });

    if (!company?.logoFile) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'COMPANY_LOGO_NOT_FOUND',
        'La empresa todavía no tiene un logo registrado.',
      );
    }

    return {
      ...company.logoFile,
      absolutePath: this.storage.absolutePath(company.logoFile.storageKey),
    };
  }

  private updateData(dto: UpdateCompanyDto): Prisma.CompanyUpdateManyMutationInput {
    const requiredTextUpdates = [
      dto.legalName,
      dto.documentType,
      dto.documentNumber,
      dto.legalRepresentative,
      dto.sgsstResponsible,
      dto.sgsstEmail,
      dto.companyEmail,
      dto.phone,
      dto.ciiuCode,
      dto.economicActivity,
      dto.department,
      dto.city,
      dto.address,
    ];
    if (requiredTextUpdates.some((value) => value !== undefined && !value.trim())) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'VALIDATION_ERROR',
        'Los campos obligatorios de la empresa no pueden estar vacíos.',
      );
    }

    return {
      legalName: dto.legalName?.trim(),
      tradeName: dto.tradeName === undefined ? undefined : normalizeOptional(dto.tradeName),
      personType: dto.personType,
      documentType: dto.documentType?.trim().toUpperCase(),
      documentNumber: dto.documentNumber?.trim(),
      documentNormalized:
        dto.documentNumber === undefined ? undefined : normalizeDocument(dto.documentNumber),
      taxRegime: dto.taxRegime === undefined ? undefined : normalizeOptional(dto.taxRegime),
      legalRepresentative: dto.legalRepresentative?.trim(),
      sgsstResponsible: dto.sgsstResponsible?.trim(),
      sgsstEmail: dto.sgsstEmail?.trim().toLowerCase(),
      companyEmail: dto.companyEmail?.trim().toLowerCase(),
      phone: dto.phone?.trim(),
      declaredWorkerCount: dto.declaredWorkerCount,
      riskClass: dto.riskClass,
      ciiuCode: dto.ciiuCode?.trim(),
      economicActivity: dto.economicActivity?.trim(),
      department: dto.department?.trim(),
      city: dto.city?.trim(),
      address: dto.address?.trim(),
      website: dto.website === undefined ? undefined : normalizeOptional(dto.website),
    };
  }

  private validateLogo(
    file: Express.Multer.File | undefined,
  ): asserts file is Express.Multer.File {
    if (!file) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'LOGO_REQUIRED',
        'Selecciona un archivo de logo para continuar.',
      );
    }

    const allowedMimeTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);
    const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);
    if (
      !allowedMimeTypes.has(file.mimetype.toLowerCase()) ||
      !allowedExtensions.has(path.extname(file.originalname).toLowerCase())
    ) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_LOGO_FORMAT',
        'El logo debe estar en formato JPG, JPEG, PNG o WEBP.',
      );
    }

    if (file.size <= 0 || file.size > 10 * 1024 * 1024) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_LOGO_SIZE',
        'El logo no puede superar 10 MB.',
      );
    }
  }

  private async hasScopedPermission(userId: string, companyId: string, permission: string) {
    const assignment = await this.prisma.userRoleAssignment.findFirst({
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
    });
    return Boolean(assignment);
  }

  private toDto(
    company: Prisma.CompanyGetPayload<{ include: typeof companyInclude }>,
    canManage: boolean,
  ) {
    const common = {
      id: company.id,
      legalName: company.legalName,
      tradeName: company.tradeName,
      personType: company.personType,
      documentType: company.documentType,
      documentNumber: company.documentNumber,
      legalRepresentative: company.legalRepresentative,
      sgsstResponsible: company.sgsstResponsible,
      declaredWorkerCount: company.declaredWorkerCount,
      riskClass: company.riskClass,
      ciiuCode: company.ciiuCode,
      economicActivity: company.economicActivity,
      department: company.department,
      city: company.city,
      address: company.address,
      active: company.active,
      rowVersion: company.rowVersion,
      logo: company.logoFile
        ? {
            ...company.logoFile,
            url: `/api/v1/companies/${company.id}/logo`,
          }
        : null,
      canManage,
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };

    return canManage
      ? {
          ...common,
          taxRegime: company.taxRegime,
          sgsstEmail: company.sgsstEmail,
          companyEmail: company.companyEmail,
          phone: company.phone,
          website: company.website,
        }
      : common;
  }

  private notFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'COMPANY_NOT_FOUND',
      'La empresa solicitada no existe o no está disponible.',
    );
  }

  private modified(): AppException {
    return new AppException(
      HttpStatus.CONFLICT,
      'RESOURCE_MODIFIED',
      'La información fue modificada por otro usuario. Actualiza los datos antes de continuar.',
    );
  }
}
