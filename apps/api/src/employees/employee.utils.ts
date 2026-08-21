import { HttpStatus } from '@nestjs/common';

import { AppException } from '../common/errors/app.exception';
import type { DocumentStatus } from './employee.constants';

export function normalizeEmployeeDocument(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function optionalText(value?: string | null): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export function requiredText(value: string, field: string): string {
  const normalized = value.trim();
  if (!normalized) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'VALIDATION_ERROR',
      `El campo ${field} es obligatorio.`,
    );
  }
  return normalized;
}

export function dateOnly(value: string): Date {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'INVALID_DATE',
      'La fecha indicada no es válida.',
    );
  }
  return parsed;
}

export function calculateAge(birthDate: Date, today = new Date()): number {
  let age = today.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDifference = today.getUTCMonth() - birthDate.getUTCMonth();
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && today.getUTCDate() < birthDate.getUTCDate())
  ) {
    age -= 1;
  }
  return age;
}

export function documentStatus(
  expirationDate: Date | null,
  todayValue = new Date(),
): DocumentStatus {
  if (!expirationDate) return 'NO_EXPIRATION';

  const today = new Date(todayValue);
  today.setUTCHours(0, 0, 0, 0);
  const threshold = new Date(today);
  threshold.setUTCDate(threshold.getUTCDate() + 30);
  const expiration = new Date(expirationDate);
  expiration.setUTCHours(0, 0, 0, 0);

  if (expiration < today) return 'EXPIRED';
  if (expiration <= threshold) return 'EXPIRING';
  return 'CURRENT';
}

export function aggregateDocumentStatus(
  documents: Array<{ expirationDate: Date | null }>,
): DocumentStatus {
  if (documents.length === 0) return 'NO_DOCUMENTS';
  const statuses = documents.map(({ expirationDate }) => documentStatus(expirationDate));
  if (statuses.includes('EXPIRED')) return 'EXPIRED';
  if (statuses.includes('EXPIRING')) return 'EXPIRING';
  if (statuses.includes('CURRENT')) return 'CURRENT';
  return 'NO_EXPIRATION';
}
