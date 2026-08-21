import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RegistrationIntent, UserStatus } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { AdminActionDto } from './dto/admin-action.dto';
import type { CreateAssignmentDto } from './dto/create-assignment.dto';

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list() {
    const users = await this.prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        profile: true,
        roleAssignments: {
          include: {
            role: { select: { code: true, name: true } },
            company: { select: { id: true, legalName: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });

    return users.map((user) => this.toSafeUser(user));
  }

  async getById(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        roleAssignments: {
          include: {
            role: { select: { code: true, name: true } },
            company: { select: { id: true, legalName: true } },
          },
          orderBy: { assignedAt: 'desc' },
        },
      },
    });

    if (!user) {
      throw this.userNotFound();
    }

    return this.toSafeUser(user);
  }

  async assignAuditor(userId: string, dto: CreateAssignmentDto, actorId: string) {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const [user, company, role] = await Promise.all([
            tx.user.findFirst({ where: { id: userId, deletedAt: null } }),
            tx.company.findFirst({
              where: { id: dto.companyId, active: true, deletedAt: null },
            }),
            tx.role.findFirst({ where: { code: dto.roleCode, active: true } }),
          ]);

          if (!user) {
            throw this.userNotFound();
          }
          if (!company) {
            throw new AppException(
              HttpStatus.NOT_FOUND,
              'COMPANY_NOT_FOUND',
              'La empresa seleccionada no existe o no está disponible.',
            );
          }
          if (!role) {
            throw new AppException(
              HttpStatus.UNPROCESSABLE_ENTITY,
              'AUDITOR_ROLE_NOT_AVAILABLE',
              'El rol de auditor no está disponible.',
            );
          }

          const duplicate = await tx.userRoleAssignment.findFirst({
            where: {
              userId,
              roleId: role.id,
              companyId: company.id,
              active: true,
              revokedAt: null,
            },
          });

          if (duplicate) {
            throw new AppException(
              HttpStatus.CONFLICT,
              'ACTIVE_ASSIGNMENT_EXISTS',
              'El auditor ya tiene una autorización activa para esta empresa.',
            );
          }

          const assignment = await tx.userRoleAssignment.create({
            data: {
              userId,
              roleId: role.id,
              companyId: company.id,
              assignedBy: actorId,
              active: true,
            },
            include: {
              role: { select: { code: true, name: true } },
              company: { select: { id: true, legalName: true } },
            },
          });
          const shouldActivate =
            user.status === UserStatus.PENDING &&
            user.registrationIntent === RegistrationIntent.AUDITOR;

          if (shouldActivate) {
            await tx.user.update({
              where: { id: userId },
              data: { status: UserStatus.ACTIVE },
            });
          }

          await tx.auditLog.create({
            data: {
              companyId: company.id,
              userId: actorId,
              entityType: 'UserRoleAssignment',
              entityId: assignment.id,
              action: 'AUDITOR_ASSIGNMENT_CREATED',
              reason: dto.reason,
              afterData: {
                targetUserId: userId,
                roleCode: role.code,
                companyId: company.id,
                activatedUser: shouldActivate,
              },
            },
          });

          return {
            assignment,
            userStatus: shouldActivate ? UserStatus.ACTIVE : user.status,
          };
        },
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2034') {
        throw new AppException(
          HttpStatus.CONFLICT,
          'ASSIGNMENT_CONFLICT',
          'La asignación cambió durante la solicitud. Intenta nuevamente.',
        );
      }
      throw error;
    }
  }

  async revokeAssignment(
    userId: string,
    assignmentId: string,
    actorId: string,
    dto: AdminActionDto,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.userRoleAssignment.findFirst({
        where: { id: assignmentId, userId, active: true, revokedAt: null },
      });

      if (!assignment) {
        throw new AppException(
          HttpStatus.NOT_FOUND,
          'ASSIGNMENT_NOT_FOUND',
          'La asignación activa no existe o ya fue revocada.',
        );
      }

      const revokedAt = new Date();
      const updated = await tx.userRoleAssignment.update({
        where: { id: assignment.id },
        data: { active: false, revokedAt },
      });

      await tx.auditLog.create({
        data: {
          companyId: assignment.companyId,
          userId: actorId,
          entityType: 'UserRoleAssignment',
          entityId: assignment.id,
          action: 'USER_ASSIGNMENT_REVOKED',
          reason: dto.reason ?? 'Revocación administrativa de acceso.',
          beforeData: { active: true, revokedAt: null },
          afterData: { active: false, revokedAt: revokedAt.toISOString(), targetUserId: userId },
        },
      });

      return updated;
    });
  }

  async suspend(userId: string, actorId: string, dto: AdminActionDto) {
    this.ensureNotSelf(userId, actorId, 'suspender');

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({ where: { id: userId, deletedAt: null } });
      if (!target) {
        throw this.userNotFound();
      }

      await this.ensureNotLastPlatformAdmin(tx, userId);
      const revokedAt = new Date();
      const [user, revokedSessions] = await Promise.all([
        tx.user.update({
          where: { id: userId },
          data: { status: UserStatus.SUSPENDED },
          select: { id: true, status: true, deletedAt: true },
        }),
        tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt },
        }),
      ]);

      await tx.auditLog.create({
        data: {
          userId: actorId,
          entityType: 'User',
          entityId: userId,
          action: 'USER_SUSPENDED',
          reason: dto.reason ?? 'Suspensión administrativa.',
          beforeData: { status: target.status },
          afterData: { status: UserStatus.SUSPENDED, revokedSessions: revokedSessions.count },
        },
      });

      return { ...user, revokedSessions: revokedSessions.count };
    });
  }

  async reactivate(userId: string, actorId: string, dto: AdminActionDto) {
    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({ where: { id: userId, deletedAt: null } });

      if (!target) {
        throw this.userNotFound();
      }

      if (target.registrationIntent === RegistrationIntent.AUDITOR) {
        const activeAuditorAssignment = await tx.userRoleAssignment.findFirst({
          where: {
            userId,
            active: true,
            revokedAt: null,
            companyId: { not: null },
            role: { code: 'AUDITOR', active: true },
          },
        });

        if (!activeAuditorAssignment) {
          throw new AppException(
            HttpStatus.UNPROCESSABLE_ENTITY,
            'AUDITOR_ASSIGNMENT_REQUIRED',
            'El auditor necesita una empresa autorizada antes de activarse.',
          );
        }
      }

      const user = await tx.user.update({
        where: { id: userId },
        data: { status: UserStatus.ACTIVE },
        select: { id: true, status: true, deletedAt: true },
      });

      await tx.auditLog.create({
        data: {
          userId: actorId,
          entityType: 'User',
          entityId: userId,
          action: 'USER_REACTIVATED',
          reason: dto.reason ?? 'Reactivación administrativa.',
          beforeData: { status: target.status },
          afterData: { status: UserStatus.ACTIVE },
        },
      });

      return user;
    });
  }

  async removeAccess(userId: string, actorId: string, dto: AdminActionDto) {
    this.ensureNotSelf(userId, actorId, 'eliminar el acceso de');

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findFirst({ where: { id: userId, deletedAt: null } });
      if (!target) {
        throw this.userNotFound();
      }

      await this.ensureNotLastPlatformAdmin(tx, userId);
      const deletedAt = new Date();
      const [user, revokedSessions, revokedAssignments] = await Promise.all([
        tx.user.update({
          where: { id: userId },
          data: { status: UserStatus.SUSPENDED, deletedAt },
          select: { id: true, status: true, deletedAt: true },
        }),
        tx.userSession.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: deletedAt },
        }),
        tx.userRoleAssignment.updateMany({
          where: { userId, active: true, revokedAt: null },
          data: { active: false, revokedAt: deletedAt },
        }),
      ]);

      await tx.auditLog.create({
        data: {
          userId: actorId,
          entityType: 'User',
          entityId: userId,
          action: 'USER_ACCESS_REMOVED',
          reason: dto.reason ?? 'Eliminación lógica de acceso.',
          beforeData: { status: target.status, deletedAt: target.deletedAt },
          afterData: {
            status: UserStatus.SUSPENDED,
            deletedAt: deletedAt.toISOString(),
            revokedSessions: revokedSessions.count,
            revokedAssignments: revokedAssignments.count,
          },
        },
      });

      return {
        ...user,
        revokedSessions: revokedSessions.count,
        revokedAssignments: revokedAssignments.count,
      };
    });
  }

  private ensureNotSelf(targetId: string, actorId: string, action: string): void {
    if (targetId === actorId) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'SELF_ADMIN_ACTION_NOT_ALLOWED',
        `No puedes ${action} tu propia cuenta por este flujo.`,
      );
    }
  }

  private async ensureNotLastPlatformAdmin(
    tx: Prisma.TransactionClient,
    userId: string,
  ): Promise<void> {
    const targetAssignment = await tx.userRoleAssignment.findFirst({
      where: {
        userId,
        active: true,
        revokedAt: null,
        role: { code: 'PLATFORM_ADMIN', active: true },
      },
    });

    if (!targetAssignment) {
      return;
    }

    const activeAdministrators = await tx.user.count({
      where: {
        status: UserStatus.ACTIVE,
        deletedAt: null,
        roleAssignments: {
          some: {
            active: true,
            revokedAt: null,
            role: { code: 'PLATFORM_ADMIN', active: true },
          },
        },
      },
    });

    if (activeAdministrators <= 1) {
      throw new AppException(
        HttpStatus.CONFLICT,
        'LAST_PLATFORM_ADMIN',
        'No se puede suspender o eliminar al último administrador activo.',
      );
    }
  }

  private userNotFound(): AppException {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'USER_NOT_FOUND',
      'El usuario solicitado no existe.',
    );
  }

  private toSafeUser(user: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    registrationIntent: RegistrationIntent | null;
    status: UserStatus;
    lastLoginAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
    deletedAt: Date | null;
    profile: {
      phone: string | null;
      profession: string | null;
      jobTitle: string | null;
      professionalId: string | null;
    } | null;
    roleAssignments: Array<{
      id: string;
      companyId: string | null;
      assignedAt: Date;
      active: boolean;
      revokedAt: Date | null;
      role: { code: string; name: string };
      company: { id: string; legalName: string } | null;
    }>;
  }) {
    return {
      id: user.id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      registrationIntent: user.registrationIntent,
      status: user.status,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
      deletedAt: user.deletedAt,
      profile: user.profile,
      assignments: user.roleAssignments.map((assignment) => ({
        id: assignment.id,
        companyId: assignment.companyId,
        assignedAt: assignment.assignedAt,
        active: assignment.active,
        revokedAt: assignment.revokedAt,
        role: assignment.role,
        company: assignment.company,
      })),
    };
  }
}
