import { HttpStatus, Injectable } from '@nestjs/common';
import {
  EmployeeRegistrationStatus,
  EmploymentStatus,
  Prisma,
} from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminUpdateEmployeeDto, ChangeEmploymentStatusDto, VersionDto } from './dto/employee-actions.dto';
import type { CreateEmployeeDto, EmployeeChangesDto, UpdateEmployeeDto } from './dto/employee-data.dto';
import type { EmployeeQueryDto } from './dto/employee-query.dto';
import {
  aggregateDocumentStatus,
  calculateAge,
  dateOnly,
  normalizeEmployeeDocument,
  optionalText,
  requiredText,
} from './employee.utils';

const employeeInclude = {
  position: { select: { id: true, name: true } },
  workCenter: { select: { id: true, name: true } },
  costCenter: { select: { id: true, code: true, name: true } },
  creator: { select: { id: true, firstName: true, lastName: true } },
  finalizer: { select: { id: true, firstName: true, lastName: true } },
  documents: {
    where: { archivedAt: null },
    select: { expirationDate: true },
  },
} satisfies Prisma.EmployeeInclude;

type EmployeeWithRelations = Prisma.EmployeeGetPayload<{ include: typeof employeeInclude }>;

@Injectable()
export class EmployeesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
  ) {}

  async list(query: EmployeeQueryDto, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, query.companyId, 'EMPLOYEE_VIEW');
    const where = this.listWhere(query);
    const orderBy = this.orderBy(query.sort);
    const [employees, total] = await Promise.all([
      this.prisma.employee.findMany({
        where,
        include: employeeInclude,
        orderBy,
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.employee.count({ where }),
    ]);

    return {
      data: employees.map((employee) => this.toListDto(employee)),
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      },
    };
  }

  async create(dto: CreateEmployeeDto, user: AuthenticatedUser) {
    await this.access.assertAccess(user.id, dto.companyId, 'EMPLOYEE_MANAGE');
    await this.validateCatalogScope(this.prisma, dto.companyId, dto);

    try {
      const employee = await this.prisma.$transaction(async (tx) => {
        const created = await tx.employee.create({
          data: {
            ...this.createData(dto),
            companyId: dto.companyId,
            registrationStatus: EmployeeRegistrationStatus.DRAFT,
            employmentStatus: EmploymentStatus.ACTIVE,
            createdBy: user.id,
          },
          include: employeeInclude,
        });
        await tx.auditLog.create({
          data: {
            companyId: dto.companyId,
            userId: user.id,
            entityType: 'Employee',
            entityId: created.id,
            action: 'EMPLOYEE_CREATED',
            afterData: {
              registrationStatus: created.registrationStatus,
              employmentStatus: created.employmentStatus,
              documentType: created.documentType,
              documentNumber: created.documentNumber,
            },
          },
        });
        return created;
      });
      return this.toDetailDto(employee);
    } catch (error: unknown) {
      this.handleUnique(error);
      throw error;
    }
  }

  async getById(employeeId: string, user: AuthenticatedUser) {
    const employee = await this.findAccessible(employeeId, user, 'EMPLOYEE_VIEW');
    return this.toDetailDto(employee);
  }

  async updateDraft(employeeId: string, dto: UpdateEmployeeDto, user: AuthenticatedUser) {
    const current = await this.findAccessible(employeeId, user, 'EMPLOYEE_MANAGE');
    if (current.registrationStatus === EmployeeRegistrationStatus.FINALIZED) {
      throw this.finalized();
    }
    this.assertVersion(current.rowVersion, dto.expectedVersion);
    await this.validateCatalogScope(this.prisma, current.companyId, dto);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const result = await tx.employee.updateMany({
          where: {
            id: employeeId,
            rowVersion: dto.expectedVersion,
            registrationStatus: EmployeeRegistrationStatus.DRAFT,
          },
          data: { ...this.updateData(dto), rowVersion: { increment: 1 } },
        });
        if (result.count !== 1) throw this.modified();
        const updated = await tx.employee.findUniqueOrThrow({
          where: { id: employeeId },
          include: employeeInclude,
        });
        await tx.auditLog.create({
          data: {
            companyId: current.companyId,
            userId: user.id,
            entityType: 'Employee',
            entityId: employeeId,
            action: 'EMPLOYEE_DRAFT_UPDATED',
            beforeData: { rowVersion: current.rowVersion },
            afterData: { rowVersion: updated.rowVersion },
            metadata: { changedFields: this.requestedFields(dto) },
          },
        });
        return this.toDetailDto(updated);
      });
    } catch (error: unknown) {
      this.handleUnique(error);
      throw error;
    }
  }

  async finalize(employeeId: string, dto: VersionDto, user: AuthenticatedUser) {
    const current = await this.findAccessible(employeeId, user, 'EMPLOYEE_MANAGE');
    this.assertVersion(current.rowVersion, dto.expectedVersion);
    if (current.registrationStatus !== EmployeeRegistrationStatus.DRAFT) {
      throw this.finalized();
    }

    const missingFields = this.missingFinalizationFields(current);
    if (missingFields.length) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'EMPLOYEE_INCOMPLETE',
        'No se puede finalizar el registro porque faltan datos obligatorios.',
        { missingFields },
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const finalizedAt = new Date();
      const result = await tx.employee.updateMany({
        where: {
          id: employeeId,
          rowVersion: dto.expectedVersion,
          registrationStatus: EmployeeRegistrationStatus.DRAFT,
        },
        data: {
          registrationStatus: EmployeeRegistrationStatus.FINALIZED,
          finalizedBy: user.id,
          finalizedAt,
          rowVersion: { increment: 1 },
        },
      });
      if (result.count !== 1) throw this.modified();
      const updated = await tx.employee.findUniqueOrThrow({
        where: { id: employeeId },
        include: employeeInclude,
      });
      await tx.auditLog.create({
        data: {
          companyId: current.companyId,
          userId: user.id,
          entityType: 'Employee',
          entityId: employeeId,
          action: 'EMPLOYEE_FINALIZED',
          beforeData: { registrationStatus: EmployeeRegistrationStatus.DRAFT },
          afterData: {
            registrationStatus: EmployeeRegistrationStatus.FINALIZED,
            finalizedAt: finalizedAt.toISOString(),
          },
        },
      });
      return this.toDetailDto(updated);
    });
  }

  async changeStatus(
    employeeId: string,
    dto: ChangeEmploymentStatusDto,
    user: AuthenticatedUser,
  ) {
    const current = await this.findAccessible(employeeId, user, 'EMPLOYEE_MANAGE');
    this.assertVersion(current.rowVersion, dto.expectedVersion);
    const reason = requiredText(dto.reason, 'motivo');
    if (current.employmentStatus === dto.status) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'EMPLOYEE_STATUS_UNCHANGED',
        'El empleado ya se encuentra en el estado laboral indicado.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const result = await tx.employee.updateMany({
        where: { id: employeeId, rowVersion: dto.expectedVersion },
        data: { employmentStatus: dto.status, rowVersion: { increment: 1 } },
      });
      if (result.count !== 1) throw this.modified();
      await tx.employeeStatusHistory.create({
        data: {
          employeeId,
          fromStatus: current.employmentStatus,
          toStatus: dto.status,
          reason,
          effectiveDate: dateOnly(dto.effectiveDate),
          changedBy: user.id,
        },
      });
      await tx.auditLog.create({
        data: {
          companyId: current.companyId,
          userId: user.id,
          entityType: 'Employee',
          entityId: employeeId,
          action: 'EMPLOYEE_EMPLOYMENT_STATUS_CHANGED',
          reason,
          beforeData: { employmentStatus: current.employmentStatus },
          afterData: {
            employmentStatus: dto.status,
            registrationStatus: current.registrationStatus,
            effectiveDate: dto.effectiveDate,
          },
        },
      });
      const updated = await tx.employee.findUniqueOrThrow({
        where: { id: employeeId },
        include: employeeInclude,
      });
      return this.toDetailDto(updated);
    });
  }

  async adminUpdateFinalized(
    employeeId: string,
    dto: AdminUpdateEmployeeDto,
    user: AuthenticatedUser,
  ) {
    await this.assertPlatformAdmin(user.id);
    const reason = requiredText(dto.reason, 'motivo');

    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const current = await tx.employee.findFirst({
            where: { id: employeeId, deletedAt: null },
            include: employeeInclude,
          });
          if (!current) throw this.notFound();
          await this.access.assertAccess(user.id, current.companyId, 'EMPLOYEE_MANAGE');
          if (current.registrationStatus !== EmployeeRegistrationStatus.FINALIZED) {
            throw new AppException(
              HttpStatus.UNPROCESSABLE_ENTITY,
              'EMPLOYEE_NOT_FINALIZED',
              'La edición administrativa solo aplica a registros finalizados.',
            );
          }
          this.assertVersion(current.rowVersion, dto.expectedVersion);
          await this.validateCatalogScope(tx, current.companyId, dto.changes);
          const requested = this.updateData(dto.changes);
          const changes = this.realChanges(current, requested);
          if (changes.length === 0) return this.toDetailDto(current);

          const changedData = Object.fromEntries(
            changes.map(({ fieldName }) => [fieldName, requested[fieldName as keyof typeof requested]]),
          ) as Prisma.EmployeeUncheckedUpdateManyInput;
          if ('documentNumber' in changedData && dto.changes.documentNumber) {
            changedData.documentNormalized = normalizeEmployeeDocument(dto.changes.documentNumber);
          }
          const result = await tx.employee.updateMany({
            where: { id: employeeId, rowVersion: dto.expectedVersion },
            data: { ...changedData, rowVersion: { increment: 1 } },
          });
          if (result.count !== 1) throw this.modified();

          const changeSet = await tx.employeeChangeSet.create({
            data: { employeeId, changedBy: user.id, reason },
          });
          await tx.employeeChangeField.createMany({
            data: changes.map((change) => ({
              changeSetId: changeSet.id,
              fieldName: change.fieldName,
              oldValue: { value: change.oldValue },
              newValue: { value: change.newValue },
              sensitive: false,
            })),
          });
          await tx.auditLog.create({
            data: {
              companyId: current.companyId,
              userId: user.id,
              entityType: 'Employee',
              entityId: employeeId,
              action: 'EMPLOYEE_FINALIZED_ADMIN_UPDATED',
              reason,
              beforeData: Object.fromEntries(changes.map((item) => [item.fieldName, item.oldValue])),
              afterData: Object.fromEntries(changes.map((item) => [item.fieldName, item.newValue])),
              metadata: { changeSetId: changeSet.id },
            },
          });
          const updated = await tx.employee.findUniqueOrThrow({
            where: { id: employeeId },
            include: employeeInclude,
          });
          return this.toDetailDto(updated);
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      this.handleUnique(error);
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw this.modified();
      }
      throw error;
    }
  }

  async history(employeeId: string, user: AuthenticatedUser) {
    const employee = await this.findAccessible(employeeId, user, 'TRACEABILITY_VIEW');
    const [changeSets, statusHistory] = await Promise.all([
      this.prisma.employeeChangeSet.findMany({
        where: { employeeId },
        orderBy: { createdAt: 'desc' },
        include: {
          actor: { select: { id: true, firstName: true, lastName: true } },
          fields: { orderBy: { createdAt: 'asc' } },
        },
      }),
      this.prisma.employeeStatusHistory.findMany({
        where: { employeeId },
        orderBy: { createdAt: 'desc' },
        include: { actor: { select: { id: true, firstName: true, lastName: true } } },
      }),
    ]);
    return {
      employeeId: employee.id,
      changes: changeSets,
      employmentStatuses: statusHistory,
    };
  }

  async findAccessible(
    employeeId: string,
    user: AuthenticatedUser,
    permission: string,
  ): Promise<EmployeeWithRelations> {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      include: employeeInclude,
    });
    if (!employee) throw this.notFound();
    await this.access.assertAccess(user.id, employee.companyId, permission);
    return employee;
  }

  private listWhere(query: EmployeeQueryDto): Prisma.EmployeeWhereInput {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const threshold = new Date(today);
    threshold.setUTCDate(threshold.getUTCDate() + 30);
    const documentFilter: Record<string, Prisma.EmployeeWhereInput> = {
      NO_DOCUMENTS: { documents: { none: { archivedAt: null } } },
      NO_EXPIRATION: {
        documents: {
          some: { archivedAt: null, expirationDate: null },
          none: { archivedAt: null, expirationDate: { not: null } },
        },
      },
      CURRENT: {
        documents: {
          some: { archivedAt: null, expirationDate: { gt: threshold } },
          none: { archivedAt: null, expirationDate: { lte: threshold } },
        },
      },
      EXPIRING: {
        documents: {
          some: { archivedAt: null, expirationDate: { gte: today, lte: threshold } },
          none: { archivedAt: null, expirationDate: { lt: today } },
        },
      },
      EXPIRED: {
        documents: { some: { archivedAt: null, expirationDate: { lt: today } } },
      },
    };
    const search = query.search?.trim();
    return {
      companyId: query.companyId,
      deletedAt: null,
      employmentStatus: query.status,
      registrationStatus: query.registrationStatus,
      positionId: query.positionId,
      workCenterId: query.workCenterId,
      ...(search
        ? {
            OR: [
              { documentNumber: { contains: search, mode: 'insensitive' } },
              { documentNormalized: { contains: normalizeEmployeeDocument(search) } },
              { firstNames: { contains: search, mode: 'insensitive' } },
              { lastNames: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.documentStatus ? documentFilter[query.documentStatus] : {}),
    };
  }

  private orderBy(sort: string): Prisma.EmployeeOrderByWithRelationInput[] {
    const whitelist: Record<string, Prisma.EmployeeOrderByWithRelationInput[]> = {
      name_asc: [{ lastNames: 'asc' }, { firstNames: 'asc' }],
      name_desc: [{ lastNames: 'desc' }, { firstNames: 'desc' }],
      document_asc: [{ documentType: 'asc' }, { documentNormalized: 'asc' }],
      created_desc: [{ createdAt: 'desc' }],
    };
    return whitelist[sort] ?? whitelist.name_asc;
  }

  private createData(dto: CreateEmployeeDto): Prisma.EmployeeUncheckedCreateInput {
    return {
      id: undefined,
      companyId: dto.companyId,
      documentType: requiredText(dto.documentType, 'tipo de documento').toUpperCase(),
      documentNumber: requiredText(dto.documentNumber, 'número de documento'),
      documentNormalized: normalizeEmployeeDocument(dto.documentNumber),
      firstNames: requiredText(dto.firstNames, 'nombres'),
      lastNames: requiredText(dto.lastNames, 'apellidos'),
      birthDate: dateOnly(dto.birthDate),
      gender: requiredText(dto.gender, 'género'),
      bloodType: optionalText(dto.bloodType),
      educationLevel: optionalText(dto.educationLevel),
      hireDate: dateOnly(dto.hireDate),
      terminationDate: dto.terminationDate ? dateOnly(dto.terminationDate) : null,
      contractType: requiredText(dto.contractType, 'tipo de contrato'),
      positionId: dto.positionId ?? null,
      occupation: requiredText(dto.occupation, 'ocupación'),
      profession: optionalText(dto.profession),
      workCenterId: dto.workCenterId,
      costCenterId: dto.costCenterId ?? null,
      salaryIbc: dto.salaryIbc ? new Prisma.Decimal(dto.salaryIbc) : null,
      jobRiskLevel: dto.jobRiskLevel ?? null,
      eps: requiredText(dto.eps, 'EPS'),
      arl: requiredText(dto.arl, 'ARL'),
      pensionFund: requiredText(dto.pensionFund, 'fondo de pensiones'),
      compensationFund: optionalText(dto.compensationFund),
      phone: optionalText(dto.phone),
      email: optionalText(dto.email)?.toLowerCase() ?? null,
      address: optionalText(dto.address),
      department: optionalText(dto.department),
      city: optionalText(dto.city),
      emergencyContactName: optionalText(dto.emergencyContactName),
      emergencyContactPhone: optionalText(dto.emergencyContactPhone),
      emergencyRelationship: optionalText(dto.emergencyRelationship),
      createdBy: '',
    };
  }

  private updateData(dto: EmployeeChangesDto): Prisma.EmployeeUncheckedUpdateManyInput {
    return {
      documentType: dto.documentType?.trim().toUpperCase(),
      documentNumber: dto.documentNumber?.trim(),
      documentNormalized:
        dto.documentNumber === undefined
          ? undefined
          : normalizeEmployeeDocument(dto.documentNumber),
      firstNames: dto.firstNames?.trim(),
      lastNames: dto.lastNames?.trim(),
      birthDate: dto.birthDate ? dateOnly(dto.birthDate) : undefined,
      gender: dto.gender?.trim(),
      bloodType: dto.bloodType === undefined ? undefined : optionalText(dto.bloodType),
      educationLevel:
        dto.educationLevel === undefined ? undefined : optionalText(dto.educationLevel),
      hireDate: dto.hireDate ? dateOnly(dto.hireDate) : undefined,
      terminationDate: dto.terminationDate ? dateOnly(dto.terminationDate) : undefined,
      contractType: dto.contractType?.trim(),
      positionId: dto.positionId,
      occupation: dto.occupation?.trim(),
      profession: dto.profession === undefined ? undefined : optionalText(dto.profession),
      workCenterId: dto.workCenterId,
      costCenterId: dto.costCenterId,
      salaryIbc: dto.salaryIbc === undefined ? undefined : new Prisma.Decimal(dto.salaryIbc),
      jobRiskLevel: dto.jobRiskLevel,
      eps: dto.eps?.trim(),
      arl: dto.arl?.trim(),
      pensionFund: dto.pensionFund?.trim(),
      compensationFund:
        dto.compensationFund === undefined ? undefined : optionalText(dto.compensationFund),
      phone: dto.phone === undefined ? undefined : optionalText(dto.phone),
      email:
        dto.email === undefined ? undefined : optionalText(dto.email)?.toLowerCase() ?? null,
      address: dto.address === undefined ? undefined : optionalText(dto.address),
      department: dto.department === undefined ? undefined : optionalText(dto.department),
      city: dto.city === undefined ? undefined : optionalText(dto.city),
      emergencyContactName:
        dto.emergencyContactName === undefined
          ? undefined
          : optionalText(dto.emergencyContactName),
      emergencyContactPhone:
        dto.emergencyContactPhone === undefined
          ? undefined
          : optionalText(dto.emergencyContactPhone),
      emergencyRelationship:
        dto.emergencyRelationship === undefined
          ? undefined
          : optionalText(dto.emergencyRelationship),
    };
  }

  private async validateCatalogScope(
    client: Prisma.TransactionClient | PrismaService,
    companyId: string,
    dto: Partial<CreateEmployeeDto>,
  ): Promise<void> {
    const checks: Promise<unknown>[] = [];
    if (dto.workCenterId) {
      checks.push(
        client.companyWorkCenter.findFirst({
          where: { id: dto.workCenterId, companyId, active: true, deletedAt: null },
          select: { id: true },
        }),
      );
    }
    if (dto.positionId) {
      checks.push(
        client.companyPosition.findFirst({
          where: { id: dto.positionId, companyId, active: true, deletedAt: null },
          select: { id: true },
        }),
      );
    }
    if (dto.costCenterId) {
      checks.push(
        client.companyCostCenter.findFirst({
          where: { id: dto.costCenterId, companyId, active: true, deletedAt: null },
          select: { id: true },
        }),
      );
    }
    const results = await Promise.all(checks);
    if (results.some((result) => !result)) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_EMPLOYEE_CATALOG',
        'El cargo, centro de trabajo o centro de costo no pertenece a la empresa.',
      );
    }
  }

  private missingFinalizationFields(employee: EmployeeWithRelations): string[] {
    const fields: Array<[string, unknown]> = [
      ['documentType', employee.documentType],
      ['documentNumber', employee.documentNumber],
      ['firstNames', employee.firstNames],
      ['lastNames', employee.lastNames],
      ['birthDate', employee.birthDate],
      ['gender', employee.gender],
      ['hireDate', employee.hireDate],
      ['contractType', employee.contractType],
      ['positionId', employee.positionId],
      ['occupation', employee.occupation],
      ['workCenterId', employee.workCenterId],
      ['eps', employee.eps],
      ['arl', employee.arl],
      ['pensionFund', employee.pensionFund],
      ['department', employee.department],
      ['city', employee.city],
    ];
    return fields
      .filter(([, value]) => value === null || value === undefined || value === '')
      .map(([field]) => field);
  }

  private realChanges(
    current: EmployeeWithRelations,
    requested: Prisma.EmployeeUncheckedUpdateManyInput,
  ) {
    const derived = new Set(['documentNormalized']);
    const currentRecord = current as unknown as Record<string, unknown>;
    const requestedRecord = requested as Record<string, unknown>;
    return Object.entries(requestedRecord)
      .filter(([fieldName, value]) => value !== undefined && !derived.has(fieldName))
      .map(([fieldName, newValue]) => ({
        fieldName,
        oldValue: this.scalar(currentRecord[fieldName]),
        newValue: this.scalar(newValue),
      }))
      .filter(({ oldValue, newValue }) => oldValue !== newValue);
  }

  private scalar(value: unknown): string | number | boolean | null {
    if (value === null || value === undefined) return null;
    if (value instanceof Date) return value.toISOString();
    if (Prisma.Decimal.isDecimal(value)) return value.toString();
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return value;
    }
    return JSON.stringify(value) ?? '';
  }

  private requestedFields(dto: EmployeeChangesDto): string[] {
    return Object.entries(dto)
      .filter(([key, value]) => key !== 'expectedVersion' && value !== undefined)
      .map(([key]) => key);
  }

  private toListDto(employee: EmployeeWithRelations) {
    return {
      id: employee.id,
      companyId: employee.companyId,
      documentType: employee.documentType,
      documentNumber: employee.documentNumber,
      firstNames: employee.firstNames,
      lastNames: employee.lastNames,
      position: employee.position,
      workCenter: employee.workCenter,
      documentCount: employee.documents.length,
      documentStatus: aggregateDocumentStatus(employee.documents),
      employmentStatus: employee.employmentStatus,
      registrationStatus: employee.registrationStatus,
      rowVersion: employee.rowVersion,
      updatedAt: employee.updatedAt,
    };
  }

  private toDetailDto(employee: EmployeeWithRelations) {
    return {
      ...this.toListDto(employee),
      birthDate: employee.birthDate,
      age: calculateAge(employee.birthDate),
      gender: employee.gender,
      bloodType: employee.bloodType,
      educationLevel: employee.educationLevel,
      hireDate: employee.hireDate,
      terminationDate: employee.terminationDate,
      contractType: employee.contractType,
      occupation: employee.occupation,
      profession: employee.profession,
      costCenter: employee.costCenter,
      salaryIbc: employee.salaryIbc?.toString() ?? null,
      jobRiskLevel: employee.jobRiskLevel,
      eps: employee.eps,
      arl: employee.arl,
      pensionFund: employee.pensionFund,
      compensationFund: employee.compensationFund,
      phone: employee.phone,
      email: employee.email,
      address: employee.address,
      department: employee.department,
      city: employee.city,
      emergencyContactName: employee.emergencyContactName,
      emergencyContactPhone: employee.emergencyContactPhone,
      emergencyRelationship: employee.emergencyRelationship,
      finalizedBy: employee.finalizer,
      finalizedAt: employee.finalizedAt,
      createdBy: employee.creator,
      createdAt: employee.createdAt,
    };
  }

  private async assertPlatformAdmin(userId: string): Promise<void> {
    const assignment = await this.prisma.userRoleAssignment.findFirst({
      where: {
        userId,
        companyId: null,
        active: true,
        revokedAt: null,
        role: {
          code: 'PLATFORM_ADMIN',
          active: true,
          permissions: { some: { permission: { code: 'PLATFORM_USER_ADMIN' } } },
        },
      },
      select: { id: true },
    });
    if (!assignment) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'INSUFFICIENT_PERMISSIONS',
        'No tienes permisos para realizar esta edición administrativa.',
      );
    }
  }

  private assertVersion(current: number, expected: number): void {
    if (current !== expected) throw this.modified();
  }

  private handleUnique(error: unknown): void {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw new AppException(
        HttpStatus.CONFLICT,
        'EMPLOYEE_ALREADY_EXISTS',
        'Ya existe un empleado con este tipo y número de documento en la empresa.',
      );
    }
  }

  private finalized(): AppException {
    return new AppException(
      HttpStatus.FORBIDDEN,
      'EMPLOYEE_FINALIZED',
      'El registro del empleado está finalizado y no puede ser modificado.',
    );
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
