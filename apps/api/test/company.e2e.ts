import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CompanyClassificationService } from '../src/company-classification/company-classification.service';
import { PrismaService } from '../src/prisma/prisma.service';

const TEST_PASSWORD = 'CompanyP0!Secure2026';
const DEMO_PASSWORD = 'GestorDemoV1!2026';

interface LoginBody {
  accessToken: string;
}

interface RegisterBody {
  user: { id: string };
}

interface OnboardingBody {
  company: { id: string; rowVersion: number };
  assignment: { id: string; role: { code: string } };
  applicability: { profile: { code: string } };
}

describe('Empresa y onboarding P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let classification: CompanyClassificationService;
  let adminAccessToken: string;
  let auditorAccessToken: string;
  let managerAccessToken: string;
  let managerId: string;
  let duplicateManagerId: string;
  let companyId: string;
  let demoCompanyId: string;
  let rowVersion = 1;
  const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const managerEmail = `company.manager.${runId}@test.local`;
  const duplicateManagerEmail = `company.duplicate.${runId}@test.local`;
  const testUserIds: string[] = [];
  const testStartedAt = new Date();
  const documentNumber = `901${runId.slice(-7)}`;

  const companyPayload = {
    legalName: `Empresa Onboarding P0 ${runId} S.A.S.`,
    tradeName: `Empresa P0 ${runId}`,
    personType: 'LEGAL',
    documentType: 'NIT',
    documentNumber,
    taxRegime: 'Régimen ordinario',
    legalRepresentative: 'Laura Representante P0',
    sgsstResponsible: 'Carlos Responsable P0',
    sgsstEmail: `sgsst.${runId}@test.local`,
    companyEmail: `empresa.${runId}@test.local`,
    phone: '+57 601 555 0101',
    declaredWorkerCount: 8,
    riskClass: 2,
    ciiuCode: '6201',
    economicActivity: 'Desarrollo de sistemas informáticos para pruebas.',
    department: 'Cundinamarca',
    city: 'Bogotá',
    address: 'Calle 100 # 10-20',
    website: 'https://example.test',
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    classification = app.get(CompanyClassificationService);

    const demoCompany = await prisma.company.findUnique({
      where: { documentNormalized: '9009998881' },
    });
    if (!demoCompany) throw new Error('El seed V1.0 debe existir para las pruebas de empresa.');
    demoCompanyId = demoCompany.id;

    const [adminLogin, auditorLogin] = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'admin@demo.gestor-sgsst.local', password: DEMO_PASSWORD })
        .expect(HttpStatus.OK),
      request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'auditor@demo.gestor-sgsst.local', password: DEMO_PASSWORD })
        .expect(HttpStatus.OK),
    ]);
    adminAccessToken = (adminLogin.body as LoginBody).accessToken;
    auditorAccessToken = (auditorLogin.body as LoginBody).accessToken;

    const registration = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'María',
        lastName: 'Supervisora P0',
        email: managerEmail,
        password: TEST_PASSWORD,
        registrationIntent: 'COMPANY_MANAGER',
      })
      .expect(HttpStatus.CREATED);
    managerId = (registration.body as RegisterBody).user.id;
    testUserIds.push(managerId);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: managerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    managerAccessToken = (login.body as LoginBody).accessToken;
  });

  afterAll(async () => {
    if (companyId) {
      await prisma.auditLog.deleteMany({ where: { companyId } });
      await prisma.companyWorkCenter.deleteMany({ where: { companyId } });
      await prisma.companyPosition.deleteMany({ where: { companyId } });
      await prisma.companyCostCenter.deleteMany({ where: { companyId } });
      await prisma.userRoleAssignment.deleteMany({ where: { companyId } });
      await prisma.company.delete({ where: { id: companyId } });
    }
    if (testUserIds.length) {
      await prisma.auditLog.deleteMany({ where: { entityId: { in: testUserIds } } });
      await prisma.userSession.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.userRoleAssignment.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.userProfile.deleteMany({ where: { userId: { in: testUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: testUserIds } } });
    }
    const seededUsers = await prisma.user.findMany({
      where: {
        emailNormalized: {
          in: [
            'admin@demo.gestor-sgsst.local',
            'auditor@demo.gestor-sgsst.local',
          ],
        },
      },
      select: { id: true },
    });
    await prisma.userSession.deleteMany({
      where: {
        userId: { in: seededUsers.map(({ id }) => id) },
        createdAt: { gte: testStartedAt },
      },
    });
    await app.close();
  });

  it('COMPANY-P0-001: COMPANY_MANAGER puede completar onboarding', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/onboarding/company')
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send(companyPayload)
      .expect(HttpStatus.CREATED);
    const body = response.body as OnboardingBody;
    companyId = body.company.id;
    rowVersion = body.company.rowVersion;
    expect(body.applicability.profile.code).toBe('BASIC_7');
  });

  it('COMPANY-P0-002: AUDITOR no puede completar onboarding empresarial', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/onboarding/company')
      .set('Authorization', `Bearer ${auditorAccessToken}`)
      .send({ ...companyPayload, documentNumber: `${documentNumber}9` })
      .expect(HttpStatus.FORBIDDEN);
    expect(response.body.code).toBe('COMPANY_ONBOARDING_NOT_ALLOWED');
  });

  it('COMPANY-P0-003: onboarding crea Company + SUPERVISOR en una transacción', async () => {
    const [company, assignments, logs] = await Promise.all([
      prisma.company.count({ where: { id: companyId, createdBy: managerId } }),
      prisma.userRoleAssignment.findMany({
        where: { userId: managerId, companyId, active: true, role: { code: 'SUPERVISOR' } },
      }),
      prisma.auditLog.count({
        where: { companyId, action: 'COMPANY_ONBOARDING_COMPLETED' },
      }),
    ]);
    expect(company).toBe(1);
    expect(assignments).toHaveLength(1);
    expect(logs).toBe(1);
  });

  it('COMPANY-P0-004: NIT duplicado es rechazado', async () => {
    const registration = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        firstName: 'Duplicado',
        lastName: 'Empresa P0',
        email: duplicateManagerEmail,
        password: TEST_PASSWORD,
        registrationIntent: 'COMPANY_MANAGER',
      })
      .expect(HttpStatus.CREATED);
    duplicateManagerId = (registration.body as RegisterBody).user.id;
    testUserIds.push(duplicateManagerId);
    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: duplicateManagerEmail, password: TEST_PASSWORD })
      .expect(HttpStatus.OK);
    const response = await request(app.getHttpServer())
      .post('/api/v1/onboarding/company')
      .set('Authorization', `Bearer ${(login.body as LoginBody).accessToken}`)
      .send({ ...companyPayload, documentNumber: ` ${documentNumber.slice(0, 3)}-${documentNumber.slice(3)} ` })
      .expect(HttpStatus.CONFLICT);
    expect(response.body.code).toBe('COMPANY_ALREADY_EXISTS');
    expect(await prisma.company.count({ where: { createdBy: duplicateManagerId } })).toBe(0);
  });

  it('COMPANY-P0-005: un usuario no puede repetir onboarding', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/onboarding/company')
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send({ ...companyPayload, documentNumber: `${documentNumber}8` })
      .expect(HttpStatus.CONFLICT);
    expect(response.body.code).toBe('ONBOARDING_ALREADY_COMPLETED');
  });

  it('COMPANY-P0-006: 8 trabajadores / Riesgo II => BASIC_7', async () => {
    expect((await classification.classify(8, 2)).profile.code).toBe('BASIC_7');
  });

  it('COMPANY-P0-007: 25 trabajadores / Riesgo III => INTERMEDIATE_21', async () => {
    expect((await classification.classify(25, 3)).profile.code).toBe('INTERMEDIATE_21');
  });

  it('COMPANY-P0-008: 8 trabajadores / Riesgo V => FULL', async () => {
    expect((await classification.classify(8, 5)).profile.code).toBe('FULL');
  });

  it('COMPANY-P0-009: 80 trabajadores / Riesgo I => FULL', async () => {
    expect((await classification.classify(80, 1)).profile.code).toBe('FULL');
  });

  it('COMPANY-P0-010: Supervisor Empresa A no consulta Empresa B', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/companies/${demoCompanyId}`)
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .expect(HttpStatus.NOT_FOUND);
    expect(response.body.code).toBe('COMPANY_NOT_FOUND');
  });

  it('COMPANY-P0-011: Auditor no modifica empresa', async () => {
    const demo = await prisma.company.findUniqueOrThrow({ where: { id: demoCompanyId } });
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/companies/${demoCompanyId}`)
      .set('Authorization', `Bearer ${auditorAccessToken}`)
      .send({ expectedVersion: demo.rowVersion, tradeName: 'Cambio no autorizado' })
      .expect(HttpStatus.NOT_FOUND);
    expect(response.body.code).toBe('COMPANY_NOT_FOUND');
  });

  it('COMPANY-P0-012: cambio de trabajadores genera AuditLog', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/companies/${companyId}`)
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send({ expectedVersion: rowVersion, declaredWorkerCount: 30 })
      .expect(HttpStatus.OK);
    rowVersion = response.body.company.rowVersion as number;
    expect(response.body.applicability.profile.code).toBe('INTERMEDIATE_21');
    const log = await prisma.auditLog.findFirst({
      where: { companyId, action: 'COMPANY_CLASSIFICATION_DATA_CHANGED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(log?.beforeData).toMatchObject({ declaredWorkerCount: 8 });
    expect(log?.afterData).toMatchObject({ declaredWorkerCount: 30 });
  });

  it('COMPANY-P0-013: cambio de riesgo genera AuditLog', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/companies/${companyId}`)
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send({ expectedVersion: rowVersion, riskClass: 5 })
      .expect(HttpStatus.OK);
    rowVersion = response.body.company.rowVersion as number;
    expect(response.body.applicability.profile.code).toBe('FULL');
    const log = await prisma.auditLog.findFirst({
      where: { companyId, action: 'COMPANY_CLASSIFICATION_DATA_CHANGED' },
      orderBy: { createdAt: 'desc' },
    });
    expect(log?.beforeData).toMatchObject({ riskClass: 2 });
    expect(log?.afterData).toMatchObject({ riskClass: 5 });
  });

  it('COMPANY-P0-014: concurrencia incorrecta devuelve 409', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/companies/${companyId}`)
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send({ expectedVersion: rowVersion - 1, tradeName: 'Versión obsoleta' })
      .expect(HttpStatus.CONFLICT);
    expect(response.body.code).toBe('RESOURCE_MODIFIED');
  });

  it('COMPANY-P0-015: PLATFORM_ADMIN puede consultar empresa según permisos', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/companies/${companyId}`)
      .set('Authorization', `Bearer ${adminAccessToken}`)
      .expect(HttpStatus.OK);
    expect(response.body.id).toBe(companyId);
    expect(response.body.canManage).toBe(true);
  });

  it('COMPANY-P0-016: Supervisor administra catálogos de su empresa', async () => {
    const [workCenter, position, costCenter] = await Promise.all([
      request(app.getHttpServer())
        .post(`/api/v1/companies/${companyId}/work-centers`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({ name: `Sede P0 ${runId}`, address: 'Calle 1', city: 'Bogotá' })
        .expect(HttpStatus.CREATED),
      request(app.getHttpServer())
        .post(`/api/v1/companies/${companyId}/positions`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({ name: `Cargo P0 ${runId}`, riskLevel: 2 })
        .expect(HttpStatus.CREATED),
      request(app.getHttpServer())
        .post(`/api/v1/companies/${companyId}/cost-centers`)
        .set('Authorization', `Bearer ${managerAccessToken}`)
        .send({ code: `P0-${runId.slice(-5)}`, name: 'Centro de costo P0' })
        .expect(HttpStatus.CREATED),
    ]);
    expect(workCenter.body.companyId).toBe(companyId);
    expect(position.body.companyId).toBe(companyId);
    expect(costCenter.body.companyId).toBe(companyId);
  });

  it('COMPANY-P0-017: Supervisor no administra catálogos de Empresa B', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/companies/${demoCompanyId}/work-centers`)
      .set('Authorization', `Bearer ${managerAccessToken}`)
      .send({ name: `Intrusión P0 ${runId}` })
      .expect(HttpStatus.NOT_FOUND);
    expect(response.body.code).toBe('COMPANY_NOT_FOUND');
  });
});
