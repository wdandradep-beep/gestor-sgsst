export type AuditStatus =
  | 'DRAFT'
  | 'IN_PROGRESS'
  | 'IN_REVIEW'
  | 'FINALIZED'
  | 'REOPENED'
  | 'CANCELED';

export const auditStatusLabels: Record<AuditStatus, string> = {
  DRAFT: 'Borrador',
  IN_PROGRESS: 'En progreso',
  IN_REVIEW: 'En revisión',
  FINALIZED: 'Finalizada',
  REOPENED: 'Reabierta',
  CANCELED: 'Cancelada',
};

export interface AuditSummary {
  totalItems: number;
  pendingItems: number;
  complies: number;
  nonComplies: number;
  notApplicable: number;
  reviewed: number;
  approved: number;
  returned: number;
  pendingReview: number;
  progressPercent: string;
  scorePercent: string | null;
  technicalScorePercent: string;
  earnedWeight: string;
  applicableWeight: string;
  cycleScores: Record<'P' | 'H' | 'V' | 'A', string>;
}

export interface AuditListItem {
  id: string;
  code: string;
  name: string;
  company: { id: string; legalName: string; documentNumber: string };
  startDate: string;
  status: AuditStatus;
  statusLabel: string;
  profile: { code?: string; name?: string } | null;
  norm: { name?: string } | null;
  version: { name?: string } | null;
  catalogType: string;
  assignedAuditor: { id: string; firstName: string; lastName: string } | null;
  rowVersion: number;
  summary: AuditSummary;
}

export interface AuditDetail {
  id: string;
  code: string;
  name: string;
  period: number;
  area: string | null;
  objective: string | null;
  scope: string | null;
  initialNotes: string | null;
  company: { id: string; legalName: string; documentNumber: string };
  status: AuditStatus;
  statusLabel: string;
  startDate: string;
  plannedEndDate: string | null;
  finishedAt: string | null;
  rowVersion: number;
  snapshot: {
    declaredWorkerCount: number;
    riskClass: number;
    profile: { code?: string; name?: string } | null;
    norm: { name?: string } | null;
    version: { name?: string } | null;
    catalogType: string;
    technicalNoOfficial: boolean;
  };
  activeAssignment: AuditAssignment | null;
  assignmentHistory: AuditAssignment[];
  statusHistory: Array<{
    id: string;
    fromStatus: AuditStatus;
    toStatus: AuditStatus;
    reason: string | null;
    changedBy: { firstName: string; lastName: string };
    createdAt: string;
  }>;
  summary: AuditSummary;
  actions: {
    canManage: boolean;
    canAssign: boolean;
    canEvaluate: boolean;
    canReview: boolean;
    canFinalize: boolean;
    canReopen: boolean;
  };
}

export interface AuditAssignment {
  id: string;
  auditor: { id: string; firstName: string; lastName: string; email: string };
  assignmentRole: string;
  active: boolean;
  assignedAt: string;
  revokedAt: string | null;
  revokeReason: string | null;
}

export interface EvaluationItem {
  id: string;
  numeral: string;
  title: string;
  criterion: string | null;
  verificationMode: string | null;
  weight: string;
  mandatory: boolean;
  applicabilityMode: string;
  answer: 'PENDING' | 'COMPLIES' | 'NON_COMPLIES' | 'NOT_APPLICABLE';
  score: string;
  rowVersion: number;
  latestResponse: AuditResponse | null;
  latestReview: AuditReview | null;
  evidenceCount: number;
  warnings: string[];
  actions: { canEdit: boolean; canReview: boolean };
}

export interface AuditResponse {
  id: string;
  version: number;
  answer: EvaluationItem['answer'];
  observation: string | null;
  justification: string | null;
  score: string;
  authorRole: 'AUDITOR' | 'SUPERVISOR' | 'PLATFORM_ADMIN';
  respondedBy: { id: string; firstName: string; lastName: string } | null;
  createdAt: string;
}

export interface AuditReview {
  id: string;
  responseId: string;
  status: 'PENDING' | 'APPROVED' | 'RETURNED';
  reason: string | null;
  reviewedBy: { id: string; firstName: string; lastName: string } | null;
  reviewedAt: string;
}

export interface AuditEvaluation {
  audit: { id: string; code: string; name: string; status: AuditStatus; rowVersion: number };
  snapshot: {
    declaredWorkerCount: number;
    riskClass: number;
    profile: { code?: string; name?: string } | null;
    norm: { name?: string } | null;
    version: { name?: string } | null;
    catalogType: string;
    technicalNoOfficial: boolean;
  };
  summary: AuditSummary;
  cycles: Array<{
    code: 'P' | 'H' | 'V' | 'A';
    name: string;
    itemCount: number;
    scorePercent: string;
    sections: Array<{ code: string; name: string; items: EvaluationItem[] }>;
  }>;
  actions: { canRequestReview: boolean; canReview: boolean };
}

export interface AuditEvidence {
  id: string;
  auditItemId: string;
  responseId: string | null;
  description: string | null;
  file: { id: string; originalName: string; mimeType: string; sizeBytes: string };
  uploadedBy: { id: string; firstName: string; lastName: string };
  createdAt: string;
  archivedAt: string | null;
}

export function selectedAuditCompany(
  companies: Array<{ id: string }>,
): string | null {
  const stored = sessionStorage.getItem('gestor.companyId');
  const selected = companies.some(({ id }) => id === stored) ? stored : companies[0]?.id;
  if (selected) sessionStorage.setItem('gestor.companyId', selected);
  return selected ?? null;
}
