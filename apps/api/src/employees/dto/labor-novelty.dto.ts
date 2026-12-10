import { LaborNoveltyStatus, LaborNoveltyType } from '@prisma/client';
import { IsDateString, IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class CreateLaborNoveltyDto {
  @IsEnum(LaborNoveltyType, { message: 'Selecciona un tipo de novedad válido.' })
  type!: LaborNoveltyType;

  @IsDateString({}, { message: 'Ingresa una fecha inicial válida.' })
  startDate!: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresa una fecha final válida.' })
  endDate?: string;

  @IsOptional()
  @IsEnum(LaborNoveltyStatus, { message: 'Selecciona un estado de novedad válido.' })
  status?: LaborNoveltyStatus;

  @IsOptional()
  @IsString({ message: 'Las observaciones deben ser texto.' })
  @MaxLength(4000, { message: 'Las observaciones no pueden superar 4.000 caracteres.' })
  observations?: string;

  @IsOptional()
  @IsString({ message: 'El origen de la incapacidad debe ser texto.' })
  @MaxLength(150)
  incapacityOrigin?: string;

  @IsOptional()
  @IsString({ message: 'La entidad emisora debe ser texto.' })
  @MaxLength(150)
  issuingEntity?: string;

  @IsOptional()
  @IsInt({ message: 'Los días autorizados deben ser un número entero.' })
  @Min(1, { message: 'Los días autorizados deben ser mayores que cero.' })
  @Max(366, { message: 'Los días autorizados no pueden superar 366.' })
  authorizedDays?: number;

  @IsOptional()
  @IsString({ message: 'Los detalles del accidente deben ser texto.' })
  @MaxLength(4000, { message: 'Los detalles del accidente no pueden superar 4.000 caracteres.' })
  accidentDetails?: string;
}

export class UpdateLaborNoveltyDto {
  @IsOptional()
  @IsEnum(LaborNoveltyStatus, { message: 'Selecciona un estado de novedad válido.' })
  status?: LaborNoveltyStatus;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresa una fecha inicial válida.' })
  startDate?: string;

  @IsOptional()
  @IsDateString({}, { message: 'Ingresa una fecha final válida.' })
  endDate?: string;

  @IsOptional()
  @IsString({ message: 'Las observaciones deben ser texto.' })
  @MaxLength(4000, { message: 'Las observaciones no pueden superar 4.000 caracteres.' })
  observations?: string;

  @IsOptional()
  @IsString({ message: 'El origen de la incapacidad debe ser texto.' })
  @MaxLength(150)
  incapacityOrigin?: string;

  @IsOptional()
  @IsString({ message: 'La entidad emisora debe ser texto.' })
  @MaxLength(150)
  issuingEntity?: string;

  @IsOptional()
  @IsInt({ message: 'Los días autorizados deben ser un número entero.' })
  @Min(1, { message: 'Los días autorizados deben ser mayores que cero.' })
  @Max(366, { message: 'Los días autorizados no pueden superar 366.' })
  authorizedDays?: number;

  @IsOptional()
  @IsString({ message: 'Los detalles del accidente deben ser texto.' })
  @MaxLength(4000, { message: 'Los detalles del accidente no pueden superar 4.000 caracteres.' })
  accidentDetails?: string;

  @IsInt({ message: 'La versión esperada es obligatoria.' })
  @Min(1)
  expectedVersion!: number;
}
