export type NormativeCatalogType =
  | 'TECHNICAL_DEMO'
  | 'OFFICIAL'
  | 'OFFICIAL_SOURCE_PENDING';

export interface NormSummaryDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  active: boolean;
}

export interface NormVersionDto {
  id: string;
  normId: string;
  versionCode: string;
  name: string;
  validFrom: string | null;
  validUntil: string | null;
  status: string;
}

export interface ApplicabilityProfileDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export interface NormItemDto {
  id: string;
  numeral: string;
  title: string;
  criterion: string | null;
  verificationMode: string | null;
  weight: string;
  sortOrder: number;
  mandatory: boolean;
  active: boolean;
  applicabilityMode: string | null;
}

export interface NormSectionDto {
  id: string;
  code: string;
  name: string;
  sectionType: string | null;
  sortOrder: number;
  items: NormItemDto[];
}

export interface NormCycleDto {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
  referenceWeight: string;
  totalItems: number;
  totalWeight: string;
  sections: NormSectionDto[];
}

export interface NormCatalogDto {
  catalogType: NormativeCatalogType;
  norm: NormSummaryDto;
  version: NormVersionDto;
  profile: ApplicabilityProfileDto | null;
  summary: {
    totalItems: number;
    totalWeight: string;
  };
  cycles: NormCycleDto[];
}

export interface CompanyNormativeCatalogDto {
  companyClassification: {
    workerCount: number;
    riskClass: number;
    profileCode: string;
  };
  catalog: NormCatalogDto;
}

