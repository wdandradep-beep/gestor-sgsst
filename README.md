# Gestor SG-SST V1.0

Gestor SG-SST es una aplicación web para gestionar información empresarial y apoyar procesos del Sistema de Gestión de Seguridad y Salud en el Trabajo. El proyecto está organizado como un monorepo TypeScript con una aplicación web Next.js, una API NestJS y PostgreSQL administrado mediante Prisma.

El alcance implementado llega hasta la **Fase 7**: autenticación, autorización, empresa, empleados, documentos, privacidad, catálogo normativo técnico, auditorías con evaluación PHVA y gestión de novedades laborales para apoyar procesos de nómina. La **Fase 8 es la siguiente fase y todavía no está implementada**.

## Estado actual

- Fase 1 — Infraestructura del monorepo: completada.
- Fase 2 — Migración inicial y seed de desarrollo: completada.
- Fase 3 — Autenticación, sesiones, RBAC y autorización multiempresa: completada y validada.
- Fase 4 — Empresa, onboarding y clasificación normativa: completada y validada.
- Fase 5 — Empleados, privacidad y documentos: completada y validada.
- Fase 6 — Motor normativo y catálogo PHVA: completada y validada.
- Fase 7 — Auditorías, snapshot, evaluación, evidencias, revisión y scoring: completada y validada.
- Próxima fase: **Fase 8**, no implementada.

Al cierre de Fase 7 y la extensión de novedades laborales pasan 3 pruebas unitarias y 101 pruebas de integración: **104 pruebas en total**. El flujo también fue validado visualmente con la secuencia Supervisor → Auditor → Supervisor → Administrador.

## Stack tecnológico

| Capa | Tecnología |
| --- | --- |
| Monorepo | npm workspaces y TypeScript |
| Web | Next.js 16, React 19, Tailwind CSS 3, PostCSS y Autoprefixer |
| API | NestJS 11, class-validator y class-transformer |
| Base de datos | PostgreSQL 17 |
| ORM | Prisma y Prisma Client 6.12.0 |
| Autenticación | JWT, sesiones persistidas, refresh tokens opacos y bcryptjs |
| Archivos | StorageService con almacenamiento local de desarrollo |
| Cifrado médico | AES-256-GCM mediante las primitivas criptográficas de Node.js |
| Pruebas | Jest, Supertest y pruebas de integración con PostgreSQL |
| Infraestructura local | Docker y Docker Compose |
| Calidad | ESLint y TypeScript |

No se utilizan Redis, microservicios, OpenAI ni almacenamiento en la nube en la versión actual.

## Arquitectura del monorepo

La aplicación mantiene una arquitectura de monolito modular: una API desplegable, una web y un paquete compartido.

~~~text
gestor-sgsst/
├── apps/
│   ├── api/
│   │   ├── prisma/
│   │   │   ├── migrations/          # Migraciones SQL versionadas
│   │   │   ├── data/                # Contrato para futuros catálogos oficiales
│   │   │   ├── schema.prisma
│   │   │   ├── seed.ts
│   │   │   └── technical-norm-fixture.ts
│   │   ├── src/                     # Módulos NestJS por dominio
│   │   ├── storage/                 # Archivos locales de desarrollo
│   │   └── test/                    # Pruebas de integración
│   └── web/
│       └── app/                     # App Router, páginas y componentes Next.js
├── docs/                            # Documentación de arquitectura y autenticación
├── packages/
│   └── shared/                      # Tipos compartidos del monorepo
├── docker-compose.yml
├── package.json
└── README.md
~~~

La migración inicial está en apps/api/prisma/migrations/20260821052153_init_v1.

## Requisitos

- Node.js 22 o superior.
- npm 10 o superior.
- Docker Desktop o un entorno compatible con Docker Compose.
- Puertos locales disponibles:
  - 3000 para Next.js.
  - 3001 para NestJS.
  - 5432 para PostgreSQL, salvo que POSTGRES_PORT indique otro.

## Primera preparación local

Desde PowerShell:

~~~powershell
cd C:\Users\USER\Desktop\gestor-sgsst
npm install

Copy-Item .env.example .env
Copy-Item apps/api/.env.example apps/api/.env
Copy-Item apps/web/.env.example apps/web/.env.local

docker compose up -d postgres
docker compose ps
~~~

Espere hasta que PostgreSQL aparezca como healthy. Después genere Prisma Client, aplique las migraciones versionadas y cargue el seed:

~~~powershell
npm run prisma:generate
npm exec -w @gestor-sgsst/api prisma -- migrate deploy
npm run prisma:seed
npm run dev
~~~

