# Decisión técnica: mysql2 transitivo de Prisma con PostgreSQL

Fecha: 2 de enero de 2027. Alcance: código de `feature/barberos-ux-refinement` y dependencias instaladas de esta rama. No se inspeccionó ni modificó configuración de producción.

**Decisión:** el mecanismo de GHSA-f763-mv98-7rv9 no es aplicable a las rutas PostgreSQL revisadas y ejercitadas de BarberOS. Se conserva el hallazgo de dependencia en el inventario y su seguimiento; no se actualiza ni se sobrescribe mysql2/Prisma en esta rama. Esta conclusión acotada no declara seguro cualquier uso de Prisma ni sustituye los demás controles de publicación.

## Evidencia

1. `npm explain mysql2` identifica `mysql2@3.24.4` como dependencia exacta de `prisma@7.10.1`. `@prisma/client@7.10.1` tiene a Prisma como peer opcional; por ello el informe runtime también propaga el aviso. No es un driver seleccionado directamente por BarberOS.
2. `Backend/prisma/schema.prisma` declara `provider = "postgresql"`. `Backend/src/shared/db/connection.ts` construye `PrismaPg` y pasa ese adaptador a `PrismaClient`. La validación de configuración admite únicamente protocolos PostgreSQL.
3. La búsqueda en `Backend/src` no encontró imports de mysql2, `createConnection` de MySQL ni un proveedor MySQL. Las consultas raw existentes usan Prisma con parámetros y sintaxis PostgreSQL; no se añadió una segunda conexión durante las pruebas.
4. Se ejecutaron migraciones existentes, seed de roles, build, typecheck, cuatro suites de integración HTTP y prueba de persistencia contra PostgreSQL 18.6 local, en un clúster nuevo y sin credenciales externas. El servidor Express fue observado con un preload que registra cargas CommonJS cuyo nombre contiene mysql2; no se observó ninguna. Es evidencia complementaria de esas ejecuciones, no una prueba exhaustiva de todos los imports posibles.
5. Se repitió `npm audit` completo y `--omit=dev`: ambos mantienen **3 paquetes high** (`mysql2`, `prisma`, `@prisma/client`), derivados del mismo aviso raíz; no son tres rutas de inyección demostradas. Ver `evidencia/cierre-backend-dependencias.json`, `cierre-backend-runtime.json` y `cierre-local-resultado.json`.

## Condiciones del aviso y aplicabilidad

El [aviso revisado de GitHub](https://github.com/advisories/GHSA-f763-mv98-7rv9) afecta a mysql2 hasta 3.24.6 cuando se escapan valores para consultas de texto y el servidor MySQL usa `NO_BACKSLASH_ESCAPES`. Indica 3.25.0 como versión corregida. El driver PostgreSQL utilizado aquí no participa de ese mecanismo.

La [documentación oficial de Prisma para PostgreSQL](https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql) confirma la selección de proveedor PostgreSQL y su configuración propia. La evidencia del repositorio y las pruebas locales son las que fundamentan la conclusión para BarberOS.

No se cumplió la precondición de uso de MySQL en los flujos evaluados. Se considera **no expuesto a este mecanismo en la implementación PostgreSQL actual**, mientras que la severidad publicada del paquete sigue siendo high. Esta evaluación no se extiende a una operación futura de la CLI contra MySQL, a código no revisado, a otras vulnerabilidades o a la configuración real de producción, que no se comprobó en esta tarea.

## Tratamiento y reevaluación

- No realizar `npm audit fix --force`, overrides ni actualizaciones automáticas. Prisma fija la versión transitiva: forzar otra requiere evaluar compatibilidad de CLI, generación, migraciones y runtime por separado.
- Mantener el aviso visible en los informes. Revisar una versión oficial de Prisma que incorpore la corrección y evaluar su diff y requisitos antes de adoptarla. No se instaló ninguna dependencia en esta tarea.
- Reevaluar antes de introducir mysql2, un proveedor/adapter MySQL, consultas o tareas de CLI hacia MySQL, o ante cambios del aviso, lockfile, Prisma o arquitectura.
- En una actualización futura, repetir generación/build/typecheck, integración de permisos y reservas, concurrencia, cancelación y persistencia sobre PostgreSQL aislado. No ejecutar migraciones de prueba contra producción.

**Estado de este punto:** evaluación técnica completada para la arquitectura actual, con seguimiento de dependencia pendiente. No se usa como motivo para ocultar `npm audit`, ni como autorización de merge o despliegue.
