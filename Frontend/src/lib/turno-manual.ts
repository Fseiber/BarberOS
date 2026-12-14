import type { ErrorApi } from "@/lib/api";
import { normalizarTelefono, validarNombre, validarNotas, validarTelefono } from "@/lib/reservas";
import type { DatosNuevaReserva, Disponibilidad, Servicio, ServicioDeBarbero } from "@/types/api";

export type ClienteTurno = { nombre: string; telefono: string; notas: string };
export type ErroresCliente = Partial<Record<keyof ClienteTurno, string>>;

/** Misma validación que el formulario público (lib/reservas.ts), sin duplicarla. */
export function validarCliente(cliente: ClienteTurno): ErroresCliente {
  const errores: ErroresCliente = {};
  const nombre = validarNombre(cliente.nombre);
  const telefono = validarTelefono(cliente.telefono);
  const notas = validarNotas(cliente.notas);
  if (nombre) errores.nombre = nombre.replace("tu nombre", "el nombre del cliente");
  if (telefono) errores.telefono = telefono.replace("tu teléfono", "el teléfono del cliente");
  if (notas) errores.notas = notas;
  return errores;
}

/** IDs en el orden del catálogo: el backend cotiza en ese orden. */
export function ordenarSeleccion(servicios: Servicio[], elegidos: string[]) {
  return servicios.filter((s) => elegidos.includes(s.id)).map((s) => s.id);
}

/** null: no se pudieron consultar sus servicios (se deja elegir; la API valida). */
export function ofreceTodos(serviciosBarbero: ServicioDeBarbero[] | null, serviceIds: string[]) {
  return serviciosBarbero === null || serviceIds.every((id) => serviciosBarbero.some((s) => s.id === id));
}

/** Solo se acepta un inicio devuelto por la disponibilidad vigente y para el barbero elegido. */
export function horarioOfrecido(cotizacion: Disponibilidad | undefined, startsAt: string | null, barberId: string) {
  if (!cotizacion || !startsAt) return undefined;
  return cotizacion.slots.find((s) => s.startsAt === startsAt && s.barberId === barberId && Date.parse(s.startsAt) > Date.now());
}

/** Arma el cuerpo de POST /api/appointments o explica por qué no se puede enviar. */
export function armarTurno({ serviceIds, barberId, startsAt, cotizacion, cliente }: {
  serviceIds: string[]; barberId: string | null; startsAt: string | null; cotizacion: Disponibilidad | undefined; cliente: ClienteTurno;
}): { datos?: DatosNuevaReserva; error?: string; errores?: ErroresCliente } {
  if (!serviceIds.length) return { error: "Elegí al menos un servicio." };
  if (!barberId) return { error: "Elegí un barbero." };
  const cotizados = cotizacion?.services.map((s) => s.id).join(",");
  if (!cotizacion || cotizados !== serviceIds.join(",")) return { error: "Consultá la disponibilidad para estos servicios." };
  const slot = horarioOfrecido(cotizacion, startsAt, barberId);
  if (!slot) return { error: "Elegí un horario disponible de la lista." };
  const errores = validarCliente(cliente);
  if (Object.keys(errores).length) return { errores };
  return {
    datos: {
      serviceIds, barberId, startsAt: slot.startsAt, quoteVersion: cotizacion.quoteVersion,
      clientName: cliente.nombre.trim(), clientPhone: normalizarTelefono(cliente.telefono), notes: cliente.notas.trim() || null,
    },
  };
}

export type AccionError = "recargar-horarios" | "recargar-catalogo" | "nueva-clave" | "ninguna";

/** Traduce los errores de la API a un mensaje para el panel y la acción a tomar. */
export function interpretarErrorTurno(fallo: ErrorApi): { mensaje: string; accion: AccionError } {
  switch (fallo.codigo) {
    case "HORARIO_OCUPADO":
      return { mensaje: "Ese horario acaba de ocuparse. Elegí otro de la lista actualizada.", accion: "recargar-horarios" };
    case "CATALOGO_CAMBIADO":
      return { mensaje: "Los precios o duraciones cambiaron. Revisá el resumen actualizado y confirmá de nuevo.", accion: "recargar-catalogo" };
    case "SERVICIOS_INCOMPATIBLES":
      return { mensaje: fallo.message, accion: "ninguna" };
    case "FECHA_INVALIDA":
      return { mensaje: "El horario ya no está dentro de la ventana permitida. Elegí otro.", accion: "recargar-horarios" };
    case "IDEMPOTENCIA_INCOMPATIBLE":
      return { mensaje: "La solicitud anterior no coincide con estos datos. Volvé a confirmar.", accion: "nueva-clave" };
    case "SIN_CONEXION":
    case "SERVIDOR_NO_DISPONIBLE":
      return { mensaje: "No pudimos confirmar si el turno se registró. Volvé a confirmar: se reenvía la misma solicitud y no se duplica.", accion: "ninguna" };
  }
  if (fallo.estado === 401) return { mensaje: "La sesión venció. Iniciá sesión de nuevo para crear el turno.", accion: "ninguna" };
  if (fallo.estado === 403) return { mensaje: "Tu cuenta no tiene permisos para crear turnos.", accion: "ninguna" };
  return { mensaje: fallo.message, accion: "ninguna" };
}
