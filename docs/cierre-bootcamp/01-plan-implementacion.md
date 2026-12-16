# Plan de cierre mínimo — 16/12/2026

Seguimiento fase 2: el propietario autorizó cambios locales y commits. F01 se completó con 14 regresiones; el resto del plan mantiene sus restricciones. Ver [implementación](02-implementacion.md), [procedimiento S01](02-procedimiento-S01.md) y [fase 3](02-continuidad-fase-3.md). Sin autorización de publicación, rotación ni escrituras de producción.

## Decisión y dependencias

Este documento es una propuesta ejecutable, **no autorización de cambios**. No ampliar el producto. La aplicación pasa compilación y tests; la conformidad integral queda bloqueada por la rúbrica inaccesible. El defecto de sesión ya está publicado en d05270c y probado visualmente: no volver a implementarlo.

Orden: contención de credenciales → fuente oficial y constancias de entrega → F01 catálogo → regresión y revisión humana → publicación únicamente si se autoriza. Seguridad y obtención de consigna pueden prepararse en paralelo; no requieren generar nuevos usuarios o reservas de producción.

## 1. S01 — P0: contener credenciales expuestas

**Responsable:** propietario/operador autorizado. Esta fase no permite rotación ni escrituras.

1. Identificar privadamente qué cuentas se vieron afectadas, sin volver a abrir ni capturar la pestaña con secretos. Tratar las credenciales demo expuestas como comprometidas; no inferir filtración de Neon o JWT_SECRET sin evidencia.
2. Acordar un procedimiento de rotación dirigido exclusivamente a esas cuentas. No usar `admin:create`, que rechaza un ADMIN existente, ni PATCH /users, que no acepta contraseña. Preparar, si se autoriza posteriormente, una operación de mantenimiento con allowlist explícita de IDs, destino Neon verificado, contraseña generada fuera del repositorio y hash bcrypt compatible, sin salida de valores ni cambios de roles/perfiles. No proporcionar aquí comandos con secretos ni SQL de escritura para ejecutar sin revisión.
3. Mantener el acceso ADMIN del propietario y las asociaciones. Considerar sesiones ya emitidas: el cambio de contraseña no revoca por sí solo JWT existentes; su vida máxima es quince minutos. Si se requiere revocación inmediata, decidir una medida autorizada específica con su impacto, no rotar JWT_SECRET automáticamente ni deshabilitar toda la aplicación por defecto.
4. Distribuir credenciales individuales por canal privado y actualizar el archivo externo protegido únicamente con autorización. Evitar chats, capturas, terminal, Git y copias de respaldo dentro del repo.

**Aceptación:** contraseña anterior rechazada; nueva permite el rol correcto; perfiles y reservas intactos; sesiones previas dejan de ser utilizables según el mecanismo/plazo acordado; ningún valor en outputs o Git. Login humano si la herramienta lo requiere. No declarar S01 resuelto hasta comprobarlo.

## 2. O14/O09–O12 — P1 evaluación: cerrar evidencia oficial

**Dependencia:** acceso humano autorizado a Academy/Crew Control. Se pueden leer páginas; no enviar ni reemplazar entregas sin autorización específica.

- Obtener mediante la sesión autenticada el adjunto `Proyecto final integrador - Tu app fullstack.pdf`. Enlace conocido: `https://academy.devlights.com/api/aula/task-materials/d9020807-1d54-4e73-9aa8-c5abe774a97e/download` (401 sin sesión). No evadir la autenticación.
- Registrar fecha/hash del PDF y transcribir requisitos/rúbrica con páginas en la matriz. Separar obligatorios de extras; no asumir cantidad de CRUD, cobertura o librería global concreta.
- Comprobar equipo Node 11, integrantes y roles oficiales, repositorio Fseiber/BarberOS y URL https://barberos-web-alpha.vercel.app. No inferir membresía de commits o usuarios demo.
- Verificar la entrega actual y guardar comprobante de URLs y fecha. El PDF del 12/12 no demuestra ni entrega ni incumplimiento actual. El campo deploy figura opcional, pero el texto exige URL live: asegurar que ambos enlaces se incluyan en el medio permitido, sin reemplazos no autorizados.
- Confirmar con docente situación de exposición: plazo 14/12 ya vencido; entrega para aprobar 17/12 23:59 Argentina; proyectos elegidos 18/12.

**Aceptación:** cada mínimo oficial tiene fila, estado/evidencia y página; equipo y URLs correctos; constancia verificable de entrega en plazo. Si surge un requisito técnico obligatorio ausente, priorizarlo antes que cambios de UX y volver a evaluar el alcance. No enviar automáticamente nada.

## 3. F01 — P1 MVP: catálogo coherente con profesionales administrados

**Reproducción confirmada:** `equipoPublico([{displayName:'Facu'},{displayName:'Nuevo Profesional'}])` devuelve solo Facu.

**Archivos candidatos:**

- `Frontend/src/config/negocio.ts`: eliminar exclusión por pertenencia a nombres demo. Puede conservar orden preferido de conocidos, agregando todos los demás perfiles públicos sin duplicaciones, o conservar el orden de API.
- `Frontend/src/app/page.tsx` y `Frontend/src/app/barberos/page.tsx`: quitar mensajes rígidos de exactamente cuatro profesionales cuando presenten el listado completo. Mantener avatares conocidos y fallback de iniciales para perfiles nuevos.
- Test frontend nuevo de catálogo público; solo modificar BarberCard si el fallback existente lo necesita, tras inspeccionarlo.

