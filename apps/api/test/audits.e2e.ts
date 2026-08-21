import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AuditStatus, Prisma, UserStatus } from '@prisma/client';
import { hash } from 'bcryptjs';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { PrismaService } from '../src/prisma/prisma.service';

const DEMO_PASSWORD = 'GestorDemoV1!2026';
const TEST_PASSWORD = 'AuditP0!Secure2026';
const OUTSIDE_UUID = '11111111-1111-4111-8111-111111111111';

type TokenBody = { accessToken: string };
type AuditBody = { id: string; rowVersion: number; snapshot: { totalItems: number } };
type EvaluationBody = {
  audit: { rowVersion: number; status: AuditStatus };
  summary: Record<string, number | string | null>;
  cycles: Array<{
    sections: Array<{
      items: Array<{
        id: string;
        rowVersion: number;
        answer: string;
        weight: string;
        latestResponse: { id: string; version: number } | null;
        latestReview: { status: string } | null;
        actions: { canEdit: boolean; canReview: boolean };
      }>;
    }>;
  }>;
};

describe('Auditorías, snapshot, evaluación PHVA y revisión P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let supervisorToken: string;
  let auditorToken: string;
  let secondAuditorToken: string;
  let adminToken: string;
  let companyId: string;
  let companyBId: string;
  let supervisorId: string;
  let auditorId: string;
  let secondAuditorId: string;
  let auditId: string;
  let otherAuditId: string;
  let companyBAuditId: string;
  let assignmentId: string;
  let evidenceId: string;
  let crossScopeEvidenceId: string;
  let originalWorkers: number;
  let originalRisk: number;
  let changedNormItemId: string;
  let originalNormTitle: string;
  const auditIds: string[] = [];
  const fileIds: string[] = [];
  const startedAt = new Date();
  const runId = `${Date.now()}${Math.floor(Math.random() * 1000)}`;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);

    const [company, supervisor, auditor, auditorRole, admin] = await Promise.all([
      prisma.company.findUnique({ where: { documentNormalized: '9009998881' } }),
      prisma.user.findUnique({ where: { emailNormalized: 'supervisor@empresa-demo.local' } }),
      prisma.user.findUnique({ where: { emailNormalized: 'auditor@demo.gestor-sgsst.local' } }),
      prisma.role.findUnique({ where: { code: 'AUDITOR' } }),
      prisma.user.findUnique({ where: { emailNormalized: 'admin@demo.gestor-sgsst.local' } }),
    ]);
    if (!company || !supervisor || !auditor || !auditorRole || !admin) {
      throw new Error('El seed V1.0 debe existir para ejecutar AUDIT P0.');
    }
    companyId = company.id;
    supervisorId = supervisor.id;
    auditorId = auditor.id;
    originalWorkers = company.declaredWorkerCount;
    originalRisk = company.riskClass;

    const secondAuditor = await prisma.user.create({
      data: {
        firstName: 'Auditor',
        lastName: `Temporal ${runId}`,
        email: `audit.p0.${runId}@test.local`,
        emailNormalized: `audit.p0.${runId}@test.local`,
        passwordHash: await hash(TEST_PASSWORD, 12),
        registrationIntent: 'AUDITOR',
        status: UserStatus.ACTIVE,
      },
    });
    secondAuditorId = secondAuditor.id;
    await prisma.userRoleAssignment.create({
      data: {
        userId: secondAuditor.id,
        roleId: auditorRole.id,
        companyId,
        assignedBy: admin.id,
      },
    });

    const companyB = await prisma.company.create({
      data: {
        legalName: `Empresa Audit B ${runId}`,
        personType: 'LEGAL',
        documentType: 'NIT',
        documentNumber: `AUD-${runId}`,
        documentNormalized: `AUD${runId}`,
        legalRepresentative: 'Representante B',
        sgsstResponsible: 'Responsable B',
        sgsstEmail: `sgsst.b.${runId}@test.local`,
        companyEmail: `company.b.${runId}@test.local`,
        phone: '6010000000',
        declaredWorkerCount: 8,
        riskClass: 2,
        ciiuCode: '0000',
        economicActivity: 'Fixture técnico temporal',
        department: 'Cundinamarca',
        city: 'Bogotá',
        address: 'Dirección temporal',
        createdBy: admin.id,
      },
    });
    companyBId = companyB.id;

    [supervisorToken, auditorToken, secondAuditorToken, adminToken] = await Promise.all([
      login('supervisor@empresa-demo.local', DEMO_PASSWORD),
      login('auditor@demo.gestor-sgsst.local', DEMO_PASSWORD),
      login(secondAuditor.email, TEST_PASSWORD),
      login('admin@demo.gestor-sgsst.local', DEMO_PASSWORD),
    ]);
  });

  afterAll(async () => {
    if (companyId) {
      await prisma.company.update({
        where: { id: companyId },
        data: { declaredWorkerCount: originalWorkers, riskClass: originalRisk },
      });
    }
    if (changedNormItemId) {
      await prisma.normItem.update({
        where: { id: changedNormItemId },
        data: { title: originalNormTitle },
      });
    }
    const ids = [...new Set(auditIds)];
    if (ids.length > 0) {
      const items = await prisma.auditItem.findMany({
        where: { auditId: { in: ids } },
        select: { id: true },
      });
      const itemIds = items.map(({ id }) => id);
      await prisma.auditLog.deleteMany({
        where: { createdAt: { gte: startedAt }, companyId: { in: [companyId, companyBId] } },
      });
      await prisma.auditItemReview.deleteMany({ where: { auditItemId: { in: itemIds } } });
      await prisma.auditEvidence.deleteMany({ where: { auditItemId: { in: itemIds } } });
      await prisma.auditItemResponse.deleteMany({ where: { auditItemId: { in: itemIds } } });
      await prisma.auditAssignment.deleteMany({ where: { auditId: { in: ids } } });
      await prisma.auditStatusHistory.deleteMany({ where: { auditId: { in: ids } } });
      await prisma.auditItem.deleteMany({ where: { auditId: { in: ids } } });
      await prisma.audit.deleteMany({ where: { id: { in: ids } } });
    }
    if (fileIds.length > 0) await prisma.file.deleteMany({ where: { id: { in: fileIds } } });
    if (secondAuditorId) {
      await prisma.userSession.deleteMany({ where: { userId: secondAuditorId } });
      await prisma.userRoleAssignment.deleteMany({ where: { userId: secondAuditorId } });
      await prisma.user.delete({ where: { id: secondAuditorId } });
    }
    await prisma.userSession.deleteMany({
      where: {
        userId: { in: [supervisorId, auditorId] },
        createdAt: { gte: startedAt },
      },
    });
    if (companyBId) await prisma.company.delete({ where: { id: companyBId } });
    await app.close();
  });

  it('AUDIT-P0-001/003/004/005/010: Supervisor crea snapshot desde BD y sin Auditor', async () => {
    const persisted = await prisma.applicabilityProfileItem.count({
      where: {
        profile: { normVersion: { status: 'ACTIVE' }, code: 'INTERMEDIATE_21' },
        visibleInUi: true,
        mode: { not: 'EXCLUDED' },
      },
    });
    const response = await createAudit(supervisorToken, companyId, `AUD-P0-${runId}`);
    const body = response.body as AuditBody;
    auditId = body.id;
    auditIds.push(auditId);
    expect(body.snapshot.totalItems).toBe(persisted);
    expect(body.snapshot.totalItems).not.toBe(60);
    expect(body.snapshot.totalItems).not.toBe(71);
    expect(await prisma.auditAssignment.count({ where: { auditId, active: true } })).toBe(0);
    expect(await prisma.auditItem.count({ where: { auditId } })).toBe(persisted);
  });

  it('AUDIT-P0-002: Auditor no crea auditoría', async () => {
    await createAudit(auditorToken, companyId, `DENIED-${runId}`, HttpStatus.NOT_FOUND);
  });

  it('AUDIT-P0-006/007/008: cambios posteriores no alteran snapshot', async () => {
    const before = await prisma.audit.findUniqueOrThrow({ where: { id: auditId } });
    const item = await prisma.auditItem.findFirstOrThrow({ where: { auditId } });
    const norm = await prisma.normItem.findUniqueOrThrow({ where: { id: item.sourceNormItemId } });
    changedNormItemId = norm.id;
    originalNormTitle = norm.title;
    await prisma.company.update({
      where: { id: companyId },
      data: { declaredWorkerCount: 80, riskClass: 5 },
    });
    await prisma.normItem.update({ where: { id: norm.id }, data: { title: `CAMBIO ${runId}` } });
    const after = await prisma.audit.findUniqueOrThrow({ where: { id: auditId } });
    const snapshotItem = await prisma.auditItem.findUniqueOrThrow({ where: { id: item.id } });
    expect(after.declaredWorkersSnapshot).toBe(before.declaredWorkersSnapshot);
    expect(after.riskClassSnapshot).toBe(before.riskClassSnapshot);
    expect(snapshotItem.titleSnapshot).toBe(item.titleSnapshot);
    await prisma.company.update({
      where: { id: companyId },
      data: { declaredWorkerCount: originalWorkers, riskClass: originalRisk },
    });
    await prisma.normItem.update({ where: { id: norm.id }, data: { title: originalNormTitle } });
  });

  it('AUDIT-P0-009: conflicto durante creación no deja una auditoría parcial', async () => {
    const countBefore = await prisma.audit.count({ where: { companyId } });
    await createAudit(supervisorToken, companyId, `AUD-P0-${runId}`, HttpStatus.CONFLICT);
    expect(await prisma.audit.count({ where: { companyId } })).toBe(countBefore);
  });

  it('STATE-P0-001/002/005: pasa DRAFT a IN_PROGRESS sin Auditor y registra historial', async () => {
    const detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'IN_PROGRESS', detail.rowVersion);
    const history = await prisma.auditStatusHistory.findMany({ where: { auditId } });
    expect(history.some(({ fromStatus, toStatus }) => fromStatus === 'DRAFT' && toStatus === 'IN_PROGRESS')).toBe(true);
  });

  it('ASSIGN-P0-001/002/003/004: valida identidad, rol, empresa y autoridad', async () => {
    let detail = await getAudit(auditId, supervisorToken);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/assignments`)
      .set(auth(supervisorToken))
      .send({ auditorUserId: supervisorId, expectedVersion: detail.rowVersion })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/assignments`)
      .set(auth(auditorToken))
      .send({ auditorUserId: auditorId, expectedVersion: detail.rowVersion })
      .expect(HttpStatus.NOT_FOUND);

    detail = await getAudit(auditId, supervisorToken);
    const assigned = await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/assignments`)
      .set(auth(supervisorToken))
      .send({ auditorUserId: auditorId, expectedVersion: detail.rowVersion })
      .expect(HttpStatus.CREATED);
    assignmentId = (assigned.body as { assignment: { id: string } }).assignment.id;
    expect(assignmentId).toBeTruthy();
  });

  it('ASSIGN-P0-005/006: solo el Auditor asignado accede a su evaluación', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/audits/${auditId}/evaluation`)
      .set(auth(secondAuditorToken))
      .expect(HttpStatus.NOT_FOUND);
    await request(app.getHttpServer())
      .get(`/api/v1/audits/${auditId}/evaluation`)
      .set(auth(auditorToken))
      .expect(HttpStatus.OK);
  });

  it('ASSIGN-P0-007: reasignar conserva la asignación histórica', async () => {
    const detail = await getAudit(auditId, supervisorToken);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/assignments`)
      .set(auth(supervisorToken))
      .send({ auditorUserId: secondAuditorId, expectedVersion: detail.rowVersion })
      .expect(HttpStatus.CREATED);
    const records = await prisma.auditAssignment.findMany({ where: { auditId } });
    expect(records).toHaveLength(2);
    expect(records.find(({ id }) => id === assignmentId)?.active).toBe(false);

    const next = await getAudit(auditId, supervisorToken);
    const reassigned = await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/assignments`)
      .set(auth(supervisorToken))
      .send({ auditorUserId: auditorId, expectedVersion: next.rowVersion })
      .expect(HttpStatus.CREATED);
    assignmentId = (reassigned.body as { assignment: { id: string } }).assignment.id;
  });

  it('STATE-P0-003/004: Auditor no cambia estado y transición inválida se rechaza', async () => {
    const detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, auditorToken, 'IN_REVIEW', detail.rowVersion, HttpStatus.NOT_FOUND);
    await transition(auditId, supervisorToken, 'FINALIZED', detail.rowVersion, HttpStatus.CONFLICT);
  });

  it('RESP-P0-001/002/003/004/007/008/009: aplica reglas, scope y concurrencia', async () => {
    let evaluation = await getEvaluation(auditId, auditorToken);
    const first = allItems(evaluation)[0];
    await respond(auditId, first.id, auditorToken, {
      answer: 'NON_COMPLIES', expectedVersion: first.rowVersion,
    }, HttpStatus.UNPROCESSABLE_ENTITY);
    await respond(auditId, first.id, auditorToken, {
      answer: 'NOT_APPLICABLE', expectedVersion: first.rowVersion,
    }, HttpStatus.UNPROCESSABLE_ENTITY);
    const saved = await respond(auditId, first.id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: first.rowVersion,
    });
    expect(saved.body.warnings).toHaveLength(1);
    expect(saved.body.response.authorRole).toBe('AUDITOR');
    await respond(auditId, first.id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: first.rowVersion,
    }, HttpStatus.CONFLICT);

    const other = await createAudit(supervisorToken, companyId, `OTHER-${runId}`);
    otherAuditId = (other.body as AuditBody).id;
    auditIds.push(otherAuditId);
    const otherDetail = await getAudit(otherAuditId, supervisorToken);
    await transition(otherAuditId, supervisorToken, 'IN_PROGRESS', otherDetail.rowVersion);
    const otherItem = allItems(await getEvaluation(otherAuditId, supervisorToken))[0];
    await respond(otherAuditId, otherItem.id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: otherItem.rowVersion,
    }, HttpStatus.NOT_FOUND);

    evaluation = await getEvaluation(auditId, auditorToken);
    expect(allItems(evaluation)[0].answer).toBe('COMPLIES');
  });

  it('RESP-P0-005/006 y SCORE-P0-001/002/003/004/005/006: versiona y calcula en backend con Decimal', async () => {
    let evaluation = await getEvaluation(auditId, auditorToken);
    const items = allItems(evaluation);
    await respond(auditId, items[0].id, auditorToken, {
      answer: 'NON_COMPLIES', observation: 'Hallazgo técnico', expectedVersion: items[0].rowVersion,
    });
    evaluation = await getEvaluation(auditId, auditorToken);
    const current = allItems(evaluation);
    await respond(auditId, current[1].id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: current[1].rowVersion,
    });
    await respond(auditId, current[2].id, auditorToken, {
      answer: 'NOT_APPLICABLE', justification: 'Fixture técnico justificado', expectedVersion: current[2].rowVersion,
    });
    await respond(auditId, current[3].id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: current[3].rowVersion,
    });
    const history = await request(app.getHttpServer())
      .get(`/api/v1/audits/${auditId}/items/${items[0].id}/responses`)
      .set(auth(auditorToken))
      .expect(HttpStatus.OK);
    expect(history.body).toHaveLength(2);
    expect(history.body[1].answer).toBe('COMPLIES');
    expect(history.body[0].answer).toBe('NON_COMPLIES');

    evaluation = await getEvaluation(auditId, auditorToken);
    expect(evaluation.summary.pendingItems).toBe(0);
    expect(typeof evaluation.summary.technicalScorePercent).toBe('string');
    const dbFirst = await prisma.auditItem.findUniqueOrThrow({ where: { id: items[0].id } });
    expect(dbFirst.currentScore.equals(new Prisma.Decimal(0))).toBe(true);
    expect(evaluation.summary.notApplicable).toBe(1);
    expect(evaluation.summary.scorePercent).not.toBeNull();
  });

  it('EVID-P0-001/002/003/004: controla asignación, tamaño y formato', async () => {
    const item = allItems(await getEvaluation(auditId, auditorToken))[1];
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/items/${item.id}/evidence`)
      .set(auth(secondAuditorToken))
      .attach('file', png(), { filename: 'evidencia.png', contentType: 'image/png' })
      .expect(HttpStatus.NOT_FOUND);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/items/${item.id}/evidence`)
      .set(auth(auditorToken))
      .attach('file', Buffer.from('contenido inválido'), { filename: 'falso.png', contentType: 'image/png' })
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/items/${item.id}/evidence`)
      .set(auth(auditorToken))
      .attach('file', Buffer.alloc(10 * 1024 * 1024 + 1), { filename: 'grande.png', contentType: 'image/png' })
      .expect(HttpStatus.PAYLOAD_TOO_LARGE);
    const uploaded = await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/items/${item.id}/evidence`)
      .set(auth(auditorToken))
      .field('description', 'Evidencia P0 temporal')
      .attach('file', png(), { filename: 'evidencia.png', contentType: 'image/png' })
      .expect(HttpStatus.CREATED);
    evidenceId = uploaded.body.id as string;
    const file = await prisma.auditEvidence.findUniqueOrThrow({ where: { id: evidenceId } });
    fileIds.push(file.fileId);
  });

  it('REVIEW-P0 solicitud y transición: evaluación completa entra a revisión por Supervisor', async () => {
    let detail = await getAudit(auditId, auditorToken);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/request-review`)
      .set(auth(auditorToken))
      .send({ expectedVersion: detail.rowVersion })
      .expect(HttpStatus.CREATED);
    detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'IN_REVIEW', detail.rowVersion);
  });

  it('REVIEW-P0-001/002/003/004/005/006: revisión append-only y modificación de Supervisor', async () => {
    let evaluation = await getEvaluation(auditId, supervisorToken);
    let items = allItems(evaluation);
    await review(auditId, items[0].id, auditorToken, 'APPROVED', items[0].rowVersion, undefined, HttpStatus.NOT_FOUND);
    await review(auditId, items[0].id, supervisorToken, 'APPROVED', items[0].rowVersion);
    evaluation = await getEvaluation(auditId, supervisorToken);
    items = allItems(evaluation);
    await review(auditId, items[1].id, supervisorToken, 'RETURNED', items[1].rowVersion, 'Debe corregirse');
    evaluation = await getEvaluation(auditId, supervisorToken);
    items = allItems(evaluation);
    const before = await prisma.auditItemResponse.findMany({ where: { auditItemId: items[3].id }, orderBy: { version: 'asc' } });
    await respond(auditId, items[3].id, supervisorToken, {
      answer: 'NON_COMPLIES', observation: 'Ajuste del Supervisor', expectedVersion: items[3].rowVersion,
    });
    const after = await prisma.auditItemResponse.findMany({ where: { auditItemId: items[3].id }, orderBy: { version: 'asc' } });
    expect(after).toHaveLength(before.length + 1);
    expect(after[0].answer).toBe(before[0].answer);
    expect(after.at(-1)?.authorRole).toBe('SUPERVISOR');
  });

  it('REVIEW-P0-011: una versión APPROVED no puede aprobarse nuevamente', async () => {
    const evaluation = await getEvaluation(auditId, supervisorToken);
    const approved = allItems(evaluation).find(
      (item) => item.latestReview?.status === 'APPROVED',
    );
    expect(approved).toBeDefined();
    expect(approved?.actions.canReview).toBe(false);
    const responseId = approved!.latestResponse!.id;
    const before = await prisma.auditItemReview.count({
      where: { responseId, status: 'APPROVED' },
    });
    const duplicate = await review(
      auditId,
      approved!.id,
      supervisorToken,
      'APPROVED',
      approved!.rowVersion,
      undefined,
      HttpStatus.CONFLICT,
    );
    expect(duplicate.body.code).toBe('AUDIT_RESPONSE_ALREADY_APPROVED');
    expect(
      await prisma.auditItemReview.count({
        where: { responseId, status: 'APPROVED' },
      }),
    ).toBe(before);
  });

  it('REVIEW-P0-012: una nueva versión puede recibir una nueva revisión', async () => {
    let evaluation = await getEvaluation(auditId, supervisorToken);
    let approved = allItems(evaluation).find(
      (item) => item.latestReview?.status === 'APPROVED',
    );
    const previousResponse = approved!.latestResponse!;
    await respond(auditId, approved!.id, supervisorToken, {
      answer: 'COMPLIES',
      expectedVersion: approved!.rowVersion,
    });

    evaluation = await getEvaluation(auditId, supervisorToken);
    approved = allItems(evaluation).find((item) => item.id === approved!.id);
    expect(approved?.latestResponse?.version).toBe(previousResponse.version + 1);
    expect(approved?.latestReview).toBeNull();
    expect(approved?.actions.canReview).toBe(true);

    await review(
      auditId,
      approved!.id,
      supervisorToken,
      'APPROVED',
      approved!.rowVersion,
    );
    const currentResponseId = approved!.latestResponse!.id;
    expect(
      await prisma.auditItemReview.count({
        where: { responseId: previousResponse.id, status: 'APPROVED' },
      }),
    ).toBe(1);
    expect(
      await prisma.auditItemReview.count({
        where: { responseId: currentResponseId, status: 'APPROVED' },
      }),
    ).toBe(1);
  });

  it('REVIEW-P0-007/008/009/010 y FINAL-P0-003: devolución mantiene visibilidad y bloqueos', async () => {
    let evaluation = await getEvaluation(auditId, supervisorToken);
    let items = allItems(evaluation);
    await review(auditId, items[2].id, supervisorToken, 'APPROVED', items[2].rowVersion);
    evaluation = await getEvaluation(auditId, supervisorToken);
    items = allItems(evaluation);
    await review(auditId, items[3].id, supervisorToken, 'APPROVED', items[3].rowVersion);
    const detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'FINALIZED', detail.rowVersion, HttpStatus.UNPROCESSABLE_ENTITY);
    await transition(auditId, supervisorToken, 'IN_PROGRESS', detail.rowVersion, HttpStatus.CREATED, 'Corrección requerida');

    evaluation = await getEvaluation(auditId, auditorToken);
    items = allItems(evaluation);
    expect(items).toHaveLength(4);
    const returned = items.find((item) => item.latestReview?.status === 'RETURNED');
    const approved = items.find((item) => item.latestReview?.status === 'APPROVED');
    expect(returned?.actions.canEdit).toBe(true);
    expect(approved?.actions.canEdit).toBe(false);
    await respond(auditId, approved!.id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: approved!.rowVersion,
    }, HttpStatus.FORBIDDEN);
    await respond(auditId, returned!.id, auditorToken, {
      answer: 'COMPLIES', expectedVersion: returned!.rowVersion,
    });
    evaluation = await getEvaluation(auditId, auditorToken);
    expect(allItems(evaluation).find(({ id }) => id === returned!.id)?.latestReview).toBeNull();
  });

  it('FINAL-P0-001/002/004/005/006/007/008 y STATE-P0-006/007: cierre y reapertura seguros', async () => {
    let detail = await getAudit(auditId, auditorToken);
    await transition(auditId, auditorToken, 'IN_REVIEW', detail.rowVersion, HttpStatus.NOT_FOUND);
    await request(app.getHttpServer())
      .post(`/api/v1/audits/${auditId}/request-review`)
      .set(auth(auditorToken))
      .send({ expectedVersion: detail.rowVersion })
      .expect(HttpStatus.CREATED);
    detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'IN_REVIEW', detail.rowVersion);
    let evaluation = await getEvaluation(auditId, supervisorToken);
    const pending = allItems(evaluation).find((item) => item.latestReview === null);
    detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'FINALIZED', detail.rowVersion, HttpStatus.UNPROCESSABLE_ENTITY);
    await review(auditId, pending!.id, supervisorToken, 'APPROVED', pending!.rowVersion);
    detail = await getAudit(auditId, supervisorToken);
    await transition(auditId, supervisorToken, 'FINALIZED', detail.rowVersion);
    expect((await getAudit(auditId, supervisorToken)).status).toBe('FINALIZED');
    evaluation = await getEvaluation(auditId, supervisorToken);
    await respond(auditId, allItems(evaluation)[0].id, supervisorToken, {
      answer: 'COMPLIES', expectedVersion: allItems(evaluation)[0].rowVersion,
    }, HttpStatus.FORBIDDEN);
    await transition(auditId, supervisorToken, 'REOPENED', (await getAudit(auditId, supervisorToken)).rowVersion, HttpStatus.NOT_FOUND, 'Intento');
    await transition(auditId, adminToken, 'REOPENED', (await getAudit(auditId, adminToken)).rowVersion, HttpStatus.UNPROCESSABLE_ENTITY);
    await transition(auditId, adminToken, 'REOPENED', (await getAudit(auditId, adminToken)).rowVersion, HttpStatus.CREATED, 'Corrección administrativa P0');
    expect(await prisma.auditStatusHistory.count({ where: { auditId } })).toBeGreaterThan(3);
    expect(await prisma.auditLog.count({ where: { entityId: auditId } })).toBeGreaterThan(3);
  });

  it('STATE-P0-008: CANCELED no admite edición ordinaria', async () => {
    const response = await createAudit(supervisorToken, companyId, `CANCEL-${runId}`);
    const canceledId = (response.body as AuditBody).id;
    auditIds.push(canceledId);
    const detail = await getAudit(canceledId, supervisorToken);
    await transition(canceledId, supervisorToken, 'CANCELED', detail.rowVersion, HttpStatus.CREATED, 'Cancelación P0');
    const item = allItems(await getEvaluation(canceledId, supervisorToken))[0];
    await respond(canceledId, item.id, supervisorToken, {
      answer: 'COMPLIES', expectedVersion: item.rowVersion,
    }, HttpStatus.FORBIDDEN);
  });

  it('EVID-P0-005/006: evidencia de otra empresa no revela existencia', async () => {
    const created = await createAudit(adminToken, companyBId, `AUD-B-${runId}`);
    companyBAuditId = (created.body as AuditBody).id;
    auditIds.push(companyBAuditId);
    const item = await prisma.auditItem.findFirstOrThrow({ where: { auditId: companyBAuditId } });
    const file = await prisma.file.create({
      data: {
        originalName: 'scope.png',
        storageKey: `tests/audit-${runId}.png`,
        mimeType: 'image/png',
        sizeBytes: BigInt(8),
        sha256: '0'.repeat(64),
        uploadedBy: supervisorId,
      },
    });
    fileIds.push(file.id);
    const evidence = await prisma.auditEvidence.create({
      data: {
        companyId: companyBId,
        auditItemId: item.id,
        fileId: file.id,
        uploadedBy: supervisorId,
      },
    });
    crossScopeEvidenceId = evidence.id;
    await request(app.getHttpServer())
      .get(`/api/v1/audits/${companyBAuditId}/items/${item.id}/evidence/${crossScopeEvidenceId}/download`)
      .set(auth(supervisorToken))
      .expect(HttpStatus.NOT_FOUND);
    await request(app.getHttpServer())
      .get(`/api/v1/audits/${OUTSIDE_UUID}/items/${OUTSIDE_UUID}/evidence/${OUTSIDE_UUID}/download`)
      .set(auth(supervisorToken))
      .expect(HttpStatus.NOT_FOUND);
  });

  async function login(email: string, password: string) {
    const response = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password })
      .expect(HttpStatus.OK);
    return (response.body as TokenBody).accessToken;
  }

  async function createAudit(token: string, targetCompanyId: string, code: string, status = HttpStatus.CREATED) {
    return request(app.getHttpServer())
      .post('/api/v1/audits')
      .set(auth(token))
      .send({
        companyId: targetCompanyId,
        code,
        name: `Auditoría técnica ${code}`,
        period: 2026,
        startDate: '2026-08-21',
        objective: 'Fixture técnico P0',
      })
      .expect(status);
  }

  async function getAudit(id: string, token: string) {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/audits/${id}`)
      .set(auth(token))
      .expect(HttpStatus.OK);
    return response.body as { id: string; status: AuditStatus; rowVersion: number };
  }

  async function getEvaluation(id: string, token: string) {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/audits/${id}/evaluation`)
      .set(auth(token))
      .expect(HttpStatus.OK);
    return response.body as EvaluationBody;
  }

  async function transition(
    id: string,
    token: string,
    toStatus: string,
    expectedVersion: number,
    expectedStatus = HttpStatus.CREATED,
    reason?: string,
  ) {
    return request(app.getHttpServer())
      .post(`/api/v1/audits/${id}/transitions`)
      .set(auth(token))
      .send({ toStatus, expectedVersion, reason })
      .expect(expectedStatus);
  }

  async function respond(
    id: string,
    itemId: string,
    token: string,
    body: Record<string, unknown>,
    expectedStatus = HttpStatus.OK,
  ) {
    return request(app.getHttpServer())
      .patch(`/api/v1/audits/${id}/items/${itemId}/response`)
      .set(auth(token))
      .send(body)
      .expect(expectedStatus);
  }

  async function review(
    id: string,
    itemId: string,
    token: string,
    status: string,
    expectedVersion: number,
    reason?: string,
    expectedStatus = HttpStatus.CREATED,
  ) {
    return request(app.getHttpServer())
      .post(`/api/v1/audits/${id}/items/${itemId}/reviews`)
      .set(auth(token))
      .send({ status, expectedVersion, reason })
      .expect(expectedStatus);
  }

  function allItems(evaluation: EvaluationBody) {
    return evaluation.cycles.flatMap((cycle) =>
      cycle.sections.flatMap((section) => section.items),
    );
  }

  function auth(token: string) {
    return { Authorization: `Bearer ${token}` };
  }

  function png() {
    return Buffer.from('89504e470d0a1a0a0000000d4948445200000001000000010806000000', 'hex');
  }
});
