import type { Metadata } from "next";
import { ServiceCard } from "@/components/services/ServiceCard";
import { ErrorRecargable } from "@/components/ui/ErrorRecargable";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { cargarServicios } from "@/lib/datos-publicos";

export const metadata: Metadata = { title: "Servicios | BarberOS", description: "Corte, barba, cejas o la experiencia completa. Consultá precios y reservá tu turno." };

export default async function ServicesPage() {
  const { datos: servicios, error } = await cargarServicios();
  return (
    <div className="public-theme">
      <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
        <SectionTitle as="h1" title="Servicios y precios" description="Elegí tu servicio. Consultá la duración y reservá tu horario." />
        <h2 className="sr-only">Catálogo de servicios</h2>
        <div className="mt-12">
          {error && <ErrorRecargable error={error} titulo="No pudimos cargar los servicios" />}
          {servicios?.length === 0 && <EstadoVacio titulo="Todavía no hay servicios disponibles" descripcion="Volvé a visitarnos pronto." />}
          {servicios && servicios.length > 0 && (
            <div className="grid gap-3">{servicios.map((servicio) => <ServiceCard key={servicio.id} service={servicio} />)}</div>
          )}
        </div>
        <p className="mt-8 text-xs leading-6 text-muted">Importes en pesos argentinos. La disponibilidad y el total se verifican al reservar.</p>
      </div>
    </div>
  );
}
