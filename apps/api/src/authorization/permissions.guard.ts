import { CanActivate, ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { AuthenticatedRequest } from '../auth/types/authenticated-user';
import { AppException } from '../common/errors/app.exception';
import { REQUIRED_PERMISSIONS_KEY } from './decorators/require-permissions.decorator';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!required || required.length === 0) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const effective = new Set(request.user?.permissions ?? []);

    if (!request.user || !required.every((permission) => effective.has(permission))) {
      throw new AppException(
        HttpStatus.FORBIDDEN,
        'INSUFFICIENT_PERMISSIONS',
        'No tienes permisos para realizar esta acción.',
      );
    }

    return true;
  }
}

