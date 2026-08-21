import { IsEmail, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail({}, { message: 'Ingresa un correo electrónico válido.' })
  @MaxLength(255)
  email!: string;

  @IsString({ message: 'La contraseña es obligatoria.' })
  @MaxLength(128)
  password!: string;
}

