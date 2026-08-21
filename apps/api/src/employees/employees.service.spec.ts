import { EmployeeRegistrationStatus, EmploymentStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/types/authenticated-user';
import type { CompanyAccessService } from '../authorization/company-access.service';
import type { PrismaService } from '../prisma/prisma.service';
import { EmployeesService } from './employees.service';

describe('EmployeesService — transacciones', () => {
  it('TX-P0-001: revierte edición FINALIZED si falla la creación de trazabilidad', async () => {
    const state = { firstNames: 'Nombre original', changeSets: 0 };
    const current = {
      id: '82b51c28-c430-4fe9-8994-027d15ba2d3a',
      companyId: '1d498c5a-9d70-43a8-a9b4-fea1639e01bd',
      registrationStatus: EmployeeRegistrationStatus.FINALIZED,
      employmentStatus: EmploymentStatus.ACTIVE,
      rowVersion: 3,
      firstNames: state.firstNames,
    };
    const transactionClient = {
      employee: {
        findFirst: jest.fn().mockImplementation(() => ({ ...current, firstNames: state.firstNames })),
        updateMany: jest.fn().mockImplementation(({ data }: { data: { firstNames?: string } }) => {
          if (data.firstNames) state.firstNames = data.firstNames;
          return { count: 1 };
        }),
      },
      employeeChangeSet: {
        create: jest.fn().mockImplementation(() => {
          state.changeSets += 1;
          return { id: '2305d138-fc26-4717-b055-737645b4c99e' };
        }),
      },
      employeeChangeField: {
        createMany: jest.fn().mockRejectedValue(new Error('Fallo de trazabilidad simulado')),
      },
      auditLog: { create: jest.fn() },
    };
    const prisma = {
      userRoleAssignment: { findFirst: jest.fn().mockResolvedValue({ id: 'admin-assignment' }) },
      $transaction: jest.fn().mockImplementation(async (operation: (tx: typeof transactionClient) => Promise<unknown>) => {
        const snapshot = { ...state };
        try {
          return await operation(transactionClient);
        } catch (error) {
          Object.assign(state, snapshot);
          throw error;
        }
      }),
    };
    const access = { assertAccess: jest.fn().mockResolvedValue(undefined) };
    const service = new EmployeesService(
      prisma as unknown as PrismaService,
      access as unknown as CompanyAccessService,
    );
    const admin = { id: '72d61f53-a4bb-4aa2-a220-e742c3cc670e' } as AuthenticatedUser;

    await expect(service.adminUpdateFinalized(current.id, {
      expectedVersion: 3,
      reason: 'Corrección controlada',
      changes: { firstNames: 'Nombre modificado' },
    }, admin)).rejects.toThrow('Fallo de trazabilidad simulado');

    expect(state.firstNames).toBe('Nombre original');
    expect(state.changeSets).toBe(0);
  });
});
