# BarberOS — causa y corrección de instantes PostgreSQL

Fecha: 2 de enero de 2027. Rama `feature/barberos-ux-refinement`, PR #1.

**Resultado:** incidencia corregida en código y verificada contra PostgreSQL 18.6 real con zonas `UTC` y `America/Buenos_Aires`. No se cambió el esquema, ninguna migración, la configuración de sesiones, dependencias, Neon, Render ni datos de producción. No se hizo merge ni despliegue manual de producción.

## Causa exacta, reproducida antes de cambiar código

Se ejecutó el instalador aislado dos veces sobre el código previo: un clúster UTC y otro Buenos Aires, ambos nuevos, con puertos y credenciales propios. Se añadió una traza diagnóstica que observa HTTP, `Date`, argumentos del adaptador, valor nativo de `pg`, tipo SQL y epoch. Los resultados originales se conservan como `evidencia/zona-antes-*-timezone-trace.txt`, `zona-antes-*-resultado.json` y logs de integración.

La solicitud `{date: "2027-01-04", kind: "TIME_OFF"}` representa un **día calendario del local**, no medianoche UTC. `tiemposBloqueo` y `instanteLocal` producen correctamente `2027-01-04T03:00:00.000Z` y el inicio del día siguiente en la zona de la barbería. No se encontró el error en esa conversión, validación HTTP ni en la serialización final de JSON.

El defecto está en el transporte de `@prisma/adapter-pg` **7.10.1 instalado**:

1. Al recibir un argumento DateTime, `mapArg` lo transforma mediante `formatDateTime` en una cadena UTC **sin indicador de zona**. El instante `03:00Z` sale hacia `pg` como `2027-01-04 03:00:00`.
2. `schedule_blocks.starts_at/ends_at` son `TIMESTAMPTZ(3)`, igual que los instantes de las reservas. PostgreSQL interpreta esa cadena sin zona según la sesión. En Buenos Aires almacena el instante **06:00Z**, equivalente a `03:00-03`, aunque la aplicación había enviado un `Date` de **03:00Z**.
3. En lectura, `normalize_timestamptz` reemplaza el offset recibido por `+00:00`, conservando los números de la hora. El valor SQL `03:00-03` se presenta a Prisma como `03:00Z`. Este segundo error compensa visualmente al primero y puede ocultar la escritura incorrecta en HTTP.

**Aclaración del informe anterior:** el `06:00Z` de la aserción en `barbers-schedules.integration.test.cjs:165` era el valor leído directamente de PostgreSQL; el `03:00Z` era la respuesta API. La traza separa ambos y corrige la atribución inicial a la API. No se modificó esa expectativa ni se borró el resultado fallido.

