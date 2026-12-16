# Guion de exposición — cinco minutos

Abrir previamente [BarberOS](https://barberos-web-alpha.vercel.app) y el health para reducir esperas del plan gratuito. Usar solo accesos de demostración autorizados. No mostrar contraseñas, cookies ni archivos privados. Este guion no autoriza nuevas reservas o modificaciones durante el ensayo.

## 0:00–0:35 · Problema

“BarberOS organiza los turnos de una barbería. Buscamos resolver la coordinación por mensajes, evitar superposiciones y mantener clara la agenda de cada profesional. El cliente consulta disponibilidad; el administrador gestiona el negocio y cada barbero ve su agenda.”

Mostrar la página principal.

## 0:35–1:10 · Tecnologías

“El frontend utiliza Next.js, React, TypeScript y Tailwind en Vercel. La API utiliza Express con TypeScript en Render. PostgreSQL está en Neon y accedemos mediante Prisma. El navegador llama a `/api` en el mismo dominio y Next reenvía la petición al backend.”

Mostrar las carpetas Frontend y Backend o la arquitectura del README. No abrir `.env`.

## 1:10–1:50 · Servicios y profesionales

“El cliente consulta precio y duración antes de reservar. Tenemos Corte clásico, Barba, Perfilado de cejas y Combo completo, con Facu, Mati, Gustavo y Gabriel. El catálogo y las asignaciones provienen de la base.”

Mostrar servicios y barberos, mencionar precios visibles y reducir el ancho para mostrar adaptación móvil.

## 1:50–2:45 · Reserva

“Elegimos servicio, profesional y una fecha disponible. La aplicación combina jornada, bloqueos, duración y turnos ocupados. Los horarios utilizan la zona argentina. El servidor valida el precio y guarda un snapshot.”

Recorrer la selección hasta el resumen **sin confirmar**. Explicar: “La idempotencia evita duplicaciones; la base impide superposiciones. El acceso privado permite consultar y cancelar antes del inicio, liberando el horario.”

Si se autoriza una escritura por separado, mostrar una única reserva ficticia y cancelarla mediante el flujo previsto. Sin esa autorización, usar el informe de la prueba controlada anterior. Cancelar conserva el registro histórico; no lo elimina físicamente.

## 2:45–3:40 · Login y panel

“El registro público crea CLIENT. ADMIN administra servicios, profesionales, horarios y agenda. BARBER gestiona sus propios turnos. El backend verifica permisos incluso si alguien intenta acceder directamente a una URL.”

Mostrar login y, con acceso de demostración autorizado, agenda y filtros. Abrir servicios u horarios en lectura, sin guardar cambios. Cerrar sesión al terminar. Si no hay acceso autorizado, mostrar las pantallas públicas y el código de permisos, sin usar cuentas ajenas.

## 3:40–4:35 · Seguridad, datos y pruebas

“Las contraseñas nuevas usan Bcrypt y conservamos compatibilidad Argon2id. El JWT viaja en cookie HttpOnly, Secure y SameSite=Lax y vence en quince minutos. No lo entregamos a JavaScript. Validamos origen, CSRF, permisos y límites de solicitudes.”

“En Render usamos la IP de la conexión y rechazamos confiar en cabeceras falsificables. Puede compartir cuotas entre visitantes, una limitación conocida de la demo. Prisma conserva cuatro migraciones y los turnos guardan snapshots de precio y duración.”

Mostrar el health y el resumen de pruebas: mocks, permisos, CSRF, reserva idempotente y cancelación. Distinguir resultados históricos de verificaciones actuales.

## 4:35–5:00 · Conclusión

“BarberOS conecta la atención al cliente con la gestión de la barbería en una aplicación publicada. Permite consultar, reservar y cancelar con permisos y consistencia. Como mejoras futuras quedan recuperación de acceso a reservas, notificaciones y una gestión visual más completa de usuarios.”

Cerrar mostrando las URLs de aplicación y repositorio. No presentar mejoras futuras como implementadas ni afirmar cumplimiento total sin revisar la [matriz de requisitos](requisitos-bootcamp.md).
