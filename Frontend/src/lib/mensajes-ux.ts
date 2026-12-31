/** Traducción de presentación: no altera códigos, detalles ni decisiones de la API. */
const MENSAJES: Record<string, string> = {
  AGENDA_DESACTUALIZADA: "Otra persona actualizó este horario mientras editabas. Revisá tus cambios antes de cargar el horario actualizado.",
  TURNOS_AFECTADOS: "Hay reservas pendientes que impiden este cambio. Revisalas en la agenda antes de volver a intentarlo.",
  ESTADO_INVALIDO: "Este turno ya fue completado, cancelado o marcado como ausente. Actualizá la agenda para ver su estado.",
  HORARIO_OCUPADO: "Ese horario acaba de ocuparse. Actualizá los horarios y elegí otro.",
  SIN_PERMISOS: "Tu cuenta no tiene permiso para realizar esta acción.",
};

export function mensajeComprensible(error: { codigo?: string; message: string }): string {
  return (error.codigo && MENSAJES[error.codigo]) || error.message;
}

export const AVISO_ACCESO_PRIVADO = "Conservá esta pestaña abierta para consultar o cancelar tu turno. El acceso privado se guarda solo en esta pestaña y vence 24 horas después del turno. Guardar el enlace no recupera el acceso en otra pestaña o dispositivo. Si lo perdés, comunicate con la barbería.";
