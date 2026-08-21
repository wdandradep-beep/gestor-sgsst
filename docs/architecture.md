# Arquitectura base

Gestor SG-SST V1.0 inicia como un monorepo TypeScript con una arquitectura de monolito modular.

- `apps/web`: interfaz Next.js con App Router y Tailwind CSS.
- `apps/api`: backend NestJS. Prisma está preparado como capa de acceso a PostgreSQL.
- `packages/shared`: punto de publicación de contratos TypeScript compartidos cuando sean necesarios.
- PostgreSQL: única dependencia de infraestructura y disponible mediante Docker Compose.

Esta fase no define dominios, módulos funcionales, autenticación ni modelos de persistencia.

