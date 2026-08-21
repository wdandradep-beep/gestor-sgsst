import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class AdminActionDto {
  @IsOptional()
  @IsString({ message: 'El motivo debe ser texto.' })
  @MinLength(3, { message: 'El motivo debe tener al menos 3 caracteres.' })
  @MaxLength(500, { message: 'El motivo no puede superar 500 caracteres.' })
  reason?: string;
}

