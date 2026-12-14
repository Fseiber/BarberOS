import { api, ErrorApi } from "@/lib/api";
import { fechasReservables } from "@/lib/reservas";
import type { ConsultaDisponibilidad, Disponibilidad } from "@/types/api";

const VIGENCIA_MS = 30_000;
const PAUSA_MS = 800; // Como máximo 75 inicios/minuto por pestaña; el backend permite 120/IP.
const cache = new Map<string, { vence: number; datos: Disponibilidad }>();
let cola: Promise<unknown> = Promise.resolve();
let siguienteConsulta = 0;
let bloqueadoHasta = 0;

function claveDe(consulta: ConsultaDisponibilidad) {
  return JSON.stringify([consulta.date, consulta.serviceIds, consulta.barberId ?? null]);
}

function esperar(ms: number, signal: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    signal.throwIfAborted();
    const cancelar = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", cancelar);
      resolve();
    }, ms);
    signal.addEventListener("abort", cancelar, { once: true });
  });
}

function sinIniciosPasados(datos: Disponibilidad) {
  return { ...datos, slots: datos.slots.filter((slot) => Date.parse(slot.startsAt) > Date.now()) };
}

export function invalidarDisponibilidad(serviceIds: string[], barberId?: string) {
  for (const clave of cache.keys()) {
    const [, servicios, barbero] = JSON.parse(clave) as [string, string[], string | null];
    if (JSON.stringify(servicios) === JSON.stringify(serviceIds) && barbero === (barberId ?? null)) cache.delete(clave);
  }
}

export async function consultarDia(consulta: ConsultaDisponibilidad, signal: AbortSignal): Promise<Disponibilidad> {
  const clave = claveDe(consulta);
  const consultar = async () => {
    signal.throwIfAborted();
    if (!fechasReservables().includes(consulta.date)) {
      throw new ErrorApi(400, "FECHA_INVALIDA", "La ventana de fechas cambió. Recargá la página para ver los días permitidos.");
    }
    const anterior = cache.get(clave);
    if (anterior && anterior.vence > Date.now()) return sinIniciosPasados(anterior.datos);
    if (bloqueadoHasta > Date.now()) {
      throw new ErrorApi(429, "INTENTOS_EXCEDIDOS", "Alcanzamos el límite de consultas. Esperá un minuto antes de actualizar.");
    }
    await esperar(Math.max(0, siguienteConsulta - Date.now()), signal);
    signal.throwIfAborted();
    siguienteConsulta = Date.now() + PAUSA_MS;
    try {
      const datos = await api.reservas.disponibilidad(consulta, { signal });
      signal.throwIfAborted();
      if (cache.size >= 80) cache.clear();
      cache.set(clave, { datos, vence: Date.now() + VIGENCIA_MS });
      return sinIniciosPasados(datos);
    } catch (error) {
      if (error instanceof ErrorApi && error.estado === 429) bloqueadoHasta = Date.now() + 60_000;
      throw error;
    }
  };
  // Cola compartida: cambios rápidos no disparan varias exploraciones en paralelo.
  const resultado = cola.then(consultar);
  cola = resultado.catch(() => undefined);
  return resultado;
}
