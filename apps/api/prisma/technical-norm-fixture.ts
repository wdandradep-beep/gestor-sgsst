import { createHash } from 'node:crypto';

import { ApplicabilityMode, NormVersionStatus, Prisma } from '@prisma/client';

const TECHNICAL_NORM_CODE = 'DEMO_TECHNICAL_SGSST';
const TECHNICAL_VERSION_CODE = 'DEMO_V1';

function stableUuid(key: string): string {
  const bytes = createHash('sha256')
    .update(`gestor-sgsst-technical-norm:${key}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = bytes.toString('hex');
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

export async function seedTechnicalNormFixture(tx: Prisma.TransactionClient) {
  const norm = await tx.norm.upsert({
    where: { code: TECHNICAL_NORM_CODE },
    update: {
      name: 'Catálogo técnico demostrativo SG-SST — NO OFICIAL',
      description:
        'Fixture técnico para validar el motor normativo. No contiene numerales, criterios, modos de verificación ni pesos oficiales.',
      active: true,
      deletedAt: null,
    },
    create: {
      code: TECHNICAL_NORM_CODE,
      name: 'Catálogo técnico demostrativo SG-SST — NO OFICIAL',
      description:
        'Fixture técnico para validar el motor normativo. No contiene numerales, criterios, modos de verificación ni pesos oficiales.',
      active: true,
    },
  });

  const version = await tx.normVersion.upsert({
    where: { normId_versionCode: { normId: norm.id, versionCode: TECHNICAL_VERSION_CODE } },
    update: {
      name: 'Versión técnica DEMO V1 — contenido no regulatorio',
      status: NormVersionStatus.ACTIVE,
      validFrom: null,
      validUntil: null,
    },
    create: {
      normId: norm.id,
      versionCode: TECHNICAL_VERSION_CODE,
      name: 'Versión técnica DEMO V1 — contenido no regulatorio',
      status: NormVersionStatus.ACTIVE,
    },
  });

  const cycleSeeds = [
    ['P', 'Planear', 1, '25.00'],
    ['H', 'Hacer', 2, '60.00'],
    ['V', 'Verificar', 3, '5.00'],
    ['A', 'Actuar', 4, '10.00'],
  ] as const;
  const cycles = new Map<string, string>();
  for (const [code, name, sortOrder, referenceWeight] of cycleSeeds) {
    const cycle = await tx.phvaCycle.upsert({
      where: { normVersionId_code: { normVersionId: version.id, code } },
      update: { name, sortOrder, referenceWeight },
      create: { normVersionId: version.id, code, name, sortOrder, referenceWeight },
    });
    cycles.set(code, cycle.id);
  }

  const sectionSeeds = [
    ['DEMO-P', 'Sección técnica de Planear — NO OFICIAL', 'P', 1],
    ['DEMO-H', 'Sección técnica de Hacer — NO OFICIAL', 'H', 1],
    ['DEMO-V', 'Sección técnica de Verificar — NO OFICIAL', 'V', 1],
    ['DEMO-A', 'Sección técnica de Actuar — NO OFICIAL', 'A', 1],
  ] as const;
  const sections = new Map<string, string>();
  for (const [code, name, phvaCode, sortOrder] of sectionSeeds) {
    const phvaCycleId = cycles.get(phvaCode);
    if (!phvaCycleId) throw new Error(`Ciclo técnico no encontrado: ${phvaCode}.`);
    const section = await tx.normSection.upsert({
      where: { normVersionId_code: { normVersionId: version.id, code } },
      update: { name, phvaCycleId, sortOrder, active: true, sectionType: 'TECHNICAL_DEMO' },
      create: {
        normVersionId: version.id,
        phvaCycleId,
        code,
        name,
        sectionType: 'TECHNICAL_DEMO',
        sortOrder,
        active: true,
      },
    });
    sections.set(code, section.id);
  }

  const itemSeeds = [
    ['DEMO-P-001', 'Ítem técnico Planear 1 — NO OFICIAL', 'P', 'DEMO-P', '0.10', 1],
    ['DEMO-P-002', 'Ítem técnico Planear 2 — NO OFICIAL', 'P', 'DEMO-P', '0.20', 2],
    ['DEMO-H-001', 'Ítem técnico Hacer 1 — NO OFICIAL', 'H', 'DEMO-H', '0.30', 1],
    ['DEMO-H-002', 'Ítem técnico Hacer 2 — NO OFICIAL', 'H', 'DEMO-H', '0.40', 2],
    ['DEMO-V-001', 'Ítem técnico Verificar 1 — NO OFICIAL', 'V', 'DEMO-V', '0.50', 1],
    ['DEMO-V-002', 'Ítem técnico Verificar 2 — NO OFICIAL', 'V', 'DEMO-V', '0.60', 2],
    ['DEMO-A-001', 'Ítem técnico Actuar 1 — NO OFICIAL', 'A', 'DEMO-A', '0.70', 1],
    ['DEMO-A-002', 'Ítem técnico Actuar 2 — NO OFICIAL', 'A', 'DEMO-A', '0.80', 2],
  ] as const;
  const items = new Map<string, string>();
  for (const [numeral, title, phvaCode, sectionCode, baseWeight, sortOrder] of itemSeeds) {
    const phvaCycleId = cycles.get(phvaCode);
    const sectionId = sections.get(sectionCode);
    if (!phvaCycleId || !sectionId) throw new Error(`Relación técnica incompleta: ${numeral}.`);
    const item = await tx.normItem.upsert({
      where: { normVersionId_numeral: { normVersionId: version.id, numeral } },
      update: {
        phvaCycleId,
        sectionId,
        title,
        criterion: null,
        verificationMode: null,
        baseWeight,
        sortOrder,
        mandatory: true,
        active: true,
      },
      create: {
        normVersionId: version.id,
        phvaCycleId,
        sectionId,
        numeral,
        title,
        criterion: null,
        verificationMode: null,
        baseWeight,
        sortOrder,
        mandatory: true,
        active: true,
      },
    });
    items.set(numeral, item.id);
  }

  const profileSeeds = [
    ['BASIC_7', 'Perfil básico técnico — DEMO', 'Fixture técnico; cantidad determinada por relaciones persistidas.'],
    ['INTERMEDIATE_21', 'Perfil intermedio técnico — DEMO', 'Fixture técnico; cantidad determinada por relaciones persistidas.'],
    ['FULL', 'Perfil completo técnico — DEMO', 'Todos los ítems configurados para esta versión técnica.'],
  ] as const;
  const profiles = new Map<string, string>();
  for (const [code, name, description] of profileSeeds) {
    const profile = await tx.applicabilityProfile.upsert({
      where: { normVersionId_code: { normVersionId: version.id, code } },
      update: { name, description, active: true },
      create: { normVersionId: version.id, code, name, description, active: true },
    });
    profiles.set(code, profile.id);
  }

  const profileNumerals: Record<string, readonly string[]> = {
    BASIC_7: ['DEMO-P-001', 'DEMO-H-001'],
    INTERMEDIATE_21: ['DEMO-P-001', 'DEMO-P-002', 'DEMO-H-001', 'DEMO-V-001'],
    FULL: itemSeeds.map(([numeral]) => numeral),
  };
  let profileItemCount = 0;
  for (const [profileCode, numerals] of Object.entries(profileNumerals)) {
    const profileId = profiles.get(profileCode);
    if (!profileId) throw new Error(`Perfil técnico no encontrado: ${profileCode}.`);
    const desiredIds = numerals.map((numeral) => {
      const itemId = items.get(numeral);
      if (!itemId) throw new Error(`Ítem técnico no encontrado: ${numeral}.`);
      return itemId;
    });
    await tx.applicabilityProfileItem.deleteMany({
      where: { profileId, normItemId: { notIn: desiredIds } },
    });
    for (const [index, normItemId] of desiredIds.entries()) {
      await tx.applicabilityProfileItem.upsert({
        where: { profileId_normItemId: { profileId, normItemId } },
        update: {
          mode: ApplicabilityMode.MANUAL_EVALUATION,
          visibleInUi: true,
          weightOverride: null,
          criterionOverride: null,
          verificationOverride: null,
          sortOrder: index + 1,
        },
        create: {
          profileId,
          normItemId,
          mode: ApplicabilityMode.MANUAL_EVALUATION,
          visibleInUi: true,
          sortOrder: index + 1,
        },
      });
      profileItemCount += 1;
    }
  }

  const ruleSeeds = [
    ['basic-1-10-risk-1-3', 'BASIC_7', 1, 10, 1, 3, 10],
    ['intermediate-11-50-risk-1-3', 'INTERMEDIATE_21', 11, 50, 1, 3, 20],
    ['full-1-50-risk-4-5', 'FULL', 1, 50, 4, 5, 30],
    ['full-51-plus-risk-1-5', 'FULL', 51, null, 1, 5, 40],
  ] as const;
  const ruleIds: string[] = [];
  for (const [key, profileCode, minWorkers, maxWorkers, minRisk, maxRisk, priority] of ruleSeeds) {
    const profileId = profiles.get(profileCode);
    if (!profileId) throw new Error(`Perfil técnico no encontrado: ${profileCode}.`);
    const id = stableUuid(`rule:${key}`);
    await tx.applicabilityRule.upsert({
      where: { id },
      update: { profileId, minWorkers, maxWorkers, minRisk, maxRisk, priority, active: true },
      create: { id, profileId, minWorkers, maxWorkers, minRisk, maxRisk, priority, active: true },
    });
    ruleIds.push(id);
  }

  return {
    normId: norm.id,
    normVersionId: version.id,
    profileIds: [...profiles.values()],
    ruleIds,
    counts: {
      cycles: cycles.size,
      sections: sections.size,
      items: items.size,
      profileItems: profileItemCount,
    },
  };
}
