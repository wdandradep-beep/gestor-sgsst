import { IsIn, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateAssignmentDto {
  @IsIn(['AUDITOR'], { message: 'En esta fase solo puede asignarse el rol AUDITOR.' })
  roleCode!: 'AUDITOR';

  @IsUUID('4', { message: 'La empresa seleccionada no es válida.' })
  companyId!: string;

  @IsString({ message: 'El motivo es obligatorio.' })
  @MinLength(3, { message: 'El motivo debe tener al menos 3 caracteres.' })
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres.' })
  reason!: string;
}

