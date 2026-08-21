import { PersonType } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  IsUrl,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateCompanyDto {
  @IsInt({ message: 'La versión esperada debe ser un número entero.' })
  @Min(1, { message: 'La versión esperada no es válida.' })
  expectedVersion!: number;

  @IsOptional()
  @IsString({ message: 'La razón social debe ser texto.' })
  @MinLength(2, { message: 'La razón social debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'La razón social no puede superar 200 caracteres.' })
  legalName?: string;

  @IsOptional()
  @IsString({ message: 'El nombre comercial debe ser texto.' })
  @MaxLength(200, { message: 'El nombre comercial no puede superar 200 caracteres.' })
  tradeName?: string;

  @IsOptional()
  @IsEnum(PersonType, { message: 'Selecciona un tipo de persona válido.' })
  personType?: PersonType;

  @IsOptional()
  @IsString({ message: 'El tipo de documento debe ser texto.' })
  @MaxLength(50, { message: 'El tipo de documento no puede superar 50 caracteres.' })
  documentType?: string;

  @IsOptional()
  @IsString({ message: 'El NIT o documento debe ser texto.' })
  @MinLength(3, { message: 'El NIT o documento debe tener al menos 3 caracteres.' })
  @MaxLength(50, { message: 'El NIT o documento no puede superar 50 caracteres.' })
  documentNumber?: string;

  @IsOptional()
  @IsString({ message: 'El régimen tributario debe ser texto.' })
  @MaxLength(100, { message: 'El régimen tributario no puede superar 100 caracteres.' })
  taxRegime?: string;

  @IsOptional()
  @IsString({ message: 'El representante legal debe ser texto.' })
  @MinLength(2, { message: 'El representante legal debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'El representante legal no puede superar 200 caracteres.' })
  legalRepresentative?: string;

  @IsOptional()
  @IsString({ message: 'El responsable SG-SST debe ser texto.' })
  @MinLength(2, { message: 'El responsable SG-SST debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'El responsable SG-SST no puede superar 200 caracteres.' })
  sgsstResponsible?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Ingresa un correo SG-SST válido.' })
  @MaxLength(255, { message: 'El correo SG-SST no puede superar 255 caracteres.' })
  sgsstEmail?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Ingresa un correo empresarial válido.' })
  @MaxLength(255, { message: 'El correo empresarial no puede superar 255 caracteres.' })
  companyEmail?: string;

  @IsOptional()
  @IsString({ message: 'El teléfono debe ser texto.' })
  @MinLength(5, { message: 'El teléfono debe tener al menos 5 caracteres.' })
  @MaxLength(30, { message: 'El teléfono no puede superar 30 caracteres.' })
  phone?: string;

  @IsOptional()
  @IsInt({ message: 'La cantidad de trabajadores debe ser un número entero.' })
  @Min(1, { message: 'La cantidad de trabajadores debe ser mayor que cero.' })
  declaredWorkerCount?: number;

  @IsOptional()
  @IsInt({ message: 'La clase de riesgo debe ser un número entero.' })
  @Min(1, { message: 'La clase de riesgo debe estar entre I y V.' })
  @Max(5, { message: 'La clase de riesgo debe estar entre I y V.' })
  riskClass?: number;

  @IsOptional()
  @IsString({ message: 'El código CIIU debe ser texto.' })
  @MinLength(1, { message: 'El código CIIU es obligatorio.' })
  @MaxLength(20, { message: 'El código CIIU no puede superar 20 caracteres.' })
  ciiuCode?: string;

  @IsOptional()
  @IsString({ message: 'La actividad económica debe ser texto.' })
  @MinLength(2, { message: 'La actividad económica debe tener al menos 2 caracteres.' })
  economicActivity?: string;

  @IsOptional()
  @IsString({ message: 'El departamento debe ser texto.' })
  @MinLength(2, { message: 'El departamento debe tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'El departamento no puede superar 100 caracteres.' })
  department?: string;

  @IsOptional()
  @IsString({ message: 'La ciudad debe ser texto.' })
  @MinLength(2, { message: 'La ciudad debe tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres.' })
  city?: string;

  @IsOptional()
  @IsString({ message: 'La dirección debe ser texto.' })
  @MinLength(3, { message: 'La dirección debe tener al menos 3 caracteres.' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres.' })
  address?: string;

  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'Ingresa un sitio web válido con http o https.' })
  @MaxLength(255, { message: 'El sitio web no puede superar 255 caracteres.' })
  website?: string;
}
