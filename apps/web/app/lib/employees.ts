import type { CurrentUser } from './api';

export type RegistrationStatus = 'DRAFT' | 'FINALIZED';
export type EmploymentStatus = 'ACTIVE' | 'INACTIVE';
export type DocumentStatus = 'NO_DOCUMENTS' | 'NO_EXPIRATION' | 'CURRENT' | 'EXPIRING' | 'EXPIRED';

export interface CatalogItem {
  id: string;
  name: string;
  code?: string | null;
  active: boolean;
}

export interface EmployeeListItem {
  id: string;
  companyId: string;
  documentType: string;
  documentNumber: string;
  firstNames: string;
  lastNames: string;
  position: CatalogItem | null;
  workCenter: CatalogItem | null;
  documentCount: number;
  documentStatus: DocumentStatus;
  employmentStatus: EmploymentStatus;
  registrationStatus: RegistrationStatus;
  rowVersion: number;
  updatedAt: string;
}

export interface Employee extends EmployeeListItem {
  birthDate: string;
  age: number;
  gender: string;
  bloodType: string | null;
  educationLevel: string | null;
  hireDate: string;
  terminationDate: string | null;
  contractType: string;
  occupation: string;
  profession: string | null;
  costCenter: CatalogItem | null;
  salaryIbc: string | null;
  jobRiskLevel: number | null;
  eps: string;
  arl: string;
  pensionFund: string;
  compensationFund: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  department: string | null;
  city: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyRelationship: string | null;
  finalizedBy: { id: string; firstName: string; lastName: string } | null;
  finalizedAt: string | null;
  createdBy: { id: string; firstName: string; lastName: string };
  createdAt: string;
}

export interface EmployeePayload {
  companyId?: string;
  documentType: string;
  documentNumber: string;
  firstNames: string;
  lastNames: string;
  birthDate: string;
  gender: string;
  bloodType?: string;
  educationLevel?: string;
  hireDate: string;
  terminationDate?: string;
  contractType: string;
  positionId?: string;
  occupation: string;
  profession?: string;
  workCenterId: string;
  costCenterId?: string;
  salaryIbc?: string;
  jobRiskLevel?: number;
  eps: string;
  arl: string;
  pensionFund: string;
  compensationFund?: string;
  phone?: string;
  email?: string;
  address?: string;
  department?: string;
  city?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyRelationship?: string;
}

export interface EmployeeDocument {
  id: string;
  category: string;
  categoryLabel: string;
  description: string | null;
  documentDate: string | null;
  expirationDate: string | null;
  documentStatus: Exclude<DocumentStatus, 'NO_DOCUMENTS'>;
  file: { id: string; originalName: string; mimeType: string; sizeBytes: string };
  createdAt: string;
  archivedAt: string | null;
  archiveReason: string | null;
}

export interface PrivateHealth {
  employeeId: string;
  conditionReportStatus: 'NO' | 'YES' | 'PREFER_NOT_TO_SAY';
  conditionDetail: string | null;
  rowVersion: number | null;
  updatedAt?: string;
}

export const documentStatusLabels: Record<DocumentStatus, string> = {
  NO_DOCUMENTS: 'Sin soportes',
  NO_EXPIRATION: 'Sin vencimiento',
  CURRENT: 'Vigentes',
  EXPIRING: 'Por vencer',
  EXPIRED: 'Vencidos',
};

export const documentCategories = {
  IDENTIFICATION: 'Identificación',
  CONTRACT: 'Contrato',
  SOCIAL_SECURITY: 'Afiliación seguridad social',
  OCCUPATIONAL_EXAM: 'Examen ocupacional',
  TRAINING: 'Capacitación',
  CERTIFICATE: 'Certificado',
  PPE: 'EPP',
  OTHER: 'Otro',
} as const;

export function selectedCompany(user: CurrentUser): string | null {
  const stored = sessionStorage.getItem('gestor.companyId');
  const companyId = user.authorizedCompanies.some(({ id }) => id === stored)
    ? stored
    : user.authorizedCompanies[0]?.id ?? null;
  if (companyId) sessionStorage.setItem('gestor.companyId', companyId);
  return companyId;
}

export function isPlatformAdmin(user: CurrentUser): boolean {
  return user.roles.some(({ code, companyId }) => code === 'PLATFORM_ADMIN' && companyId === null);
}

export function dateInput(value?: string | null): string {
  return value ? value.slice(0, 10) : '';
}

export function formatDate(value?: string | null): string {
  if (!value) return 'No registrado';
  const dateOnly = /T00:00:00(?:\.000)?Z$/.test(value) || /^\d{4}-\d{2}-\d{2}$/.test(value);
  return new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'medium',
    ...(dateOnly ? { timeZone: 'UTC' } : {}),
  }).format(new Date(value));
}

export function optionalValue(form: FormData, key: string): string | undefined {
  const value = String(form.get(key) ?? '').trim();
  return value || undefined;
}

export function employeePayload(form: FormData): EmployeePayload {
  const risk = optionalValue(form, 'jobRiskLevel');
  return {
    documentType: String(form.get('documentType') ?? '').trim(),
    documentNumber: String(form.get('documentNumber') ?? '').trim(),
    firstNames: String(form.get('firstNames') ?? '').trim(),
    lastNames: String(form.get('lastNames') ?? '').trim(),
    birthDate: String(form.get('birthDate') ?? ''),
    gender: String(form.get('gender') ?? ''),
    bloodType: optionalValue(form, 'bloodType'),
    educationLevel: optionalValue(form, 'educationLevel'),
    hireDate: String(form.get('hireDate') ?? ''),
    terminationDate: optionalValue(form, 'terminationDate'),
    contractType: String(form.get('contractType') ?? '').trim(),
    positionId: optionalValue(form, 'positionId'),
    occupation: String(form.get('occupation') ?? '').trim(),
    profession: optionalValue(form, 'profession'),
    workCenterId: String(form.get('workCenterId') ?? ''),
    costCenterId: optionalValue(form, 'costCenterId'),
    salaryIbc: optionalValue(form, 'salaryIbc'),
    jobRiskLevel: risk ? Number(risk) : undefined,
    eps: String(form.get('eps') ?? '').trim(),
    arl: String(form.get('arl') ?? '').trim(),
    pensionFund: String(form.get('pensionFund') ?? '').trim(),
    compensationFund: optionalValue(form, 'compensationFund'),
    phone: optionalValue(form, 'phone'),
    email: optionalValue(form, 'email'),
    address: optionalValue(form, 'address'),
    department: optionalValue(form, 'department'),
    city: optionalValue(form, 'city'),
    emergencyContactName: optionalValue(form, 'emergencyContactName'),
    emergencyContactPhone: optionalValue(form, 'emergencyContactPhone'),
    emergencyRelationship: optionalValue(form, 'emergencyRelationship'),
  };
}
