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

export class CompanyDataDto {
  @IsString({ message: 'La razón social es obligatoria.' })
  @MinLength(2, { message: 'La razón social debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'La razón social no puede superar 200 caracteres.' })
  legalName!: string;

  @IsOptional()
  @IsString({ message: 'El nombre comercial debe ser texto.' })
  @MaxLength(200, { message: 'El nombre comercial no puede superar 200 caracteres.' })
  tradeName?: string;

  @IsEnum(PersonType, { message: 'Selecciona un tipo de persona válido.' })
  personType!: PersonType;

  @IsString({ message: 'El tipo de documento es obligatorio.' })
  @MaxLength(50, { message: 'El tipo de documento no puede superar 50 caracteres.' })
  documentType!: string;

  @IsString({ message: 'El NIT o documento es obligatorio.' })
  @MinLength(3, { message: 'El NIT o documento debe tener al menos 3 caracteres.' })
  @MaxLength(50, { message: 'El NIT o documento no puede superar 50 caracteres.' })
  documentNumber!: string;

  @IsOptional()
  @IsString({ message: 'El régimen tributario debe ser texto.' })
  @MaxLength(100, { message: 'El régimen tributario no puede superar 100 caracteres.' })
  taxRegime?: string;

  @IsString({ message: 'El representante legal es obligatorio.' })
  @MinLength(2, { message: 'El representante legal debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'El representante legal no puede superar 200 caracteres.' })
  legalRepresentative!: string;

  @IsString({ message: 'El responsable SG-SST es obligatorio.' })
  @MinLength(2, { message: 'El responsable SG-SST debe tener al menos 2 caracteres.' })
  @MaxLength(200, { message: 'El responsable SG-SST no puede superar 200 caracteres.' })
  sgsstResponsible!: string;

  @IsEmail({}, { message: 'Ingresa un correo SG-SST válido.' })
  @MaxLength(255, { message: 'El correo SG-SST no puede superar 255 caracteres.' })
  sgsstEmail!: string;

  @IsEmail({}, { message: 'Ingresa un correo empresarial válido.' })
  @MaxLength(255, { message: 'El correo empresarial no puede superar 255 caracteres.' })
  companyEmail!: string;

  @IsString({ message: 'El teléfono es obligatorio.' })
  @MinLength(5, { message: 'El teléfono debe tener al menos 5 caracteres.' })
  @MaxLength(30, { message: 'El teléfono no puede superar 30 caracteres.' })
  phone!: string;

  @IsInt({ message: 'La cantidad de trabajadores debe ser un número entero.' })
  @Min(1, { message: 'La cantidad de trabajadores debe ser mayor que cero.' })
  declaredWorkerCount!: number;

  @IsInt({ message: 'La clase de riesgo debe ser un número entero.' })
  @Min(1, { message: 'La clase de riesgo debe estar entre I y V.' })
  @Max(5, { message: 'La clase de riesgo debe estar entre I y V.' })
  riskClass!: number;

  @IsString({ message: 'El código CIIU es obligatorio.' })
  @MinLength(1, { message: 'El código CIIU es obligatorio.' })
  @MaxLength(20, { message: 'El código CIIU no puede superar 20 caracteres.' })
  ciiuCode!: string;

  @IsString({ message: 'La actividad económica es obligatoria.' })
  @MinLength(2, { message: 'La actividad económica debe tener al menos 2 caracteres.' })
  economicActivity!: string;

  @IsString({ message: 'El departamento es obligatorio.' })
  @MinLength(2, { message: 'El departamento debe tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'El departamento no puede superar 100 caracteres.' })
  department!: string;

  @IsString({ message: 'La ciudad es obligatoria.' })
  @MinLength(2, { message: 'La ciudad debe tener al menos 2 caracteres.' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres.' })
  city!: string;

  @IsString({ message: 'La dirección es obligatoria.' })
  @MinLength(3, { message: 'La dirección debe tener al menos 3 caracteres.' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres.' })
  address!: string;

  @IsOptional()
  @IsUrl({ require_protocol: true }, { message: 'Ingresa un sitio web válido con http o https.' })
  @MaxLength(255, { message: 'El sitio web no puede superar 255 caracteres.' })
  website?: string;
}
