# Gestor SG-SST V1.0

Infraestructura base del proyecto Gestor SG-SST. Es un monorepo TypeScript con Next.js, NestJS, PostgreSQL, Prisma y Tailwind CSS.

## Requisitos

- Node.js 22 o superior
- npm 10 o superior
- Docker con Docker Compose

## Estructura

```text
gestor-sgsst/
├── apps/
│   ├── api/       # API NestJS y configuración de Prisma
│   └── web/       # Aplicación Next.js con Tailwind CSS
├── docs/          # Documentación técnica
├── packages/
│   └── shared/    # Tipos y DTO compartidos futuros
├── docker-compose.yml
└── package.json
```

## Preparación local

1. Instalar dependencias desde la raíz:

   ```bash
   npm install
   ```

2. Crear los archivos de entorno a partir de los ejemplos:

   ```powershell
   Copy-Item .env.example .env
   Copy-Item apps/api/.env.example apps/api/.env
   Copy-Item apps/web/.env.example apps/web/.env.local
   ```

3. Iniciar PostgreSQL:

   ```bash
   docker compose up -d postgres
   ```

4. Generar el cliente de Prisma:

   ```bash
   npm run prisma:generate
   ```

5. Aplicar las migraciones y cargar datos de demostración:

   ```bash
   npm run prisma:seed
   ```

6. Iniciar web y API en modo desarrollo:

   ```bash
   npm run dev
   ```

La web queda disponible en `http://localhost:3000` y la API escucha en `http://localhost:3001`.

Rutas públicas disponibles en la web:

- `http://localhost:3000/login`
- `http://localhost:3000/crear-cuenta`

Rutas empresariales disponibles:

- `http://localhost:3000/onboarding/empresa`
- `http://localhost:3000/app/empresa`
- `http://localhost:3000/app/empresa/editar`
- `http://localhost:3000/app/empleados`
- `http://localhost:3000/app/empleados/nuevo`
- `http://localhost:3000/app/empleados/:employeeId`
- `http://localhost:3000/app/normativa`
- `http://localhost:3000/app/auditorias`
- `http://localhost:3000/app/auditorias/nueva`
- `http://localhost:3000/app/auditorias/:auditId`
- `http://localhost:3000/app/auditorias/:auditId/evaluacion`

## Comandos

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia web y API en paralelo |
| `npm run dev:web` | Inicia únicamente Next.js |
| `npm run dev:api` | Inicia únicamente NestJS |
| `npm run lint` | Ejecuta ESLint en todos los workspaces |
| `npm run typecheck` | Verifica tipos TypeScript en todos los workspaces |
| `npm test` | Ejecuta las pruebas configuradas |
| `npm run build` | Compila shared, web y API |
| `npm run prisma:validate` | Valida el archivo de esquema Prisma |
| `npm run prisma:generate` | Genera Prisma Client |
| `npm run prisma:seed` | Carga o actualiza los datos demo de forma repetible |

## Base de datos

Docker Compose levanta exclusivamente PostgreSQL para desarrollo. El esquema definitivo y sus migraciones se encuentran en `apps/api/prisma`.

## Datos de demostración

El seed V1.0 crea roles, permisos, tres usuarios, una empresa ficticia, catálogos empresariales, empleados, metadatos documentales, estructura normativa mínima y auditorías demostrativas. Puede ejecutarse varias veces sin duplicar esos datos.

La contraseña predeterminada para los tres usuarios es `GestorDemoV1!2026`. Puede reemplazarse mediante la variable `DEMO_PASSWORD` antes de ejecutar el seed. En PostgreSQL solo se almacena el hash bcrypt.

| Rol | Correo |
| --- | --- |
| Administrador de plataforma | `admin@demo.gestor-sgsst.local` |
| Supervisor de Empresa Demo | `supervisor@empresa-demo.local` |
| Auditor autorizado | `auditor@demo.gestor-sgsst.local` |

El catálogo detallado de la Resolución 0312 de 2019 no se inventa. Las instrucciones y el formato para cargar una fuente oficial verificada están en `apps/api/prisma/data/README.md`. Mientras ese archivo oficial no exista, el seed no crea ítems oficiales, `AuditItem`, respuestas ni revisiones. Para probar el motor sin atribuir contenido a la Resolución, se carga una norma técnica separada y rotulada **NO OFICIAL**, con 8 ítems demostrativos y relaciones persistidas de 2, 4 y 8 ítems para `BASIC_7`, `INTERMEDIATE_21` y `FULL` respectivamente.

