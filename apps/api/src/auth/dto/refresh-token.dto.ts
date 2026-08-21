import { IsString, MaxLength, MinLength } from 'class-validator';

export class RefreshTokenDto {
  @IsString({ message: 'El refresh token es obligatorio.' })
  @MinLength(40, { message: 'El refresh token no es válido.' })
  @MaxLength(500, { message: 'El refresh token no es válido.' })
  refreshToken!: string;
}

