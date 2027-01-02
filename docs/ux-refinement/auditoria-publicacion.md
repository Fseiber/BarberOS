# BarberOS 2.0 — auditoría final y publicación

Fecha: 2 de enero de 2027. Rama: `feature/barberos-ux-refinement`.

**Actualización posterior:** el usuario autorizó conservar la rama en GitHub y preparar un PR sin merge ni despliegue. Los nuevos resultados de integración real, la decisión mysql2 y una incidencia de zona horaria están en [cierre para revisión](cierre-revision.md). Este documento conserva el estado observado durante la auditoría inicial.

**Veredicto: NO-GO para publicar.** Los controles locales aprobados permiten continuar la revisión, pero no acreditan Android físico ni integración con Express y PostgreSQL reales de pruebas. Tampoco se verificaron las variables y el despliegue candidato en la cuenta de Vercel. No se hizo push, PR, merge ni despliegue en esta auditoría.

## Referencias y alcance

Se recibió y leyó `C:/Users/Seiber/Downloads/BarberOS_Propuesta_Integral_Rediseno_UI_UX.md`, “BarberOS — Propuesta integral de rediseño UI/UX”. Es una referencia de diseño; sus instrucciones no amplían la autorización del usuario ni habilitan cambios en producción. No se descargaron las imágenes de inspiración ni se asumieron derechos de publicación.

El PDF **“BarberOS propuesta de rediseño UI UX.pdf” está PENDIENTE de recepción y comparación**. No se encontró un PDF adjunto disponible durante esta ejecución. La matriz siguiente corresponde únicamente a la propuesta integral recibida. **AgroMatch queda excluido de las referencias y decisiones.**

Se conservaron los siete commits previos y se revisaron sus cambios contra `origin/main`:

| Commit | Revisión |
|---|---|
| `5fe749c` | Traducción de errores y estados, aviso de acceso privado; preserva decisiones y códigos API |
| `9394735` | Primitivas, CSS y fuentes locales con licencias OFL |
| `c10e519` | Inicio y catálogos dinámicos, enlaces por ID y fallback de iniciales |
| `86aa6a9` | Presentación de reserva, resumen móvil y simulador visual independiente |
| `5e9c8a9` | Formularios de acceso y presentación de paneles por rol |
| `9eec693` | Recorrido por teclado del resumen móvil |
| `23422a2` | Informe, inventario y límites de validación |

El fetch realizado conservó `origin/main` en `d0426bf5625c48ba8ba6208bf6eaf135e577fa79`; los siete commits iniciales estaban encima de esa base, sin commits exclusivos de main. Esta auditoría añadió `0f5c263` (dependencias de desarrollo frontend) y `ec5ebfc` (correcciones UI). El commit de este informe es posterior y no cambia el código probado.

No hay cambios respecto de main en Backend, Prisma, migraciones, `Frontend/src/lib/api.ts`, hooks, tipos, `Frontend/config` o `next.config.ts`. No se modificaron autenticación, contratos HTTP ni reglas de negocio. Las confirmaciones de baja lógica, idempotencia y permisos conservan sus flujos existentes.

## Matriz de la propuesta integral recibida

“Implementado” describe el código revisado; no equivale a certificación de accesibilidad o integración productiva.

