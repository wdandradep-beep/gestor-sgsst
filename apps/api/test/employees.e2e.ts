import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { EmployeeRegistrationStatus, EmploymentStatus, PersonType } from '@prisma/client';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';
import { StorageService } from '../src/storage/storage.service';

const DEMO_PASSWORD = 'GestorDemoV1!2026';

interface LoginBody { accessToken: string }

describe('Empleados, privacidad y soportes P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let storage: StorageService;
  let adminId: string;
  let adminToken: string;
  let supervisorToken: string;
  let auditorToken: string;
  let companyId: string;
  let companyBId: string;
  let employeeId: string;
  let employeeBId: string;
  let positionId: string;
  let workCenterId: string;
  let costCenterId: string;
  let rowVersion = 1;
  let currentDocumentId: string;
  let expiringDocumentId: string;
  let expiredDocumentId: string;
  let companyBDocumentId: string;
  const createdFileIds: string[] = [];
  const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const testStartedAt = new Date();

  const isoOffset = (days: number) => {
    const date = new Date();
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    storage = app.get(StorageService);

    const [admin, company, position, workCenter, costCenter] = await Promise.all([
      prisma.user.findUnique({ where: { emailNormalized: 'admin@demo.gestor-sgsst.local' } }),
      prisma.company.findUnique({ where: { documentNormalized: '9009998881' } }),
      prisma.companyPosition.findFirst({ where: { company: { documentNormalized: '9009998881' }, active: true } }),
      prisma.companyWorkCenter.findFirst({ where: { company: { documentNormalized: '9009998881' }, active: true } }),
      prisma.companyCostCenter.findFirst({ where: { company: { documentNormalized: '9009998881' }, active: true } }),
    ]);
    if (!admin || !company || !position || !workCenter || !costCenter) {
      throw new Error('El seed V1.0 debe existir antes de las pruebas P0 de empleados.');
    }
    adminId = admin.id;
    companyId = company.id;
    positionId = position.id;
    workCenterId = workCenter.id;
    costCenterId = costCenter.id;

    const [adminLogin, supervisorLogin, auditorLogin] = await Promise.all([
      request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'admin@demo.gestor-sgsst.local', password: DEMO_PASSWORD }).expect(HttpStatus.OK),
      request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'supervisor@empresa-demo.local', password: DEMO_PASSWORD }).expect(HttpStatus.OK),
      request(app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'auditor@demo.gestor-sgsst.local', password: DEMO_PASSWORD }).expect(HttpStatus.OK),
    ]);
    adminToken = (adminLogin.body as LoginBody).accessToken;
    supervisorToken = (supervisorLogin.body as LoginBody).accessToken;
    auditorToken = (auditorLogin.body as LoginBody).accessToken;

    const companyB = await prisma.company.create({
      data: {
        legalName: `Empresa Empleados B ${runId}`,
        personType: PersonType.LEGAL,
        documentType: 'NIT',
        documentNumber: `909${runId.slice(-7)}`,
        documentNormalized: `909${runId.slice(-7)}`,
        legalRepresentative: 'Representante B',
        sgsstResponsible: 'Responsable B',
        sgsstEmail: `b.${runId}@test.local`,
        companyEmail: `b.${runId}@test.local`,
        phone: '+57 601 000 0000',
        declaredWorkerCount: 5,
        riskClass: 1,
        ciiuCode: 'TEST',
        economicActivity: 'Pruebas multiempresa de empleados.',
        department: 'Antioquia',
        city: 'Medellín',
        address: 'Dirección B',
        createdBy: adminId,
      },
    });
    companyBId = companyB.id;
    const [positionB, workCenterB] = await Promise.all([
      prisma.companyPosition.create({ data: { companyId: companyBId, name: `Cargo B ${runId}` } }),
      prisma.companyWorkCenter.create({ data: { companyId: companyBId, name: `Sede B ${runId}` } }),
    ]);
    const createdB = await request(app.getHttpServer())
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyId: companyBId,
        documentType: 'CC',
        documentNumber: `B${runId}`,
        firstNames: 'Empleado',
        lastNames: 'Empresa B',
        birthDate: '1990-01-01',
        gender: 'Masculino',
        hireDate: '2024-01-01',
        contractType: 'Indefinido',
        positionId: positionB.id,
        occupation: 'Analista',
        workCenterId: workCenterB.id,
        eps: 'EPS B',
        arl: 'ARL B',
        pensionFund: 'Pensión B',
        department: 'Antioquia',
        city: 'Medellín',
      })
      .expect(HttpStatus.CREATED);
    employeeBId = createdB.body.id as string;
  });

  afterAll(async () => {
    const employeeIds = [employeeId, employeeBId].filter((id): id is string => Boolean(id));
    const fileRows = createdFileIds.length
      ? await prisma.file.findMany({ where: { id: { in: createdFileIds } }, select: { storageKey: true } })
      : [];
    await prisma.auditLog.deleteMany({ where: { OR: [{ companyId }, { companyId: companyBId }], createdAt: { gte: testStartedAt } } });
    if (employeeIds.length) {
      await prisma.employeeDocumentAccessGrant.deleteMany({ where: { document: { employeeId: { in: employeeIds } } } });
      await prisma.employeeDocument.deleteMany({ where: { employeeId: { in: employeeIds } } });
      await prisma.employeeChangeField.deleteMany({ where: { changeSet: { employeeId: { in: employeeIds } } } });
      await prisma.employeeChangeSet.deleteMany({ where: { employeeId: { in: employeeIds } } });
      await prisma.employeeStatusHistory.deleteMany({ where: { employeeId: { in: employeeIds } } });
      await prisma.employeePrivateHealth.deleteMany({ where: { employeeId: { in: employeeIds } } });
      await prisma.employee.deleteMany({ where: { id: { in: employeeIds } } });
    }
    if (createdFileIds.length) await prisma.file.deleteMany({ where: { id: { in: createdFileIds } } });
    for (const file of fileRows) await storage.delete(file.storageKey).catch(() => undefined);
    await prisma.companyPosition.deleteMany({ where: { companyId: companyBId } });
    await prisma.companyWorkCenter.deleteMany({ where: { companyId: companyBId } });
    await prisma.companyCostCenter.deleteMany({ where: { companyId: companyBId } });
    await prisma.company.deleteMany({ where: { id: companyBId } });
    const seedUsers = await prisma.user.findMany({
      where: { emailNormalized: { in: ['admin@demo.gestor-sgsst.local', 'supervisor@empresa-demo.local', 'auditor@demo.gestor-sgsst.local'] } },
      select: { id: true },
    });
    await prisma.userSession.deleteMany({ where: { userId: { in: seedUsers.map(({ id }) => id) }, createdAt: { gte: testStartedAt } } });
    await app.close();
  });

  it('EMP-P0-001/002: crear Employee no crea User y siempre inicia DRAFT', async () => {
    const usersBefore = await prisma.user.count();
    const response = await request(app.getHttpServer())
      .post('/api/v1/employees')
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({
        companyId,
        documentType: 'CC',
        documentNumber: `EMP${runId}`,
        firstNames: 'Camila',
        lastNames: 'Empleada P0',
        birthDate: '1994-06-15',
        gender: 'Femenino',
        hireDate: '2025-01-15',
        contractType: 'Término indefinido',
        occupation: 'Analista SG-SST',
        workCenterId,
        costCenterId,
        eps: 'EPS Demo',
        arl: 'ARL Demo',
        pensionFund: 'Fondo Demo',
      })
      .expect(HttpStatus.CREATED);
    employeeId = response.body.id as string;
    rowVersion = response.body.rowVersion as number;
    expect(response.body.registrationStatus).toBe(EmployeeRegistrationStatus.DRAFT);
    expect(await prisma.user.count()).toBe(usersBefore);
  });

  it('EMP-P0-003: Supervisor edita DRAFT de su empresa', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${employeeId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion, phone: '+57 310 555 0101' })
      .expect(HttpStatus.OK);
    rowVersion = response.body.rowVersion as number;
    expect(response.body.phone).toBe('+57 310 555 0101');
  });

  it('EMP-P0-004: Supervisor Empresa A no accede Employee Empresa B', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeBId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('EMP-P0-005: no finaliza Employee incompleto', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/finalize`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(response.body.code).toBe('EMPLOYEE_INCOMPLETE');
    expect(response.body.details.missingFields).toEqual(expect.arrayContaining(['positionId', 'department', 'city']));
  });

  it('EMP-P0-006: finalización válida cambia DRAFT -> FINALIZED', async () => {
    const updated = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${employeeId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion, positionId, department: 'Cundinamarca', city: 'Bogotá' })
      .expect(HttpStatus.OK);
    rowVersion = updated.body.rowVersion as number;
    const finalized = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/finalize`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion })
      .expect(HttpStatus.CREATED);
    rowVersion = finalized.body.rowVersion as number;
    expect(finalized.body.registrationStatus).toBe(EmployeeRegistrationStatus.FINALIZED);
    expect(finalized.body.finalizedAt).toBeTruthy();
  });

  it('EMP-P0-007: Supervisor visualiza FINALIZED', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    expect(response.body.registrationStatus).toBe(EmployeeRegistrationStatus.FINALIZED);
  });

  it('EMP-P0-008/009: Supervisor no modifica datos maestros FINALIZED por API', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/employees/${employeeId}`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion, firstNames: 'Intento' })
      .expect(HttpStatus.FORBIDDEN);
    expect(response.body.code).toBe('EMPLOYEE_FINALIZED');
  });

  it('EMP-P0-010: Admin no modifica FINALIZED sin reason', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ expectedVersion: rowVersion, changes: { firstNames: 'Sin motivo' } })
      .expect(HttpStatus.BAD_REQUEST);
    expect(response.body.code).toBe('VALIDATION_ERROR');
  });

  it('EMP-P0-011: Admin modifica FINALIZED con reason y crea EmployeeChangeSet', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ expectedVersion: rowVersion, reason: 'Corrección administrativa uno', changes: { firstNames: 'Camila Andrea' } })
      .expect(HttpStatus.OK);
    rowVersion = response.body.rowVersion as number;
    const set = await prisma.employeeChangeSet.findFirst({ where: { employeeId, reason: 'Corrección administrativa uno' }, include: { fields: true } });
    expect(set).not.toBeNull();
    expect(set?.fields).toHaveLength(1);
  });

  it('EMP-P0-012: cambio de 3 campos crea 1 change set + 3 detalles', async () => {
    const response = await request(app.getHttpServer())
      .patch(`/api/v1/admin/employees/${employeeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ expectedVersion: rowVersion, reason: 'Corrección administrativa triple', changes: { lastNames: 'Empleada Ajustada', phone: '+57 320 000 0000', educationLevel: 'Profesional' } })
      .expect(HttpStatus.OK);
    rowVersion = response.body.rowVersion as number;
    const set = await prisma.employeeChangeSet.findFirst({ where: { employeeId, reason: 'Corrección administrativa triple' }, include: { fields: true } });
    expect(set?.fields).toHaveLength(3);
  });

  it('EMP-P0-013/014: cambia estado laboral, conserva FINALIZED y crea historial', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/status`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion, status: EmploymentStatus.INACTIVE, reason: 'Retiro de prueba P0', effectiveDate: isoOffset(0) })
      .expect(HttpStatus.CREATED);
    rowVersion = response.body.rowVersion as number;
    expect(response.body.employmentStatus).toBe(EmploymentStatus.INACTIVE);
    expect(response.body.registrationStatus).toBe(EmployeeRegistrationStatus.FINALIZED);
    expect(await prisma.employeeStatusHistory.count({ where: { employeeId, toStatus: EmploymentStatus.INACTIVE } })).toBe(1);
  });

  it('EMP-P0-015: Auditor no obtiene información médica por defecto', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/private-health`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(HttpStatus.FORBIDDEN);
  });

  it('EMP-P0-016: información médica no aparece en GET /employees', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/v1/employees')
      .query({ companyId, pageSize: 25 })
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    const serialized = JSON.stringify(response.body);
    expect(serialized).not.toContain('conditionCiphertext');
    expect(serialized).not.toContain('conditionDetail');
    expect(serialized).not.toContain('privateHealth');
  });

  it('EMP-P0-017: dato sensible queda cifrado y no aparece plano en AuditLog', async () => {
    const secret = `Condición sensible ${runId}`;
    await request(app.getHttpServer())
      .put(`/api/v1/employees/${employeeId}/private-health`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ conditionReportStatus: 'YES', conditionDetail: secret, reason: 'Actualización médica autorizada' })
      .expect(HttpStatus.OK);
    const [health, logs] = await Promise.all([
      prisma.employeePrivateHealth.findUniqueOrThrow({ where: { employeeId } }),
      prisma.auditLog.findMany({ where: { entityType: 'EmployeePrivateHealth', companyId } }),
    ]);
    expect(health.conditionCiphertext?.toString()).not.toContain(secret);
    expect(JSON.stringify(logs)).not.toContain(secret);
    expect(JSON.stringify(logs)).toContain('[PROTEGIDO]');
  });

  it('DOC-P0-001: archivo >10 MB es rechazado', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/documents`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .field('category', 'OTHER')
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1, 0x41), { filename: 'grande.pdf', contentType: 'application/pdf' })
      .expect(HttpStatus.PAYLOAD_TOO_LARGE);
  });

  it('DOC-P0-002: formato o firma no permitida es rechazado', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/documents`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .field('category', 'OTHER')
      .attach('file', Buffer.from('no es un pdf'), { filename: 'falso.pdf', contentType: 'application/pdf' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(response.body.code).toBe('INVALID_DOCUMENT_FORMAT');
  });

  it('DOC-P0-003/005/006/007: carga soportes y calcula estados', async () => {
    const upload = async (name: string, expirationDate: string) =>
      request(app.getHttpServer())
        .post(`/api/v1/employees/${employeeId}/documents`)
        .set('Authorization', `Bearer ${supervisorToken}`)
        .field('category', 'CERTIFICATE')
        .field('expirationDate', expirationDate)
        .attach('file', Buffer.from(`%PDF-1.4\n${name}\n%%EOF`), { filename: `${name}.pdf`, contentType: 'application/pdf' })
        .expect(HttpStatus.CREATED);
    const [current, expiring, expired] = await Promise.all([
      upload('vigente', isoOffset(45)),
      upload('por-vencer', isoOffset(15)),
      upload('vencido', isoOffset(-2)),
    ]);
    currentDocumentId = current.body.id as string;
    expiringDocumentId = expiring.body.id as string;
    expiredDocumentId = expired.body.id as string;
    createdFileIds.push(current.body.file.id, expiring.body.file.id, expired.body.file.id);
    expect(current.body.documentStatus).toBe('CURRENT');
    expect(expiring.body.documentStatus).toBe('EXPIRING');
    expect(expired.body.documentStatus).toBe('EXPIRED');
  });

  it('DOC-P0-004: Supervisor Empresa A no descarga soporte Empresa B', async () => {
    const file = await prisma.file.create({
      data: { originalName: 'empresa-b.pdf', storageKey: `tests/${runId}/empresa-b.pdf`, mimeType: 'application/pdf', sizeBytes: 10n, sha256: 'a'.repeat(64), uploadedBy: adminId },
    });
    createdFileIds.push(file.id);
    const document = await prisma.employeeDocument.create({
      data: { companyId: companyBId, employeeId: employeeBId, fileId: file.id, category: 'OTHER', uploadedBy: adminId },
    });
    companyBDocumentId = document.id;
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeBId}/documents/${companyBDocumentId}/download`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('DOC-P0-008: archivado conserva físicamente el registro', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/documents/${currentDocumentId}/archive`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ reason: 'Archivo P0 sin eliminación' })
      .expect(HttpStatus.CREATED);
    const document = await prisma.employeeDocument.findUnique({ where: { id: currentDocumentId } });
    expect(document).not.toBeNull();
    expect(document?.archivedAt).not.toBeNull();
  });

  it('DOC-P0-009: Auditor sin grant no descarga soporte personal', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/documents/${expiredDocumentId}/download`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('DOC-P0-010: Auditor con grant descarga únicamente soporte autorizado', async () => {
    await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/documents/${expiringDocumentId}/access-grants`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({
        auditorUserId: (await prisma.user.findUniqueOrThrow({ where: { emailNormalized: 'auditor@demo.gestor-sgsst.local' } })).id,
        reason: 'Grant documental P0',
        validUntil: isoOffset(5),
      })
      .expect(HttpStatus.CREATED);
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/documents/${expiringDocumentId}/download`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(HttpStatus.OK);
    await request(app.getHttpServer())
      .get(`/api/v1/employees/${employeeId}/documents/${expiredDocumentId}/download`)
      .set('Authorization', `Bearer ${auditorToken}`)
      .expect(HttpStatus.NOT_FOUND);
  });

  it('CONC-P0-001: expectedVersion incorrecto devuelve 409', async () => {
    const response = await request(app.getHttpServer())
      .post(`/api/v1/employees/${employeeId}/status`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ expectedVersion: rowVersion - 1, status: EmploymentStatus.ACTIVE, reason: 'Versión obsoleta', effectiveDate: isoOffset(0) })
      .expect(HttpStatus.CONFLICT);
    expect(response.body.code).toBe('RESOURCE_MODIFIED');
  });
});