Servicios locales:

- Web: http://localhost:3000
- API: http://localhost:3001
- Prefijo API: http://localhost:3001/api/v1

Los secretos incluidos en los archivos .env.example son valores exclusivamente de desarrollo. Antes de desplegar deben reemplazarse por valores independientes y seguros.

## Inicio habitual después de encender el PC

~~~powershell
cd C:\Users\USER\Desktop\gestor-sgsst
docker compose up -d postgres
docker compose ps
npm run dev
~~~

No continúe con trabajo normal hasta que docker compose ps muestre PostgreSQL como healthy.

npm run dev inicia Next.js y NestJS en paralelo. Para levantarlos por separado:

~~~powershell
npm run dev:web
npm run dev:api
~~~

## Cómo detener el entorno

1. En la terminal donde se ejecuta npm run dev, presione Ctrl+C.
2. Detenga los contenedores:

~~~powershell
docker compose down
~~~

No use normalmente docker compose down -v: la opción -v elimina el volumen postgres_data y, por tanto, la base de datos local.

## Comandos principales

| Comando | Descripción |
| --- | --- |
| npm run dev | Inicia web y API en paralelo |
| npm run dev:web | Inicia solo Next.js |
| npm run dev:api | Inicia solo NestJS |
| npm run build | Compila shared, web y API |
| npm run lint | Ejecuta ESLint en todos los workspaces |
| npm run typecheck | Verifica los tipos de todos los workspaces |
| npm test | Ejecuta pruebas unitarias e integración |
| npm run prisma:validate | Valida schema.prisma |
| npm run prisma:generate | Genera Prisma Client |
| npm run prisma:seed | Ejecuta el seed idempotente de desarrollo |

Validación completa utilizada al cerrar cada fase:

~~~powershell
npm run lint
npm run typecheck
npm run build
npm test
npm run prisma:validate
~~~

Pruebas del backend por separado:

~~~powershell
npm run test:unit -w @gestor-sgsst/api
npm run test:integration -w @gestor-sgsst/api
~~~

La integración ejecuta primero el seed y después las suites contra PostgreSQL.

## PostgreSQL y Docker

docker-compose.yml levanta únicamente postgres:17-alpine para desarrollo, con volumen persistente postgres_data y healthcheck mediante pg_isready.

Comprobar estado:

~~~powershell
docker compose ps
~~~

Abrir una sesión psql usando los valores predeterminados de desarrollo:

~~~powershell
docker compose exec postgres psql -U gestor_sgsst -d gestor_sgsst
~~~

Si se modificaron POSTGRES_USER o POSTGRES_DB en .env, use esos valores en el comando.

## Prisma

- Versión fijada: **6.12.0** para prisma y @prisma/client.
- Esquema: apps/api/prisma/schema.prisma.
- Migraciones: apps/api/prisma/migrations.
- Seed idempotente: apps/api/prisma/seed.ts.
- Fixture normativo técnico: apps/api/prisma/technical-norm-fixture.ts.

Comandos:

~~~powershell
npm run prisma:validate
npm run prisma:generate
npm exec -w @gestor-sgsst/api prisma -- migrate deploy
npm run prisma:seed
npm exec -w @gestor-sgsst/api prisma -- studio
~~~

El último comando abre Prisma Studio usando la configuración del workspace de la API. Prisma no debe actualizarse a una versión mayor sin una fase específica de migración y validación.

## Funcionalidades implementadas

### Autenticación, sesiones y administración

- Registro público con intención COMPANY_MANAGER o AUDITOR.
- Login exclusivo para usuarios habilitados según su estado.
- Access token JWT de corta duración.
- Refresh token opaco, rotatorio y almacenado únicamente como hash.
- Logout y revocación de sesiones.
- Consulta segura del usuario actual, roles, permisos y empresas autorizadas.
- Administración de asignaciones, suspensión, reactivación y eliminación lógica de acceso.

### RBAC y autorización multiempresa

- Roles actuales: PLATFORM_ADMIN, SUPERVISOR y AUDITOR.
- Permisos efectivos persistidos en la base de datos.
- Guards reutilizables de autenticación y permisos.
- CompanyAccessService para validar el alcance empresarial.
- Respuesta 404 para recursos empresariales fuera del alcance cuando corresponde.

### Empresa y onboarding

- Onboarding transaccional de empresa y asignación inicial del Supervisor.
- Consulta y edición con control optimista mediante rowVersion.
- Clasificación automática BASIC_7, INTERMEDIATE_21 o FULL.
- Recalculo cuando cambian trabajadores declarados o clase de riesgo.
- Centros de trabajo, cargos y centros de costo.
- Logo mediante almacenamiento local.

