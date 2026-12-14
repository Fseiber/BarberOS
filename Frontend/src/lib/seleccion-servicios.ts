import type { Servicio } from "@/types/api";
import { MAX_SERVICIOS } from "@/lib/reservas";

function normalizar(nombre: string) {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").trim().toLowerCase().replace(/\s+/gu, " ");
}

// La API actual no expone un código de negocio. Se resuelven los IDs del catálogo recibido.
const NOMBRE_COMBO = "combo completo";
const COMPONENTES = new Set(["corte clasico", "barba", "perfilado de cejas"]);

export function cambiarSeleccion(servicios: Servicio[], elegidos: string[], id: string) {
  const servicio = servicios.find((s) => s.id === id);
  if (!servicio) return { ids: elegidos, mensaje: null };
  if (elegidos.includes(id)) return { ids: elegidos.filter((actual) => actual !== id), mensaje: null };

  const combo = servicios.find((s) => normalizar(s.name) === NOMBRE_COMBO);
  if (normalizar(servicio.name) === NOMBRE_COMBO) {
    return {
      ids: [id],
      mensaje: elegidos.length
        ? "Seleccionaste Combo completo: reemplazamos los servicios anteriores. Incluye corte, barba y cejas."
        : "Combo completo incluye corte, barba y cejas; no se agregan sus componentes por separado.",
    };
  }
  if (combo && elegidos.includes(combo.id) && COMPONENTES.has(normalizar(servicio.name))) {
    return { ids: [id], mensaje: "Quitamos Combo completo. Ahora elegís los servicios individuales que necesitás." };
  }
  return { ids: elegidos.length < MAX_SERVICIOS ? [...elegidos, id] : elegidos, mensaje: null };
}

export function totalSeleccion(servicios: Servicio[], ids: string[]) {
  const seleccion = servicios.filter((s) => ids.includes(s.id));
  const centavos = seleccion.reduce((total, s) => {
    const [enteros, decimales = ""] = s.price.split(".");
    return total + Number(enteros) * 100 + Number(decimales.padEnd(2, "0"));
  }, 0);
  return {
    durationMin: seleccion.reduce((total, s) => total + s.durationMin, 0),
    price: (centavos / 100).toFixed(2),
  };
}