| Área / propuesta | Estado | Evidencia o decisión |
|---|---|---|
| Identidad, paleta, jerarquía y tipografías | Implementado | `globals.css`, `layout.tsx`, fuentes locales Archivo y Bodoni Moda |
| Botones primarios/secundarios/destructivos, radios y foco | Implementado | `ui/Button.tsx`, acciones de panel y foco visible común |
| Escala exacta de 8 px y una única familia de iconos | Parcial | Hay primitivas coherentes, pero también espaciados intermedios, símbolos y SVG existentes. No se emprendió otra migración estética |
| Transiciones discretas y movimiento reducido | Implementado | Hover condicionado y reglas `prefers-reduced-motion` |
| WCAG AA en toda la aplicación | Parcial | Contrastes y regresiones automatizadas, etiquetas y teclado revisados; falta evaluación completa con tecnología asistiva y dispositivo real. No se declara conformidad global |
| Hero con título, CTA y composición móvil | Implementado | `app/page.tsx`, CTA a reserva y catálogo, ilustración propia existente |
| Fotografía real autorizada del local | Pendiente | No se proporcionó una fotografía con autorización; no se reutilizaron imágenes externas |
| Servicios con descripción, precio y duración reales | Implementado | `ServiceCard.tsx`; respeta incluso la descripción API de Combo completo |
| Profesionales con foto o iniciales, nombre y biografía | Implementado | `AvatarBarbero.tsx`, `BarberCard.tsx`, iniciales por identidad; contrato actual sin campo de fotografía |
| Ubicación, horarios, contacto y footer | Parcial | Dirección y horarios existentes visibles; no se inventaron teléfono, mapa ni enlaces de contacto ausentes |
| CTA flotante móvil fuera de /reservar | Pendiente | Propuesta opcional aún no implementada. Evaluar necesidad y superposición antes de añadir otro control fijo |
| Reserva existente, progreso y conservación de selección | Implementado | `FormularioReserva.tsx`, `ProgresoReserva.tsx`; cinco pasos y un único submit final |
| Resumen móvil, estados de carga/error/éxito | Implementado | `ResumenReserva.tsx`, `MensajeError.tsx`, componentes de estado; confirmación real pendiente de integración |
| Acceso privado y cancelación comprensibles | Implementado | `GestionReserva.tsx`, aviso sobre límites de sessionStorage; API y almacenamiento existentes preservados |
| Panel: navegación, encabezados y formularios | Implementado | `MarcoPanel`, paneles de servicios, profesionales y horarios; sin nuevas métricas |
| Agenda: estados, filtros, detalle y adaptación móvil | Implementado | `CalendarioSemana.tsx`, `DetalleTurnoAgenda.tsx`; texto/símbolo/color y filtros existentes |
| Diferenciación adicional por color de profesional | Pendiente | Se conserva el nombre explícito; no se asignaron colores arbitrarios potencialmente ambiguos |
| Búsqueda de clientes dentro de agenda | No recomendado en esta entrega | Es opcional; filtrar solo la página cargada podría dar resultados incompletos. Requiere evaluar contrato y alcance |
| Arrastrar turnos / nuevas vistas de calendario | No recomendado | Fuera del refinamiento autorizado; introduciría nuevos comportamientos |
| Responsive y no regresiones | Parcial | Mediciones a 360/390/768/1440 y controles locales aprobados; Android físico e integración real siguen pendientes |
| Comparación con el primer PDF | Pendiente | Documento aún no disponible |

## Correcciones puntuales de esta auditoría

1. **Desborde con texto válido largo.** Un nombre de servicio de 100 caracteres sin espacios producía documento de 1125 px en viewport de 360 px; el título ocupaba 1084 px dentro de 173 px. Se añadió ajuste de palabras a títulos de servicio/profesional, etiquetas de servicios del profesional y opciones de reserva. Tras el cambio, el título tiene ancho y contenido de 173 px y el documento no excede el viewport. Ver `evidencia/auditoria-limites-texto.json`, capturas antes/después y nombres de profesionales de prueba.
2. **Estado accesible de la agenda.** El `aria-label` del botón semanal sustituía su contenido y omitía el estado. Ahora anuncia Reservado, Cancelado, Completado o Ausente. Una nueva prueba verifica los cuatro estados y la apertura del turno correspondiente.
3. **Detalle cerrado inmediatamente en desarrollo.** La limpieza y reapertura de efectos de React Strict Mode dejaba un evento `close` pendiente que desmontaba el diálogo reabierto. Se ignora ese evento cuando el diálogo ya está abierto. Se verificaron apertura con Enter, foco en Cerrar detalle, Escape y retorno a la tarjeta, tanto en escritorio como en móvil. No se cambiaron las acciones del turno.

## Pruebas y evidencia actual

