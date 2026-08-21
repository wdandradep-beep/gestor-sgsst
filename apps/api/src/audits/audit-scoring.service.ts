import { Injectable } from '@nestjs/common';
import { AnswerStatus, ApplicabilityMode, Prisma, ReviewStatus } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

const PHVA_CODES = ['P', 'H', 'V', 'A'] as const;

@Injectable()
export class AuditScoringService {
  constructor(private readonly prisma: PrismaService) {}

  async calculate(
    auditId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const items = await client.auditItem.findMany({
      where: { auditId, visibleInUi: true },
      include: {
        responses: {
          orderBy: { version: 'desc' },
          take: 1,
          include: { reviews: { orderBy: { reviewedAt: 'desc' }, take: 1 } },
        },
      },
      orderBy: { sortOrder: 'asc' },
    });

    const totals = {
      totalItems: items.length,
      pendingItems: 0,
      complies: 0,
      nonComplies: 0,
      notApplicable: 0,
      reviewed: 0,
      approved: 0,
      returned: 0,
      pendingReview: 0,
      automaticNotApplicable: 0,
    };
    const cycleWeights = new Map<string, { earned: Prisma.Decimal; applicable: Prisma.Decimal }>();
    for (const code of PHVA_CODES) {
      cycleWeights.set(code, {
        earned: new Prisma.Decimal(0),
        applicable: new Prisma.Decimal(0),
      });
    }
    let earnedWeight = new Prisma.Decimal(0);
    let applicableWeight = new Prisma.Decimal(0);

    for (const item of items) {
      const answer = item.currentAnswer;
      if (answer === AnswerStatus.PENDING) totals.pendingItems += 1;
      if (answer === AnswerStatus.COMPLIES) totals.complies += 1;
      if (answer === AnswerStatus.NON_COMPLIES) totals.nonComplies += 1;
      if (answer === AnswerStatus.NOT_APPLICABLE) totals.notApplicable += 1;
      if (item.applicabilityMode === ApplicabilityMode.AUTO_NOT_APPLICABLE) {
        totals.automaticNotApplicable += 1;
      }

      const response = item.responses[0];
      const review = response?.reviews[0];
      if (review) totals.reviewed += 1;
      if (review?.status === ReviewStatus.APPROVED) totals.approved += 1;
      if (review?.status === ReviewStatus.RETURNED) totals.returned += 1;
      if (
        answer !== AnswerStatus.PENDING &&
        item.applicabilityMode !== ApplicabilityMode.AUTO_NOT_APPLICABLE &&
        (!review || review.status === ReviewStatus.PENDING)
      ) {
        totals.pendingReview += 1;
      }

      const automaticallyExcluded =
        item.applicabilityMode === ApplicabilityMode.AUTO_NOT_APPLICABLE ||
        answer === AnswerStatus.NOT_APPLICABLE;
      if (!automaticallyExcluded) {
        applicableWeight = applicableWeight.plus(item.weightSnapshot);
        const cycle = cycleWeights.get(item.phvaCodeSnapshot);
        if (cycle) cycle.applicable = cycle.applicable.plus(item.weightSnapshot);
      }
      if (answer === AnswerStatus.COMPLIES) {
        earnedWeight = earnedWeight.plus(item.weightSnapshot);
        const cycle = cycleWeights.get(item.phvaCodeSnapshot);
        if (cycle) cycle.earned = cycle.earned.plus(item.weightSnapshot);
      }
    }

    const technicalScore = this.percentage(earnedWeight, applicableWeight);
    const cycleScores = Object.fromEntries(
      PHVA_CODES.map((code) => {
        const cycle = cycleWeights.get(code)!;
        return [code, this.percentage(cycle.earned, cycle.applicable)];
      }),
    ) as Record<(typeof PHVA_CODES)[number], Prisma.Decimal>;
    const answered = totals.totalItems - totals.pendingItems;
    const progressPercent =
      totals.totalItems === 0
        ? new Prisma.Decimal(0)
        : new Prisma.Decimal(answered)
            .div(totals.totalItems)
            .times(100)
            .toDecimalPlaces(2);

    return {
      ...totals,
      progressPercent: progressPercent.toString(),
      scorePercent: totals.pendingItems === 0 ? technicalScore.toString() : null,
      technicalScorePercent: technicalScore.toString(),
      earnedWeight: earnedWeight.toString(),
      applicableWeight: applicableWeight.toString(),
      cycleScores: {
        P: cycleScores.P.toString(),
        H: cycleScores.H.toString(),
        V: cycleScores.V.toString(),
        A: cycleScores.A.toString(),
      },
    };
  }

  async persist(
    auditId: string,
    client: Prisma.TransactionClient | PrismaService,
    incrementVersion = true,
  ) {
    const summary = await this.calculate(auditId, client);
    await client.audit.update({
      where: { id: auditId },
      data: {
        scoreTotal: summary.technicalScorePercent,
        scorePlanear: summary.cycleScores.P,
        scoreHacer: summary.cycleScores.H,
        scoreVerificar: summary.cycleScores.V,
        scoreActuar: summary.cycleScores.A,
        ...(incrementVersion ? { rowVersion: { increment: 1 } } : {}),
      },
    });
    return summary;
  }

  private percentage(earned: Prisma.Decimal, applicable: Prisma.Decimal) {
    if (applicable.isZero()) return new Prisma.Decimal(0);
    return earned.div(applicable).times(100).toDecimalPlaces(2);
  }
}
