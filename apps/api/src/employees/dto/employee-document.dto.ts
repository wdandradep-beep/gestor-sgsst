import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
} from 'class-validator';

import { DOCUMENT_CATEGORIES } from '../employee.constants';

export class EmployeeDocumentsQueryDto {
  @IsOptional()
  @Transform(({ value }) => value === true || value === 'true')
  @IsBoolean()
  includeArchived = false;
}

export class CreateEmployeeDocumentDto {
  @IsIn(Object.keys(DOCUMENT_CATEGORIES), { message: 'Selecciona una categoría documental válida.' })
  category!: keyof typeof DOCUMENT_CATEGORIES;

  @IsOptional() @IsString() @MaxLength(2000)
  description?: string;

  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha documental válida.' })
  documentDate?: string;

  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de vencimiento válida.' })
  expirationDate?: string;
}

export class ArchiveEmployeeDocumentDto {
  @IsString() @IsNotEmpty({ message: 'El motivo de archivo es obligatorio.' })
  @MaxLength(1000)
  reason!: string;
}

export class CreateDocumentGrantDto {
  @IsUUID('4', { message: 'Selecciona un auditor válido.' })
  auditorUserId!: string;

  @IsString() @IsNotEmpty({ message: 'El motivo de autorización es obligatorio.' })
  @MaxLength(1000)
  reason!: string;

  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de inicio válida.' })
  validFrom?: string;

  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha final válida.' })
  validUntil?: string;
}

export class RevokeDocumentGrantDto {
  @IsString() @IsNotEmpty({ message: 'El motivo de revocación es obligatorio.' })
  @MaxLength(1000)
  reason!: string;
}
