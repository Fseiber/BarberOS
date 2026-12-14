import { ErrorDominio } from "../../shared/errors/domain.error";

function normalizarNombre(nombre: string) {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/gu, "")
    .trim().toLowerCase().replace(/\s+/gu, " ");
}

const NOMBRE_COMBO = "combo completo";
const COMPONENTES_COMBO = new Set(["corte clasico", "barba", "perfilado de cejas"]);

/** Usa el catálogo consultado por el servidor, nunca IDs o nombres enviados por el cliente. */
export function validarCombinacionServicios(servicios: readonly { name: string }[]): void {
  const nombres = servicios.map((servicio) => normalizarNombre(servicio.name));
  if (nombres.includes(NOMBRE_COMBO) && nombres.some((nombre) => COMPONENTES_COMBO.has(nombre))) {
    throw new ErrorDominio(
      "SERVICIOS_INCOMPATIBLES",
      400,
      "Combo completo ya incluye Corte clásico, Barba y Perfilado de cejas. Elegí el combo solo o servicios individuales.",
    );
  }
}
