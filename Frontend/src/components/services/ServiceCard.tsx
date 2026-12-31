import { EnlaceBoton } from "@/components/ui/Button";
import { formatearDuracion, formatearPrecio, rutaReserva } from "@/lib/formato";
import type { Servicio } from "@/types/api";

export function ServiceCard({ service }: { service: Servicio }) {
  const esCombo = service.name.trim().toLowerCase() === "combo completo";
  return (
    <article className={`public-service-card ${esCombo ? "public-service-featured" : ""}`}>
      <div className="min-w-0">
        <h3 className="text-xl leading-tight sm:text-2xl">{service.name}</h3>
        {service.description && <p className="mt-2 text-sm leading-6 text-muted">{service.description}</p>}
      </div>
      <div className="service-price">
        <p className="text-xl font-semibold tracking-tight sm:text-2xl"><span className="sr-only">Precio: </span>{formatearPrecio(service.price)}</p>
        <p className="mt-1 text-sm text-muted"><span className="sr-only">Duración: </span>{formatearDuracion(service.durationMin)}</p>
      </div>
      <EnlaceBoton href={rutaReserva({ servicio: service.id })} variant="secondary" className="public-card-button service-action" aria-label={`Reservar turno para ${service.name}`}>
        Reservar <span aria-hidden="true">↗</span>
      </EnlaceBoton>
    </article>
  );
}
