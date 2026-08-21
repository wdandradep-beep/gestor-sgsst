import { EmploymentStatus } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsDateString, IsEnum, IsInt, IsNotEmpty, IsObject, IsString, Min, ValidateNested } from 'class-validator';

import { EmployeeChangesDto } from './employee-data.dto';

export class VersionDto {
  @IsInt() @Min(1)
  expectedVersion!: number;
}

export class ChangeEmploymentStatusDto extends VersionDto {
  @IsEnum(EmploymentStatus, { message: 'Selecciona un estado laboral válido.' })
  status!: EmploymentStatus;

  @IsString() @IsNotEmpty({ message: 'El motivo es obligatorio.' })
  reason!: string;

  @IsDateString({}, { message: 'Ingresa una fecha efectiva válida.' })
  effectiveDate!: string;
}

export class AdminUpdateEmployeeDto extends VersionDto {
  @IsObject({ message: 'Los cambios son obligatorios.' })
  @ValidateNested()
  @Type(() => EmployeeChangesDto)
  changes!: EmployeeChangesDto;

  @IsString() @IsNotEmpty({ message: 'El motivo es obligatorio.' })
  reason!: string;
}