## Autenticación y autorización

La API expone autenticación bajo `/api/v1/auth` y administración mínima de usuarios bajo `/api/v1/admin/users`.

- Los access tokens son JWT de corta duración.
- Los refresh tokens son opacos, se rotan y solo se almacenan como hash SHA-256 con secreto adicional.
- Cada solicitud protegida vuelve a validar sesión, estado del usuario, permisos efectivos y revocación.
- Las contraseñas se almacenan con bcrypt de costo 12.
- Los endpoints administrativos requieren el permiso exclusivo `PLATFORM_USER_ADMIN`.
- El acceso empresarial se valida en backend mediante asignaciones activas y devuelve 404 fuera del alcance.

En producción deben definirse valores aleatorios independientes de al menos 32 caracteres para `JWT_ACCESS_SECRET` y `AUTH_HASH_PEPPER`.

## Empresa y onboarding

El onboarding empresarial crea la empresa y la asignación `SUPERVISOR` en una única transacción. La clasificación normativa se calcula en backend consultando las reglas de aplicabilidad persistidas; el frontend nunca envía ni decide el perfil.

Endpoints principales:

- `POST /api/v1/onboarding/company`
- `GET /api/v1/companies/:companyId`
- `PATCH /api/v1/companies/:companyId`
- `GET /api/v1/companies/:companyId/applicability`
- `POST /api/v1/companies/:companyId/logo`
- `GET|POST|PATCH /api/v1/companies/:companyId/work-centers`
- `GET|POST|PATCH /api/v1/companies/:companyId/positions`
- `GET|POST|PATCH /api/v1/companies/:companyId/cost-centers`

La edición requiere `expectedVersion` y devuelve `RESOURCE_MODIFIED` con HTTP 409 cuando la información cambió desde su lectura. Los cambios de trabajadores declarados o clase de riesgo generan un `AuditLog` y solo afectan la clasificación de auditorías futuras.

Los logos de desarrollo se guardan mediante una abstracción de almacenamiento local. La ruta se configura con `LOCAL_STORAGE_ROOT` y, por defecto, usa `apps/api/storage`. Se aceptan JPG, JPEG, PNG y WEBP hasta 10 MB. No se integra almacenamiento en la nube en esta versión.

Los tests del backend se separan en:

```bash
npm run test:unit -w @gestor-sgsst/api
npm run test:integration -w @gestor-sgsst/api
```

## Empleados, privacidad y soportes

El módulo de empleados separa la identidad laboral (`Employee`) de los usuarios con acceso al sistema (`User`). Crear un empleado nunca crea credenciales. Los registros comienzan en **Borrador** y, al finalizarse, quedan bloqueados para el Supervisor; únicamente un Administrador de plataforma puede corregir datos maestros mediante el endpoint administrativo, con motivo, control de versión e historial por campo.

Endpoints principales:

- `GET|POST /api/v1/employees`
- `GET|PATCH /api/v1/employees/:employeeId`
- `POST /api/v1/employees/:employeeId/finalize`
- `POST /api/v1/employees/:employeeId/status`
- `PATCH /api/v1/admin/employees/:employeeId`
- `GET /api/v1/employees/:employeeId/history`
- `GET|PUT /api/v1/employees/:employeeId/private-health`
- `GET|POST /api/v1/employees/:employeeId/documents`
- `GET /api/v1/employees/:employeeId/documents/:documentId/download`
- `POST /api/v1/employees/:employeeId/documents/:documentId/archive`
- `POST|DELETE /api/v1/employees/:employeeId/documents/:documentId/access-grants[/:grantId]`

El detalle de una condición médica se cifra con AES-256-GCM. `EMPLOYEE_HEALTH_ENCRYPTION_KEY` debe contener exactamente 32 bytes codificados en Base64 y debe reemplazarse por un secreto independiente antes de desplegar. Ni el texto médico ni las claves, nonce o ciphertext se incluyen en listados, DTO generales o trazabilidad.

