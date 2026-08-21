import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class AuditScopeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companyAccess: CompanyAccessService,
  ) {}

  async assertView(auditId: string, user: AuthenticatedUser) {
    const audit = await this.audit(auditId);
    const [global, companyManager, assignedAuditor] = await Promise.all([
      this.hasGlobalPermission(user.id, 'AUDIT_VIEW'),
      this.hasCompanyPermission(user.id, audit.companyId, 'AUDIT_MANAGE'),
      this.isAssignedAuditor(user.id, audit.id, audit.companyId),
    ]);
    if (!global && !companyManager && !assignedAuditor) throw this.notFound();
    return { audit, global, companyManager, assignedAuditor };
  }

  async assertManager(
    auditId: string,
    user: AuthenticatedUser,
    permission: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const audit = await client.audit.findFirst({
      where: { id: auditId, deletedAt: null },
    });
    if (!audit) throw this.notFound();
    await this.companyAccess.assertAccess(user.id, audit.companyId, permission, client);
    return audit;
  }

  async assertCompanyManager(
    companyId: string,
    user: AuthenticatedUser,
    permission: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    return this.companyAccess.assertAccess(user.id, companyId, permission, client);
  }

  async assertAssignedAuditor(auditId: string, companyId: string, userId: string) {
    if (!(await this.isAssignedAuditor(userId, auditId, companyId))) {
      throw this.notFound();
    }
  }

  async listWhere(user: AuthenticatedUser): Promise<Prisma.AuditWhereInput> {
    if (await this.hasGlobalPermission(user.id, 'AUDIT_VIEW')) return {};

    const [managedAssignments, auditAssignments] = await Promise.all([
      this.prisma.userRoleAssignment.findMany({
        where: {
          userId: user.id,
          companyId: { not: null },
          active: true,
          revokedAt: null,
          role: {
            active: true,
            permissions: { some: { permission: { code: 'AUDIT_MANAGE' } } },
          },
        },
        select: { companyId: true },
      }),
      this.prisma.auditAssignment.findMany({
        where: {
          userId: user.id,
          active: true,
          revokedAt: null,
          user: {
            status: 'ACTIVE',
            deletedAt: null,
            roleAssignments: {
              some: {
                active: true,
                revokedAt: null,
                role: {
                  active: true,
                  code: 'AUDITOR',
                  permissions: { some: { permission: { code: 'AUDIT_VIEW' } } },
                },
              },
            },
          },
        },
        select: { auditId: true },
      }),
    ]);

    const companyIds = managedAssignments
      .map(({ companyId }) => companyId)
      .filter((companyId): companyId is string => Boolean(companyId));
    const auditIds = auditAssignments.map(({ auditId }) => auditId);
    if (companyIds.length === 0 && auditIds.length === 0) return { id: { in: [] } };
    return { OR: [{ companyId: { in: companyIds } }, { id: { in: auditIds } }] };
  }

  async hasGlobalPermission(userId: string, permission: string) {
    return Boolean(
      await this.prisma.userRoleAssignment.findFirst({
        where: {
          userId,
          companyId: null,
          active: true,
          revokedAt: null,
          role: {
            active: true,
            permissions: { some: { permission: { code: permission } } },
          },
        },
        select: { id: true },
      }),
    );
  }

  async hasCompanyPermission(userId: string, companyId: string, permission: string) {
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

  async isAssignedAuditor(userId: string, auditId: string, companyId: string) {
    return Boolean(
      await this.prisma.auditAssignment.findFirst({
        where: {
          auditId,
          userId,
          active: true,
          revokedAt: null,
          audit: { companyId, deletedAt: null },
          user: {
            status: 'ACTIVE',
            deletedAt: null,
            roleAssignments: {
              some: {
                companyId,
                active: true,
                revokedAt: null,
                role: {
                  code: 'AUDITOR',
                  active: true,
                  permissions: { some: { permission: { code: 'AUDIT_EVALUATE' } } },
                },
              },
            },
          },
        },
        select: { id: true },
      }),
    );
  }

  notFound() {
    return new AppException(
      HttpStatus.NOT_FOUND,
      'AUDIT_NOT_FOUND',
      'No se encontró la auditoría solicitada.',
    );
  }

  private async audit(auditId: string) {
    const audit = await this.prisma.audit.findFirst({
      where: { id: auditId, deletedAt: null },
    });
    if (!audit) throw this.notFound();
    return audit;
  }
}

