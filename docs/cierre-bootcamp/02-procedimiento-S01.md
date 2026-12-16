# S01 — Procedimiento propuesto de rotación, sin ejecutar

Estado: P0 pendiente. Esta documentación no autoriza escrituras ni contiene credenciales. No se leyeron archivos de secretos para prepararla.

## Precondiciones y propuesta revisable

1. El propietario identifica privadamente los IDs y roles de las cuentas demo afectadas. Preparar una allowlist de IDs, no una selección genérica por rol ni por nombres; no colocar ese manifiesto con datos privados en Git. Confirmar que se conserva el acceso legítimo ADMIN y los perfiles asociados.
2. Verificar por lectura que la conexión apunta a la base Neon autorizada y usa TLS; comparar la huella de destino conocida y ambas URLs sin imprimirlas. Rechazar localhost, barberos local y cualquier destino no autorizado. No abrir capturas generales del navegador para obtener valores.
3. Proponer al propietario la lista de cuentas, número exacto de hashes a cambiar y efecto sobre sesiones. Obtener autorización específica para esa operación. No asumir autorización por poder conectarse o por haber creado estas cuentas anteriormente.
4. Guardar un manifiesto privado protegido fuera del repositorio con IDs/roles/perfiles esperados y fecha, sin contraseñas en claro. Cualquier material de recuperación sensible debe tener acceso restringido y no aparecer en logs, argumentos de CLI, capturas o artefactos de tests.

## Operación que habría que preparar tras autorizarla

No existe flujo de cambio de contraseña en el MVP. PATCH /users acepta datos de perfil, no password; admin:create es bootstrap y rechaza ADMIN existente. No reutilizar seeds ni crear cuentas sustitutas, pues podría romper asociaciones.

Preparar una tarea de mantenimiento única y revisable, no un endpoint público nuevo: entrada por archivos privados/terminal enmascarada, validación de allowlist y huella de destino, consulta previa de cuentas y comprobación exacta de filas. Generar contraseñas independientes con criptografía segura; respetar bcrypt y el límite de 72 bytes, utilizando el helper de contraseñas existente. No imprimir ni pasar valores por la línea de comandos.

La tarea debe bloquear y actualizar exclusivamente passwordHash de los IDs aprobados, dentro de una transacción; verificar roles, habilitación, perfiles y estado esperado antes de escribir. Usar una condición de concurrencia sobre el estado leído; si alguna cuenta falta o cambia, abortar el lote completo. La actualización puede alterar updatedAt por el comportamiento del ORM: documentarlo como metadato esperado. No cambiar roleId, enabled, userId, servicios, jornadas, reservas ni migraciones.

Antes del commit de la transacción deben quedar guardadas de forma atómica y protegida las nuevas credenciales fuera del repo; si no puede garantizarse esa custodia, abortar. Si falla el commit, no distribuir el archivo preparado; marcar la operación como fallida sin imprimir contenido. Registrar solo IDs internos permitidos, conteos y resultado saneado. Implementar primero tests con Prisma simulado para destino erróneo, allowlist incompleta, conflicto, rollback, permisos de archivo y ausencia de secretos en outputs.

## Sesiones y aceptación

- Cambiar passwordHash no revoca el JWT ya emitido. La vida máxima actual es quince minutos; la cookie se elimina al hacer logout, pero una copia puede sobrevivir hasta expirar.
- El propietario debe decidir si acepta ese plazo residual o requiere revocación inmediata. En el segundo caso, preparar otra propuesta operativa con su impacto; no rotar JWT_SECRET, deshabilitar cuentas o modificar producción automáticamente. Deshabilitar un BARBER también puede retirarlo de disponibilidad, por lo que no es una mitigación neutra.
- Comprobar privadamente que contraseña anterior falla y nueva funciona para cada cuenta, con pocos intentos para respetar cuotas; observar solo rol y estado HTTP. Si el navegador requiere intervención humana, hacer login manual. No realizar reservas ni publicar evidencias con cookies o contraseñas.
- Verificar asociaciones y datos ajenos por lectura; actualizar únicamente el almacén privado de credenciales autorizado. Una vez comprobado todo, retirar copias temporales por un procedimiento acordado y mantener el manifiesto de resultado sin secretos.
- Cerrar S01 solamente cuando haya evidencia de rotación, acceso legítimo conservado y resolución del riesgo de sesiones según la decisión acordada. No restaurar contraseñas expuestas como rollback automático.

## INSTRUCCIONES DE CONTINUIDAD PARA FASE 3

Este es un diseño de procedimiento, no una herramienta de escritura implementada o ejecutada. La fase 3 debe presentar el lote y mecanismo concretos para autorización antes de alterar datos. No recuperar valores del historial de chat ni de capturas accidentales; no inferir que también se filtraron Neon o JWT_SECRET sin evidencia.
