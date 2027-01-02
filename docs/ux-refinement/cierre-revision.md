# BarberOS 2.0 — cierre para revisión

Actualización: 2 de enero de 2027. Esta actualización complementa la [auditoría anterior](auditoria-publicacion.md), que conserva sus resultados históricos. No cambia la aprobación frontend otorgada por el usuario ni autoriza publicación.

**Actualización posterior de la incidencia:** [causa exacta, corrección y comparación UTC/Buenos Aires](incidencia-zona-horaria.md). La incidencia de transporte de instantes quedó corregida en código y aprobó cinco suites de integración por zona. Los apartados siguientes conservan el diagnóstico y alcance del cierre anterior.

## Rama y conservación remota

Al comenzar, `feature/barberos-ux-refinement` estaba limpia. Después del fetch, contenía diez commits sobre `origin/main`, sin commits exclusivos de main: `10 0`. Se hizo push **únicamente de esta rama**, conservando el historial. Su SHA inicial remoto quedó en `1aa0081aed9d841f46311c8312d922747e71bd4b` y la comparación con su upstream fue `0 0`.

El cierre añade solamente documentación, un ejecutor de integración local y evidencia; no modifica código de aplicación, lockfiles, esquema ni migraciones. El commit de cierre también se conserva en la misma rama remota. `evidencia/cierre-github.json` registra el snapshot de creación del PR antes de ese commit documental; el SHA de la rama se vuelve a verificar después de su push.