### Empleados, privacidad y documentos

- Creación, consulta, edición, finalización y cambio de estado de empleados.
- Estados borrador, finalizado, activo e inactivo según el modelo.
- Bloqueo de datos maestros finalizados para Supervisor.
- Corrección administrativa con motivo e historial por campo.
- Información médica separada y cifrada con AES-256-GCM.
- Soportes documentales con vigencias vigente, por vencer y vencido.
- Validación de extensión, MIME, firma y límite de 10 MB.
- Descarga autorizada, archivo lógico y autorizaciones temporales de acceso.
- Registro y consulta de novedades laborales (incapacidades, accidentes, vacaciones, licencias y ausencias) como insumo para una futura gestión de nómina.
- Las novedades conservan fechas, estados, observaciones y datos complementarios para apoyar la gestión laboral y la trazabilidad de los procesos de nómina.

### Motor normativo y catálogo PHVA

- Normas y versiones coexistentes.
- Selección centralizada de la versión activa.
- Resolución de perfiles mediante datos persistidos, sin listas hardcodeadas.
- Catálogo estructurado por Planear, Hacer, Verificar y Actuar.
- Ciclos, secciones e ítems ordenados desde la base de datos.
- Pesos administrados con Prisma.Decimal.
- Consulta contextual por empresa sin aceptar un perfil manipulable desde el frontend.
- Validador de integridad normativa.

### Auditorías y evaluación

- Creación transaccional con snapshot inmutable de empresa, clasificación, norma, versión, perfil e ítems.
- Asignación y revocación lógica de Auditor con historial.
- Máquina de estados centralizada.
- Evaluación por ítem y evidencias PDF, JPG, JPEG, PNG o WEBP.
- Respuestas versionadas append-only.
- Revisión, devolución y aprobación asociadas a una versión concreta.
- Bloqueo de aprobaciones duplicadas sobre la misma versión.
- Una respuesta nueva vuelve a quedar pendiente de revisión.
- Scoring con Prisma.Decimal; NOT_APPLICABLE queda fuera del denominador.
- Finalización en solo lectura.
- Reapertura exclusiva del Administrador con motivo.
- Historial de estados y trazabilidad mediante AuditLog.

El scoring es un indicador técnico de la auditoría y no representa una certificación o calificación legal.

## Catálogo normativo: estado y limitaciones

El repositorio no contiene todavía el catálogo oficial completo de la Resolución 0312 de 2019. No se inventan numerales, criterios, modos de verificación ni pesos oficiales.

Para desarrollo existe un catálogo separado y rotulado como **fixture técnico NO OFICIAL**:

- 8 ítems técnicos.
- 14 relaciones de aplicabilidad.
- Resoluciones persistidas para los perfiles de prueba BASIC_7, INTERMEDIATE_21 y FULL.
- Advertencias visibles en la UI y en los DTO cuando se usa este fixture.

El contrato y las instrucciones para cargar posteriormente una fuente oficial están en apps/api/prisma/data/README.md.

## Rutas frontend implementadas

### Públicas

- /login
- /crear-cuenta

### Onboarding y empresa

- /onboarding/empresa
- /app/empresa
- /app/empresa/editar

### Empleados

- /app/empleados
- /app/empleados/nuevo
- /app/empleados/:employeeId
- /app/empleados/:employeeId/editar

### Normativa

- /app/normativa

### Auditorías

- /app/auditorias
- /app/auditorias/nueva
- /app/auditorias/:auditId
- /app/auditorias/:auditId/evaluacion

No existe todavía un dashboard funcional de Fase 8.

## API implementada

Todos los endpoints usan el prefijo /api/v1.

### Auth

- POST /auth/register
- POST /auth/login
- POST /auth/refresh
- POST /auth/logout
- GET /auth/me

### Administración de usuarios

- GET /admin/users
- GET /admin/users/:userId
- POST /admin/users/:userId/assignments
- DELETE /admin/users/:userId/assignments/:assignmentId
- POST /admin/users/:userId/suspend
- POST /admin/users/:userId/reactivate
- DELETE /admin/users/:userId

### Onboarding, empresa y catálogos

- POST /onboarding/company
- GET /companies/:companyId
- PATCH /companies/:companyId
- GET /companies/:companyId/applicability
- POST /companies/:companyId/logo
- GET /companies/:companyId/logo
- GET|POST /companies/:companyId/work-centers
- PATCH /companies/:companyId/work-centers/:id
- GET|POST /companies/:companyId/positions
- PATCH /companies/:companyId/positions/:id
- GET|POST /companies/:companyId/cost-centers
- PATCH /companies/:companyId/cost-centers/:id

