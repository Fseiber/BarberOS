import { connection } from "next/server";
import { aErrorApi, api } from "@/lib/api";
import type { ErrorMostrable } from "@/components/ui/MensajeError";
import type { Barbero, Servicio, ServicioDeBarbero } from "@/types/api";

// Carga de datos para las páginas públicas (componentes de servidor).
// Nunca lanza: devuelve los datos o un error plano que se puede mostrar en pantalla.

export type Resultado<T> = { datos: T; error?: undefined } | { datos?: undefined; error: ErrorMostrable };

export type BarberoConServicios = Barbero & {
  /** null si no se pudieron consultar sus servicios. */
  servicios: ServicioDeBarbero[] | null;
};

async function cargar<T>(consulta: () => Promise<T>): Promise<Resultado<T>> {
  // Los datos cambian en PostgreSQL: se consultan en cada visita, no al compilar.
  await connection();
  try {
    return { datos: await consulta() };
  } catch (error) {
    const { message, detalles } = aErrorApi(error);
    return { error: { message, detalles } };
  }
}

export function cargarServicios(limite = 100) {
  return cargar(async (): Promise<Servicio[]> => (await api.servicios.listar({ limite })).datos);
}

export function cargarBarberos(limite = 100) {
  return cargar(async (): Promise<BarberoConServicios[]> => {
    const { datos } = await api.barberos.listar({ limite });
    return Promise.all(
      datos.map(async (barbero) => ({
        ...barbero,
        servicios: await api.barberos.servicios(barbero.id).catch(() => null),
      })),
    );
  });
}