**No tocar:** backend, Prisma, servicios asignados, reglas de disponibilidad, usuarios reales, filtros de activo/habilitado de API ni regla del combo. `/reservar` ya recibe el catálogo completo; no reescribirlo.

**Aceptación con mocks:** conocido+nuevo aparecen; solo nuevo no genera falso estado vacío; renombrado no desaparece; IDs distintos no se pierden por nombre; lista vacía real y error API conservan sus mensajes; profesional desactivado sigue excluido por backend. Validar tipado/build/lint y navegación. Prueba visual de un nuevo profesional solo en entorno aislado, no creándolo en Neon.

**Publicación:** únicamente con autorización nueva y después de revisar GitHub/auto-deploy. Esta auditoría no inicia commit/push/deploy ni propone una nueva migración.

## 4. Validación de aceptación antes de exponer

Reutilizar las pruebas ya aprobadas; repetir tras cambios solo las relevantes y los checks requeridos. No ejecutar los tests PostgreSQL contra `barberos` o Neon.

Desde Frontend:

```powershell
node --require ../Backend/tests/helpers/register-typescript.cjs --test tests/*.test.ts tests/sesion-formularios.test.cjs
$env:BARBEROS_API_URL='https://barberos-api-oese.onrender.com'
npm run typecheck
npm run lint
npm run build
```

Backend: `npm run typecheck`, `npm run build`. Las nueve suites mock de la auditoría se ejecutaron con un wrapper temporal externo que bloquea pg.connect; no copiar un `.env` real al entorno de pruebas. Si tsx vuelve a dar ENOMEM en os.userInfo, usar el registrador existente y registrar qué suites se ejecutaron realmente.

**Revisión humana breve:** escritorio y móvil 360/390 px; abrir menú, recorrer catálogo/Reservar hasta antes de confirmar, login/registro sin enviar datos, labels y errores, teclado y 404. ADMIN tras acceso seguro: borradores de Horarios/Barberos/Servicios sobreviven a salir y volver; no guardarlos. BARBER ve agenda propia; CLIENT no ve administración. Logout y retorno a ruta privada exigen login. Estas pruebas no autorizan crear datos de producción.

**Persistencia/concurrencia pendiente:** solo si se habilita una base PostgreSQL desechable, aplicar allí el esquema con autorización y ejecutar dos reservas concurrentes sobre el mismo slot y reintentos con la misma clave. Debe resultar una sola reserva por slot, misma operación para replay y conflicto para payload distinto; cancelar debe liberar disponibilidad. Los mocks actuales no certifican esos locks reales. Si no se habilita ese entorno, conservar el límite en el informe en vez de declarar la prueba aprobada.

**Antes de la entrega:** confirmar health 200/proxy, commit Ready de Vercel y hash Live de Render mediante panel si está accesible; preparar una sesión de evaluación privada y abrir health antes de exponer por el posible cold start del plan gratuito. No modificar cuotas ni proxies para evitar una espera.

## Fuera de la implementación de hoy

F02 duración mayor de 480, F03 documentación histórica, observabilidad, paginación superior a 100 y mejoras de acceso privado se registran en auditoría, pero no se convierten en tareas opcionales de hoy. No crear servicios de más de 480 minutos en la demostración. Si la rúbrica convierte alguno en obligatorio, reclasificar con su página y definir cambio mínimo antes de implementarlo.

No construir pagos, email, historial CLIENT, recuperación de contraseña, Redux u otros módulos solo por parecer convenientes. No tocar Combo completo ni su clasificación, jornadas, versiones, CSRF, cookies, roles, locks, GiST, idempotencia, seeds, modelos o migraciones. No cargar las 24 reservas demo: no son requisito oficial confirmado ni hay autorización aquí.

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 2

1. Baseline inspeccionado: d05270c local/remoto. Solo se agregaron `01-auditoria.md`, `01-matriz-requisitos.md` y este plan, sin commit. Revisar estado antes de editar; no mezclar cambios ajenos.
2. Fuente oficial exportada y su hash están en la auditoría. PDF completo de mínimos sigue faltando, HTTP 401; no repetir búsquedas generales ni declarar cumplimiento integral sin obtenerlo.
3. Resultados nuevos: 154 backend + 89 frontend, typechecks/builds y lint frontend aprobados; dos reproducciones diagnósticas adicionales. npm audit 0/0. No hay prueba nueva de concurrencia real o escrituras cloud.
4. Corrección de foco ya está desplegada y validada visualmente en la sesión anterior de este chat. S01 no está resuelto; no abrir capturas generales de Chrome para buscar credenciales.
5. Para código, empezar solo por F01 si se autoriza. Respaldar antes. Para rotación/datos, solicitar autorización específica sobre una propuesta revisable; este documento no habilita escrituras.
6. Actualizar filas de la matriz y criterios de aceptación con evidencia, no borrar pendientes porque un test no relacionado pase. Detenerse antes de publicar si no hay autorización de publicación.
