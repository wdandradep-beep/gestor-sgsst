import { createHash } from 'node:crypto';

import {
  AuditStatus,
  EmployeeRegistrationStatus,
  EmploymentStatus,
  LaborNoveltyStatus,
  LaborNoveltyType,
  NormVersionStatus,
  PersonType,
  PrismaClient,
  RegistrationIntent,
  UserStatus,
} from '@prisma/client';
import { hash } from 'bcryptjs';

import { loadOfficialNormCatalog, OFFICIAL_CATALOG_PATH } from './norm-catalog';
import { seedTechnicalNormFixture } from './technical-norm-fixture';

const prisma = new PrismaClient();
const DEFAULT_DEMO_PASSWORD = 'GestorDemoV1!2026';
const demoPassword = process.env.DEMO_PASSWORD ?? DEFAULT_DEMO_PASSWORD;
const DEMO_COMPANY_DOCUMENT = '9009998881';
const DEMO_FILE_PREFIX = 'demo/seed-v1/';

const roles = [
  {
    code: 'PLATFORM_ADMIN',
    name: 'Administrador de plataforma',
    description: 'Administración global de la plataforma.',
  },
  {
    code: 'SUPERVISOR',
    name: 'Supervisor',
    description: 'Gestión y supervisión del SG-SST dentro de una empresa.',
  },
  {
    code: 'AUDITOR',
    name: 'Auditor',
    description: 'Evaluación autorizada para empresas asignadas.',
  },
] as const;

const permissions = [
  [
    'PLATFORM_USER_ADMIN',
    'Administrar usuarios de plataforma',
    'Administración global de estados y autorizaciones de usuarios.',
  ],
  ['USER_VIEW', 'Consultar usuarios', 'Consulta de usuarios dentro del alcance autorizado.'],
  ['USER_MANAGE', 'Gestionar usuarios', 'Administración de usuarios dentro del alcance autorizado.'],
  ['ROLE_VIEW', 'Consultar roles', 'Consulta de roles y asignaciones.'],
  ['ROLE_MANAGE', 'Gestionar roles', 'Administración de roles y permisos.'],
  ['COMPANY_VIEW', 'Consultar empresa', 'Consulta de información empresarial.'],
  ['COMPANY_MANAGE', 'Gestionar empresa', 'Administración de información empresarial.'],
  ['EMPLOYEE_VIEW', 'Consultar empleados', 'Consulta de empleados.'],
  ['EMPLOYEE_MANAGE', 'Gestionar empleados', 'Administración del registro de empleados.'],
  [
    'SENSITIVE_INFORMATION_VIEW',
    'Consultar información sensible',
    'Acceso controlado a información sensible dentro del alcance autorizado.',
  ],
  ['DOCUMENT_VIEW', 'Consultar documentos', 'Consulta de documentos autorizados.'],
  ['DOCUMENT_MANAGE', 'Gestionar documentos', 'Carga y administración de documentos.'],
  ['AUDIT_VIEW', 'Consultar auditorías', 'Consulta de auditorías autorizadas.'],
  ['AUDIT_MANAGE', 'Gestionar auditorías', 'Creación y administración de auditorías.'],
  ['AUDIT_EVALUATE', 'Evaluar auditorías', 'Registro de evaluaciones de auditoría.'],
  ['AUDIT_REVIEW', 'Revisar auditorías', 'Revisión de evaluaciones de auditoría.'],
  ['AUDIT_FINALIZE', 'Finalizar auditorías', 'Finalización del flujo de auditoría.'],
  ['AUDIT_REOPEN', 'Reabrir auditorías', 'Reapertura administrativa de auditorías finalizadas.'],
  ['TRACEABILITY_VIEW', 'Consultar trazabilidad', 'Consulta de historiales y trazabilidad.'],
  [
    'NORMATIVE_CATALOG_VIEW',
    'Consultar catálogo normativo',
    'Consulta de normas, versiones, perfiles y estructura PHVA.',
  ],
] as const;

const rolePermissionCodes: Readonly<Record<string, readonly string[]>> = {
  PLATFORM_ADMIN: permissions.map(([code]) => code),
  SUPERVISOR: [
    'USER_VIEW',
    'USER_MANAGE',
    'ROLE_VIEW',
    'COMPANY_VIEW',
    'COMPANY_MANAGE',
    'EMPLOYEE_VIEW',
    'EMPLOYEE_MANAGE',
    'SENSITIVE_INFORMATION_VIEW',
    'DOCUMENT_VIEW',
    'DOCUMENT_MANAGE',
    'AUDIT_VIEW',
    'AUDIT_MANAGE',
    'AUDIT_EVALUATE',
    'AUDIT_REVIEW',
    'AUDIT_FINALIZE',
    'TRACEABILITY_VIEW',
    'NORMATIVE_CATALOG_VIEW',
  ],
  AUDITOR: [
    'COMPANY_VIEW',
    'AUDIT_VIEW',
    'AUDIT_EVALUATE',
    'TRACEABILITY_VIEW',
    'NORMATIVE_CATALOG_VIEW',
  ],
};

