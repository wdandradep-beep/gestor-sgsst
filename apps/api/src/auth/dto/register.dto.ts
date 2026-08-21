import { RegistrationIntent } from '@prisma/client';
import {
  IsEmail,
  IsEnum,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsString({ message: 'Los nombres son obligatorios.' })
  @MinLength(2, { message: 'Los nombres deben tener al menos 2 caracteres.' })
  @MaxLength(80, { message: 'Los nombres no pueden superar 80 caracteres.' })
  firstName!: string;

  @IsString({ message: 'Los apellidos son obligatorios.' })
  @MinLength(2, { message: 'Los apellidos deben tener al menos 2 caracteres.' })
  @MaxLength(80, { message: 'Los apellidos no pueden superar 80 caracteres.' })
  lastName!: string;

  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @MaxLength(255, { message: 'El correo no puede superar 255 caracteres.' })
  email!: string;

  @IsString({ message: 'La contraseña es obligatoria.' })
  @MinLength(12, { message: 'La contraseña debe tener al menos 12 caracteres.' })
  @MaxLength(128, { message: 'La contraseña no puede superar 128 caracteres.' })
  @Matches(/[a-z]/, { message: 'La contraseña debe incluir una letra minúscula.' })
  @Matches(/[A-Z]/, { message: 'La contraseña debe incluir una letra mayúscula.' })
  @Matches(/\d/, { message: 'La contraseña debe incluir un número.' })
  @Matches(/[^a-zA-Z0-9]/, {
    message: 'La contraseña debe incluir un carácter especial.',
  })
  password!: string;

  @IsEnum(RegistrationIntent, {
    message: 'Selecciona una intención de registro válida.',
  })
  registrationIntent!: RegistrationIntent;
}

