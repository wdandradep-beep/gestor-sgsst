import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  Min,
} from 'class-validator';
import { AnswerStatus, AuditStatus, ReviewStatus } from '@prisma/client';

export class AssignAuditorDto {
  @IsUUID('4')
  auditorUserId!: string;

  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class RevokeAuditAssignmentDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason!: string;
}

export class AuditTransitionDto {
  @IsEnum(AuditStatus)
  toStatus!: AuditStatus;

  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reason?: string;
}

export class AuditResponseDto {
  @IsEnum(AnswerStatus)
  answer!: AnswerStatus;

  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  observation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  justification?: string;
}

export class AuditReviewDto {
  @IsEnum(ReviewStatus)
  status!: ReviewStatus;

  @IsInt()
  @Min(1)
  expectedVersion!: number;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  reason?: string;
}

export class RequestAuditReviewDto {
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

export class AuditEvidenceDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;
}

export class ArchiveAuditEvidenceDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(2000)
  reason!: string;
}

export class ExpectedVersionQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  expectedVersion!: number;
}