const demoUsers = [
  {
    key: 'admin',
    firstName: 'Andrea',
    lastName: 'Administradora Demo',
    email: 'admin@demo.gestor-sgsst.local',
    intent: null,
    phone: '+57 300 000 1001',
    profession: 'Administración de sistemas',
    jobTitle: 'Administradora de plataforma',
  },
  {
    key: 'supervisor',
    firstName: 'Sofía',
    lastName: 'Supervisora Demo',
    email: 'supervisor@empresa-demo.local',
    intent: RegistrationIntent.COMPANY_MANAGER,
    phone: '+57 300 000 1002',
    profession: 'Seguridad y Salud en el Trabajo',
    jobTitle: 'Responsable SG-SST',
  },
  {
    key: 'auditor',
    firstName: 'Andrés',
    lastName: 'Auditor Demo',
    email: 'auditor@demo.gestor-sgsst.local',
    intent: RegistrationIntent.AUDITOR,
    phone: '+57 300 000 1003',
    profession: 'Auditoría de sistemas de gestión',
    jobTitle: 'Auditor SG-SST',
  },
] as const;

interface EmployeeSeed {
  firstNames: string;
  lastNames: string;
  birthDate: string;
  gender: string;
  position: string;
  workCenter: string;
  costCenter: string;
  registrationStatus: EmployeeRegistrationStatus;
  employmentStatus: EmploymentStatus;
}

