import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { ApplicabilityMode, Prisma } from '@prisma/client';

const EXPECTED_NORM_CODE = 'RES_0312_2019';
const EXPECTED_VERSION_CODE = 'V1_INITIAL';

export const OFFICIAL_CATALOG_PATH = resolve(
  __dirname,
  'data',
  'resolution-0312-2019.catalog.json',
);

interface CatalogProfileItem {
  code: string;
  mode: ApplicabilityMode;
  visibleInUi: boolean;
  weightOverride?: string | null;
  criterionOverride?: string | null;
  verificationOverride?: string | null;
  sortOrder: number;
}

interface CatalogItem {
  numeral: string;
  title: string;
  criterion?: string | null;
  verificationMode?: string | null;
  baseWeight: string;
  sortOrder: number;
  mandatory: boolean;
  active: boolean;
  sectionCode: string;
  phvaCode: string;
  profiles: CatalogProfileItem[];
}

interface CatalogSection {
  code: string;
  name: string;
  phvaCode: string;
  parentCode?: string | null;
  sectionType?: string | null;
  sortOrder: number;
  active: boolean;
}

interface OfficialCatalog {
  normCode: string;
  versionCode: string;
  source: string;
  sections: CatalogSection[];
  items: CatalogItem[];
}

interface LoadCatalogOptions {
  tx: Prisma.TransactionClient;
  normVersionId: string;
  cyclesByCode: ReadonlyMap<string, string>;
  profilesByCode: ReadonlyMap<string, string>;
}

export interface CatalogLoadResult {
  loaded: boolean;
  source: string | null;
  sectionCount: number;
  itemCount: number;
  profileItemCount: number;
}

function parseCatalog(raw: unknown): OfficialCatalog {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error('El catálogo normativo debe ser un objeto JSON.');
  }

  const candidate = raw as Partial<OfficialCatalog>;

  if (
    candidate.normCode !== EXPECTED_NORM_CODE ||
    candidate.versionCode !== EXPECTED_VERSION_CODE
  ) {
    throw new Error(
      `El catálogo debe identificar ${EXPECTED_NORM_CODE}/${EXPECTED_VERSION_CODE}.`,
    );
  }

  if (
    typeof candidate.source !== 'string' ||
    candidate.source.trim().length === 0 ||
    !Array.isArray(candidate.sections) ||
    !Array.isArray(candidate.items)
  ) {
    throw new Error('El catálogo requiere source, sections e items válidos.');
  }

  return candidate as OfficialCatalog;
}

export async function loadOfficialNormCatalog(
  options: LoadCatalogOptions,
): Promise<CatalogLoadResult> {
  if (!existsSync(OFFICIAL_CATALOG_PATH)) {
    return {
      loaded: false,
      source: null,
      sectionCount: 0,
      itemCount: 0,
      profileItemCount: 0,
    };
  }

  const catalog = parseCatalog(
    JSON.parse(readFileSync(OFFICIAL_CATALOG_PATH, 'utf8')) as unknown,
  );
  const sectionsByCode = new Map<string, string>();

  for (const section of catalog.sections) {
    const phvaCycleId = options.cyclesByCode.get(section.phvaCode);
    const parentId = section.parentCode
      ? sectionsByCode.get(section.parentCode)
      : null;

    if (!phvaCycleId) {
      throw new Error(`Ciclo PHVA desconocido: ${section.phvaCode}.`);
    }

    if (section.parentCode && !parentId) {
      throw new Error(
        `La sección padre ${section.parentCode} debe aparecer antes que ${section.code}.`,
      );
    }

    const savedSection = await options.tx.normSection.upsert({
      where: {
        normVersionId_code: {
          normVersionId: options.normVersionId,
          code: section.code,
        },
      },
      update: {
        name: section.name,
        phvaCycleId,
        parentId,
        sectionType: section.sectionType ?? null,
        sortOrder: section.sortOrder,
        active: section.active,
      },
      create: {
        normVersionId: options.normVersionId,
        phvaCycleId,
        parentId,
        code: section.code,
        name: section.name,
        sectionType: section.sectionType ?? null,
        sortOrder: section.sortOrder,
        active: section.active,
      },
    });

    sectionsByCode.set(section.code, savedSection.id);
  }

  let profileItemCount = 0;

  for (const item of catalog.items) {
    const phvaCycleId = options.cyclesByCode.get(item.phvaCode);
    const sectionId = sectionsByCode.get(item.sectionCode);

    if (!phvaCycleId || !sectionId) {
      throw new Error(
        `El ítem ${item.numeral} referencia PHVA o sección inexistente.`,
      );
    }

    const savedItem = await options.tx.normItem.upsert({
      where: {
        normVersionId_numeral: {
          normVersionId: options.normVersionId,
          numeral: item.numeral,
        },
      },
      update: {
        phvaCycleId,
        sectionId,
        title: item.title,
        criterion: item.criterion ?? null,
        verificationMode: item.verificationMode ?? null,
        baseWeight: item.baseWeight,
        sortOrder: item.sortOrder,
        mandatory: item.mandatory,
        active: item.active,
      },
      create: {
        normVersionId: options.normVersionId,
        phvaCycleId,
        sectionId,
        numeral: item.numeral,
        title: item.title,
        criterion: item.criterion ?? null,
        verificationMode: item.verificationMode ?? null,
        baseWeight: item.baseWeight,
        sortOrder: item.sortOrder,
        mandatory: item.mandatory,
        active: item.active,
      },
    });

    for (const profileItem of item.profiles) {
      const profileId = options.profilesByCode.get(profileItem.code);

      if (!profileId) {
        throw new Error(
          `El ítem ${item.numeral} referencia el perfil desconocido ${profileItem.code}.`,
        );
      }

      await options.tx.applicabilityProfileItem.upsert({
        where: {
          profileId_normItemId: {
            profileId,
            normItemId: savedItem.id,
          },
        },
        update: {
          mode: profileItem.mode,
          visibleInUi: profileItem.visibleInUi,
          weightOverride: profileItem.weightOverride ?? null,
          criterionOverride: profileItem.criterionOverride ?? null,
          verificationOverride: profileItem.verificationOverride ?? null,
          sortOrder: profileItem.sortOrder,
        },
        create: {
          profileId,
          normItemId: savedItem.id,
          mode: profileItem.mode,
          visibleInUi: profileItem.visibleInUi,
          weightOverride: profileItem.weightOverride ?? null,
          criterionOverride: profileItem.criterionOverride ?? null,
          verificationOverride: profileItem.verificationOverride ?? null,
          sortOrder: profileItem.sortOrder,
        },
      });
      profileItemCount += 1;
    }
  }

  return {
    loaded: true,
    source: catalog.source,
    sectionCount: catalog.sections.length,
    itemCount: catalog.items.length,
    profileItemCount,
  };
}

