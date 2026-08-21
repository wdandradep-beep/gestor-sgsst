import { HealthConditionStatus } from '@prisma/client';
import { IsEnum, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class UpdatePrivateHealthDto {
  @IsEnum(HealthConditionStatus, { message: 'Selecciona un estado de condición válido.' })
  conditionReportStatus!: HealthConditionStatus;

  @IsOptional() @IsString() @MaxLength(4000)
  conditionDetail?: string;

  @IsOptional() @IsInt() @Min(1)
  expectedVersion?: number;

  @IsOptional() @IsString() @MaxLength(1000)
  reason?: string;
}