const employeeSeeds: EmployeeSeed[] = [
  {
    firstNames: 'Laura',
    lastNames: 'Mendoza Ríos',
    birthDate: '1988-04-12',
    gender: 'Femenino',
    position: 'Gerente de operaciones',
    workCenter: 'Sede principal',
    costCenter: 'ADM',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Carlos',
    lastNames: 'Ramírez Soto',
    birthDate: '1991-09-23',
    gender: 'Masculino',
    position: 'Coordinador SG-SST',
    workCenter: 'Sede principal',
    costCenter: 'SST',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Natalia',
    lastNames: 'Gómez Peña',
    birthDate: '1994-02-18',
    gender: 'Femenino',
    position: 'Analista administrativo',
    workCenter: 'Sede principal',
    costCenter: 'ADM',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Diego',
    lastNames: 'Castro León',
    birthDate: '1987-11-06',
    gender: 'Masculino',
    position: 'Técnico de operaciones',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Valentina',
    lastNames: 'Torres Díaz',
    birthDate: '1996-06-30',
    gender: 'Femenino',
    position: 'Operario de planta',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Miguel',
    lastNames: 'Herrera Cruz',
    birthDate: '1985-03-15',
    gender: 'Masculino',
    position: 'Operario de planta',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Paula',
    lastNames: 'Vargas Mora',
    birthDate: '1993-08-09',
    gender: 'Femenino',
    position: 'Auxiliar de logística',
    workCenter: 'Centro logístico',
    costCenter: 'LOG',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Julián',
    lastNames: 'Rojas Silva',
    birthDate: '1990-12-01',
    gender: 'Masculino',
    position: 'Auxiliar de logística',
    workCenter: 'Centro logístico',
    costCenter: 'LOG',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Camila',
    lastNames: 'Ortiz Melo',
    birthDate: '1989-01-22',
    gender: 'Femenino',
    position: 'Analista administrativo',
    workCenter: 'Sede principal',
    costCenter: 'ADM',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.INACTIVE,
  },
  {
    firstNames: 'Felipe',
    lastNames: 'Martínez Gil',
    birthDate: '1986-07-14',
    gender: 'Masculino',
    position: 'Técnico de operaciones',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.INACTIVE,
  },
  {
    firstNames: 'Diana',
    lastNames: 'Suárez Pardo',
    birthDate: '1992-10-28',
    gender: 'Femenino',
    position: 'Auxiliar de logística',
    workCenter: 'Centro logístico',
    costCenter: 'LOG',
    registrationStatus: EmployeeRegistrationStatus.FINALIZED,
    employmentStatus: EmploymentStatus.INACTIVE,
  },
  {
    firstNames: 'Mateo',
    lastNames: 'Acosta Ruiz',
    birthDate: '1998-05-17',
    gender: 'Masculino',
    position: 'Operario de planta',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.DRAFT,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Mariana',
    lastNames: 'López Cárdenas',
    birthDate: '1997-03-03',
    gender: 'Femenino',
    position: 'Analista administrativo',
    workCenter: 'Sede principal',
    costCenter: 'ADM',
    registrationStatus: EmployeeRegistrationStatus.DRAFT,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Sebastián',
    lastNames: 'Navarro Parra',
    birthDate: '1995-09-11',
    gender: 'Masculino',
    position: 'Técnico de operaciones',
    workCenter: 'Planta industrial',
    costCenter: 'OPS',
    registrationStatus: EmployeeRegistrationStatus.DRAFT,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
  {
    firstNames: 'Isabella',
    lastNames: 'Cortés Vega',
    birthDate: '1999-11-25',
    gender: 'Femenino',
    position: 'Auxiliar de logística',
    workCenter: 'Centro logístico',
    costCenter: 'LOG',
    registrationStatus: EmployeeRegistrationStatus.DRAFT,
    employmentStatus: EmploymentStatus.ACTIVE,
  },
];

function stableUuid(key: string): string {
  const bytes = createHash('sha256')
    .update(`gestor-sgsst-v1-seed:${key}`)
    .digest()
    .subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const value = bytes.toString('hex');

  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function dateOnly(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

function dayOffset(offset: number): Date {
  const value = new Date();
  value.setUTCHours(0, 0, 0, 0);
  value.setUTCDate(value.getUTCDate() + offset);
  return value;
}

async function main(): Promise<void> {
  const passwordHashes = new Map<string, string>();

  for (const user of demoUsers) {
    passwordHashes.set(user.key, await hash(demoPassword, 12));
  }

  const result = await prisma.$transaction(
    async (tx) => {
      const savedRoles = new Map<string, { id: string }>();
      const savedPermissions = new Map<string, { id: string }>();

      for (const role of roles) {
        const saved = await tx.role.upsert({
          where: { code: role.code },
          update: {
            name: role.name,
            description: role.description,
            active: true,
          },
          create: { ...role, active: true },
        });
        savedRoles.set(role.code, saved);
      }

      for (const [code, name, description] of permissions) {
        const saved = await tx.permission.upsert({
          where: { code },
          update: { name, description },
          create: { code, name, description },
        });
        savedPermissions.set(code, saved);
      }

      for (const [roleCode, permissionCodes] of Object.entries(rolePermissionCodes)) {
        const role = savedRoles.get(roleCode);

        if (!role) {
          throw new Error(`Rol de seed no encontrado: ${roleCode}.`);
        }

        await tx.rolePermission.deleteMany({
          where: {
            roleId: role.id,
            permission: { code: { notIn: [...permissionCodes] } },
          },
        });

        for (const permissionCode of permissionCodes) {
          const permission = savedPermissions.get(permissionCode);

          if (!permission) {
            throw new Error(`Permiso de seed no encontrado: ${permissionCode}.`);
          }

          await tx.rolePermission.upsert({
            where: {
              roleId_permissionId: {
                roleId: role.id,
                permissionId: permission.id,
              },
            },
            update: {},
            create: { roleId: role.id, permissionId: permission.id },
          });
        }
      }

      const savedUsers = new Map<string, { id: string; emailNormalized: string }>();

      for (const user of demoUsers) {
        const passwordHash = passwordHashes.get(user.key);

        if (!passwordHash) {
          throw new Error(`No se generó hash para ${user.email}.`);
        }

        const emailNormalized = user.email.toLowerCase();
        const saved = await tx.user.upsert({
          where: { emailNormalized },
          update: {
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            passwordHash,
            registrationIntent: user.intent,
            status: UserStatus.ACTIVE,
            deletedAt: null,
          },
          create: {
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            emailNormalized,
            passwordHash,
            registrationIntent: user.intent,
            status: UserStatus.ACTIVE,
          },
        });

        await tx.userProfile.upsert({
          where: { userId: saved.id },
          update: {
            phone: user.phone,
            profession: user.profession,
            jobTitle: user.jobTitle,
          },
          create: {
            userId: saved.id,
            phone: user.phone,
            profession: user.profession,
            jobTitle: user.jobTitle,
          },
        });
        savedUsers.set(user.key, saved);
      }

      const admin = savedUsers.get('admin');
      const supervisor = savedUsers.get('supervisor');
      const auditor = savedUsers.get('auditor');

      if (!admin || !supervisor || !auditor) {
        throw new Error('No fue posible preparar los tres usuarios demo.');
      }

      const company = await tx.company.upsert({
        where: { documentNormalized: DEMO_COMPANY_DOCUMENT },
        update: {
          legalName: 'Soluciones Industriales Demo S.A.S.',
          tradeName: 'Empresa Demo SG-SST',
          personType: PersonType.LEGAL,
          documentType: 'NIT',
          documentNumber: '900999888-1',
          taxRegime: 'Régimen ficticio de demostración',
          legalRepresentative: 'María Representante Demo',
          sgsstResponsible: 'Sofía Supervisora Demo',
          sgsstEmail: 'sgsst@empresa-demo.local',
          companyEmail: 'contacto@empresa-demo.local',
          phone: '+57 601 555 0100',
          declaredWorkerCount: 30,
          riskClass: 2,
          ciiuCode: 'DEMO-0000',
          economicActivity: 'Actividad económica ficticia para demostración del sistema.',
          department: 'Bogotá D.C.',
          city: 'Bogotá',
          address: 'Carrera 00 # 00-00, dirección ficticia',
          website: 'https://empresa-demo.invalid',
          active: true,
          deletedAt: null,
        },
        create: {
          legalName: 'Soluciones Industriales Demo S.A.S.',
          tradeName: 'Empresa Demo SG-SST',
          personType: PersonType.LEGAL,
          documentType: 'NIT',
          documentNumber: '900999888-1',
          documentNormalized: DEMO_COMPANY_DOCUMENT,
          taxRegime: 'Régimen ficticio de demostración',
          legalRepresentative: 'María Representante Demo',
          sgsstResponsible: 'Sofía Supervisora Demo',
          sgsstEmail: 'sgsst@empresa-demo.local',
          companyEmail: 'contacto@empresa-demo.local',
          phone: '+57 601 555 0100',
          declaredWorkerCount: 30,
          riskClass: 2,
          ciiuCode: 'DEMO-0000',
          economicActivity: 'Actividad económica ficticia para demostración del sistema.',
          department: 'Bogotá D.C.',
          city: 'Bogotá',
          address: 'Carrera 00 # 00-00, dirección ficticia',
          website: 'https://empresa-demo.invalid',
          active: true,
          createdBy: admin.id,
        },
      });

      const roleAssignmentIds: string[] = [];
      const roleAssignments = [
        {
          key: 'admin-platform',
          userId: admin.id,
          roleCode: 'PLATFORM_ADMIN',
          companyId: null,
          assignedBy: null,
        },
        {
          key: 'supervisor-company',
          userId: supervisor.id,
          roleCode: 'SUPERVISOR',
          companyId: company.id,
          assignedBy: admin.id,
        },
        {
          key: 'auditor-company',
          userId: auditor.id,
          roleCode: 'AUDITOR',
          companyId: company.id,
          assignedBy: admin.id,
        },
      ];

      for (const assignment of roleAssignments) {
        const role = savedRoles.get(assignment.roleCode);

        if (!role) {
          throw new Error(`Rol no encontrado: ${assignment.roleCode}.`);
        }

        const id = stableUuid(`role-assignment:${assignment.key}`);
        await tx.userRoleAssignment.upsert({
          where: { id },
          update: {
            userId: assignment.userId,
            roleId: role.id,
            companyId: assignment.companyId,
            assignedBy: assignment.assignedBy,
            active: true,
            revokedAt: null,
          },
          create: {
            id,
            userId: assignment.userId,
            roleId: role.id,
            companyId: assignment.companyId,
            assignedBy: assignment.assignedBy,
            active: true,
          },
        });
        roleAssignmentIds.push(id);
      }

      const workCenterSeeds = [
        ['Sede principal', 'Carrera 00 # 00-00', 'Bogotá'],
        ['Planta industrial', 'Zona industrial demo', 'Soacha'],
        ['Centro logístico', 'Parque logístico demo', 'Mosquera'],
      ] as const;
      const workCenters = new Map<string, string>();

      for (const [name, address, city] of workCenterSeeds) {
        const saved = await tx.companyWorkCenter.upsert({
          where: { companyId_name: { companyId: company.id, name } },
          update: { address, city, active: true, deletedAt: null },
          create: { companyId: company.id, name, address, city, active: true },
        });
        workCenters.set(name, saved.id);
      }

      const positionSeeds = [
        ['Gerente de operaciones', 'Dirección operativa de demostración', 1],
        ['Coordinador SG-SST', 'Coordinación del sistema de gestión', 2],
        ['Analista administrativo', 'Apoyo administrativo', 1],
        ['Técnico de operaciones', 'Soporte técnico operativo', 2],
        ['Operario de planta', 'Operación de procesos de planta', 2],
        ['Auxiliar de logística', 'Apoyo a procesos logísticos', 2],
      ] as const;
      const positions = new Map<string, string>();

      for (const [name, description, riskLevel] of positionSeeds) {
        const saved = await tx.companyPosition.upsert({
          where: { companyId_name: { companyId: company.id, name } },
          update: { description, riskLevel, active: true, deletedAt: null },
          create: {
            companyId: company.id,
            name,
            description,
            riskLevel,
            active: true,
          },
        });
        positions.set(name, saved.id);
      }

      const costCenterSeeds = [
        ['ADM', 'Administración'],
        ['SST', 'Seguridad y Salud en el Trabajo'],
        ['OPS', 'Operaciones'],
        ['LOG', 'Logística'],
      ] as const;
      const costCenters = new Map<string, string>();

      for (const [code, name] of costCenterSeeds) {
        const saved = await tx.companyCostCenter.upsert({
          where: { companyId_code: { companyId: company.id, code } },
          update: { name, active: true, deletedAt: null },
          create: { companyId: company.id, code, name, active: true },
        });
        costCenters.set(code, saved.id);
      }

      const employees: { id: string }[] = [];

      for (const [index, employee] of employeeSeeds.entries()) {
        const positionId = positions.get(employee.position);
        const workCenterId = workCenters.get(employee.workCenter);
        const costCenterId = costCenters.get(employee.costCenter);

        if (!positionId || !workCenterId || !costCenterId) {
          throw new Error(`Catálogo empresarial incompleto para ${employee.firstNames}.`);
        }

        const sequence = index + 1;
        const documentNormalized = `100000${String(sequence).padStart(4, '0')}`;
        const finalized =
          employee.registrationStatus === EmployeeRegistrationStatus.FINALIZED;
        const inactive = employee.employmentStatus === EmploymentStatus.INACTIVE;
        const sharedData = {
          firstNames: employee.firstNames,
          lastNames: employee.lastNames,
          birthDate: dateOnly(employee.birthDate),
          gender: employee.gender,
          bloodType: index % 2 === 0 ? 'O+' : 'A+',
          educationLevel: index % 3 === 0 ? 'Profesional' : 'Técnico',
          hireDate: dateOnly(`202${index % 5}-0${(index % 8) + 1}-15`),
          terminationDate: inactive ? dayOffset(-120 - index) : null,
          contractType: index % 2 === 0 ? 'Término indefinido' : 'Término fijo',
          positionId,
          occupation: employee.position,
          profession: index % 3 === 0 ? 'Perfil profesional ficticio' : null,
          workCenterId,
          costCenterId,
          salaryIbc: `${2_000_000 + index * 125_000}.00`,
          jobRiskLevel: index % 5 === 0 ? 1 : 2,
          eps: 'EPS Demo',
          arl: 'ARL Demo',
          pensionFund: 'Fondo de Pensiones Demo',
          compensationFund: 'Caja de Compensación Demo',
          phone: `+57 310 100 ${String(sequence).padStart(4, '0')}`,
          email: `empleado${sequence}@empresa-demo.local`,
          address: `Dirección ficticia ${sequence}`,
          department: 'Bogotá D.C.',
          city: 'Bogotá',
          emergencyContactName: `Contacto Demo ${sequence}`,
          emergencyContactPhone: `+57 320 200 ${String(sequence).padStart(4, '0')}`,
          emergencyRelationship: 'Familiar',
          registrationStatus: employee.registrationStatus,
          employmentStatus: employee.employmentStatus,
          finalizedBy: finalized ? supervisor.id : null,
          finalizedAt: finalized ? dayOffset(-200 + index) : null,
          deletedAt: null,
        };
        const saved = await tx.employee.upsert({
          where: {
            companyId_documentType_documentNormalized: {
              companyId: company.id,
              documentType: 'CC',
              documentNormalized,
            },
          },
          update: sharedData,
          create: {
            companyId: company.id,
            documentType: 'CC',
            documentNumber: documentNormalized,
            documentNormalized,
            ...sharedData,
            createdBy: supervisor.id,
          },
        });
        employees.push(saved);
      }

      const noveltySeeds = [
        {
          key: 'incapacity-1',
          employeeIndex: 0,
          type: LaborNoveltyType.INCAPACITY,
          status: LaborNoveltyStatus.COMPLETED,
          startOffset: -45,
          endOffset: -40,
          observations: 'Registro demostrativo para seguimiento laboral.',
          incapacityOrigin: 'Enfermedad común',
          issuingEntity: 'Entidad demo',
          authorizedDays: 5,
        },
        {
          key: 'vacation-1',
          employeeIndex: 1,
          type: LaborNoveltyType.VACATION,
          status: LaborNoveltyStatus.IN_PROGRESS,
          startOffset: -2,
          endOffset: 5,
          observations: 'Periodo programado de demostración.',
        },
        {
          key: 'accident-1',
          employeeIndex: 3,
          type: LaborNoveltyType.ACCIDENT,
          status: LaborNoveltyStatus.COMPLETED,
          startOffset: -90,
          endOffset: -89,
          observations: 'Registro demostrativo sin consecuencias legales.',
          accidentDetails: 'Descripción ficticia de evento laboral para pruebas.',
        },
      ] as const;
      const laborNoveltyIds: string[] = [];

      for (const novelty of noveltySeeds) {
        const employee = employees[novelty.employeeIndex];
        if (!employee) throw new Error(`Empleado demo no encontrado para ${novelty.key}.`);
        const id = stableUuid(`labor-novelty:${novelty.key}`);
        await tx.employeeLaborNovelty.upsert({
          where: { id },
          update: {
            companyId: company.id,
            employeeId: employee.id,
            type: novelty.type,
            status: novelty.status,
            startDate: dayOffset(novelty.startOffset),
            endDate: dayOffset(novelty.endOffset),
            observations: novelty.observations,
            incapacityOrigin: 'incapacityOrigin' in novelty ? novelty.incapacityOrigin : null,
            issuingEntity: 'issuingEntity' in novelty ? novelty.issuingEntity : null,
            authorizedDays: 'authorizedDays' in novelty ? novelty.authorizedDays : null,
            accidentDetails: 'accidentDetails' in novelty ? novelty.accidentDetails : null,
            createdBy: supervisor.id,
            deletedAt: null,
          },
          create: {
            id,
            companyId: company.id,
            employeeId: employee.id,
            type: novelty.type,
            status: novelty.status,
            startDate: dayOffset(novelty.startOffset),
            endDate: dayOffset(novelty.endOffset),
            observations: novelty.observations,
            incapacityOrigin: 'incapacityOrigin' in novelty ? novelty.incapacityOrigin : null,
            issuingEntity: 'issuingEntity' in novelty ? novelty.issuingEntity : null,
            authorizedDays: 'authorizedDays' in novelty ? novelty.authorizedDays : null,
            accidentDetails: 'accidentDetails' in novelty ? novelty.accidentDetails : null,
            createdBy: supervisor.id,
          },
        });
        laborNoveltyIds.push(id);
      }

      const documentSeeds = [
        ['certificado-vigente-1.pdf', 0, 'Certificado', 365],
        ['soporte-vigente-2.pdf', 1, 'Soporte laboral', 180],
        ['certificado-por-vencer-1.pdf', 2, 'Certificado', 15],
        ['soporte-por-vencer-2.pdf', 3, 'Soporte laboral', 25],
        ['certificado-vencido-1.pdf', 4, 'Certificado', -60],
        ['soporte-vencido-2.pdf', 5, 'Soporte laboral', -15],
      ] as const;
      const demoFileIds: string[] = [];

      for (const [index, [originalName, employeeIndex, category, expirationOffset]] of
        documentSeeds.entries()) {
        const storageKey = `${DEMO_FILE_PREFIX}${originalName}`;
        const sha256 = createHash('sha256').update(storageKey).digest('hex');
        const file = await tx.file.upsert({
          where: { storageKey },
          update: {
            originalName,
            mimeType: 'application/pdf',
            sizeBytes: BigInt(120_000 + index * 1_000),
            sha256,
            uploadedBy: supervisor.id,
          },
          create: {
            originalName,
            storageKey,
            mimeType: 'application/pdf',
            sizeBytes: BigInt(120_000 + index * 1_000),
            sha256,
            uploadedBy: supervisor.id,
          },
        });
        const employee = employees[employeeIndex];

        if (!employee) {
          throw new Error(`Empleado demo no encontrado para ${originalName}.`);
        }

        await tx.employeeDocument.upsert({
          where: { fileId: file.id },
          update: {
            companyId: company.id,
            employeeId: employee.id,
            category,
            description: 'Metadato de demostración; no existe archivo físico asociado.',
            documentDate: dayOffset(-365),
            expirationDate: dayOffset(expirationOffset),
            uploadedBy: supervisor.id,
            archivedAt: null,
            archivedBy: null,
            archiveReason: null,
          },
          create: {
            companyId: company.id,
            employeeId: employee.id,
            fileId: file.id,
            category,
            description: 'Metadato de demostración; no existe archivo físico asociado.',
            documentDate: dayOffset(-365),
            expirationDate: dayOffset(expirationOffset),
            uploadedBy: supervisor.id,
          },
        });
        demoFileIds.push(file.id);
      }

      const norm = await tx.norm.upsert({
        where: { code: 'RES_0312_2019' },
        update: {
          name: 'Resolución 0312 de 2019',
          description:
            'Estructura normativa base. El catálogo regulatorio oficial detallado está pendiente de una fuente verificada.',
          active: true,
          deletedAt: null,
        },
        create: {
          code: 'RES_0312_2019',
          name: 'Resolución 0312 de 2019',
          description:
            'Estructura normativa base. El catálogo regulatorio oficial detallado está pendiente de una fuente verificada.',
          active: true,
        },
      });
      const normVersion = await tx.normVersion.upsert({
        where: {
          normId_versionCode: { normId: norm.id, versionCode: 'V1_INITIAL' },
        },
        update: {
          name: 'Versión inicial - estructura pendiente de catálogo oficial',
          status: NormVersionStatus.DRAFT,
          validFrom: null,
          validUntil: null,
        },
        create: {
          normId: norm.id,
          versionCode: 'V1_INITIAL',
          name: 'Versión inicial - estructura pendiente de catálogo oficial',
          status: NormVersionStatus.DRAFT,
        },
      });

      const cycleSeeds = [
        ['P', 'Planear', 1, '25.00'],
        ['H', 'Hacer', 2, '60.00'],
        ['V', 'Verificar', 3, '5.00'],
        ['A', 'Actuar', 4, '10.00'],
      ] as const;
      const cyclesByCode = new Map<string, string>();

      for (const [code, name, sortOrder, referenceWeight] of cycleSeeds) {
        const cycle = await tx.phvaCycle.upsert({
          where: {
            normVersionId_code: { normVersionId: normVersion.id, code },
          },
          update: { name, sortOrder, referenceWeight },
          create: {
            normVersionId: normVersion.id,
            code,
            name,
            sortOrder,
            referenceWeight,
          },
        });
        cyclesByCode.set(code, cycle.id);
      }

      const profileSeeds = [
        [
          'BASIC_7',
          'Perfil básico de 7 estándares',
          'Aplicabilidad para 1 a 10 trabajadores y riesgo I a III.',
        ],
        [
          'INTERMEDIATE_21',
          'Perfil intermedio de 21 estándares',
          'Aplicabilidad para 11 a 50 trabajadores y riesgo I a III.',
        ],
        [
          'FULL',
          'Perfil completo',
          'Aplicabilidad para riesgos IV-V hasta 50 trabajadores o cualquier riesgo con 51 o más trabajadores.',
        ],
      ] as const;
      const profilesByCode = new Map<string, string>();

      for (const [code, name, description] of profileSeeds) {
        const profile = await tx.applicabilityProfile.upsert({
          where: {
            normVersionId_code: { normVersionId: normVersion.id, code },
          },
          update: { name, description, active: true },
          create: {
            normVersionId: normVersion.id,
            code,
            name,
            description,
            active: true,
          },
        });
        profilesByCode.set(code, profile.id);
      }

      const applicabilityRuleSeeds = [
        ['basic-1-10-risk-1-3', 'BASIC_7', 1, 10, 1, 3, 10],
        ['intermediate-11-50-risk-1-3', 'INTERMEDIATE_21', 11, 50, 1, 3, 20],
        ['full-1-50-risk-4-5', 'FULL', 1, 50, 4, 5, 30],
        ['full-51-plus-risk-1-5', 'FULL', 51, null, 1, 5, 40],
      ] as const;
      const applicabilityRuleIds: string[] = [];

      for (const [key, profileCode, minWorkers, maxWorkers, minRisk, maxRisk, priority] of
        applicabilityRuleSeeds) {
        const profileId = profilesByCode.get(profileCode);

        if (!profileId) {
          throw new Error(`Perfil de aplicabilidad no encontrado: ${profileCode}.`);
        }

        const id = stableUuid(`applicability-rule:${key}`);
        await tx.applicabilityRule.upsert({
          where: { id },
          update: {
            profileId,
            minWorkers,
            maxWorkers,
            minRisk,
            maxRisk,
            priority,
            active: true,
          },
          create: {
            id,
            profileId,
            minWorkers,
            maxWorkers,
            minRisk,
            maxRisk,
            priority,
            active: true,
          },
        });
        applicabilityRuleIds.push(id);
      }

      const catalog = await loadOfficialNormCatalog({
        tx,
        normVersionId: normVersion.id,
        cyclesByCode,
        profilesByCode,
      });
      const technicalCatalog = await seedTechnicalNormFixture(tx);
      const intermediateProfileId = profilesByCode.get('INTERMEDIATE_21');

      if (!intermediateProfileId) {
        throw new Error('No fue posible crear el perfil INTERMEDIATE_21.');
      }

      const currentYear = new Date().getUTCFullYear();
      const auditSeeds = [
        ['DEMO-AUD-001-DRAFT', 'Auditoría demo - Borrador', AuditStatus.DRAFT, -5, 25],
        [
          'DEMO-AUD-002-IN-PROGRESS',
          'Auditoría demo - En progreso',
          AuditStatus.IN_PROGRESS,
          -20,
          10,
        ],
        [
          'DEMO-AUD-003-IN-REVIEW',
          'Auditoría demo - En revisión',
          AuditStatus.IN_REVIEW,
          -45,
          -5,
        ],
        [
          'DEMO-AUD-004-FINALIZED',
          'Auditoría demo - Finalizada',
          AuditStatus.FINALIZED,
          -90,
          -30,
        ],
      ] as const;
      const auditIds: string[] = [];
      const auditAssignmentIds: string[] = [];

      for (const [code, name, status, startOffset, endOffset] of auditSeeds) {
        const finishedAt = status === AuditStatus.FINALIZED ? dayOffset(-25) : null;
        const audit = await tx.audit.upsert({
          where: { companyId_code: { companyId: company.id, code } },
          update: {
            normVersionId: normVersion.id,
            applicabilityProfileId: intermediateProfileId,
            name,
            period: currentYear,
            area: 'Toda la organización',
            objective: 'Demostración técnica del ciclo de vida de una auditoría.',
            scope: 'Empresa Demo; auditoría sin ítems hasta cargar el catálogo oficial.',
            initialNotes:
              'Registro demostrativo sin contenido regulatorio detallado ni resultado oficial.',
            startDate: dayOffset(startOffset),
            plannedEndDate: dayOffset(endOffset),
            finishedAt,
            status,
            supervisorId: supervisor.id,
            declaredWorkersSnapshot: 30,
            riskClassSnapshot: 2,
            companySnapshot: {
              legalName: company.legalName,
              documentNumber: company.documentNumber,
              declaredWorkerCount: 30,
              riskClass: 2,
              expectedProfile: 'INTERMEDIATE_21',
              demo: true,
            },
            scoreTotal: '0.00',
            scorePlanear: '0.00',
            scoreHacer: '0.00',
            scoreVerificar: '0.00',
            scoreActuar: '0.00',
            rating: null,
            deletedAt: null,
          },
          create: {
            companyId: company.id,
            normVersionId: normVersion.id,
            applicabilityProfileId: intermediateProfileId,
            code,
            name,
            period: currentYear,
            area: 'Toda la organización',
            objective: 'Demostración técnica del ciclo de vida de una auditoría.',
            scope: 'Empresa Demo; auditoría sin ítems hasta cargar el catálogo oficial.',
            initialNotes:
              'Registro demostrativo sin contenido regulatorio detallado ni resultado oficial.',
            startDate: dayOffset(startOffset),
            plannedEndDate: dayOffset(endOffset),
            finishedAt,
            status,
            supervisorId: supervisor.id,
            createdBy: supervisor.id,
            declaredWorkersSnapshot: 30,
            riskClassSnapshot: 2,
            companySnapshot: {
              legalName: company.legalName,
              documentNumber: company.documentNumber,
              declaredWorkerCount: 30,
              riskClass: 2,
              expectedProfile: 'INTERMEDIATE_21',
              demo: true,
            },
          },
        });
        auditIds.push(audit.id);

        const assignmentId = stableUuid(`audit-assignment:${code}:auditor-demo`);
        await tx.auditAssignment.upsert({
          where: { id: assignmentId },
          update: {
            auditId: audit.id,
            userId: auditor.id,
            assignedBy: supervisor.id,
            active: true,
            revokedAt: null,
            revokedBy: null,
            revokeReason: null,
          },
          create: {
            id: assignmentId,
            auditId: audit.id,
            userId: auditor.id,
            assignedBy: supervisor.id,
            active: true,
          },
        });
        auditAssignmentIds.push(assignmentId);
      }

      const roleIds = [...savedRoles.values()].map(({ id }) => id);
      const today = dayOffset(0);
      const expiringLimit = dayOffset(30);

      return {
        catalog,
        technicalCatalog,
        counts: {
          roles: await tx.role.count({ where: { id: { in: roleIds } } }),
          permissions: await tx.permission.count({
            where: { code: { in: permissions.map(([code]) => code) } },
          }),
          rolePermissions: await tx.rolePermission.count({
            where: { roleId: { in: roleIds } },
          }),
          users: await tx.user.count({
            where: { emailNormalized: { in: demoUsers.map(({ email }) => email) } },
          }),
          userProfiles: await tx.userProfile.count({
            where: { userId: { in: [...savedUsers.values()].map(({ id }) => id) } },
          }),
          roleAssignments: await tx.userRoleAssignment.count({
            where: { id: { in: roleAssignmentIds } },
          }),
          companies: await tx.company.count({ where: { id: company.id } }),
          workCenters: await tx.companyWorkCenter.count({
            where: { companyId: company.id },
          }),
          positions: await tx.companyPosition.count({ where: { companyId: company.id } }),
          costCenters: await tx.companyCostCenter.count({ where: { companyId: company.id } }),
          employees: {
            total: await tx.employee.count({ where: { companyId: company.id } }),
            active: await tx.employee.count({
              where: { companyId: company.id, employmentStatus: EmploymentStatus.ACTIVE },
            }),
            inactive: await tx.employee.count({
              where: { companyId: company.id, employmentStatus: EmploymentStatus.INACTIVE },
            }),
            draft: await tx.employee.count({
              where: {
                companyId: company.id,
                registrationStatus: EmployeeRegistrationStatus.DRAFT,
              },
            }),
            finalized: await tx.employee.count({
              where: {
                companyId: company.id,
                registrationStatus: EmployeeRegistrationStatus.FINALIZED,
              },
            }),
          },
          laborNovelties: await tx.employeeLaborNovelty.count({ where: { id: { in: laborNoveltyIds } } }),
          files: await tx.file.count({ where: { id: { in: demoFileIds } } }),
          documents: {
            total: await tx.employeeDocument.count({ where: { fileId: { in: demoFileIds } } }),
            current: await tx.employeeDocument.count({
              where: { fileId: { in: demoFileIds }, expirationDate: { gt: expiringLimit } },
            }),
            expiring: await tx.employeeDocument.count({
              where: {
                fileId: { in: demoFileIds },
                expirationDate: { gte: today, lte: expiringLimit },
              },
            }),
            expired: await tx.employeeDocument.count({
              where: { fileId: { in: demoFileIds }, expirationDate: { lt: today } },
            }),
          },
          norms: await tx.norm.count({ where: { id: norm.id } }),
          normVersions: await tx.normVersion.count({ where: { id: normVersion.id } }),
          phvaCycles: await tx.phvaCycle.count({
            where: { normVersionId: normVersion.id },
          }),
          applicabilityProfiles: await tx.applicabilityProfile.count({
            where: { normVersionId: normVersion.id },
          }),
          applicabilityRules: await tx.applicabilityRule.count({
            where: { id: { in: applicabilityRuleIds } },
          }),
          normSections: await tx.normSection.count({
            where: { normVersionId: normVersion.id },
          }),
          normItems: await tx.normItem.count({ where: { normVersionId: normVersion.id } }),
          technicalNormCatalog: technicalCatalog.counts,
          audits: await tx.audit.count({ where: { id: { in: auditIds } } }),
          auditAssignments: await tx.auditAssignment.count({
            where: { id: { in: auditAssignmentIds } },
          }),
          auditItems: await tx.auditItem.count({ where: { auditId: { in: auditIds } } }),
          auditResponses: await tx.auditItemResponse.count({
            where: { auditItem: { auditId: { in: auditIds } } },
          }),
          auditReviews: await tx.auditItemReview.count({
            where: { auditItem: { auditId: { in: auditIds } } },
          }),
        },
      };
    },
    { maxWait: 10_000, timeout: 60_000 },
  );

  console.log('Seed de desarrollo/demostración Gestor SG-SST V1.0 aplicado.');
  console.log(JSON.stringify(result.counts, null, 2));
  console.log('\nCredenciales demo:');
  for (const user of demoUsers) {
    console.log(`- ${user.email} / ${demoPassword}`);
  }

  if (result.catalog.loaded) {
    console.log(
      `\nCatálogo normativo cargado desde fuente declarada: ${result.catalog.source ?? 'sin fuente'}.`,
    );
  } else {
    console.log(
      `\nCatálogo normativo oficial pendiente. Archivo esperado: ${OFFICIAL_CATALOG_PATH}`,
    );
    console.log('No se crearon ítems normativos oficiales ni contenido regulatorio ficticio.');
  }
  console.log(
    `Fixture técnico separado NO OFICIAL: ${result.technicalCatalog.counts.items} ítems y ${result.technicalCatalog.counts.profileItems} relaciones de aplicabilidad.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Falló el seed de Gestor SG-SST V1.0.', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
