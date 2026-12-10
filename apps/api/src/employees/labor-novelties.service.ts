import { HttpStatus, Injectable } from '@nestjs/common';
import { LaborNoveltyStatus, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { dateOnly, optionalText } from './employee.utils';
import type { CreateLaborNoveltyDto, UpdateLaborNoveltyDto } from './dto/labor-novelty.dto';

const noveltyInclude = {
  creator: { select: { id: true, firstName: true, lastName: true } },
} satisfies Prisma.EmployeeLaborNoveltyInclude;

type NoveltyWithRelations = Prisma.EmployeeLaborNoveltyGetPayload<{ include: typeof noveltyInclude }>;

@Injectable()
export class LaborNoveltiesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
  ) {}

  async list(employeeId: string, user: AuthenticatedUser) {
    await this.findEmployee(employeeId, user, 'EMPLOYEE_VIEW');
    const novelties = await this.prisma.employeeLaborNovelty.findMany({
      where: { employeeId, deletedAt: null },
      include: noveltyInclude,
      orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
    });
    return novelties.map((novelty) => this.toDto(novelty));
  }

  async create(employeeId: string, dto: CreateLaborNoveltyDto, user: AuthenticatedUser) {
    const employee = await this.findEmployee(employeeId, user, 'EMPLOYEE_MANAGE');
    const endDate = dto.endDate ? dateOnly(dto.endDate) : null;
    const startDate = dateOnly(dto.startDate);
    this.assertDateRange(startDate, endDate);

    const novelty = await this.prisma.$transaction(async (tx) => {
      const created = await tx.employeeLaborNovelty.create({
        data: {
          companyId: employee.companyId,
          employeeId,
          type: dto.type,
          status: dto.status ?? LaborNoveltyStatus.REGISTERED,
          startDate,
          endDate,
          observations: optionalText(dto.observations),
          incapacityOrigin: optionalText(dto.incapacityOrigin),
          issuingEntity: optionalText(dto.issuingEntity),
          authorizedDays: dto.authorizedDays ?? null,
          accidentDetails: optionalText(dto.accidentDetails),
          createdBy: user.id,
        },
        include: noveltyInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: employee.companyId,
          userId: user.id,
          entityType: 'EmployeeLaborNovelty',
          entityId: created.id,
          action: 'LABOR_NOVELTY_CREATED',
          afterData: {
            employeeId,
            type: created.type,
            status: created.status,
            startDate: dto.startDate,
            endDate: dto.endDate ?? null,
          },
        },
      });
      return created;
    });

    return this.toDto(novelty);
  }

  async update(
    employeeId: string,
    noveltyId: string,
    dto: UpdateLaborNoveltyDto,
    user: AuthenticatedUser,
  ) {
    const employee = await this.findEmployee(employeeId, user, 'EMPLOYEE_MANAGE');
    const current = await this.prisma.employeeLaborNovelty.findFirst({
      where: { id: noveltyId, employeeId, companyId: employee.companyId, deletedAt: null },
      include: noveltyInclude,
    });
    if (!current) throw this.notFound();
    if (current.rowVersion !== dto.expectedVersion) throw this.modified();

    const startDate = dto.startDate ? dateOnly(dto.startDate) : current.startDate;
    const endDate = dto.endDate === undefined ? current.endDate : dateOnly(dto.endDate);
    this.assertDateRange(startDate, endDate);

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedCount = await tx.employeeLaborNovelty.updateMany({
        where: { id: noveltyId, rowVersion: dto.expectedVersion, deletedAt: null },
        data: {
          status: dto.status,
          startDate,
          endDate,
          observations: dto.observations === undefined ? undefined : optionalText(dto.observations),
          incapacityOrigin:
            dto.incapacityOrigin === undefined ? undefined : optionalText(dto.incapacityOrigin),
          issuingEntity:
            dto.issuingEntity === undefined ? undefined : optionalText(dto.issuingEntity),
          authorizedDays: dto.authorizedDays,
          accidentDetails:
            dto.accidentDetails === undefined ? undefined : optionalText(dto.accidentDetails),
          rowVersion: { increment: 1 },
        },
      });
      if (updatedCount.count !== 1) throw this.modified();
      const updated = await tx.employeeLaborNovelty.findUniqueOrThrow({
        where: { id: noveltyId },
        include: noveltyInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: employee.companyId,
          userId: user.id,
          entityType: 'EmployeeLaborNovelty',
          entityId: noveltyId,
          action: 'LABOR_NOVELTY_UPDATED',
          beforeData: { rowVersion: current.rowVersion, status: current.status },
          afterData: { rowVersion: updated.rowVersion, status: updated.status },
        },
      });
      return updated;
    });

    return this.toDto(result);
  }

  private async findEmployee(employeeId: string, user: AuthenticatedUser, permission: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      select: { id: true, companyId: true },
    });
    if (!employee) throw this.notFound();
    await this.access.assertAccess(user.id, employee.companyId, permission);
    return employee;
  }

  private assertDateRange(startDate: Date, endDate: Date | null): void {
    if (endDate && endDate < startDate) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_NOVELTY_DATES',
        'La fecha final no puede ser anterior a la fecha inicial.',
      );
    }
  }

  private toDto(novelty: NoveltyWithRelations) {
    return {
      id: novelty.id,
      companyId: novelty.companyId,
      employeeId: novelty.employeeId,
      type: novelty.type,
      status: novelty.status,
      startDate: novelty.startDate,
      endDate: novelty.endDate,
      observations: novelty.observations,
      incapacityOrigin: novelty.incapacityOrigin,
      issuingEntity: novelty.issuingEntity,
      authorizedDays: novelty.authorizedDays,
      accidentDetails: novelty.accidentDetails,
      rowVersion: novelty.rowVersion,
      createdBy: novelty.creator,
      createdAt: novelty.createdAt,
      updatedAt: novelty.updatedAt,
    };
  }

  private notFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'EMPLOYEE_NOT_FOUND',
      'El empleado solicitado no existe o no está disponible.',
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
