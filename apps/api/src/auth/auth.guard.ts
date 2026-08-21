import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AppException } from '../common/errors/app.exception';
import { AuthContextService } from './auth-context.service';
import { IS_PUBLIC_KEY } from './decorators/public.decorator';
import { SessionTokenService } from './session-token.service';
import type { AuthenticatedRequest } from './types/authenticated-user';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: SessionTokenService,
    private readonly context: AuthContextService,
  ) {}

  async canActivate(executionContext: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      executionContext.getHandler(),
      executionContext.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = executionContext.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.header('authorization');
    const token = authorization?.startsWith('Bearer ')
      ? authorization.slice('Bearer '.length).trim()
      : null;

    if (!token) {
      throw this.unauthorized();
    }

    try {
      const payload = await this.tokens.verifyAccessToken(token);
      if (payload.type !== 'access' || !payload.sub || !payload.sid) {
        throw this.unauthorized();
      }
      request.user = await this.context.load(payload.sub, payload.sid);
      return true;
    } catch (error: unknown) {
      if (error instanceof AppException) {
        throw error;
      }
      throw this.unauthorized();
    }
  }

  private unauthorized(): AppException {
    return new AppException(
      HttpStatus.UNAUTHORIZED,
      'AUTHENTICATION_REQUIRED',
      'Debes iniciar sesión para continuar.',
    );
  }
}

