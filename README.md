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

El catálogo detallado de la Resolución 0312 de 2019 no se inventa. Las instrucciones y el formato para cargar una fuente oficial verificada están en `apps/api/prisma/data/README.md`. Mientras ese archivo oficial no exista, el seed no crea `NormItem`, `AuditItem`, respuestas ni revisiones.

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

## Alcance actual

El repositorio contiene infraestructura, datos de desarrollo, autenticación, sesiones, RBAC, autorización multiempresa, onboarding empresarial, clasificación normativa y catálogos empresariales básicos. Aún no implementa módulos funcionales de empleados, soportes, auditorías, evaluación PHVA, evidencias, dashboard, notificaciones, recuperación de contraseña, integraciones con IA ni microservicios.
