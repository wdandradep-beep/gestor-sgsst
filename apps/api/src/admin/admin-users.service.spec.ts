import { HttpStatus } from '@nestjs/common';
import { UserStatus } from '@prisma/client';

import { AppException } from '../common/errors/app.exception';
import type { PrismaService } from '../prisma/prisma.service';
import { AdminUsersService } from './admin-users.service';

describe('AdminUsersService', () => {
  it('ADMIN-P0-004: no permite suspender el último PLATFORM_ADMIN activo', async () => {
    const targetId = '11111111-1111-4111-8111-111111111111';
    const actorId = '22222222-2222-4222-8222-222222222222';
    const tx = {
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: targetId,
          status: UserStatus.ACTIVE,
          deletedAt: null,
        }),
        count: jest.fn().mockResolvedValue(1),
      },
      userRoleAssignment: {
        findFirst: jest.fn().mockResolvedValue({ id: 'assignment-id' }),
      },
    };
    const prisma = {
      $transaction: jest
        .fn()
        .mockImplementation((callback: (client: typeof tx) => unknown) =>
          Promise.resolve(callback(tx)),
        ),
    } as unknown as PrismaService;
    const service = new AdminUsersService(prisma);

    try {
      await service.suspend(targetId, actorId, { reason: 'Prueba de protección' });
      throw new Error('La suspensión debía ser rechazada.');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).getStatus()).toBe(HttpStatus.CONFLICT);
      expect((error as AppException).getResponse()).toMatchObject({
        code: 'LAST_PLATFORM_ADMIN',
      });
    }

    expect(tx.user.count).toHaveBeenCalledTimes(1);
  });
});
