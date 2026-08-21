import type { CompanyDataDto } from './dto/company-data.dto';
import { HttpStatus } from '@nestjs/common';

import { AppException } from '../common/errors/app.exception';

export function normalizeDocument(value: string): string {
  return value.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function normalizeOptional(value?: string): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

export function companyData(dto: CompanyDataDto) {
  return {
    legalName: dto.legalName.trim(),
    tradeName: normalizeOptional(dto.tradeName),
    personType: dto.personType,
    documentType: dto.documentType.trim().toUpperCase(),
    documentNumber: dto.documentNumber.trim(),
    documentNormalized: normalizeDocument(dto.documentNumber),
    taxRegime: normalizeOptional(dto.taxRegime),
    legalRepresentative: dto.legalRepresentative.trim(),
    sgsstResponsible: dto.sgsstResponsible.trim(),
    sgsstEmail: dto.sgsstEmail.trim().toLowerCase(),
    companyEmail: dto.companyEmail.trim().toLowerCase(),
    phone: dto.phone.trim(),
    declaredWorkerCount: dto.declaredWorkerCount,
    riskClass: dto.riskClass,
    ciiuCode: dto.ciiuCode.trim(),
    economicActivity: dto.economicActivity.trim(),
    department: dto.department.trim(),
    city: dto.city.trim(),
    address: dto.address.trim(),
    website: normalizeOptional(dto.website),
  };
}

export function assertRequiredCompanyText(data: ReturnType<typeof companyData>): void {
  const required = [
    data.legalName,
    data.documentType,
    data.documentNormalized,
    data.legalRepresentative,
    data.sgsstResponsible,
    data.sgsstEmail,
    data.companyEmail,
    data.phone,
    data.ciiuCode,
    data.economicActivity,
    data.department,
    data.city,
    data.address,
  ];

  if (required.some((value) => !value)) {
    throw new AppException(
      HttpStatus.BAD_REQUEST,
      'VALIDATION_ERROR',
      'Revisa los campos obligatorios de la empresa.',
    );
  }
}
