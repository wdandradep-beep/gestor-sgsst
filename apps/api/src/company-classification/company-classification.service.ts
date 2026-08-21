import { HttpStatus, Injectable } from '@nestjs/common';
import { NormVersionStatus, Prisma } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CompanyClassificationService {
  constructor(private readonly prisma: PrismaService) {}

  async classify(
    workerCount: number,
    riskClass: number,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    if (!Number.isInteger(workerCount) || workerCount <= 0) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_WORKER_COUNT',
        'La cantidad de trabajadores debe ser mayor que cero.',
      );
    }

    if (!Number.isInteger(riskClass) || riskClass < 1 || riskClass > 5) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'INVALID_RISK_CLASS',
        'La clase de riesgo debe estar entre I y V.',
      );
    }

    const rule = await client.applicabilityRule.findFirst({
      where: {
        active: true,
        minWorkers: { lte: workerCount },
        OR: [{ maxWorkers: null }, { maxWorkers: { gte: workerCount } }],
        minRisk: { lte: riskClass },
        maxRisk: { gte: riskClass },
        profile: {
          active: true,
          normVersion: {
            status: NormVersionStatus.ACTIVE,
            norm: { active: true, deletedAt: null },
          },
        },
      },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      include: {
        profile: {
          select: {
            id: true,
            code: true,
            name: true,
            description: true,
            normVersionId: true,
          },
        },
      },
    });

    if (!rule) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'APPLICABILITY_RULE_NOT_FOUND',
        'No existe una regla normativa aplicable para la clasificación indicada.',
      );
    }

    return {
      profile: rule.profile,
      rule: {
        id: rule.id,
        minWorkers: rule.minWorkers,
        maxWorkers: rule.maxWorkers,
        minRisk: rule.minRisk,
        maxRisk: rule.maxRisk,
        priority: rule.priority,
      },
    };
  }
}