### Empleados y documentos

- GET|POST /employees
- GET|PATCH /employees/:employeeId
- POST /employees/:employeeId/finalize
- POST /employees/:employeeId/status
- GET /employees/:employeeId/history
- GET|POST /employees/:employeeId/labor-novelties
- PATCH /employees/:employeeId/labor-novelties/:noveltyId
- GET|PUT /employees/:employeeId/private-health
- PATCH /admin/employees/:employeeId
- GET|POST /employees/:employeeId/documents
- GET /employees/:employeeId/documents/:documentId/download
- POST /employees/:employeeId/documents/:documentId/archive
- POST /employees/:employeeId/documents/:documentId/access-grants
- DELETE /employees/:employeeId/documents/:documentId/access-grants/:grantId

### Normativa

- GET /norms
- GET /norms/:normId
- GET /norms/:normId/active-version
- GET /norms/:normId/versions
- GET /norms/:normId/versions/:versionId
- GET /norms/:normId/versions/:versionId/catalog
- GET /companies/:companyId/normative-catalog

El catálogo por versión acepta el filtro opcional ?profile=BASIC_7, INTERMEDIATE_21 o FULL.

### Auditorías

- GET|POST /audits
- GET /audits/:auditId
- GET /audits/:auditId/eligible-auditors
- POST /audits/:auditId/assignments
- DELETE /audits/:auditId/assignments/:assignmentId
- POST /audits/:auditId/transitions
- GET /audits/:auditId/evaluation
- PATCH /audits/:auditId/items/:itemId/response
- GET /audits/:auditId/items/:itemId/responses
- POST /audits/:auditId/items/:itemId/reviews
- POST /audits/:auditId/request-review
- GET|POST /audits/:auditId/items/:itemId/evidence
- GET /audits/:auditId/items/:itemId/evidence/:evidenceId/download
- POST /audits/:auditId/items/:itemId/evidence/:evidenceId/archive

## Seguridad

La seguridad efectiva reside en el backend; la UI no es la única barrera.

- Access tokens JWT y validación de sesión en solicitudes protegidas.
- Refresh tokens opacos rotatorios, guardados como SHA-256 con pepper.
- Contraseñas con bcrypt de costo 12.
- Estados de usuario y revocación de sesiones.
- RBAC basado en permisos persistidos.
- Aislamiento multiempresa y ocultamiento 404 fuera de alcance.
- Cifrado AES-256-GCM para detalle médico.
- Autorización explícita para documentos y concesiones temporales.
- Archivos validados por tipo, firma y tamaño.
- Mutaciones críticas con rowVersion.
- Respuestas y revisiones de auditoría append-only.
- Prevención de aprobaciones duplicadas sobre una misma versión.
- Trazabilidad mediante AuditLog e historiales de estado.
- Errores normalizados con código, mensaje en español, detalles y traceId.

En producción deben configurarse secretos independientes y aleatorios para JWT_ACCESS_SECRET, AUTH_HASH_PEPPER y EMPLOYEE_HEALTH_ENCRYPTION_KEY.

## Datos y cuentas demo

El seed crea únicamente cuentas de desarrollo para:

- Administrador de plataforma.
- Supervisor de Empresa Demo.
- Auditor autorizado para Empresa Demo.

El README no contiene contraseñas. Para revisar las credenciales locales:

1. Consulte de forma local y privada la variable DEMO_PASSWORD en apps/api/.env; ese archivo no debe versionarse.
2. Revise los identificadores de las cuentas demo en apps/api/prisma/seed.ts o mediante Prisma Studio.
3. Si cambia DEMO_PASSWORD, ejecute nuevamente npm run prisma:seed para actualizar de forma coherente los hashes demo.
4. No copie credenciales, hashes, peppers ni claves de cifrado a documentación, commits o reportes compartidos.

El seed también crea la Empresa Demo, catálogos empresariales, 15 empleados, metadatos documentales, perfiles de aplicabilidad, el fixture normativo técnico y auditorías demostrativas. Es idempotente y puede ejecutarse varias veces sin duplicar esos datos.

## Alcance no implementado

Al cierre de Fase 7 todavía no están implementados:

- Fase 8.
- Dashboard funcional.
- Acciones de mejora posteriores a auditoría.
- Notificaciones.
- Recuperación de contraseña.
- Catálogo regulatorio oficial completo.
- Integraciones con IA.
- Redis o microservicios.
- Almacenamiento S3/R2.