Este comportamiento concuerda con el contrato documentado de [TIMESTAMPTZ en PostgreSQL 18](https://www.postgresql.org/docs/18/datatype-datetime.html): sin offset explícito se usa la zona de sesión; con offset se conserva el instante, y la representación de salida depende de la zona. La documentación de [tipos de node-postgres](https://node-postgres.com/features/types) explica la conversión de instantes a `Date` y los parsers de tipos. La responsabilidad observada en esta reproducción es del codec específico del adaptador instalado, no de que PostgreSQL cambie un instante correctamente recibido con zona.

## Conceptos que permanecen separados

| Concepto | Representación en BarberOS | Tratamiento |
|---|---|---|
| Día calendario | `date: "YYYY-MM-DD"` en HTTP | Se interpreta en `America/Argentina/Buenos_Aires`; no se trata como un instante UTC |
| Horario local semanal | `HH:mm`, día de semana y minutos desde medianoche | Son reglas del local, no timestamps; no se agregan offsets |
| Instante de inicio/fin | `Date` / ISO con zona; `TIMESTAMPTZ(3)` en SQL | Se transporta con zona explícita y se compara por epoch |
| Representación SQL de un instante | Por ejemplo `00:00-03` o `03:00+00` | Son el mismo instante, no dos horas reservadas distintas |

## Corrección aplicada

`Backend/src/shared/db/prisma-pg-instants.ts` incorpora `PrismaPgInstants`, usado por el cliente central en `connection.ts`. Es una compatibilidad acotada para la versión instalada; no se editó `node_modules` ni se actualizó Prisma.

- Para argumentos DateTime de `TIMESTAMPTZ` y argumentos DateTime sin tipo nativo declarado, conserva el ISO UTC con `Z` y evita que `mapArg` vuelva a eliminarlo. Se mantiene el SQL y el tipo de columna; no se aplica una suma/resta de horas ni se modifica un valor guardado.
- Los resultados de los OID PostgreSQL **1184** y **1185** se decodifican respetando su offset mediante el parser nativo de `pg`, y se entregan como ISO a Prisma. Se incluyen arrays y nulos.
- El parser se limita a los clientes del pool de esta aplicación. No se modifican parsers globales, conexiones externas ni los codecs originales de `DATE`, `TIME` y `TIMESTAMP` sin zona.
- Se aplica a consultas normales y transacciones, y se vuelve a instalar si Prisma crea un pool nuevo tras `$disconnect`. Conserva las opciones de conexión existentes, incluidos los controles TLS.
- **No fija ni modifica `TimeZone`.** Las regresiones cambian la zona dentro de una transacción y comprueban que permanece en la zona solicitada después de leer y escribir.

No se cambiaron reglas de reserva, disponibilidad, idempotencia, cancelación, permisos o ventanas de fechas.

## Comparación antes/después

Mismo día calendario de la traza: `2027-01-04`, medianoche local esperada = **03:00Z**.

| Versión / zona PostgreSQL | Parámetro enviado para el inicio | Instante real guardado | Respuesta HTTP | Integración |
|---|---|---|---|---|
| Antes / UTC | `2027-01-04 03:00:00` | 03:00Z | 03:00Z | 4/4 suites aprobadas |
| Antes / Buenos Aires | `2027-01-04 03:00:00` | **06:00Z** | 03:00Z | **3/4**, falla horarios al comparar SQL con HTTP |
| Después / UTC | `2027-01-04T03:00:00.000Z` | **03:00Z** | **03:00Z** | **5/5 aprobadas** |
| Después / Buenos Aires | `2027-01-04T03:00:00.000Z` | **03:00Z** | **03:00Z** | **5/5 aprobadas** |

En Buenos Aires, el texto SQL posterior es `2027-01-04 00:00:00-03` y el epoch es `1799031600`, el mismo que UTC. El epoch anterior incorrecto era `1799042400`. Ver [comparación estructurada](evidencia/zona-comparacion.json).

## Regresiones ejecutadas y compatibilidad

La nueva suite `Backend/tests/timezones.integration.test.cjs` se ejecuta sobre ambos clústeres. Verifica:

- POST de bloqueo por día completo, inicio y fin correctos en HTTP, listado y lectura SQL independiente.
- Cero disponibilidad durante ese día; al desactivar el bloqueo se recuperan los mismos slots anteriores.
- Reserva sobre el slot de medianoche local: el inicio enviado, la respuesta y SQL coinciden; el fin conserva la duración; reservar ocupa el horario y cancelar lo libera.
- Dentro de **cada clúster**, transacciones con sesión `UTC` y con sesión `America/Buenos_Aires`: crea y lee instantes, consulta epoch SQL, conserva arrays/nulos, milisegundos y un instante que cae en el día anterior en Buenos Aires.
- Lectura de una reserva existente en ambas zonas, comparando todos sus campos SQL con el snapshot previo. Leer no cambia su ID, estado, inicio, fin ni otro dato.
- Una fila histórica ficticia con instante explícito `06:00Z` sigue siendo exactamente `06:00Z` y su epoch no cambia. El codec no intenta adivinar si esa hora fue intencionada.
- Reconexión de Prisma: la reserva conserva su instante después de `$disconnect` y una nueva consulta.

El ejecutor verifica además reserva y cancelación persistentes después de dos reinicios completos de Express y PostgreSQL, en las dos zonas. Los clústeres de prueba se detuvieron y eliminaron; la instancia PostgreSQL existente no se modificó.

## Controles finales

| Control | Resultado / evidencia |
|---|---|
| Unitarios backend, incluyendo horarios | **202 aprobados; 0 fallidos, 0 omitidos** — `zona-final-backend-tests.txt` |
| Frontend | **150 aprobados; 0 fallidos, 0 omitidos** — `zona-final-frontend-tests.txt` |
| Typecheck, lint y build frontend | Aprobados — `zona-final-frontend-{typecheck,lint,build}.txt` |
| Build y typecheck backend, ambas zonas | Aprobados — `zona-final-{utc,buenos-aires}-backend-{build,typecheck}.txt` |
| Integración backend UTC | **5/5 aprobadas**, persistencia y limpieza OK — `zona-final-utc-resultado.json` |
| Integración backend Buenos Aires | **5/5 aprobadas**, persistencia y limpieza OK — `zona-final-buenos-aires-resultado.json` |
| Esquema, migraciones y lockfiles | Sin cambios |

Backend no define un comando/configuración de lint propio; no se declara un lint backend inexistente como aprobado. Sí se ejecutaron sus compilaciones, typecheck y suites completas. Los 16 casos puros de horarios están incluidos en los 202 unitarios, no se suman otra vez.

Se hizo autocontenida la preparación de `appointments.test.cjs`, con URL local inutilizable y JWT aleatorio propios de su proceso, antes de cargar sus validadores. No se cambió ninguna aserción para hacer pasar pruebas. Los intentos iniciales con tsx en el sandbox y con variables globales se conservaron en `zona-backend-*.txt`; el control final usa fixtures aislados y no comparte esos valores con la prueba que exige errores por credenciales ausentes.

## Datos históricos y límites

La corrección **no requiere migraciones ni reinterpretar filas almacenadas**: el contrato de un `TIMESTAMPTZ` es su instante real, y eso es lo que se preserva. Reservas correctamente almacenadas en UTC mantienen su epoch y su contrato.

Si se hubieran escrito filas con el adaptador anterior bajo una sesión no UTC, el instante almacenado podría ya ser incorrecto aunque la antigua API pareciera correcto. No se inspeccionó producción ni se asume qué zona utiliza. No es posible distinguir automáticamente una hora legítima de una desplazada solo por el valor almacenado. **No se resta tres horas ni se realiza backfill alguno.** Investigar o reparar esas filas necesitaría procedencia, alcance y autorización específica antes de actuar; no forma parte de esta corrección de código.

Antes de actualizar Prisma/pg, repetir esta matriz de transporte y reconexión para evaluar si puede retirarse la compatibilidad. Android físico y comparación del PDF original siguen **PENDIENTES**. La aprobación de estas regresiones no autoriza merge ni publicación.

## Reproducción aislada

```powershell
$env:BARBEROS_AUDIT_PG_TIMEZONE='UTC'
$env:BARBEROS_AUDIT_EVIDENCE_PREFIX='zona-repeticion-utc'
node docs/ux-refinement/probar-integracion-local.cjs

$env:BARBEROS_AUDIT_PG_TIMEZONE='America/Buenos_Aires'
$env:BARBEROS_AUDIT_EVIDENCE_PREFIX='zona-repeticion-buenos-aires'
node docs/ux-refinement/probar-integracion-local.cjs
```

Para capturar la traza además de las cinco suites: `BARBEROS_AUDIT_TRACE=1` y `BARBEROS_AUDIT_TRACE_FIXED=1`. Todos los destinos y secretos se generan localmente por ejecución; no proporcionar credenciales de producción.
