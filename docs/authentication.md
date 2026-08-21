# Autenticación, RBAC y autorización por empresa

## Modelo de sesión

El login crea un registro `UserSession`. El access token JWT contiene únicamente el identificador del usuario y de la sesión. Los roles y permisos no se copian al token: se consultan en PostgreSQL en cada solicitud protegida para que suspensiones y revocaciones tengan efecto inmediato.

El refresh token es opaco y tiene la forma `sessionId.secreto-aleatorio`. La base almacena únicamente un hash SHA-256 combinado con `AUTH_HASH_PEPPER`. Cada refresh rota el secreto usando una actualización condicional que rechaza reutilizaciones concurrentes.

## Autorización

- `@Public()` omite autenticación solo en registro, login y refresh.
- El guard de autenticación valida JWT, sesión, expiración, revocación, estado `ACTIVE` y `deletedAt`.
- `@RequirePermissions()` y el guard de permisos aplican RBAC con permisos efectivos de la base.
- `CompanyAccessService` valida el alcance empresarial usando asignaciones activas. Una asignación global se reconoce por `companyId = null` y el permiso solicitado, no por comparaciones de rol en controladores.
- El permiso `PLATFORM_USER_ADMIN` se reserva a `PLATFORM_ADMIN` y protege los endpoints administrativos.

## Registro público

- `COMPANY_MANAGER` se crea `ACTIVE`, sin empresa ni rol automático.
- `AUDITOR` se crea `PENDING`, sin empresa, rol ni acceso operativo.
- Un auditor pendiente solo pasa a `ACTIVE` cuando el administrador crea una asignación `AUDITOR` válida para una empresa.

## Respuestas de error

Los errores siguen el contrato:

```json
{
  "code": "ERROR_CODE",
  "message": "Mensaje visible en español",
  "details": {},
  "traceId": "uuid"
}
```

El filtro nunca incluye contraseñas, hashes de contraseña ni hashes de refresh token en la respuesta.

