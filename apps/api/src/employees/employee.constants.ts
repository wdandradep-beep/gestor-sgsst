export const DOCUMENT_CATEGORIES = {
  IDENTIFICATION: 'Identificación',
  CONTRACT: 'Contrato',
  SOCIAL_SECURITY: 'Afiliación seguridad social',
  OCCUPATIONAL_EXAM: 'Examen ocupacional',
  TRAINING: 'Capacitación',
  CERTIFICATE: 'Certificado',
  PPE: 'EPP',
  OTHER: 'Otro',
} as const;

export type DocumentStatus =
  | 'NO_DOCUMENTS'
  | 'NO_EXPIRATION'
  | 'CURRENT'
  | 'EXPIRING'
  | 'EXPIRED';

export const PROTECTED_VALUE = '[PROTEGIDO]';
