import { HttpStatus, Injectable } from '@nestjs/common';
import { UserStatus } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthenticatedUser } from './types/authenticated-user';

@Injectable()
export class AuthContextService {
  constructor(private readonly prisma: PrismaService) {}

  async load(userId: string, sessionId: string): Promise<AuthenticatedUser> {
    const session = await this.prisma.userSession.findFirst({
      where: {
        id: sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!session) {
      throw this.unauthorized();
    }

    const user = await this.prisma.user.findFirst({
      where: {
        id: userId,
        status: UserStatus.ACTIVE,
        deletedAt: null,
      },
      include: {
        profile: true,
        roleAssignments: {
          where: { active: true, revokedAt: null },
          include: {
            company: {
              select: { id: true, legalName: true, documentNumber: true },
            },
            role: {
              include: {
                permissions: { include: { permission: true } },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw this.unauthorized();
    }

    const permissions = new Set<string>();
    const companies = new Map<
      string,
      { id: string; legalName: string; documentNumber: string }
    >();
    let hasGlobalCompanyView = false;

    for (const assignment of user.roleAssignments) {
      for (const rolePermission of assignment.role.permissions) {
        permissions.add(rolePermission.permission.code);
        if (
          assignment.companyId === null &&
          rolePermission.permission.code === 'COMPANY_VIEW'
        ) {
          hasGlobalCompanyView = true;
        }
      }

      if (assignment.company) {
        companies.set(assignment.company.id, assignment.company);
      }
    }

    if (hasGlobalCompanyView) {
      const globalCompanies = await this.prisma.company.findMany({
        where: { active: true, deletedAt: null },
        select: { id: true, legalName: true, documentNumber: true },
        orderBy: { legalName: 'asc' },
      });
      for (const company of globalCompanies) {
        companies.set(company.id, company);
      }
    }

    return {
      id: user.id,
      sessionId,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      status: user.status,
      registrationIntent: user.registrationIntent,
      profile: user.profile
        ? {
            phone: user.profile.phone,
            profession: user.profile.profession,
            jobTitle: user.profile.jobTitle,
            professionalId: user.profile.professionalId,
          }
        : null,
      roles: user.roleAssignments.map((assignment) => ({
        code: assignment.role.code,
        name: assignment.role.name,
        companyId: assignment.companyId,
      })),
      authorizedCompanies: [...companies.values()],
      permissions: [...permissions].sort(),
    };
  }

  private unauthorized(): AppException {
    return new AppException(
      HttpStatus.UNAUTHORIZED,
      'INVALID_SESSION',
      'La sesión no es válida o ya expiró.',
    );
  }
}
