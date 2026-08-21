import {
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateWorkCenterDto {
  @IsString({ message: 'El nombre del centro de trabajo es obligatorio.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres.' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'La dirección debe ser texto.' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres.' })
  address?: string;

  @IsOptional()
  @IsString({ message: 'La ciudad debe ser texto.' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres.' })
  city?: string;
}

export class UpdateWorkCenterDto {
  @IsOptional()
  @IsString({ message: 'El nombre debe ser texto.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres.' })
  name?: string;

  @IsOptional()
  @IsString({ message: 'La dirección debe ser texto.' })
  @MaxLength(250, { message: 'La dirección no puede superar 250 caracteres.' })
  address?: string;

  @IsOptional()
  @IsString({ message: 'La ciudad debe ser texto.' })
  @MaxLength(100, { message: 'La ciudad no puede superar 100 caracteres.' })
  city?: string;

  @IsOptional()
  @IsBoolean({ message: 'El estado activo debe ser verdadero o falso.' })
  active?: boolean;
}

export class CreatePositionDto {
  @IsString({ message: 'El nombre del cargo es obligatorio.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres.' })
  name!: string;

  @IsOptional()
  @IsString({ message: 'La descripción debe ser texto.' })
  description?: string;

  @IsOptional()
  @IsInt({ message: 'El nivel de riesgo debe ser un número entero.' })
  @Min(1, { message: 'El nivel de riesgo debe estar entre I y V.' })
  @Max(5, { message: 'El nivel de riesgo debe estar entre I y V.' })
  riskLevel?: number;
}

export class UpdatePositionDto extends CreatePositionDto {
  @IsOptional()
  declare name: string;

  @IsOptional()
  @IsBoolean({ message: 'El estado activo debe ser verdadero o falso.' })
  active?: boolean;
}

export class CreateCostCenterDto {
  @IsString({ message: 'El código del centro de costo es obligatorio.' })
  @MinLength(1, { message: 'El código es obligatorio.' })
  @MaxLength(50, { message: 'El código no puede superar 50 caracteres.' })
  code!: string;

  @IsString({ message: 'El nombre del centro de costo es obligatorio.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres.' })
  name!: string;
}

export class UpdateCostCenterDto {
  @IsOptional()
  @IsString({ message: 'El código debe ser texto.' })
  @MinLength(1, { message: 'El código es obligatorio.' })
  @MaxLength(50, { message: 'El código no puede superar 50 caracteres.' })
  code?: string;

  @IsOptional()
  @IsString({ message: 'El nombre debe ser texto.' })
  @MinLength(2, { message: 'El nombre debe tener al menos 2 caracteres.' })
  @MaxLength(150, { message: 'El nombre no puede superar 150 caracteres.' })
  name?: string;

  @IsOptional()
  @IsBoolean({ message: 'El estado activo debe ser verdadero o falso.' })
  active?: boolean;
}
