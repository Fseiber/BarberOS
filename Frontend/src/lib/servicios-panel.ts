import { api } from "@/lib/api";
import type { DatosServicio, RespuestaPaginada, Servicio } from "@/types/api";

export function normalizarNombreServicio(nombre: string) {
  return nombre.normalize("NFD").replace(/[\u0300-\u036f]/gu, "").trim().toLowerCase().replace(/\s+/gu, " ");
}

const NOMBRES_SENSIBLES = new Set(["corte clasico", "barba", "perfilado de cejas", "combo completo"]);

export function advertirRenombre(original: string, nuevo: string) {
  return NOMBRES_SENSIBLES.has(normalizarNombreServicio(original)) && original !== nuevo.trim();
}

export type CamposServicio = { name: string; description: string; price: string; durationMin: string };
export type ErroresServicio = Partial<Record<keyof CamposServicio, string>>;

/** Refleja services.schemas.ts; el servidor sigue validando la operación. */
export function validarServicio(campos: CamposServicio): { datos: DatosServicio; errores: ErroresServicio } {
  const name = campos.name.trim();
  const description = campos.description.trim();
  const price = campos.price.trim().replace(",", ".");
  const durationMin = Number(campos.durationMin);
  const errores: ErroresServicio = {};
  if (!name || name.length > 100 || name.includes("\0")) errores.name = "Ingresá un nombre de entre 1 y 100 caracteres, sin caracteres nulos.";
  if (description.length > 500 || description.includes("\0")) errores.description = "La descripción admite hasta 500 caracteres, sin caracteres nulos.";
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/u.test(price)) errores.price = "Ingresá un precio entre 0 y 99999999,99, con hasta dos decimales y sin separadores de miles.";
  if (!/^\d+$/u.test(campos.durationMin) || !Number.isInteger(durationMin) || durationMin < 1 || durationMin > 2147483647) errores.durationMin = "La duración debe ser un entero entre 1 y 2147483647 minutos.";
  return { datos: { name, description: description || null, price, durationMin }, errores };
}

export function buscarServicios(servicios: Servicio[], busqueda: string) {
  const texto = normalizarNombreServicio(busqueda);
  return servicios.filter((servicio) => normalizarNombreServicio(servicio.name).includes(texto));
}

/** Activos: GET público sin filtro. Inactivos: mismo endpoint con estado=inactivos y token ADMIN. */
export async function consultarServiciosActivos(signal: AbortSignal) {
  return recorrerPaginas(signal, (pagina) => api.servicios.listar({ pagina, limite: 100 }, { signal }));
}

export async function consultarServiciosInactivos(token: string, signal: AbortSignal) {
  return recorrerPaginas(signal, (pagina) => api.panel.listarServicios(token, { pagina, limite: 100, estado: "inactivos" }, { signal }));
}

async function recorrerPaginas(signal: AbortSignal, pedir: (pagina: number) => Promise<RespuestaPaginada<Servicio>>) {
  const servicios: Servicio[] = [];
  let pagina = 1;
  let totalPaginas = 1;
  do {
    signal.throwIfAborted();
    const respuesta = await pedir(pagina);
    servicios.push(...respuesta.datos);
    totalPaginas = respuesta.paginacion.totalPaginas;
    pagina++;
  } while (pagina <= totalPaginas);
  return servicios;
}
