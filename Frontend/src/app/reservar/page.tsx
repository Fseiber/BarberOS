import type { Metadata } from "next";
import { FormularioReserva } from "@/components/reservas/FormularioReserva";
import { ErrorRecargable } from "@/components/ui/ErrorRecargable";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { cargarBarberos, cargarServicios } from "@/lib/datos-publicos";
import { fechasReservables } from "@/lib/reservas";

export const metadata: Metadata = {
  title: "Reservar turno | BarberOS",
  description: "Elegí servicio, barbero y horario, y reservá tu turno en BarberOS.",
};

type Parametros = Promise<{ [clave: string]: string | string[] | undefined }>;

function primerValor(valor: string | string[] | undefined) {
  return Array.isArray(valor) ? valor[0] : valor;
}

export default async function ReservarPage({ searchParams }: { searchParams: Parametros }) {
  const [parametros, servicios, barberos] = await Promise.all([searchParams, cargarServicios(), cargarBarberos()]);
  const error = servicios.error ?? barberos.error;

  return (
    <div className="public-theme booking-theme"><div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <SectionTitle
        as="h1"
        eyebrow="Reservas online"
        title="Reservá tu turno."
        description="Elegí los servicios, con quién atenderte y el horario que te quede mejor."
      />
      <div className="mt-10">
        {error && <ErrorRecargable error={error} titulo="No pudimos cargar los datos para reservar" />}
        {!error && servicios.datos?.length === 0 && (
          <EstadoVacio titulo="Todavía no hay servicios para reservar" descripcion="Volvé a visitarnos pronto." />
        )}
        {servicios.datos && servicios.datos.length > 0 && barberos.datos && (
          <FormularioReserva
            servicios={servicios.datos}
            barberos={barberos.datos}
            fechas={fechasReservables()}
            servicioInicial={primerValor(parametros.servicio)}
            barberoInicial={primerValor(parametros.barbero)}
          />
        )}
      </div>
    </div></div>
  );
}
