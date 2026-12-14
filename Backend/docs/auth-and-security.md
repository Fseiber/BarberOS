# Autenticación y revisión de dependencias

## Sesión y registro (fase 8.1)

- POST /api/auth/login: email y password; admite ADMIN, BARBER y CLIENT habilitados.
- POST /api/auth/register: name, surname, email, password, phone opcional. El servidor
  impone CLIENT; cualquier roleId/role adicional se rechaza. Email duplicado: 409.
  El registro inicia sesión. No concede acceso al panel interno.
- GET /api/auth/me: identidad actual y expiresAt (milisegundos); requiere cookie.
- POST /api/auth/logout: elimina la cookie incluso si ya venció; respuesta 204.

Login y registro devuelven solo usuario y expiresIn (900 s). JWT HS256 viaja
exclusivamente por Set-Cookie: HttpOnly, SameSite=Lax, Path=/, sin Domain y Max-Age=900.
En producción agrega Secure y usa __Host-barberos-session; localmente barberos-session.
Se validan algoritmo, firma, emisor, audiencia, duración máxima, usuario y rol actual.
No se admiten tokens Bearer/query/body. No hay refresh token ni renovación por actividad.
Todas las respuestas autenticadas llevan Cache-Control: no-store.

El navegador usa /api por el proxy de Next y credentials=same-origin. Nunca guarda el JWT
ni lo lee. Al entrar elimina el almacenamiento legado barberos.panel.sesion.
Panel: consulta /me antes de mostrar contenido, bloquea CLIENT y redirige por 401 o
vencimiento; vuelve a consultar al recuperar foco. CLIENT usa /cuenta. El logout espera
confirmación del servidor; si falla informa el error y permite reintentar.
Las firmas antiguas token de las llamadas del panel se conservan como argumentos ignorados
para evitar cambios en los módulos de reservas; no transportan ni autorizan credenciales.

Cada POST de autenticación y cada operación autenticada de escritura exige:
Origin exacto incluido en AUTH_ALLOWED_ORIGINS y X-BarberOS-CSRF: 1. Se rechaza Origin
faltante, null o ajeno, aunque haya cookie. La cabecera no simple, la allowlist estricta
y SameSite forman la defensa CSRF; no se habilita CORS cross-origin. No inferir confianza
de Host ni X-Forwarded-Host. No se altera la autorización privada de reservas mediante
X-Appointment-Token ni la lógica de disponibilidad.

AUTH_ALLOWED_ORIGINS es una lista separada por comas, sin rutas ni barra final.
Valores locales por defecto: http://127.0.0.1:3001,http://localhost:3001.
Producción requiere orígenes HTTPS explícitos. El proxy debe preservar Origin, cookies y
Set-Cookie. Antes del deploy validar ese comportamiento y configurar trust proxy para
los rate limits; no habilitar confianza universal. El despliegue queda fuera de esta fase.
JWT_SECRET requiere 32–64 bytes aleatorios en base64; issuer/audience conservan defaults.
No editar ni copiar .env real. Los secretos nunca van en logs o argumentos.

Nuevas contraseñas: Bcrypt mediante bcryptjs, coste 12, mínimo 12 caracteres y máximo
72 bytes UTF-8, sin normalizar ni recortar. Esto se aplica a registro, altas administrativas,
bootstrap y seed demo. Los hashes Argon2id existentes se verifican sin rehash ni escrituras;
el login permite su longitud histórica. No se cambia Prisma ni se requiere migración.

Login: máximo 10 fallos por cuenta y 100 por IP cada 15 minutos. Registro: 10 solicitudes
por IP cada 15 minutos. Los contadores viven en memoria por instancia.
No hay revocación individual del JWT: logout elimina la sesión del navegador, pero una
copia robada antes del logout sigue válida hasta vencer (máximo 15 minutos), salvo baja
de la cuenta. Revocación persistente requeriría una decisión de modelo fuera de esta fase.
No hay verificación de email ni recuperación de contraseña.

## Verificación sin escrituras reales

Desde Backend: npm run test:auth, npm run test:admin-password, npm run test:seed:demo,
npm run typecheck y npm run build. El nuevo test HTTP reemplaza config y conexión antes
de importar la app: solo escribe en memoria. Desde Frontend: typecheck, lint y build;
las pruebas de transporte usan fetch simulado. No ejecutar test:integration sobre barberos:
las suites históricas crean filas. No se ejecutaron en esta fase.

## Administrador inicial

El comando busca el rol ADMIN y aplica las validaciones de usuarios.
Serializa ejecuciones mediante pg_advisory_xact_lock dentro de una transacción.
Rechaza el alta si ya existe un ADMIN activo o si el email ya pertenece a otra cuenta.
No promueve cuentas, no sobrescribe contraseñas y no cambia usuarios existentes.
Se permite inicializar nuevamente si todos los administradores están desactivados:
requiere acceso local confiable a la base y un email nuevo.
No se modificaron el esquema Prisma ni las migraciones.

## Dependencias y límites de la auditoría (1 de diciembre de 2026)

- cross-spawn pasó de 7.0.6 a 7.1.2 por sus rangos existentes, sin override.
  Sus consumidores son cross-env (Argon2) y foreground-child (herramientas de Prisma).
  7.1.1 corrige otro caso de inyección de Windows que seguía afectando a 7.1.0.
  7.1.2 corrige la regresión de rutas de archivos batch introducida por las correcciones.
  Se comprobaron el arranque, las pruebas Argon2, npm scripts y la CLI de Prisma en Windows.
  Fuentes:
  https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.1
  https://github.com/moxystudio/node-cross-spawn/releases/tag/v7.1.2

- Prisma y @prisma/config permanecen en 7.10.1, la última versión 7 estable consultada.
  @prisma/config fija effect 3.20.0. El override está limitado a ese consumidor y usa 3.22.5,
  dentro de la misma versión mayor de Effect. El aviso se corrige desde 3.22.1.
  El override debe retirarse cuando una versión compatible de Prisma use Effect corregido.
  Pasaron prisma validate, migrate status, build y las suites de integración.
  @prisma/config no utiliza Schema.TemplateLiteral en su código instalado.
  Fuente: https://github.com/advisories/GHSA-7589-6fvf-x4pw

- npm audit informa cero vulnerabilidades en el árbol de paquetes tras la corrección.
  Esto no acredita que todo el código de proveedores esté libre de fallos.
  prisma/build/cli.js aún contiene una referencia a Effect 3.20.0 y funciones TemplateLiteral
  embebidas: un override no reescribe ese bundle y npm audit no inventaría otra versión
  para ese código. No se parcheó código dentro de node_modules.
  No se encontró un camino desde los endpoints HTTP de BarberOS hacia esa CLI;
  los handlers usan el cliente Prisma y Zod, no Schema.TemplateLiteral de Effect.
  La explotación requiere aplicar un esquema afectado a entrada no confiable.
  No se certificaron todos los caminos internos de la CLI. Mantener configuración y archivos
  de CLI bajo control local y seguir la actualización de Prisma 7.
  Este residual de herramientas no bloquea la implementación local de JWT y no debe
  interpretarse como exposición comprobada de la API.
