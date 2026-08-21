export interface NormativeItem {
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

export interface NormativeSection {
  id: string;
  code: string;
  name: string;
  sectionType: string | null;
  sortOrder: number;
  items: NormativeItem[];
}

export interface NormativeCycle {
  id: string;
  code: 'P' | 'H' | 'V' | 'A';
  name: string;
  sortOrder: number;
  referenceWeight: string;
  totalItems: number;
  totalWeight: string;
  sections: NormativeSection[];
}

export interface CompanyNormativeCatalog {
  companyClassification: {
    workerCount: number;
    riskClass: number;
    profileCode: string;
  };
  catalog: {
    catalogType: 'TECHNICAL_DEMO' | 'OFFICIAL' | 'OFFICIAL_SOURCE_PENDING';
    norm: { id: string; code: string; name: string; description: string | null };
    version: { id: string; versionCode: string; name: string; status: string };
    profile: { id: string; code: string; name: string; description: string | null };
    summary: { totalItems: number; totalWeight: string };
    cycles: NormativeCycle[];
  };
}

