import {
  IsDateString,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateEmployeeDto {
  @IsUUID('4', { message: 'Selecciona una empresa válida.' })
  companyId!: string;

  @IsString() @MinLength(1) @MaxLength(40)
  documentType!: string;

  @IsString() @MinLength(3) @MaxLength(50)
  documentNumber!: string;

  @IsString() @MinLength(2) @MaxLength(150)
  firstNames!: string;

  @IsString() @MinLength(2) @MaxLength(150)
  lastNames!: string;

  @IsDateString({}, { message: 'Ingresa una fecha de nacimiento válida.' })
  birthDate!: string;

  @IsString() @MinLength(1) @MaxLength(30)
  gender!: string;

  @IsOptional() @IsString() @MaxLength(10)
  bloodType?: string;

  @IsOptional() @IsString() @MaxLength(100)
  educationLevel?: string;

  @IsDateString({}, { message: 'Ingresa una fecha de ingreso válida.' })
  hireDate!: string;

  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de retiro válida.' })
  terminationDate?: string;

  @IsString() @MinLength(1) @MaxLength(100)
  contractType!: string;

  @IsOptional() @IsUUID('4', { message: 'Selecciona un cargo válido.' })
  positionId?: string;

  @IsString() @MinLength(1) @MaxLength(150)
  occupation!: string;

  @IsOptional() @IsString() @MaxLength(150)
  profession?: string;

  @IsUUID('4', { message: 'Selecciona un centro de trabajo válido.' })
  workCenterId!: string;

  @IsOptional() @IsUUID('4', { message: 'Selecciona un centro de costo válido.' })
  costCenterId?: string;

  @IsOptional()
  @Matches(/^\d+(\.\d{1,2})?$/, { message: 'El salario/IBC debe ser un valor positivo válido.' })
  salaryIbc?: string;

  @IsOptional() @IsInt() @Min(1) @Max(5)
  jobRiskLevel?: number;

  @IsString() @MinLength(1) @MaxLength(150)
  eps!: string;

  @IsString() @MinLength(1) @MaxLength(150)
  arl!: string;

  @IsString() @MinLength(1) @MaxLength(150)
  pensionFund!: string;

  @IsOptional() @IsString() @MaxLength(150)
  compensationFund?: string;

  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;

  @IsOptional() @IsEmail({}, { message: 'Ingresa un correo válido.' }) @MaxLength(255)
  email?: string;

  @IsOptional() @IsString() @MaxLength(250)
  address?: string;

  @IsOptional() @IsString() @MaxLength(100)
  department?: string;

  @IsOptional() @IsString() @MaxLength(100)
  city?: string;

  @IsOptional() @IsString() @MaxLength(150)
  emergencyContactName?: string;

  @IsOptional() @IsString() @MaxLength(30)
  emergencyContactPhone?: string;

  @IsOptional() @IsString() @MaxLength(100)
  emergencyRelationship?: string;
}

export class EmployeeChangesDto {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(40)
  documentType?: string;
  @IsOptional() @IsString() @MinLength(3) @MaxLength(50)
  documentNumber?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150)
  firstNames?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150)
  lastNames?: string;
  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de nacimiento válida.' })
  birthDate?: string;
  @IsOptional() @IsString() @MaxLength(30)
  gender?: string;
  @IsOptional() @IsString() @MaxLength(10)
  bloodType?: string;
  @IsOptional() @IsString() @MaxLength(100)
  educationLevel?: string;
  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de ingreso válida.' })
  hireDate?: string;
  @IsOptional() @IsDateString({}, { message: 'Ingresa una fecha de retiro válida.' })
  terminationDate?: string;
  @IsOptional() @IsString() @MaxLength(100)
  contractType?: string;
  @IsOptional() @IsUUID('4', { message: 'Selecciona un cargo válido.' })
  positionId?: string;
  @IsOptional() @IsString() @MaxLength(150)
  occupation?: string;
  @IsOptional() @IsString() @MaxLength(150)
  profession?: string;
  @IsOptional() @IsUUID('4', { message: 'Selecciona un centro de trabajo válido.' })
  workCenterId?: string;
  @IsOptional() @IsUUID('4', { message: 'Selecciona un centro de costo válido.' })
  costCenterId?: string;
  @IsOptional() @Matches(/^\d+(\.\d{1,2})?$/)
  salaryIbc?: string;
  @IsOptional() @IsInt() @Min(1) @Max(5)
  jobRiskLevel?: number;
  @IsOptional() @IsString() @MaxLength(150)
  eps?: string;
  @IsOptional() @IsString() @MaxLength(150)
  arl?: string;
  @IsOptional() @IsString() @MaxLength(150)
  pensionFund?: string;
  @IsOptional() @IsString() @MaxLength(150)
  compensationFund?: string;
  @IsOptional() @IsString() @MaxLength(30)
  phone?: string;
  @IsOptional() @IsEmail({}, { message: 'Ingresa un correo válido.' }) @MaxLength(255)
  email?: string;
  @IsOptional() @IsString() @MaxLength(250)
  address?: string;
  @IsOptional() @IsString() @MaxLength(100)
  department?: string;
  @IsOptional() @IsString() @MaxLength(100)
  city?: string;
  @IsOptional() @IsString() @MaxLength(150)
  emergencyContactName?: string;
  @IsOptional() @IsString() @MaxLength(30)
  emergencyContactPhone?: string;
  @IsOptional() @IsString() @MaxLength(100)
  emergencyRelationship?: string;
}

export class UpdateEmployeeDto extends EmployeeChangesDto {
  @IsInt({ message: 'La versión esperada debe ser un número entero.' })
  @Min(1)
  expectedVersion!: number;
}
