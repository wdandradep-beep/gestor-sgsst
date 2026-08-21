import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { UserStatus } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CompanyAccessService } from '../src/authorization/company-access.service';
import { AppException } from '../src/common/errors/app.exception';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_PASSWORD = 'AuthP0!Secure2026';
const DEMO_PASSWORD = 'GestorDemoV1!2026';

interface RegisterBody {
  user: { id: string; status: UserStatus; email: string };
  message: string;
}

interface LoginBody {
  accessToken: string;
  refreshToken: string;
  user: { id: string; status: UserStatus; email: string };
}

interface AssignmentBody {
  assignment: { id: string };
  userStatus: UserStatus;
}

describe('Auth, RBAC y autorización multiempresa P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let companyAccess: CompanyAccessService;
  let adminId: string;
  let adminAccessToken: string;
  let companyAId: string;
  let companyBId: string;
  let supervisorId: string;
  let seededAuditorId: string;
  let managerId: string;
  let pendingAuditorId: string;
  let authorizedAuditorAssignmentId: string;
  const testUserIds: string[] = [];
  const testAssignmentIds: string[] = [];
  const testStartedAt = new Date();
  const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const managerEmail = `p0.manager.${runId}@test.local`;
  const pendingAuditorEmail = `p0.auditor.${runId}@test.local`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();

    prisma = app.get(PrismaService);
    companyAccess = app.get(CompanyAccessService);

    const [admin, supervisor, seededAuditor, companyA] = await Promise.all([
      prisma.user.findUnique({
        where: { emailNormalized: 'admin@demo.gestor-sgsst.local' },
      }),
      prisma.user.findUnique({
        where: { emailNormalized: 'supervisor@empresa-demo.local' },
      }),
      prisma.user.findUnique({
        where: { emailNormalized: 'auditor@demo.gestor-sgsst.local' },
      }),
      prisma.company.findUnique({ where: { documentNormalized: '9009998881' } }),
    ]);

    if (!admin || !supervisor || !seededAuditor || !companyA) {
      throw new Error('El seed V1.0 debe existir antes de ejecutar la integración P0.');
    }

    adminId = admin.id;
    supervisorId = supervisor.id;
    seededAuditorId = seededAuditor.id;
    companyAId = companyA.id;

    const adminLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: admin.email, password: DEMO_PASSWORD })
      .expect(HttpStatus.OK);
    adminAccessToken = (adminLogin.body as LoginBody).accessToken;

    const documentNormalized = `98${runId}`;
    const companyB = await prisma.company.create({
      data: {
        legalName: `Empresa B Prueba ${runId} S.A.S.`,
        tradeName: 'Empresa B P0',
        personType: 'LEGAL',
        documentType: 'NIT',
        documentNumber: documentNormalized,
        documentNormalized,
        legalRepresentative: 'Representante Prueba',
        sgsstResponsible: 'Responsable Prueba',
        sgsstEmail: `sgsst.${runId}@test.local`,
        companyEmail: `empresa.${runId}@test.local`,
        phone: '+57 601 000 0000',
        declaredWorkerCount: 5,
        riskClass: 1,
        ciiuCode: 'TEST',
        economicActivity: 'Empresa exclusiva para pruebas multiempresa.',
        department: 'Bogotá D.C.',
        city: 'Bogotá',
        address: 'Dirección de pruebas',
        createdBy: admin.id,
      },
    });
    companyBId = companyB.id;
  });

  afterAll(async () => {
    const idsForAuditLogs = [...testUserIds, ...testAssignmentIds];

    if (idsForAuditLogs.length > 0) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: idsForAuditLogs } } });
    }
    if (testUserIds.length > 0) {
      await prisma.userSession.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.userRoleAssignment.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.userProfile.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
    }

    await prisma.userSession.deleteMany({
      where: {
        userId: { in: [adminId, supervisorId, seededAuditorId] },
        createdAt: { gte: testStartedAt },
      },
    });
    if (companyBId) {
      await prisma.company.delete({ where: { id: companyBId } });
    }
    await app.close();
  });

  it('AUTH-P0-001: registro COMPANY_MANAGER queda ACTIVE', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Mónica',
        lastName: 'Manager P0',
        email: managerEmail,
        password: TEST_PASSWORD,
        registrationIntent: 'COMPANY_MANAGER',
      })
      .expect(HttpStatus.CREATED);
    const body = response.body as RegisterBody;

    expect(body.user.status).toBe(UserStatus.ACTIVE);
    managerId = body.user.id;
    testUserIds.push(managerId);
  });

  it('AUTH-P0-002: registro AUDITOR queda PENDING', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Álvaro',
        lastName: 'Auditor P0',
        email: pendingAuditorEmail,
        password: TEST_PASSWORD,
        registrationIntent: 'AUDITOR',
      })
      .expect(HttpStatus.CREATED);
    const body = response.body as RegisterBody;

    expect(body.user.status).toBe(UserStatus.PENDING);
    pendingAuditorId = body.user.id;
    testUserIds.push(pendingAuditorId);
  });

  it('AUTH-P0-003: no permite registro público como PLATFORM_ADMIN', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Falso',
        lastName: 'Administrador',
        email: `p0.admin.${runId}@test.local`,
        password: TEST_PASSWORD,
        registrationIntent: 'PLATFORM_ADMIN',
      })
      .expect(HttpStatus.BAD_REQUEST);

    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('AUTH-P0-004: rechaza correo duplicado ignorando mayúsculas', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Duplicada',
        lastName: 'P0',
        email: managerEmail.toUpperCase(),
        password: TEST_PASSWORD,
        registrationIntent: 'COMPANY_MANAGER',
      })
      .expect(HttpStatus.CONFLICT);

    expect(response.body.code).toBe('EMAIL_ALREADY_REGISTERED');
  });

  it('AUTH-P0-005: password y passwordHash nunca se devuelven', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: managerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const loginBody = login.body as LoginBody;
    const me = await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${loginBody.accessToken}`)
      .expect(HttpStatus.OK);
    const serialized = JSON.stringify({ login: login.body, me: me.body });

    expect(serialized).not.toContain('passwordHash');
    expect(serialized).not.toContain(TEST_PASSWORD);
  });

  it('AUTH-P0-006: usuario ACTIVE puede iniciar sesión', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: managerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const body = response.body as LoginBody;

    expect(body.accessToken).toEqual(expect.any(String));
    expect(body.refreshToken).toEqual(expect.any(String));
    expect(body.user.status).toBe(UserStatus.ACTIVE);
  });

  it('AUTH-P0-007: usuario SUSPENDED no puede iniciar sesión', async () => {
    const email = `p0.suspended.${runId}@test.local`;
    const registration = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Suspendida',
        lastName: 'P0',
        email,
        password: TEST_PASSWORD,
        registrationIntent: 'COMPANY_MANAGER',
      })
      .expect(HttpStatus.CREATED);
    const userId = (registration.body as RegisterBody).user.id;
    testUserIds.push(userId);
    await prisma.user.update({ where: { id: userId }, data: { status: UserStatus.SUSPENDED } });

    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: TEST_PASSWORD })
      .expect(HttpStatus.FORBIDDEN);

    expect(response.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('AUTH-P0-008: auditor PENDING no obtiene acceso empresarial', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: pendingAuditorEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.FORBIDDEN);

    expect(response.body.code).toBe('ACCOUNT_PENDING');
    expect(response.body.accessToken).toBeUndefined();
    expect(response.body.refreshToken).toBeUndefined();
  });

  it('AUTH-P0-009 y AUTH-P0-010: logout revoca sesión y refresh token', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: managerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const tokens = login.body as LoginBody;
    const sessionId = tokens.refreshToken.split('.')[0];

    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(HttpStatus.OK);

    const session = await prisma.userSession.findUniqueOrThrow({ where: { id: sessionId } });
    expect(session.revokedAt).not.toBeNull();

    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: tokens.refreshToken })
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('AUTH: refresh rota el token y rechaza reutilizar el anterior', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: managerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const original = login.body as LoginBody;
    const refreshed = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: original.refreshToken })
      .expect(HttpStatus.OK);
    const rotated = refreshed.body as LoginBody;

    expect(rotated.refreshToken).not.toBe(original.refreshToken);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: original.refreshToken })
      .expect(HttpStatus.UNAUTHORIZED);
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', `Bearer ${rotated.accessToken}`)
      .expect(HttpStatus.OK);
  });

  it('RBAC-P0-001: Supervisor no accede a endpoints admin', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'supervisor@empresa-demo.local', password: DEMO_PASSWORD })
      .expect(HttpStatus.OK);
    const tokens = login.body as LoginBody;

    await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('RBAC-P0-002: Auditor no accede a endpoints admin', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'auditor@demo.gestor-sgsst.local', password: DEMO_PASSWORD })
      .expect(HttpStatus.OK);
    const tokens = login.body as LoginBody;

    await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('RBAC-P0-003: PLATFORM_ADMIN puede administrar usuarios', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(HttpStatus.OK);

    expect(Array.isArray(response.body)).toBe(true);
  });

  it('COMPANY-SCOPE-P0-001: Supervisor Empresa A recibe 404 para Empresa B', async () => {
    await expect(companyAccess.assertAccess(supervisorId, companyAId)).resolves.toMatchObject({
      id: companyAId,
    });

    try {
      await companyAccess.assertAccess(supervisorId, companyBId);
      throw new Error('El acceso fuera de alcance debía fallar.');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).getStatus()).toBe(HttpStatus.NOT_FOUND);
    }
  });

  it('COMPANY-SCOPE-P0-002: Auditor Empresa A recibe 404 para Empresa B', async () => {
    await expect(companyAccess.assertAccess(seededAuditorId, companyAId)).resolves.toMatchObject({
      id: companyAId,
    });

    try {
      await companyAccess.assertAccess(seededAuditorId, companyBId);
      throw new Error('El acceso fuera de alcance debía fallar.');
    } catch (error: unknown) {
      expect(error).toBeInstanceOf(AppException);
      expect((error as AppException).getStatus()).toBe(HttpStatus.NOT_FOUND);
    }
  });

  it('ADMIN-P0-001: Admin autoriza Auditor + Empresa y lo activa', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/assignments`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        roleCode: 'AUDITOR',
        companyId: companyAId,
        reason: 'Autorización de integración P0',
      })
      .expect(HttpStatus.CREATED);
    const body = response.body as AssignmentBody;

    expect(body.userStatus).toBe(UserStatus.ACTIVE);
    authorizedAuditorAssignmentId = body.assignment.id;
    testAssignmentIds.push(authorizedAuditorAssignmentId);

    const user = await prisma.user.findUniqueOrThrow({ where: { id: pendingAuditorId } });
    expect(user.status).toBe(UserStatus.ACTIVE);
  });

  it('ADMIN-P0-002: asignación activa duplicada es rechazada', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/assignments`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({
        roleCode: 'AUDITOR',
        companyId: companyAId,
        reason: 'Intento duplicado P0',
      })
      .expect(HttpStatus.CONFLICT);

    expect(response.body.code).toBe('ACTIVE_ASSIGNMENT_EXISTS');
  });

  it('ADMIN-P0-003: suspender usuario revoca todas sus sesiones', async () => {
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: pendingAuditorEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const tokens = login.body as LoginBody;

    const suspended = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/suspend`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Suspensión de integración P0' })
      .expect(HttpStatus.OK);

    expect(suspended.body.revokedSessions).toBeGreaterThan(0);
    await request(app.getHttpServer())
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${tokens.accessToken}`)
      .expect(HttpStatus.UNAUTHORIZED);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: tokens.refreshToken })
      .expect(HttpStatus.UNAUTHORIZED);
  });

  it('ADMIN: reactivación no restaura una asignación revocada', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/reactivate`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Reactivación previa a revocación' })
      .expect(HttpStatus.OK);

    await request(app.getHttpServer())
      .delete(
        `/api/v1/admin/users/${pendingAuditorId}/assignments/${authorizedAuditorAssignmentId}`,
      )
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Revocación lógica de integración' })
      .expect(HttpStatus.OK);

    const assignment = await prisma.userRoleAssignment.findUniqueOrThrow({
      where: { id: authorizedAuditorAssignmentId },
    });
    expect(assignment.active).toBe(false);
    expect(assignment.revokedAt).not.toBeNull();

    await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/suspend`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Suspensión posterior a revocación' })
      .expect(HttpStatus.OK);
    const response = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${pendingAuditorId}/reactivate`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Intento sin asignación activa' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);

    expect(response.body.code).toBe('AUDITOR_ASSIGNMENT_REQUIRED');
    const assignmentAfter = await prisma.userRoleAssignment.findUniqueOrThrow({
      where: { id: authorizedAuditorAssignmentId },
    });
    expect(assignmentAfter.active).toBe(false);
  });

  it('ADMIN-P0-005: eliminación es lógica y conserva asignación histórica', async () => {
    const email = `p0.soft-delete.${runId}@test.local`;
    const registration = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Histórica',
        lastName: 'Auditor P0',
        email,
        password: TEST_PASSWORD,
        registrationIntent: 'AUDITOR',
      })
      .expect(HttpStatus.CREATED);
    const userId = (registration.body as RegisterBody).user.id;
    testUserIds.push(userId);

    const assignmentResponse = await request(app.getHttpServer())
      .post(`/api/v1/admin/users/${userId}/assignments`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ roleCode: 'AUDITOR', companyId: companyAId, reason: 'Historial P0' })
      .expect(HttpStatus.CREATED);
    const assignmentId = (assignmentResponse.body as AssignmentBody).assignment.id;
    testAssignmentIds.push(assignmentId);

    await request(app.getHttpServer())
      .delete(`/api/v1/admin/users/${userId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .send({ reason: 'Eliminación lógica P0' })
      .expect(HttpStatus.OK);

    const [user, assignment] = await Promise.all([
      prisma.user.findUnique({ where: { id: userId } }),
      prisma.userRoleAssignment.findUnique({ where: { id: assignmentId } }),
    ]);

    expect(user).not.toBeNull();
    expect(user?.status).toBe(UserStatus.SUSPENDED);
    expect(user?.deletedAt).not.toBeNull();
    expect(assignment).not.toBeNull();
    expect(assignment?.active).toBe(false);
    expect(assignment?.revokedAt).not.toBeNull();
  });
});
