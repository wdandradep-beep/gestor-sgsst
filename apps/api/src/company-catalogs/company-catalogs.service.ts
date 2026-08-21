import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateCostCenterDto,
  CreatePositionDto,
  CreateWorkCenterDto,
  UpdateCostCenterDto,
  UpdatePositionDto,
  UpdateWorkCenterDto,
} from './dto/catalog.dto';

@Injectable()
export class CompanyCatalogsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
  ) {}

  async listWorkCenters(companyId: string, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_VIEW');
    return this.prisma.companyWorkCenter.findMany({
      where: { companyId, deletedAt: null },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
  }

  async createWorkCenter(companyId: string, dto: CreateWorkCenterDto, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('WORK_CENTER_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const item = await tx.companyWorkCenter.create({
          data: {
            companyId,
            name: this.requiredText(dto.name, 'El nombre del centro de trabajo es obligatorio.'),
            address: this.optionalText(dto.address),
            city: this.optionalText(dto.city),
          },
        });
        await this.log(tx, companyId, userId, 'CompanyWorkCenter', item.id, 'WORK_CENTER_CREATED', null, item);
        return item;
      }),
    );
  }

  async updateWorkCenter(
    companyId: string,
    id: string,
    dto: UpdateWorkCenterDto,
    userId: string,
  ) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('WORK_CENTER_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const current = await tx.companyWorkCenter.findFirst({
          where: { id, companyId, deletedAt: null },
        });
        if (!current) throw this.catalogNotFound();
        const item = await tx.companyWorkCenter.update({
          where: { id },
          data: {
            name:
              dto.name === undefined
                ? undefined
                : this.requiredText(dto.name, 'El nombre es obligatorio.'),
            address: dto.address === undefined ? undefined : this.optionalText(dto.address),
            city: dto.city === undefined ? undefined : this.optionalText(dto.city),
            active: dto.active,
          },
        });
        await this.log(tx, companyId, userId, 'CompanyWorkCenter', id, 'WORK_CENTER_UPDATED', current, item);
        return item;
      }),
    );
  }

  async listPositions(companyId: string, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_VIEW');
    return this.prisma.companyPosition.findMany({
      where: { companyId, deletedAt: null },
      orderBy: [{ active: 'desc' }, { name: 'asc' }],
    });
  }

  async createPosition(companyId: string, dto: CreatePositionDto, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('POSITION_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const item = await tx.companyPosition.create({
          data: {
            companyId,
            name: this.requiredText(dto.name, 'El nombre del cargo es obligatorio.'),
            description: this.optionalText(dto.description),
            riskLevel: dto.riskLevel,
          },
        });
        await this.log(tx, companyId, userId, 'CompanyPosition', item.id, 'POSITION_CREATED', null, item);
        return item;
      }),
    );
  }

  async updatePosition(
    companyId: string,
    id: string,
    dto: UpdatePositionDto,
    userId: string,
  ) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('POSITION_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const current = await tx.companyPosition.findFirst({
          where: { id, companyId, deletedAt: null },
        });
        if (!current) throw this.catalogNotFound();
        const item = await tx.companyPosition.update({
          where: { id },
          data: {
            name:
              dto.name === undefined
                ? undefined
                : this.requiredText(dto.name, 'El nombre es obligatorio.'),
            description:
              dto.description === undefined ? undefined : this.optionalText(dto.description),
            riskLevel: dto.riskLevel,
            active: dto.active,
          },
        });
        await this.log(tx, companyId, userId, 'CompanyPosition', id, 'POSITION_UPDATED', current, item);
        return item;
      }),
    );
  }

  async listCostCenters(companyId: string, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_VIEW');
    return this.prisma.companyCostCenter.findMany({
      where: { companyId, deletedAt: null },
      orderBy: [{ active: 'desc' }, { code: 'asc' }],
    });
  }

  async createCostCenter(companyId: string, dto: CreateCostCenterDto, userId: string) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('COST_CENTER_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const item = await tx.companyCostCenter.create({
          data: {
            companyId,
            code: this.requiredText(dto.code, 'El código es obligatorio.').toUpperCase(),
            name: this.requiredText(dto.name, 'El nombre es obligatorio.'),
          },
        });
        await this.log(tx, companyId, userId, 'CompanyCostCenter', item.id, 'COST_CENTER_CREATED', null, item);
        return item;
      }),
    );
  }

  async updateCostCenter(
    companyId: string,
    id: string,
    dto: UpdateCostCenterDto,
    userId: string,
  ) {
    await this.access.assertAccess(userId, companyId, 'COMPANY_MANAGE');
    return this.withUniqueConflict('COST_CENTER_ALREADY_EXISTS', async () =>
      this.prisma.$transaction(async (tx) => {
        const current = await tx.companyCostCenter.findFirst({
          where: { id, companyId, deletedAt: null },
        });
        if (!current) throw this.catalogNotFound();
        const item = await tx.companyCostCenter.update({
          where: { id },
          data: {
            code:
              dto.code === undefined
                ? undefined
                : this.requiredText(dto.code, 'El código es obligatorio.').toUpperCase(),
            name:
              dto.name === undefined
                ? undefined
                : this.requiredText(dto.name, 'El nombre es obligatorio.'),
            active: dto.active,
          },
        });
        await this.log(tx, companyId, userId, 'CompanyCostCenter', id, 'COST_CENTER_UPDATED', current, item);
        return item;
      }),
    );
  }

  private async withUniqueConflict<T>(code: string, operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new AppException(
          HttpStatus.CONFLICT,
          code,
          'Ya existe un registro activo con la misma identificación en esta empresa.',
        );
      }
      throw error;
    }
  }

  private async log(
    tx: Prisma.TransactionClient,
    companyId: string,
    userId: string,
    entityType: string,
    entityId: string,
    action: string,
    beforeData: object | null,
    afterData: object,
  ): Promise<void> {
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        entityType,
        entityId,
        action,
        beforeData: beforeData ?? undefined,
        afterData,
      },
    });
  }

  private requiredText(value: string, message: string): string {
    const normalized = value.trim();
    if (!normalized) {
      throw new AppException(HttpStatus.BAD_REQUEST, 'VALIDATION_ERROR', message);
    }
    return normalized;
  }

  private optionalText(value?: string): string | null {
    const normalized = value?.trim();
    return normalized ? normalized : null;
  }

  private catalogNotFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'CATALOG_ITEM_NOT_FOUND',
      'El registro solicitado no existe o no pertenece a esta empresa.',
    );
  }
}
