import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CompanyAccessService {
  constructor(private readonly prisma: PrismaService) {}

  async assertAccess(
    userId: string,
    companyId: string,
    requiredPermission = 'COMPANY_VIEW',
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const globalAssignment = await client.userRoleAssignment.findFirst({
      where: {
        userId,
        companyId: null,
        active: true,
        revokedAt: null,
        role: {
          active: true,
          permissions: {
            some: { permission: { code: requiredPermission } },
          },
        },
      },
      select: { id: true },
    });

    const company = await client.company.findFirst({
      where: {
        id: companyId,
        active: true,
        deletedAt: null,
        ...(globalAssignment
          ? {}
          : {
              roleAssignments: {
                some: {
                  userId,
                  active: true,
                  revokedAt: null,
                  role: {
                    active: true,
                    permissions: {
                      some: { permission: { code: requiredPermission } },
                    },
                  },
                },
              },
            }),
      },
      select: { id: true, legalName: true, documentNumber: true },
    });

    if (!company) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'COMPANY_NOT_FOUND',
        'La empresa solicitada no existe o no está disponible.',
      );
    }

    return company;
  }
}
