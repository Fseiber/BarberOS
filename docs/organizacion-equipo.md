# Organización del Equipo Node 11 — evidencia y pendientes

Documento preparado el **16/12/2026**, después de implementar el MVP, con asistencia de Codex. Registra evidencia observada durante la preparación de la entrega; no reconstruye un reparto histórico inexistente ni asigna tareas retrospectivamente. No prueba autoría exclusiva del código por persona.

Proyecto: BarberOS · [repositorio](https://github.com/Fseiber/BarberOS) · [aplicación](https://barberos-web-alpha.vercel.app) · [Crew Control](https://crew-control.hackiathon.devlights.com/me) · [actividad Academy](https://academy.devlights.com/aula/tareas/6dcb7176-aab2-4996-a7eb-8e5098e540ff). Crew y Academy requieren sesión; no se incluyen datos de contacto ni credenciales.

## Integrantes y roles comprobados

| Integrante | Hecho verificado | Límite / pendiente |
|---|---|---|
| Matias Fernandez | Registrado en Equipo Node 11 como Líder en Crew Control | Responsabilidades concretas de desarrollo, diseño, pruebas y coordinación pendientes de evidencia |
| Gustavo Zaracho | Integrante registrado; Academy muestra que envió la entrega por Equipo Node 11 el 14/12 a las 19:47 | No se observó un rol específico en Crew. Áreas técnicas y tareas realizadas pendientes de evidencia |
| Facundo David Seiber | Integrante y Miembro en Crew Control; cuenta del repositorio `Fseiber`, desde la cual se publicaron los commits listados abajo | No se infiere autoría exclusiva de cada implementación ni trabajo individual de todo el proyecto |

Fuentes de integrantes y entrega: lectura de las plataformas en esta sesión de preparación, realizada el 15/12/2026. No se consultaron otra vez en esta tarea. La fecha de preparación de este documento no es la fecha de formación del equipo ni de asignación de tareas.

## Contribuciones verificables en el repositorio

En la revisión anterior, la API pública de GitHub mostró cinco commits con autor `facundoseiber` y cuenta asociada `Fseiber`. Se revisaron los archivos de los tres cambios siguientes. Esto demuestra publicaciones bajo esa cuenta; no identifica quién colaboró fuera de GitHub ni quién escribió cada línea originalmente.

| Área del cambio publicado | Evidencia | Archivos observados |
|---|---|---|
| Autenticación y preparación de producción en frontend/backend | [e425506](https://github.com/Fseiber/BarberOS/commit/e42550667d6b42485a73e34c44bfd710362afeac) | Módulo auth, middleware CSRF, configuración Prisma/producción, scripts Neon, registro/cuenta/sesión y tests |
| Proxy de Render y rate limits | [1031d94](https://github.com/Fseiber/BarberOS/commit/1031d945bf916332bc6d01f078414a44ad02c145) | `Backend/src/app.ts`, configuración, helper de claves de límites, middleware y tests |
| Documentación final de entrega | [2eb51cc](https://github.com/Fseiber/BarberOS/commit/2eb51cc794884bf23ecd47921edec98add5f27e8) | README y documentos de exposición, requisitos y pruebas |

No se encontraron documentos que distribuyan frontend, backend, base de datos, diseño o pruebas entre los tres integrantes. Los nombres de los barberos de demostración no acreditan responsabilidades del equipo. Este nuevo paquete de wireframes es documentación posterior, no evidencia de un trabajo de diseño histórico de Matias, Gustavo o Facundo.

## Accesos y organización pendientes

La última comprobación de colaboradores terminó en **Confirm access** de GitHub, sin superar la reautenticación. No se verificaron permisos de Matias ni de Gustavo y no se enviaron invitaciones. Que un repositorio sea público acredita lectura, no permiso para colaborar. No se ejecutaron comandos Git ni cambios de acceso.

| Requisito | Estado de la evidencia | Qué falta |
|---|---|---|
| Repositorio | Verificado | Conservar URL correcta |
| README | Publicado y verificado, commit 2eb51cc | Revisar esta documentación nueva antes de publicarla |
| Acceso de todos los integrantes | Pendiente | El propietario debe completar reautenticación; revisar cuentas, invitaciones aceptadas y permisos efectivos, sin conceder permisos automáticamente |
| Reparto de tareas | Pendiente | Aportar tareas, PR, issues, documentos o confirmación identificable de cada integrante que respalde responsabilidades reales |
| Diseños previos al MVP | No encontrados en archivos revisados | No inventarlos. Presentar el paquete posterior como tal y confirmar aceptación del mentor |

No corresponde marcar «Todos los integrantes tienen acceso» ni completar Repo y organización mientras no se verifiquen esos puntos. Una futura distribución de tareas debe identificarse como nueva, con fecha real, y no como trabajo histórico.

## Paquete de evidencia para Crew Control

- Repositorio y README: [GitHub](https://github.com/Fseiber/BarberOS#readme).
- Contribuciones: enlaces a commits de la tabla anterior; no copiar secretos ni archivos `.env`.
- Diseño actual: [seis wireframes y fuentes](diseno/README.md), con [galería local](diseno/index.html).
- Persistencia: [modelo documentado](diseno/modelo-datos.md) y [Prisma original](../Backend/prisma/schema.prisma).
- Aplicación de referencia: [Vercel](https://barberos-web-alpha.vercel.app).

Los archivos nuevos son locales: aún no constituyen enlaces de evidencia publicados. El propietario debe revisarlos y publicarlos manualmente cuando corresponda. Después se comprobará el acceso a los enlaces y, con autorización separada, se cargarán en Crew Control. No se modificaron checkpoints en esta tarea. Los puntos de presentación/video, carga final y demo final no se dan por completados.
