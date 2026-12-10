import type { CurrentUser } from './api';

export type LaborNoveltyType = 'INCAPACITY' | 'ACCIDENT' | 'VACATION' | 'LEAVE' | 'ABSENCE';
export type LaborNoveltyStatus = 'REGISTERED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export interface LaborNovelty {
  id: string;
  companyId: string;
  employeeId: string;
  type: LaborNoveltyType;
  status: LaborNoveltyStatus;
  startDate: string;
  endDate: string | null;
  observations: string | null;
  incapacityOrigin: string | null;
  issuingEntity: string | null;
  authorizedDays: number | null;
  accidentDetails: string | null;
  rowVersion: number;
  createdBy: { id: string; firstName: string; lastName: string };
  createdAt: string;
  updatedAt: string;
}

export const noveltyTypeLabels: Record<LaborNoveltyType, string> = {
  INCAPACITY: 'Incapacidad',
  ACCIDENT: 'Accidente',
  VACATION: 'Vacaciones',
  LEAVE: 'Licencia',
  ABSENCE: 'Ausencia',
};

export const noveltyStatusLabels: Record<LaborNoveltyStatus, string> = {
  REGISTERED: 'Registrada',
  IN_PROGRESS: 'En curso',
  COMPLETED: 'Finalizada',
  CANCELLED: 'Cancelada',
};

export function canManageNovelties(user: CurrentUser): boolean {
  return user.permissions.includes('EMPLOYEE_MANAGE');
}
