import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { AuthContextService } from './auth-context.service';
import { AuthController } from './auth.controller';
import { AuthGuard } from './auth.guard';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionTokenService } from './session-token.service';

function accessSecret(): string {
  const configured = process.env.JWT_ACCESS_SECRET;

  if (process.env.NODE_ENV === 'production' && (!configured || configured.length < 32)) {
    throw new Error('JWT_ACCESS_SECRET debe tener al menos 32 caracteres en producción.');
  }

  return configured ?? 'gestor-sgsst-development-access-secret-change-me';
}

@Module({
  imports: [
    JwtModule.register({
      secret: accessSecret(),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    SessionTokenService,
    AuthContextService,
    AuthGuard,
  ],
  exports: [AuthGuard, AuthContextService, SessionTokenService],
})
export class AuthModule {}

