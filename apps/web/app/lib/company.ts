export interface Company {
  id: string;
  legalName: string;
  tradeName: string | null;
  personType: 'NATURAL' | 'LEGAL';
  documentType: string;
  documentNumber: string;
  taxRegime?: string | null;
  legalRepresentative: string;
  sgsstResponsible: string;
  sgsstEmail?: string;
  companyEmail?: string;
  phone?: string;
  declaredWorkerCount: number;
  riskClass: number;
  ciiuCode: string;
  economicActivity: string;
  department: string;
  city: string;
  address: string;
  website?: string | null;
  active: boolean;
  rowVersion: number;
  canManage: boolean;
  logo: { id: string; originalName: string; mimeType: string; url: string } | null;
  createdAt: string;
  updatedAt: string;
}

export interface Applicability {
  declaredWorkerCount: number;
  riskClass: number;
  profile: { id: string; code: string; name: string; description: string | null };
  rule: {
    id: string;
    minWorkers: number;
    maxWorkers: number | null;
    minRisk: number;
    maxRisk: number;
    priority: number;
  };
}

export const riskNames = ['—', 'I', 'II', 'III', 'IV', 'V'];