Los soportes se guardan en el almacenamiento local configurado por `LOCAL_STORAGE_ROOT`. Se validan extensión, MIME, firma y límite de 10 MB. La vigencia se calcula en backend desde `expirationDate`; el archivado es lógico y la descarga siempre valida empleado, empresa, documento y permiso o autorización temporal vigente.

## Motor normativo y catálogo PHVA

El motor selecciona versiones activas en backend, resuelve la aplicabilidad mediante `ApplicabilityProfileItem` y construye ciclos, secciones e ítems sin cantidades hardcodeadas. `FULL` significa exactamente los ítems configurados para ese perfil y versión. Los pesos se acumulan con `Prisma.Decimal` y se entregan como strings decimales en los DTOs.

Endpoints principales:

- `GET /api/v1/norms`
- `GET /api/v1/norms/:normId`
- `GET /api/v1/norms/:normId/versions`
- `GET /api/v1/norms/:normId/active-version`
- `GET /api/v1/norms/:normId/versions/:versionId`
- `GET /api/v1/norms/:normId/versions/:versionId/catalog?profile=...`
- `GET /api/v1/companies/:companyId/normative-catalog`

La consulta contextual por empresa no acepta un perfil decidido por el cliente: valida el alcance empresarial, toma trabajadores y riesgo de la empresa, clasifica con las reglas activas y resuelve la versión asociada. La pantalla `/app/normativa` muestra las cuatro tarjetas PHVA, secciones no vacías, acordeones múltiples, filtro por ciclo y búsqueda. Cuando se usa el fixture técnico, la interfaz lo advierte expresamente como contenido no regulatorio.

## Auditorías y evaluación PHVA

Cada auditoría se crea transaccionalmente con una copia inmutable de la empresa, clasificación, versión, perfil e ítems normativos aplicables en ese momento. Los cambios futuros en trabajadores, riesgo o catálogo no reescriben ese snapshot. La creación no exige Auditor; la asignación operativa se administra después y conserva su historial.

Endpoints principales:

- `GET|POST /api/v1/audits`
- `GET /api/v1/audits/:auditId`
- `GET /api/v1/audits/:auditId/eligible-auditors`
- `POST|DELETE /api/v1/audits/:auditId/assignments[/:assignmentId]`
- `POST /api/v1/audits/:auditId/transitions`
- `GET /api/v1/audits/:auditId/evaluation`
- `PATCH /api/v1/audits/:auditId/items/:auditItemId/response`
- `GET /api/v1/audits/:auditId/items/:auditItemId/responses`
- `POST /api/v1/audits/:auditId/items/:auditItemId/reviews`
- `POST /api/v1/audits/:auditId/request-review`
- `GET|POST /api/v1/audits/:auditId/items/:auditItemId/evidence`
- `GET /api/v1/audits/:auditId/items/:auditItemId/evidence/:evidenceId/download`
- `POST /api/v1/audits/:auditId/items/:auditItemId/evidence/:evidenceId/archive`

Las respuestas y revisiones son append-only: cada cambio crea una versión nueva y nunca sobrescribe el historial. Las mutaciones de `Audit` y `AuditItem` usan `rowVersion`. El Auditor solo opera auditorías con asignación activa; el Supervisor administra y revisa las de su empresa; únicamente el Administrador puede reabrir una auditoría finalizada con motivo.

El scoring V1 usa `Prisma.Decimal`: `COMPLIES` obtiene el peso snapshot, `NON_COMPLIES` obtiene cero y `NOT_APPLICABLE` sale del denominador. Mientras existan pendientes no se presenta score definitivo. Es un indicador técnico y no se presenta como certificación ni calificación legal. Las evidencias aceptan PDF, JPG, JPEG, PNG y WEBP hasta 10 MB y usan `StorageService` local.

## Alcance actual

El repositorio contiene infraestructura, datos de desarrollo, autenticación, sesiones, RBAC, autorización multiempresa, onboarding empresarial, clasificación normativa, catálogos empresariales, empleados con privacidad y soportes, motor normativo versionado y el flujo de auditorías con snapshot, asignación, evaluación, revisión, scoring y evidencias. Aún no implementa dashboard funcional, acciones de mejora de Fase 8, notificaciones, recuperación de contraseña, integraciones con IA ni microservicios.
