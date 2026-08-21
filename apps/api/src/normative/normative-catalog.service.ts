import { HttpStatus, Injectable } from '@nestjs/common';
import { ApplicabilityMode, NormVersionStatus, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import { CompanyAccessService } from '../authorization/company-access.service';
import { AppException } from '../common/errors/app.exception';
import { CompanyClassificationService } from '../company-classification/company-classification.service';
import { PrismaService } from '../prisma/prisma.service';
import type {
  CompanyNormativeCatalogDto,
  NormCatalogDto,
  NormSummaryDto,
  NormVersionDto,
  NormativeCatalogType,
} from './dto/normative-catalog.dto';
import { NormativeIntegrityService } from './normative-integrity.service';

interface ResolveCatalogInput {
  normVersionId: string;
  applicabilityProfileCode?: string;
}

@Injectable()
export class NormativeCatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly companyAccess: CompanyAccessService,
    private readonly classification: CompanyClassificationService,
    private readonly integrity: NormativeIntegrityService,
  ) {}

  async listNorms(): Promise<NormSummaryDto[]> {
    const norms = await this.prisma.norm.findMany({
      where: { active: true, deletedAt: null },
      orderBy: [{ name: 'asc' }, { code: 'asc' }],
      select: { id: true, code: true, name: true, description: true, active: true },
    });
    return norms;
  }

  async getNorm(normId: string): Promise<NormSummaryDto> {
    const norm = await this.prisma.norm.findFirst({
      where: { id: normId, active: true, deletedAt: null },
      select: { id: true, code: true, name: true, description: true, active: true },
    });
    if (!norm) this.throwNormNotFound();
    return norm;
  }

  async listVersions(normId: string): Promise<NormVersionDto[]> {
    await this.getNorm(normId);
    const versions = await this.prisma.normVersion.findMany({
      where: { normId },
      orderBy: [{ createdAt: 'desc' }, { versionCode: 'asc' }],
    });
    return versions.map((version) => this.mapVersion(version));
  }

  async getVersion(normId: string, versionId: string): Promise<NormVersionDto> {
    await this.getNorm(normId);
    const version = await this.prisma.normVersion.findFirst({ where: { id: versionId, normId } });
    if (!version) this.throwVersionNotFound();
    return this.mapVersion(version);
  }

  async getActiveVersion(normId: string): Promise<NormVersionDto> {
    await this.getNorm(normId);
    const version = await this.prisma.normVersion.findFirst({
      where: { normId, status: NormVersionStatus.ACTIVE },
      orderBy: [{ validFrom: 'desc' }, { createdAt: 'desc' }],
    });
    if (!version) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'ACTIVE_NORM_VERSION_NOT_FOUND',
        'No existe una versión normativa activa configurada.',
      );
    }
    return this.mapVersion(version);
  }

  async resolveCatalog({
    normVersionId,
    applicabilityProfileCode,
  }: ResolveCatalogInput,
  client: Prisma.TransactionClient | PrismaService = this.prisma,
  ): Promise<NormCatalogDto> {
    const version = await client.normVersion.findUnique({
      where: { id: normVersionId },
      include: {
        norm: true,
        phvaCycles: { orderBy: { sortOrder: 'asc' } },
        sections: {
          where: { active: true },
          orderBy: [{ sortOrder: 'asc' }, { code: 'asc' }],
        },
        items: {
          where: { active: true },
          orderBy: [{ sortOrder: 'asc' }, { numeral: 'asc' }],
        },
      },
    });
    if (!version || !version.norm.active || version.norm.deletedAt) this.throwVersionNotFound();

    const profile = applicabilityProfileCode
      ? await client.applicabilityProfile.findFirst({
          where: {
            normVersionId,
            code: applicabilityProfileCode,
            active: true,
          },
          include: {
            items: {
              where: { visibleInUi: true, mode: { not: ApplicabilityMode.EXCLUDED } },
              orderBy: { sortOrder: 'asc' },
            },
          },
        })
      : null;

    if (applicabilityProfileCode && !profile) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'APPLICABILITY_PROFILE_NOT_FOUND',
        'No se encontró el perfil de aplicabilidad.',
      );
    }

    const profileItems = new Map(
      profile?.items.map((profileItem) => [profileItem.normItemId, profileItem]) ?? [],
    );
    const selectedItems = applicabilityProfileCode
      ? version.items.filter((item) => profileItems.has(item.id))
      : version.items;
    const itemsBySection = new Map<string, typeof selectedItems>();
    for (const item of selectedItems) {
      const sectionItems = itemsBySection.get(item.sectionId) ?? [];
      sectionItems.push(item);
      itemsBySection.set(item.sectionId, sectionItems);
    }

    const cycles = version.phvaCycles.map((cycle) => {
      const cycleSections = version.sections
        .filter((section) => section.phvaCycleId === cycle.id)
        .map((section) => {
          const sectionItems = itemsBySection.get(section.id) ?? [];
          if (sectionItems.length === 0) return null;
          return {
            id: section.id,
            code: section.code,
            name: section.name,
            sectionType: section.sectionType,
            sortOrder: section.sortOrder,
            items: sectionItems.map((item) => {
              const profileItem = profileItems.get(item.id);
              const weight = profileItem?.weightOverride ?? item.baseWeight;
              return {
                id: item.id,
                numeral: item.numeral,
                title: item.title,
                criterion: profileItem?.criterionOverride ?? item.criterion,
                verificationMode:
                  profileItem?.verificationOverride ?? item.verificationMode,
                weight: weight.toString(),
                sortOrder: profileItem?.sortOrder ?? item.sortOrder,
                mandatory: item.mandatory,
                active: item.active,
                applicabilityMode: profileItem?.mode ?? null,
              };
            }),
          };
        })
        .filter((section): section is NonNullable<typeof section> => section !== null);
      const cycleWeights = cycleSections.flatMap((section) =>
        section.items.map((item) => new Prisma.Decimal(item.weight)),
      );
      return {
        id: cycle.id,
        code: cycle.code,
        name: cycle.name,
        sortOrder: cycle.sortOrder,
        referenceWeight: cycle.referenceWeight.toString(),
        totalItems: cycleSections.reduce((total, section) => total + section.items.length, 0),
        totalWeight: this.integrity.sumWeights(cycleWeights).toString(),
        sections: cycleSections,
      };
    });

    const totalWeight = this.integrity.sumWeights(
      cycles.flatMap((cycle) =>
        cycle.sections.flatMap((section) =>
          section.items.map((item) => new Prisma.Decimal(item.weight)),
        ),
      ),
    );

    return {
      catalogType: this.getCatalogType(version.norm.code, selectedItems.length),
      norm: {
        id: version.norm.id,
        code: version.norm.code,
        name: version.norm.name,
        description: version.norm.description,
        active: version.norm.active,
      },
      version: this.mapVersion(version),
      profile: profile
        ? {
            id: profile.id,
            code: profile.code,
            name: profile.name,
            description: profile.description,
          }
        : null,
      summary: { totalItems: selectedItems.length, totalWeight: totalWeight.toString() },
      cycles,
    };
  }

  async resolveForCompany(
    companyId: string,
    user: AuthenticatedUser,
  ): Promise<CompanyNormativeCatalogDto> {
    await this.companyAccess.assertAccess(user.id, companyId, 'COMPANY_VIEW');
    const company = await this.prisma.company.findFirst({
      where: { id: companyId, active: true, deletedAt: null },
      select: { declaredWorkerCount: true, riskClass: true },
    });
    if (!company) {
      throw new AppException(
        HttpStatus.NOT_FOUND,
        'COMPANY_NOT_FOUND',
        'La empresa solicitada no existe o no está disponible.',
      );
    }

    const classification = await this.classification.classify(
      company.declaredWorkerCount,
      company.riskClass,
    );
    const integrity = await this.integrity.validateVersion(classification.profile.normVersionId);
    if (!integrity.valid) {
      throw new AppException(
        HttpStatus.UNPROCESSABLE_ENTITY,
        'NORMATIVE_CATALOG_INCONSISTENT',
        'El catálogo normativo presenta inconsistencias.',
        { issues: integrity.issues },
      );
    }
    const catalog = await this.resolveCatalog({
      normVersionId: classification.profile.normVersionId,
      applicabilityProfileCode: classification.profile.code,
    });
    return {
      companyClassification: {
        workerCount: company.declaredWorkerCount,
        riskClass: company.riskClass,
        profileCode: classification.profile.code,
      },
      catalog,
    };
  }

  private getCatalogType(normCode: string, itemCount: number): NormativeCatalogType {
    if (normCode.startsWith('DEMO_')) return 'TECHNICAL_DEMO';
    return itemCount > 0 ? 'OFFICIAL' : 'OFFICIAL_SOURCE_PENDING';
  }

  private mapVersion(version: {
    id: string;
    normId: string;
    versionCode: string;
    name: string;
    validFrom: Date | null;
    validUntil: Date | null;
    status: NormVersionStatus;
  }): NormVersionDto {
    return {
      id: version.id,
      normId: version.normId,
      versionCode: version.versionCode,
      name: version.name,
      validFrom: version.validFrom?.toISOString().slice(0, 10) ?? null,
      validUntil: version.validUntil?.toISOString().slice(0, 10) ?? null,
      status: version.status,
    };
  }

  private throwNormNotFound(): never {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'NORM_NOT_FOUND',
      'No se encontró la norma solicitada.',
    );
  }

  private throwVersionNotFound(): never {
    throw new AppException(
      HttpStatus.NOT_FOUND,
      'NORM_VERSION_NOT_FOUND',
      'No se encontró la versión normativa solicitada.',
    );
  }
}