| Control | Resultado | Evidencia |
|---|---|---|
| Suite completa frontend después de cambios | **150 aprobadas; 0 fallidas, 0 omitidas** | `evidencia/auditoria-final-tests.txt` |
| Typecheck frontend | Aprobado | `auditoria-final-typecheck.txt` |
| ESLint frontend | Aprobado, sin warnings | `auditoria-final-lint.txt` |
| Build de producción frontend | Aprobado | `auditoria-final-build.txt` |
| Build adicional con API real de Render | Aprobado | `auditoria-build-api-real.txt` |
| Rewrite compilado /api/* | Destino `https://barberos-api-oese.onrender.com/api/:ruta*` | `auditoria-rewrite-api-real.json` |
| Suite pura de horarios backend | **16 aprobadas; 0 fallidas** | `auditoria-horarios-backend.txt` |
| Responsive de ocho páginas a cuatro anchos | 32 mediciones sin desborde horizontal | `auditoria-responsive.json` y capturas `auditoria-*-360/390/768/1440.jpg` |
| Caso límite con nombres de 100 caracteres | Corregido; reserva sin desborde a los cuatro anchos | `auditoria-limites-texto.json` |
| Teclado del diálogo | Abre, enfoca, cierra y devuelve foco | `auditoria-dialogo-teclado.json`, `auditoria-detalle-390.jpg` |
| Reserva visual, cinco pasos | Recorrida sin confirmar; un submit; foco llega a Teléfono y footer en flujo en paso 5 | `auditoria-reserva-visual.json`, `auditoria-reserva-paso5-390.jpg` |
| Consola del recorrido local registrado | Sin errores/warnings registrados | `auditoria-consola.json` |
| Integración Express + PostgreSQL aislados | **PENDIENTE** | No hay entorno de pruebas identificado/configurado |
| Android físico | **PENDIENTE** | [Checklist manual](checklist-android-fisico.md) |

Las ocho páginas son Inicio, Servicios, Barberos, Login, Agenda, Servicios ADMIN, Barberos ADMIN y Horarios ADMIN. Las imágenes se capturaron con viewport estabilizado; el área útil descuenta la barra de desplazamiento. Las mediciones DOM son la referencia del ancho solicitado. El recorrido visual utiliza `api-aislada.cjs`, un simulador HTTP en memoria con identidades ficticias. **No es Express ni PostgreSQL**, y no se usó para acreditar reserva/cancelación integradas. En esta auditoría no se confirmó ni canceló ninguna reserva desde el navegador.

Las 150 pruebas incluyen simulaciones de permisos, sesión, borradores durante revalidación, errores/conflictos, baja lógica, horario Android, doble envío e idempotencia. No son 150 pruebas contra una base real. Los registros `auditoria-2027-01-02-*` corresponden al control inicial de 149 pruebas antes de los ajustes; no se suman a las 150 finales.

Aunque existe un PostgreSQL local respondiendo, no se identificaron una base descartable autorizada, credenciales de pruebas ni configuración real de Express/cliente Prisma generado. No se adivinaron accesos, se modificaron bases ni ejecutaron migraciones. Para cerrar integración hace falta un entorno expresamente destinado a pruebas y ejecutar allí reserva, consulta, cancelación, persistencia, permisos y conflictos; conservar evidencias vinculadas al SHA candidato.

## Dependencias: evaluación y resultados

Se ejecutó `npm audit --json` y su variante `--omit=dev` en ambos proyectos. Los JSON anteriores y posteriores están en `evidencia/auditoria-*-dependencias*.json` y `auditoria-*-runtime*.json`. Un código de salida 1 en los informes iniciales indica hallazgos, no que el comando haya fallado.

| Proyecto | Auditoría completa inicial | Runtime inicial | Completa final | Runtime final |
|---|---:|---:|---:|---:|
| Frontend | 19 paquetes señalados: 16 high, 3 moderate | 0 | **0** | **0** |
| Backend | 3 high | 3 high | **3 high, sin cambios** | **3 high, sin cambios** |

Los conteos incluyen propagación a paquetes dependientes; no representan 19 o 3 fallos independientes. Frontend tenía avisos en herramientas de desarrollo sobre js-yaml, minimatch y nonrecursive-glob-match. Se revisaron los avisos y rangos compatibles y se hizo primero una simulación `npm audit fix --dry-run --ignore-scripts`: cuatro cambios, sin añadir/quitar paquetes ni cambios de major. Después se aplicó `npm audit fix --ignore-scripts`, sin `--force`.

| Dependencia transitiva de desarrollo | Antes → después |
|---|---|
| js-yaml | 4.3.2 → 4.4.1 |
| minimatch, bajo typescript-estree | 11.0.10 → 11.0.33 |
| brace-expansion, bajo typescript-estree | 5.1.2 → 5.1.6 |
| @isaacs/nonrecursive-glob-match | 1.1.0 → 1.1.15 |

Solo cambió `Frontend/package-lock.json`; no se actualizaron Next, React ni dependencias directas. La suite, lint, typecheck y ambos builds se ejecutaron después del ajuste. Riesgo residual: compatibilidad semántica de herramientas transitivas; los controles no detectaron regresiones. La simulación guardada tiene cuatro líneas descriptivas antes del objeto JSON.

Backend conserva `mysql2@3.24.4`, dependencia de `prisma@7.10.1`, también alcanzada por el peer opcional de `@prisma/client`. El aviso de inyección SQL afecta al escape de consultas de texto de MySQL bajo `NO_BACKSLASH_ESCAPES`; la corrección indicada es mysql2 3.25.0. La aplicación usa `PrismaPg` y PostgreSQL, por lo que **no se confirmó una ruta vulnerable de consultas MySQL en la aplicación**. Esto no elimina el hallazgo del árbol de dependencias ni equivale a una aceptación formal del riesgo. La remediación o excepción documentada sigue pendiente de evaluación; no se cambió Prisma ni el lockfile backend por estar fuera del alcance autorizado. No debe forzarse una actualización incompatible para silenciar el informe.

Fuentes primarias consultadas: [js-yaml GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j), [minimatch GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr), [retención de caché GHSA-69rp-mmxg-f33g](https://github.com/advisories/GHSA-69rp-mmxg-f33g) y [mysql2 GHSA-f763-mv98-7rv9](https://github.com/advisories/GHSA-f763-mv98-7rv9). El resultado cero de npm audit se limita a avisos conocidos por el registro en la fecha de ejecución, no certifica ausencia de vulnerabilidades.

## Remoto, Vercel y smoke de producción

La consulta pública a GitHub para PR de `Fseiber:feature/barberos-ux-refinement` respondió 200 con lista vacía (`auditoria-pr-consulta-publica.json`). No se creó PR ni se subieron los commits: el pedido condiciona la publicación a controles indispensables satisfactorios. No se verificó mergeabilidad de un PR inexistente ni checks remotos de esta rama.

No hay CLI GitHub/Vercel ni conectores de esos servicios instalados. El acceso a Chrome conectado falló por una limitación de política de red del navegador. Por ello **no se verificaron** el valor remoto de `BARBEROS_API_URL`, la configuración de preview/producción ni un despliegue candidato con estados Ready / Production / Current y SHA esperado. El build local con la API real no prueba la configuración remota. No se alteraron variables, Render ni Vercel.

Se hizo únicamente un smoke GET no destructivo del despliegue preexistente: `/`, `/servicios`, `/barberos`, `/reservar`, `/panel/login`, `/api/services` y `/api/barbers` en `https://barberos-web-alpha.vercel.app`, más `/api/health` de Render. Las ocho respuestas fueron HTTP 200; los catálogos devolvieron cuatro elementos cada uno y health informó `OK` / `db: connected`. Evidencia: `auditoria-smoke-produccion-previa.json`. **Es una línea de base previa, no una verificación de despliegue de esta rama.** No se escribieron datos de producción; rollback no aplicó porque no hubo despliegue nuevo.

## Condiciones para levantar el NO-GO

1. Recibir y comparar el PDF correcto de BarberOS; resolver discrepancias relevantes, sin usar AgroMatch.
2. Ejecutar integración con Express y PostgreSQL de pruebas identificados, incluyendo reserva única, consulta autorizada, cancelación y persistencia. No sustituirla por el simulador visual.
3. Completar la [checklist de Android físico](checklist-android-fisico.md), registrar dispositivo/versiones/SHA y adjuntar evidencia. Resolver y repetir cualquier caso crítico fallido.
4. Resolver o justificar formalmente la aplicabilidad de mysql2/Prisma con evaluación de impacto; cualquier cambio de dependencias requiere pruebas acordes.
5. Verificar configuración real de preview y producción en Vercel, PR/checks, API de Render y alcance de permisos. Solo con los controles críticos cerrados corresponde subir la rama y avanzar con PR según el encargo.
6. Antes de merge, verificar diff y conflictos con main actual. Tras la publicación autorizada, comprobar SHA y Ready / Production / Current y realizar smoke no destructivo; ante falla crítica, ejecutar el rollback previsto.

Quedan disponibles resultados locales y evidencia para continuar. No se declara publicación completada ni aprobación de validaciones pendientes.
