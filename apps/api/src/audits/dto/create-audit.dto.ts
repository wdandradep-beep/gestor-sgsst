import { Type } from 'class-transformer';
import {
  IsISO8601,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateAuditDto {
  @IsUUID('4')
  companyId!: string;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, {
    message: 'El código solo puede contener letras, números, punto, guion y guion bajo.',
  })
  @MaxLength(80)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  name!: string;

  @Type(() => Number)
  @IsInt()
  @Min(2000)
  @Max(2200)
  period!: number;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  area?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  objective?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  scope?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  initialNotes?: string;

  @IsISO8601({ strict: true })
  startDate!: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  plannedEndDate?: string;
}

