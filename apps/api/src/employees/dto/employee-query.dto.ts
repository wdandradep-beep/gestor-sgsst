import { EmployeeRegistrationStatus, EmploymentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, Min } from 'class-validator';

export class EmployeeQueryDto {
  @IsUUID('4', { message: 'Selecciona una empresa válida.' })
  companyId!: string;

  @IsOptional() @IsString()
  search?: string;

  @IsOptional() @IsEnum(EmploymentStatus)
  status?: EmploymentStatus;

  @IsOptional() @IsEnum(EmployeeRegistrationStatus)
  registrationStatus?: EmployeeRegistrationStatus;

  @IsOptional() @IsUUID('4')
  positionId?: string;

  @IsOptional() @IsUUID('4')
  workCenterId?: string;

  @IsOptional()
  @IsIn(['NO_DOCUMENTS', 'NO_EXPIRATION', 'CURRENT', 'EXPIRING', 'EXPIRED'])
  documentStatus?: string;

  @IsOptional() @Type(() => Number) @IsInt() @Min(1)
  page = 1;

  @IsOptional() @Type(() => Number) @IsInt() @IsIn([10, 25, 50, 100]) @Max(100)
  pageSize = 25;

  @IsOptional()
  @IsIn(['name_asc', 'name_desc', 'document_asc', 'created_desc'])
  sort = 'name_asc';
}
