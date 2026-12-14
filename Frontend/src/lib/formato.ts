const formateadorPesos = new Intl.NumberFormat("es-AR", {
  style: "currency",
  currency: "ARS",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** "1000.00" → "$ 1.000" ; "1500.50" → "$ 1.500,5" */
export function formatearPrecio(precio: string): string {
  const valor = Number(precio);
  return Number.isFinite(valor) ? formateadorPesos.format(valor) : precio;
}

/** 30 → "30 min" ; 90 → "1 h 30 min" */
export function formatearDuracion(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (!horas) return `${resto} min`;
  return resto ? `${horas} h ${resto} min` : `${horas} h`;
}

/** Ruta a la reserva conservando el servicio o barbero elegido. */
export function rutaReserva(seleccion: { servicio?: string; barbero?: string } = {}): string {
  const parametros = new URLSearchParams();
  if (seleccion.servicio) parametros.set("servicio", seleccion.servicio);
  if (seleccion.barbero) parametros.set("barbero", seleccion.barbero);
  const texto = parametros.toString();
  return texto ? `/reservar?${texto}` : "/reservar";
}
