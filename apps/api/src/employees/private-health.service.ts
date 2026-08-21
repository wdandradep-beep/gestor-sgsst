import { HttpStatus, Injectable } from '@nestjs/common';
import { EmployeeRegistrationStatus, HealthConditionStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { HealthEncryptionService } from '../encryption/health-encryption.service';
import { PrismaService } from '../prisma/prisma.service';
import { PROTECTED_VALUE } from './employee.constants';
import type { UpdatePrivateHealthDto } from './dto/private-health.dto';
import { optionalText, requiredText } from './employee.utils';

@Injectable()
export class PrivateHealthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly access: CompanyAccessService,
    private readonly encryption: HealthEncryptionService,
  ) {}

  async get(employeeId: string, user: AuthenticatedUser) {
    const employee = await this.employee(employeeId);
    await this.access.assertAccess(user.id, employee.companyId, 'SENSITIVE_INFORMATION_VIEW');
    const health = await this.prisma.employeePrivateHealth.findUnique({
      where: { employeeId },
    });
    if (!health) {
      return {
        employeeId,
        conditionReportStatus: HealthConditionStatus.PREFER_NOT_TO_SAY,
        conditionDetail: null,
        rowVersion: null,
      };
    }

    const conditionDetail =
      health.conditionReportStatus === HealthConditionStatus.YES &&
      health.conditionCiphertext &&
      health.conditionNonce &&
      health.encryptionKeyVersion
        ? this.encryption.decrypt(
            health.conditionCiphertext,
            health.conditionNonce,
            health.encryptionKeyVersion,
          )
        : null;

    return {
      employeeId,
      conditionReportStatus: health.conditionReportStatus,
      conditionDetail,
      rowVersion: health.rowVersion,
      updatedAt: health.updatedAt,
    };
  }

  async update(employeeId: string, dto: UpdatePrivateHealthDto, user: AuthenticatedUser) {
    const employee = await this.employee(employeeId);
    await this.access.assertAccess(user.id, employee.companyId, 'SENSITIVE_INFORMATION_VIEW');
    await this.access.assertAccess(user.id, employee.companyId, 'EMPLOYEE_MANAGE');
    const isAdmin = await this.isPlatformAdmin(user.id);
    const reason = optionalText(dto.reason);

    if (employee.registrationStatus === EmployeeRegistrationStatus.FINALIZED) {
      if (!isAdmin) {
        throw new AppException(
          HttpStatus.FORBIDDEN,
          'EMPLOYEE_FINALIZED',
          'El registro del empleado está finalizado y no puede ser modificado.',
        );
      }
      if (!reason) {
        throw new AppException(
          HttpStatus.BAD_REQUEST,
          'CHANGE_REASON_REQUIRED',
          'Debes indicar el motivo de la modificación administrativa.',
        );
      }
    }

    const detail = optionalText(dto.conditionDetail);
    if (dto.conditionReportStatus === HealthConditionStatus.YES && !detail) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'HEALTH_DETAIL_REQUIRED',
        'Describe la condición reportada para guardar la información protegida.',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.employeePrivateHealth.findUnique({ where: { employeeId } });
      if (current && current.rowVersion !== dto.expectedVersion) {
        throw this.modified();
      }
      if (!current && dto.expectedVersion !== undefined) {
        throw this.modified();
      }

      const encrypted =
        dto.conditionReportStatus === HealthConditionStatus.YES && detail
          ? this.encryption.encrypt(detail)
          : null;
      const saved = current
        ? await tx.employeePrivateHealth.update({
            where: { employeeId },
            data: {
              conditionReportStatus: dto.conditionReportStatus,
              conditionCiphertext: encrypted?.ciphertext ?? null,
              conditionNonce: encrypted?.nonce ?? null,
              encryptionKeyVersion: encrypted?.keyVersion ?? null,
              rowVersion: { increment: 1 },
            },
          })
        : await tx.employeePrivateHealth.create({
            data: {
              employeeId,
              conditionReportStatus: dto.conditionReportStatus,
              conditionCiphertext: encrypted?.ciphertext ?? null,
              conditionNonce: encrypted?.nonce ?? null,
              encryptionKeyVersion: encrypted?.keyVersion ?? null,
            },
          });

      if (employee.registrationStatus === EmployeeRegistrationStatus.FINALIZED) {
        const statusChanged = current?.conditionReportStatus !== dto.conditionReportStatus;
        const protectedDetailChanged = Boolean(detail) || Boolean(current?.conditionCiphertext);
        const sensitiveChanges = [
            ...(statusChanged
              ? [
                  {
                    fieldName: 'conditionReportStatus',
                    oldValue: { value: current?.conditionReportStatus ?? null },
                    newValue: { value: dto.conditionReportStatus },
                    sensitive: true,
                  },
                ]
              : []),
            ...(protectedDetailChanged
              ? [
                  {
                    fieldName: 'conditionDetail',
                    oldValue: { value: PROTECTED_VALUE },
                    newValue: { value: PROTECTED_VALUE },
                    sensitive: true,
                  },
                ]
              : []),
          ];
        if (sensitiveChanges.length) {
          const changeSet = await tx.employeeChangeSet.create({
            data: {
              employeeId,
              changedBy: user.id,
              reason: requiredText(reason ?? '', 'motivo'),
            },
          });
          await tx.employeeChangeField.createMany({
            data: sensitiveChanges.map((change) => ({ ...change, changeSetId: changeSet.id })),
          });
        }
      }

      await tx.auditLog.create({
        data: {
          companyId: employee.companyId,
          userId: user.id,
          entityType: 'EmployeePrivateHealth',
          entityId: saved.id,
          action: 'EMPLOYEE_PRIVATE_HEALTH_UPDATED',
          reason,
          beforeData: {
            conditionReportStatus: current?.conditionReportStatus ?? null,
            conditionDetail: PROTECTED_VALUE,
          },
          afterData: {
            conditionReportStatus: saved.conditionReportStatus,
            conditionDetail: PROTECTED_VALUE,
          },
        },
      });

      return {
        employeeId,
        conditionReportStatus: saved.conditionReportStatus,
        conditionDetail: detail,
        rowVersion: saved.rowVersion,
        updatedAt: saved.updatedAt,
      };
    });
  }

  private async employee(employeeId: string) {
    const employee = await this.prisma.employee.findFirst({
      where: { id: employeeId, deletedAt: null },
      select: { id: true, companyId: true, registrationStatus: true },
    });
    if (!employee) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'EMPLOYEE_NOT_FOUND',
        'El empleado solicitado no existe o no está disponible.',
      );
    }
    return employee;
  }

  private async isPlatformAdmin(userId: string): Promise<boolean> {
    return Boolean(
      await this.prisma.userRoleAssignment.findFirst({
        where: {
          userId,
          companyId: null,
          active: true,
          revokedAt: null,
          role: { code: 'PLATFORM_ADMIN', active: true },
        },
        select: { id: true },
      }),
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