Se creó el [PR #1](https://github.com/Fseiber/BarberOS/pull/1) hacia `main` **como Draft**. Se verificaron `draft: true`, `auto_merge: null` y `merged: false`. No se solicita ni ejecuta integración. No se modifican reglas del repositorio, variables, Vercel o Render, ni se ordena despliegue alguno.

## Integración real aislada completada en UTC

Se utilizó PostgreSQL 18.6 instalado localmente, sin Docker ni descarga de otro servidor. El [ejecutor reproducible](probar-integracion-local.cjs) realiza lo siguiente:

1. Crea un directorio temporal nuevo, un clúster PostgreSQL propio, un superusuario exclusivo de ese clúster y contraseñas aleatorias. Usa autenticación SCRAM, dirección `127.0.0.1` y puertos libres distintos de la instancia existente. Verifica `data_directory` antes de crear la base `barberos` requerida por las pruebas existentes.
2. Sustituye explícitamente en los procesos hijos las URLs runtime y de migraciones por la conexión local, y genera un JWT exclusivo. No lee archivos de credenciales Neon ni utiliza valores de producción. No crea `.env` versionables.
3. Genera el cliente Prisma ignorado por Git, aplica las **cuatro migraciones existentes únicamente a esa base nueva**, carga los tres roles y ejecuta build/typecheck del backend.
4. Inicia el servidor Express real de la aplicación y ejecuta las cuatro suites existentes contra HTTP y PostgreSQL reales. Reinicia Express entre suites para no compartir cuotas de rate limiting en memoria.
5. Crea una reserva ficticia adicional, consulta su registro mediante HTTP y SQL, reinicia Express **y PostgreSQL**, y comprueba que sigue reservada. La cancela, reinicia ambos de nuevo y comprueba que sigue cancelada y que se libera el horario.
6. Detiene sus procesos y elimina exclusivamente su clúster temporal, tras verificar ruta y marcador. No detiene la instancia PostgreSQL existente. Los secretos no se guardan en el repositorio.

Para repetir en Windows, con dependencias del backend ya instaladas y PostgreSQL disponible:

```powershell
node docs/ux-refinement/probar-integracion-local.cjs
```

La ubicación por defecto de PostgreSQL es `C:/Program Files/PostgreSQL/18/bin`; puede indicarse `BARBEROS_PG_BIN` para otra instalación. Se usa PostgreSQL UTC explícitamente, mientras la lógica de fecha/hora de la barbería conserva `America/Argentina/Buenos_Aires`. El script admite `BARBEROS_AUDIT_PG_TIMEZONE=America/Argentina/Buenos_Aires` para investigar la incidencia siguiente. En Windows, PostgreSQL no pudo arrancar con el token restringido del sandbox; la ejecución con permisos normales fuera de ese sandbox permitió completar las pruebas. El ejecutor usa archivos de log para evitar handles de pipes heredados por el proceso servidor.

| Control contra el clúster nuevo en UTC | Resultado |
|---|---|
| Prisma generate y cuatro migraciones existentes | Aprobado |
| Seed exclusivo de roles | Aprobado |
| Build y typecheck backend | Aprobado |
| Reservas: concurrencia, idempotencia, acceso y permisos | Aprobado; 71 peticiones verificadas |
| Autenticación, permisos, cuotas y bootstrap | Aprobado; 65 peticiones y 101 de la prueba aislada de cuota IP |
| Profesionales, horarios, bloqueos y disponibilidad | Aprobado |
| Servicios y regresión de usuarios | Aprobado |
| Persistencia de reserva tras reiniciar Express y PostgreSQL | Aprobado |
| Persistencia de cancelación tras segundo reinicio de ambos | Aprobado |
| Liberación del horario cancelado | Aprobado |
| Limpieza del clúster temporal | Completada |

Son **cuatro suites de integración**, cada una declarada como un test con numerosas verificaciones HTTP. No deben sumarse sus peticiones como si fueran tests individuales ni confundirse con las 150 pruebas frontend previas. Evidencia principal: `evidencia/cierre-local-resultado.json`, logs `cierre-local-integration-*.txt`, `cierre-local-migrate.txt`, `cierre-local-backend-build.txt`, `cierre-local-backend-typecheck.txt` y `cierre-local-postgres.txt`.

## Incidencia abierta: zona horaria de PostgreSQL

El primer recorrido con la zona predeterminada del clúster (`America/Buenos_Aires`, elegida por initdb) aprobó reservas y autenticación, pero falló en `Backend/tests/barbers-schedules.integration.test.cjs:165` al crear un bloqueo por fecha completa. La traza posterior aclaró que `2027-01-04T06:00:00.000Z` era el valor SQL y `2027-01-04T03:00:00.000Z` la respuesta API; el defecto de lectura ocultaba la escritura desplazada. Evidencia original conservada: `cierre-zona-local-fallo-horarios.txt` y `cierre-zona-local-resultado.json`.

El recorrido completo posterior aprobó con el mismo código de aplicación y PostgreSQL UTC explícito. Esto demuestra una diferencia de comportamiento dependiente de la configuración evaluada, **no una corrección general del problema**. La causa exacta y su tratamiento en la capa de conexión/fechas requieren revisión específica. No se modificaron normalización, reglas de horarios, adaptador, dependencias ni configuración remota para hacer pasar la prueba.

**Bloqueo identificado en aquel cierre, ahora resuelto en código:** ver la [corrección posterior](incidencia-zona-horaria.md), que no fuerza UTC ni cambia expectativas de pruebas. La integridad de posibles filas históricas mal escritas no se presume ni se corrige automáticamente; se documentan sus límites por separado.

## Dependencias y comprobaciones pendientes

La [decisión mysql2/Prisma](decision-mysql2-prisma.md) quedó documentada: el mecanismo del aviso MySQL no participa de las rutas PostgreSQL revisadas y probadas; se mantiene seguimiento del paquete. `npm audit` completo y runtime backend conservan tres paquetes high por ese aviso raíz. No se actualizó ninguna dependencia ni se cambió un lockfile.

- **Android físico: PENDIENTE.** Continúa la [checklist manual](checklist-android-fisico.md); no se sustituye con integración HTTP o viewport de escritorio.
- **PDF original de BarberOS: PENDIENTE de recepción y comparación.** La propuesta integral Markdown sigue siendo la referencia disponible. AgroMatch permanece excluido.
- **Zona horaria PostgreSQL:** corregida y verificada posteriormente en ambas zonas; ver el informe enlazado.
- La integración navegador → frontend → Express/PostgreSQL y la validación de configuración de despliegue no se acreditan con estas suites backend. Este cierre no modifica Vercel/Render ni realiza nuevas operaciones en producción.

**Resultado:** cambios conservados en GitHub y preparados para revisión; integración backend real y persistencia verificadas bajo PostgreSQL UTC. **Sin merge ni despliegue.** La publicación permanece bloqueada hasta cerrar los puntos indispensables y recibir autorización posterior.
