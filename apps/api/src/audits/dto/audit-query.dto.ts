import { Type } from 'class-transformer';
import { AuditStatus } from '@prisma/client';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class AuditQueryDto {
  @IsOptional()
  @IsUUID('4')
  companyId?: string;

  @IsOptional()
  @IsEnum(AuditStatus)
  status?: AuditStatus;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize = 20;

  @IsOptional()
  @IsIn(['created_desc', 'created_asc', 'start_desc', 'start_asc', 'name_asc'])
  sort: 'created_desc' | 'created_asc' | 'start_desc' | 'start_asc' | 'name_asc' =
    'created_desc';
}

export class AuditEvaluationQueryDto {
  @IsOptional()
  @IsIn(['P', 'H', 'V', 'A'])
  cycle?: 'P' | 'H' | 'V' | 'A';
}

