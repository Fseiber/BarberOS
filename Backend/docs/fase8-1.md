# Fase 8.1 — entrega local

Implementada autenticación Bcrypt para nuevas cuentas y verificación Argon2id histórica,
JWT de 15 minutos exclusivamente en cookie httpOnly, logout, registro CLIENT impuesto,
validación de Origin/cabecera CSRF, registro responsive y cuenta de cliente.
ADMIN/BARBER conservan autorización en backend y protección del panel.

Respaldo previo: `C:/Users/Seiber/AppData/Local/Temp/BarberOS-fase8-1-20261214-143540`.
El respaldo contiene fuentes/configuración de ejemplo, sin archivos .env reales ni secretos.
Solo se agregó bcryptjs; ningún paquete existente cambió de versión.

## Validación realizada

- Backend: 137 pruebas aprobadas mediante Node Test Runner (auth-cookie, admin-password,
  seed-demo, services-estado, appointments, appointments-combo, schedules).
- Frontend: 60 pruebas aprobadas mediante tsx del Backend y fetch simulado.
- Typecheck y build de Backend y Frontend aprobados.
- Lint del Frontend aprobado, sin warnings. Backend no tiene un linter configurado;
  se verificó con TypeScript estricto.
- Navegador: alta y login CLIENT contra fixture en memoria; logout; redirección de
  visitante sin sesión al login y CLIENT del panel a /cuenta; formulario a 390 px sin
  desborde horizontal. Cookies Secure de producción comprobadas en las pruebas HTTP.
- No se ejecutaron las suites *.integration.test.cjs: crean filas reales. Se adaptó
  su transporte a cookies/CSRF y el contrato CLIENT, pendientes de validación futura
  contra una base descartable autorizada. Nunca ejecutarlas sobre la base barberos.
- Servidores temporales de UI detenidos al terminar.

## Límites y pendientes

El logout elimina la cookie de este navegador. Una copia robada de un JWT conserva validez
hasta vencer (máximo 15 minutos); no se agregó almacenamiento de sesiones ni revocación
persistente. No hay refresh token, verificación de email ni recuperación de contraseñas.
Configurar AUTH_ALLOWED_ORIGINS con el origen HTTPS exacto antes de producción.
Revisar trust proxy y los límites por IP en Render/Vercel: los contadores son por instancia.
El proxy debe preservar Origin/Cookie/Set-Cookie. La validación cloud y PostgreSQL real
queda pendiente; no se hizo deploy ni se crearon recursos.

Prisma, migraciones y la lógica de reservas/disponibilidad permanecen intactos.
No se ejecutaron operaciones Git ni se modificaron registros de PostgreSQL.
Las sesiones Bearer anteriores dejan de aceptarse: las cuentas existentes deben iniciar
sesión nuevamente; sus hashes Argon2id no se reescriben.
No se avanzó a la fase 8.2.

## Archivos creados

- `Backend/docs/fase8-1.md`
- `Backend/src/modules/auth/auth.cookies.ts`
- `Backend/src/modules/auth/passwords.ts`
- `Backend/src/shared/middleware/csrf.middleware.ts`
- `Backend/tests/auth-cookie.test.cjs`
- `Backend/tests/helpers/auth-memory.cjs`
- `Frontend/src/app/cuenta/page.tsx`
- `Frontend/src/app/registro/page.tsx`
- `Frontend/src/components/panel/CuentaCliente.tsx`
- `Frontend/src/components/panel/FormularioRegistro.tsx`
- `Frontend/tests/auth-sesion.test.ts`

## Archivos modificados

- `Backend/.env.example`
- `Backend/docs/auth-and-security.md`
- `Backend/docs/demo-seed.md`
- `Backend/package-lock.json`
- `Backend/package.json`
- `Backend/scripts/admin-password.ts`
- `Backend/scripts/demo-seed.ts`
- `Backend/src/config/env.ts`
- `Backend/src/modules/auth/admin-bootstrap.service.ts`
- `Backend/src/modules/auth/auth.controller.ts`
- `Backend/src/modules/auth/auth.routes.ts`
- `Backend/src/modules/auth/auth.schemas.ts`
- `Backend/src/modules/auth/auth.service.ts`
- `Backend/src/modules/auth/auth.tokens.ts`
- `Backend/src/modules/users/users.schemas.ts`
- `Backend/src/modules/users/users.service.ts`
- `Backend/src/shared/middleware/auth.middleware.ts`
- `Backend/tests/admin-password.test.cjs`
- `Backend/tests/appointments-combo.test.cjs`
- `Backend/tests/appointments.integration.test.cjs`
- `Backend/tests/auth.integration.test.cjs`
- `Backend/tests/barbers-schedules.integration.test.cjs`
- `Backend/tests/helpers/auth-fixtures.cjs`
- `Backend/tests/seed-demo.test.cjs`
- `Backend/tests/services-estado.test.cjs`
- `Backend/tests/services.integration.test.cjs`
- `Frontend/src/app/panel/login/page.tsx`
- `Frontend/src/components/layout/Navbar.tsx`
- `Frontend/src/components/panel/FormularioLogin.tsx`
- `Frontend/src/components/panel/ProveedorSesion.tsx`
- `Frontend/src/lib/api.ts`
- `Frontend/src/lib/sesion.ts`
- `Frontend/src/types/api.ts`
- `Frontend/tests/barberos-horarios.test.ts`
- `Frontend/tests/servicios-panel.test.ts`
- `Frontend/tests/turno-manual.test.ts`
