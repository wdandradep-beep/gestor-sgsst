import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

export interface NormativeIntegrityIssue {
  code: string;
  message: string;
  entityId?: string;
}

@Injectable()
export class NormativeIntegrityService {
  constructor(private readonly prisma: PrismaService) {}

  async validateVersion(
    normVersionId: string,
    client: Prisma.TransactionClient | PrismaService = this.prisma,
  ) {
    const version = await client.normVersion.findUnique({
      where: { id: normVersionId },
      include: {
        phvaCycles: true,
        sections: true,
        items: true,
        applicabilityProfiles: {
          where: { active: true },
          include: { items: { include: { normItem: true } } },
        },
      },
    });
    const issues: NormativeIntegrityIssue[] = [];

    if (!version) {
      return {
        valid: false,
        issues: [
          {
            code: 'NORM_VERSION_NOT_FOUND',
            message: 'No se encontró la versión normativa solicitada.',
            entityId: normVersionId,
          },
        ],
      };
    }

    if (version.phvaCycles.length === 0) {
      issues.push({
        code: 'VERSION_WITHOUT_CYCLES',
        message: 'La versión normativa no contiene ciclos PHVA.',
        entityId: version.id,
      });
    }

    const cycles = new Map(version.phvaCycles.map((cycle) => [cycle.id, cycle]));
    const sections = new Map(version.sections.map((section) => [section.id, section]));
    const sectionOrders = new Set<string>();
    for (const section of version.sections) {
      if (!cycles.has(section.phvaCycleId)) {
        issues.push({
          code: 'SECTION_CYCLE_MISMATCH',
          message: 'La sección referencia un ciclo de otra versión o inexistente.',
          entityId: section.id,
        });
      }
      const orderKey = `${section.phvaCycleId}:${section.parentId ?? 'root'}:${section.sortOrder}`;
      if (sectionOrders.has(orderKey)) {
        issues.push({
          code: 'DUPLICATE_SECTION_ORDER',
          message: 'Hay secciones con un orden conflictivo dentro del mismo ciclo.',
          entityId: section.id,
        });
      }
      sectionOrders.add(orderKey);
      if (section.parentId) {
        const parent = sections.get(section.parentId);
        if (!parent || parent.normVersionId !== version.id || parent.phvaCycleId !== section.phvaCycleId) {
          issues.push({
            code: 'SECTION_PARENT_MISMATCH',
            message: 'La sección tiene una relación jerárquica inconsistente.',
            entityId: section.id,
          });
        }
      }
    }

    const itemOrders = new Set<string>();
    for (const item of version.items) {
      const section = sections.get(item.sectionId);
      if (!cycles.has(item.phvaCycleId)) {
        issues.push({
          code: 'ITEM_WITHOUT_CYCLE',
          message: 'El ítem no tiene un ciclo válido para su versión.',
          entityId: item.id,
        });
      }
      if (!section) {
        issues.push({
          code: 'ITEM_WITHOUT_SECTION',
          message: 'El ítem no tiene una sección válida para su versión.',
          entityId: item.id,
        });
      } else if (section.phvaCycleId !== item.phvaCycleId) {
        issues.push({
          code: 'ITEM_SECTION_CYCLE_MISMATCH',
          message: 'El ítem, la sección y el ciclo no son coherentes.',
          entityId: item.id,
        });
      }
      if (item.baseWeight.lessThan(0)) {
        issues.push({
          code: 'INVALID_ITEM_WEIGHT',
          message: 'El ítem contiene un peso negativo.',
          entityId: item.id,
        });
      }
      const orderKey = `${item.sectionId}:${item.sortOrder}`;
      if (itemOrders.has(orderKey)) {
        issues.push({
          code: 'DUPLICATE_ITEM_ORDER',
          message: 'Hay ítems con un orden conflictivo dentro de la misma sección.',
          entityId: item.id,
        });
      }
      itemOrders.add(orderKey);
    }

    const profileCodes = new Set(version.applicabilityProfiles.map((profile) => profile.code));
    for (const requiredCode of ['BASIC_7', 'INTERMEDIATE_21', 'FULL']) {
      if (!profileCodes.has(requiredCode)) {
        issues.push({
          code: 'MISSING_APPLICABILITY_PROFILE',
          message: `No existe el perfil de aplicabilidad ${requiredCode}.`,
        });
      }
    }

    for (const profile of version.applicabilityProfiles) {
      if (profile.items.length === 0) {
        issues.push({
          code: 'PROFILE_WITHOUT_ITEMS',
          message: 'El perfil de aplicabilidad no contiene ítems.',
          entityId: profile.id,
        });
      }
      const profileItemIds = new Set<string>();
      for (const profileItem of profile.items) {
        if (profileItemIds.has(profileItem.normItemId)) {
          issues.push({
            code: 'DUPLICATE_PROFILE_ITEM',
            message: 'El perfil contiene el mismo ítem más de una vez.',
            entityId: profileItem.id,
          });
        }
        profileItemIds.add(profileItem.normItemId);
        if (profileItem.normItem.normVersionId !== version.id) {
          issues.push({
            code: 'PROFILE_ITEM_VERSION_MISMATCH',
            message: 'El perfil referencia un ítem de otra versión normativa.',
            entityId: profileItem.id,
          });
        }
        if (profileItem.weightOverride?.lessThan(0)) {
          issues.push({
            code: 'INVALID_PROFILE_ITEM_WEIGHT',
            message: 'El perfil contiene un peso negativo.',
            entityId: profileItem.id,
          });
        }
      }
    }

    return { valid: issues.length === 0, issues };
  }

  sumWeights(weights: Prisma.Decimal[]) {
    return weights.reduce((total, weight) => total.plus(weight), new Prisma.Decimal(0));
  }
}
