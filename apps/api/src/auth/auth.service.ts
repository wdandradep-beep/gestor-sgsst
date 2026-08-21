import { HttpStatus, Injectable } from '@nestjs/common';
import { Prisma, RegistrationIntent, UserStatus } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import { PrismaService } from '../prisma/prisma.service';
import { AuthContextService } from './auth-context.service';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { PasswordService } from './password.service';
import { SessionTokenService } from './session-token.service';
import type { AuthenticatedUser } from './types/authenticated-user';

interface RequestMetadata {
  ipAddress?: string;
  userAgent?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: SessionTokenService,
    private readonly authContext: AuthContextService,
  ) {}

  async register(dto: RegisterDto) {
    if (
      dto.registrationIntent !== RegistrationIntent.COMPANY_MANAGER &&
      dto.registrationIntent !== RegistrationIntent.AUDITOR
    ) {
      throw new AppException(
        HttpStatus.BAD_REQUEST,
        'INVALID_REGISTRATION_INTENT',
        'Selecciona una forma válida de usar Gestor SG-SST.',
      );
    }

    const email = dto.email.trim();
    const emailNormalized = email.toLowerCase();
    const passwordHash = await this.passwords.hash(dto.password);
    const status =
      dto.registrationIntent === RegistrationIntent.COMPANY_MANAGER
        ? UserStatus.ACTIVE
        : UserStatus.PENDING;

    try {
      const user = await this.prisma.user.create({
        data: {
          firstName: dto.firstName.trim(),
          lastName: dto.lastName.trim(),
          email,
          emailNormalized,
          passwordHash,
          registrationIntent: dto.registrationIntent,
          status,
        },
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          registrationIntent: true,
          status: true,
          createdAt: true,
        },
      });

      return {
        user,
        message:
          status === UserStatus.PENDING
            ? 'Tu registro fue recibido y está pendiente de autorización.'
            : 'Tu cuenta fue creada. Ya puedes iniciar sesión.',
      };
    } catch (error: unknown) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new AppException(
          HttpStatus.CONFLICT,
          'EMAIL_ALREADY_REGISTERED',
          'Ya existe una cuenta registrada con este correo.',
        );
      }
      throw error;
    }
  }

  async login(dto: LoginDto, metadata: RequestMetadata) {
    const user = await this.prisma.user.findUnique({
      where: { emailNormalized: dto.email.trim().toLowerCase() },
    });
    const validPassword = user
      ? await this.passwords.verify(dto.password, user.passwordHash)
      : false;

    if (!user || !validPassword || user.deletedAt) {
      throw new AppException(
        HttpStatus.UNAUTHORIZED,
        'INVALID_CREDENTIALS',
        'El correo o la contraseña no son correctos.',
      );
    }

    if (user.status === UserStatus.PENDING) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_PENDING',
        'Tu cuenta está pendiente de autorización.',
      );
    }

    if (user.status !== UserStatus.ACTIVE) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'ACCOUNT_NOT_ACTIVE',
        'La cuenta no está habilitada para iniciar sesión.',
      );
    }

    const tokenPair = await this.tokens.createSession(
      user.id,
      metadata.ipAddress,
      metadata.userAgent,
    );
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return {
      ...tokenPair,
      user: {
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        status: user.status,
      },
    };
  }

  refresh(refreshToken: string) {
    return this.tokens.rotate(refreshToken);
  }

  async logout(sessionId: string): Promise<{ message: string }> {
    await this.tokens.revokeSession(sessionId);
    return { message: 'La sesión fue cerrada correctamente.' };
  }

  me(user: AuthenticatedUser): AuthenticatedUser {
    return user;
  }
}
