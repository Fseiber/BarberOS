import type { Metadata } from "next";
import { BarberCard } from "@/components/barbers/BarberCard";
import { ErrorRecargable } from "@/components/ui/ErrorRecargable";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { cargarBarberos } from "@/lib/datos-publicos";
import { equipoPublico } from "@/config/negocio";

export const metadata: Metadata = { title: "Barberos | BarberOS", description: "Conocé a nuestros profesionales. Elegí con quién reservar tu próximo turno." };

export default async function BarbersPage() {
  const { datos: barberos, error } = await cargarBarberos();
  const equipo = barberos ? equipoPublico(barberos) : undefined;
  return (
    <div className="public-theme">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
        <SectionTitle as="h1" title="¿Quién te corta hoy?" description="Elegí un profesional y encontrá tu próximo horario." />
        <h2 className="sr-only">Profesionales de BarberOS</h2>
        <div className="mt-12">
          {error && <ErrorRecargable error={error} titulo="No pudimos cargar los barberos" />}
          {equipo?.length === 0 && <EstadoVacio titulo="Todavía no hay barberos disponibles" descripcion="Volvé a visitarnos pronto." />}
          {equipo && equipo.length > 0 && <div className="grid gap-4 lg:grid-cols-2">{equipo.map((barbero) => <BarberCard key={barbero.id} barber={barbero} servicios={barbero.servicios} />)}</div>}
        </div>
      </div>
    </div>
  );
}
