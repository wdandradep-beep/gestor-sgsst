import { HttpStatus, INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { CompanyClassificationService } from '../src/company-classification/company-classification.service';
import { NormativeIntegrityService } from '../src/normative/normative-integrity.service';
import { PrismaService } from '../src/prisma/prisma.service';

const DEMO_PASSWORD = 'GestorDemoV1!2026';
const NON_EXISTENT_UUID = '11111111-1111-4111-8111-111111111111';

interface CatalogBody {
  catalogType: string;
  norm: { id: string; code: string };
  version: { id: string; status: string };
  profile: { code: string } | null;
  summary: { totalItems: number; totalWeight: string };
  cycles: Array<{
    code: string;
    totalItems: number;
    totalWeight: string;
    sections: Array<{
      items: Array<{ id: string; numeral: string; weight: string; createdAt?: unknown }>;
    }>;
  }>;
}

describe('Motor normativo y catálogo PHVA P0', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let classification: CompanyClassificationService;
  let integrity: NormativeIntegrityService;
  let supervisorToken: string;
  let demoCompanyId: string;
  let demoNormId: string;
  let demoVersionId: string;
  let officialNormId: string;
  let isolatedCompanyId: string;
  let inconsistentVersionId: string;
  const testStartedAt = new Date();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
    prisma = app.get(PrismaService);
    classification = app.get(CompanyClassificationService);
    integrity = app.get(NormativeIntegrityService);

    const [company, demoNorm, officialNorm, admin] = await Promise.all([
      prisma.company.findUnique({ where: { documentNormalized: '9009998881' } }),
      prisma.norm.findUnique({ where: { code: 'DEMO_TECHNICAL_SGSST' } }),
      prisma.norm.findUnique({ where: { code: 'RES_0312_2019' } }),
      prisma.user.findUnique({ where: { emailNormalized: 'admin@demo.gestor-sgsst.local' } }),
    ]);
    if (!company || !demoNorm || !officialNorm || !admin) {
      throw new Error('El seed normativo V1.0 debe existir para las pruebas P0.');
    }
    demoCompanyId = company.id;
    demoNormId = demoNorm.id;
    officialNormId = officialNorm.id;
    const demoVersion = await prisma.normVersion.findUniqueOrThrow({
      where: { normId_versionCode: { normId: demoNormId, versionCode: 'DEMO_V1' } },
    });
    demoVersionId = demoVersion.id;

    const login = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email: 'supervisor@empresa-demo.local', password: DEMO_PASSWORD })
      .expect(HttpStatus.OK);
    supervisorToken = login.body.accessToken as string;

    const suffix = `${Date.now()}`;
    const isolated = await prisma.company.create({
      data: {
        legalName: `Empresa aislada normativa ${suffix}`,
        personType: 'LEGAL',
        documentType: 'NIT',
        documentNumber: `NORM-${suffix}`,
        documentNormalized: `NORM${suffix}`,
        legalRepresentative: 'Representante técnico',
        sgsstResponsible: 'Responsable técnico',
        sgsstEmail: `sgsst.${suffix}@test.local`,
        companyEmail: `company.${suffix}@test.local`,
        phone: '6010000000',
        declaredWorkerCount: 8,
        riskClass: 2,
        ciiuCode: '0000',
        economicActivity: 'Fixture técnico de aislamiento.',
        department: 'Cundinamarca',
        city: 'Bogotá',
        address: 'Dirección técnica',
        createdBy: admin.id,
      },
    });
    isolatedCompanyId = isolated.id;

    const inconsistent = await prisma.normVersion.create({
      data: {
        normId: demoNormId,
        versionCode: `INCONSISTENT_${suffix}`,
        name: 'Versión inconsistente temporal',
        status: 'DRAFT',
      },
    });
    inconsistentVersionId = inconsistent.id;
  });

  afterAll(async () => {
    if (inconsistentVersionId) {
      await prisma.normVersion.delete({ where: { id: inconsistentVersionId } });
    }
    if (isolatedCompanyId) {
      await prisma.company.delete({ where: { id: isolatedCompanyId } });
    }
    const supervisor = await prisma.user.findUnique({
      where: { emailNormalized: 'supervisor@empresa-demo.local' },
      select: { id: true },
    });
    if (supervisor) {
      await prisma.userSession.deleteMany({
        where: { userId: supervisor.id, createdAt: { gte: testStartedAt } },
      });
    }
    await app.close();
  });

  it('NORM-P0-001/002: obtiene normas y versiones sin mezclar datos', async () => {
    const norms = await request(app.getHttpServer())
      .get('/api/v1/norms')
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    expect(norms.body).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'DEMO_TECHNICAL_SGSST' })]),
    );

    const versions = await request(app.getHttpServer())
      .get(`/api/v1/norms/${demoNormId}/versions`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    const versionBody = versions.body as Array<{ normId: string }>;
    expect(versionBody).toHaveLength(2);
    expect(versionBody.map((version) => version.normId)).toEqual([
      demoNormId,
      demoNormId,
    ]);
  });

  it('NORM-P0-003/004: devuelve PHVA ordenado y omite secciones vacías al filtrar', async () => {
    const response = await thisCatalog('BASIC_7');
    expect(response.cycles.map((cycle) => cycle.code)).toEqual(['P', 'H', 'V', 'A']);
    expect(response.cycles[2].sections).toHaveLength(0);
    expect(response.cycles[3].sections).toHaveLength(0);
    expect(response.cycles.flatMap((cycle) => cycle.sections).every((section) => section.items.length > 0)).toBe(true);
  });

  it.each([
    ['BASIC_7', 2],
    ['INTERMEDIATE_21', 4],
    ['FULL', 8],
  ])('NORM-P0-005/006/007: %s usa únicamente relaciones persistidas', async (profile, expected) => {
    const catalog = await thisCatalog(profile);
    const persisted = await prisma.applicabilityProfileItem.count({
      where: {
        profile: { normVersionId: demoVersionId, code: profile },
        visibleInUi: true,
        mode: { not: 'EXCLUDED' },
      },
    });
    expect(catalog.summary.totalItems).toBe(persisted);
    expect(catalog.summary.totalItems).toBe(expected);
  });

  it('NORM-P0-008: FULL no depende de los literales 60 o 71', async () => {
    const catalog = await thisCatalog('FULL');
    expect(catalog.summary.totalItems).toBe(8);
    expect(catalog.summary.totalItems).not.toBe(60);
    expect(catalog.summary.totalItems).not.toBe(71);
  });

  it.each([
    [8, 2, 'BASIC_7'],
    [25, 3, 'INTERMEDIATE_21'],
    [8, 5, 'FULL'],
    [80, 1, 'FULL'],
  ])('NORM-P0-009/010/011/012: %i trabajadores, riesgo %i => %s', async (workers, risk, profile) => {
    expect((await classification.classify(workers, risk)).profile.code).toBe(profile);
  });

  it('NORM-P0-013: catálogo empresarial ignora un profile enviado por frontend', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/companies/${demoCompanyId}/normative-catalog?profile=FULL`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    expect(response.body.companyClassification.profileCode).toBe('INTERMEDIATE_21');
    expect(response.body.catalog.summary.totalItems).toBe(4);
  });

  it('NORM-P0-014: Supervisor no obtiene catálogo contextual de otra empresa', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/companies/${isolatedCompanyId}/normative-catalog`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.NOT_FOUND);
    expect(response.body.code).toBe('COMPANY_NOT_FOUND');
  });

  it('NORM-P0-015: versión inexistente devuelve error controlado', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/norms/${demoNormId}/versions/${NON_EXISTENT_UUID}/catalog`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.NOT_FOUND);
    expect(response.body.code).toBe('NORM_VERSION_NOT_FOUND');
  });

  it('NORM-P0-016: ausencia de versión activa devuelve error controlado', async () => {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/norms/${officialNormId}/active-version`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.UNPROCESSABLE_ENTITY);
    expect(response.body.code).toBe('ACTIVE_NORM_VERSION_NOT_FOUND');
  });

  it('NORM-P0-017/018: serializa Decimal como string y no expone objetos Prisma', async () => {
    const catalog = await thisCatalog('FULL');
    const firstItem = catalog.cycles.flatMap((cycle) => cycle.sections).flatMap((section) => section.items)[0];
    expect(firstItem.weight).toBe('0.1');
    expect(typeof catalog.summary.totalWeight).toBe('string');
    expect(firstItem).not.toHaveProperty('createdAt');
    expect(firstItem).not.toHaveProperty('normVersionId');
    expect(firstItem).not.toHaveProperty('profileItems');
  });

  it('NORM-P0-019: fixture normativo conserva unicidad e idempotencia estructural', async () => {
    expect(await prisma.norm.count({ where: { code: 'DEMO_TECHNICAL_SGSST' } })).toBe(1);
    expect(await prisma.normVersion.count({ where: { normId: demoNormId, versionCode: 'DEMO_V1' } })).toBe(1);
    expect(await prisma.normItem.count({ where: { normVersionId: demoVersionId } })).toBe(8);
    expect(await prisma.applicabilityProfileItem.count({ where: { profile: { normVersionId: demoVersionId } } })).toBe(14);
  });

  it('NORM-P0-020: el validador detecta un catálogo inconsistente', async () => {
    const result = await integrity.validateVersion(inconsistentVersionId);
    expect(result.valid).toBe(false);
    expect(result.issues.map((issue) => issue.code)).toEqual(
      expect.arrayContaining(['VERSION_WITHOUT_CYCLES', 'MISSING_APPLICABILITY_PROFILE']),
    );
  });

  async function thisCatalog(profile: string): Promise<CatalogBody> {
    const response = await request(app.getHttpServer())
      .get(`/api/v1/norms/${demoNormId}/versions/${demoVersionId}/catalog`)
      .query({ profile })
      .set('Authorization', `Bearer ${supervisorToken}`)
      .expect(HttpStatus.OK);
    return response.body as CatalogBody;
  }
});
