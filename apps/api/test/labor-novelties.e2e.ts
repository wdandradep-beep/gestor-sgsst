import { HttpStatus, INestApplication } from '@nestjs/common';
import { LaborNoveltyStatus, LaborNoveltyType } from '@prisma/client';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const DEMO_PASSWORD = 'GestorDemoV1!2026';

interface LoginBody { accessToken: string }

describe('Novedades laborales como insumo de nómina P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let supervisorToken: string;
  let auditorToken: string;
  let employeeId: string;
  let createdNoveltyId: string;
  const testStartedAt = new Date();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const employee = await prisma.employee.findFirst({
      where: { company: { documentNormalized: '9009998881' }, deletedAt: null },
      orderBy: { createdAt: 'asc' },
      select: { id: true },
    });
    if (!employee) throw new Error('El seed debe crear al menos un empleado demo.');
    employeeId = employee.id;

    const [supervisorLogin, auditorLogin] = await Promise.all([
      request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'supervisor@empresa-demo.local', password: DEMO_PASSWORD }).expect(HttpStatus.OK),
      request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'auditor@demo.gestor-sgsst.local', password: DEMO_PASSWORD }).expect(HttpStatus.OK),
    ]);
    supervisorToken = (supervisorLogin.body as LoginBody).accessToken;
    auditorToken = (auditorLogin.body as LoginBody).accessToken;
  });

  afterAll(async () => {
    if (createdNoveltyId) {
      await prisma.auditLog.deleteMany({ where: { entityType: 'EmployeeLaborNovelty', entityId: createdNoveltyId } });
      await prisma.employeeLaborNovelty.deleteMany({ where: { id: createdNoveltyId } });
    }
    await prisma.auditLog.deleteMany({ where: { entityType: 'EmployeeLaborNovelty', createdAt: { gte: testStartedAt } } });
    await prisma.userSession.deleteMany({ where: { createdAt: { gte: testStartedAt } } });
    await app.close();
  });

  it('NOVELTY-P0-001: Supervisor registra una novedad laboral', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/labor-novelties`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({
        type: LaborNoveltyType.INCAPACITY,
        status: LaborNoveltyStatus.REGISTERED,
        startDate: '2026-12-10',
        endDate: '2026-12-12',
        incapacityOrigin: 'Enfermedad común',
        issuingEntity: 'Entidad de prueba',
        authorizedDays: 3,
        observations: 'Novedad P0 para insumo de nómina.',
      })
      .expect(HttpStatus.CREATED);
    createdNoveltyId = response.body.id as string;
    expect(response.body.type).toBe(LaborNoveltyType.INCAPACITY);
    expect(response.body.authorizedDays).toBe(3);
    expect(response.body.rowVersion).toBe(1);
  });

  it('NOVELTY-P0-002: la consulta devuelve la novedad sin calcular nómina', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/labor-novelties`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    expect(response.body).toEqual(expect.arrayContaining([
      expect.objectContaining({ id: createdNoveltyId, type: LaborNoveltyType.INCAPACITY }),
    ]));
    expect(JSON.stringify(response.body)).not.toContain('liquidation');
    expect(JSON.stringify(response.body)).not.toContain('deduction');
  });

  it('NOVELTY-P0-003: una fecha final anterior se rechaza', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/labor-novelties`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ type: LaborNoveltyType.VACATION, startDate: '2026-12-20', endDate: '2026-12-19' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(response.body.code).toBe('INVALID_NOVELTY_DATES');
  });

  it('NOVELTY-P0-004: Auditor no accede al registro laboral sin permiso', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/labor-novelties`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('NOVELTY-P0-005: actualizar conserva trazabilidad y usa control de versión', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${employeeId}/labor-novelties/${createdNoveltyId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: 1, status: LaborNoveltyStatus.COMPLETED, observations: 'Cerrada P0.' })
      .expect(HttpStatus.OK);
    expect(response.body.status).toBe(LaborNoveltyStatus.COMPLETED);
    expect(response.body.rowVersion).toBe(2);

    const stale = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${employeeId}/labor-novelties/${createdNoveltyId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: 1, status: LaborNoveltyStatus.CANCELLED })
      .expect(HttpStatus.CONFLICT);
    expect(stale.body.code).toBe('RESOURCE_MODIFIED');
  });
});
