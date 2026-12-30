import { EnlaceBoton } from "@/components/ui/Button";
import { formatearDuracion, formatearPrecio, rutaReserva } from "@/lib/formato";
import type { Servicio } from "@/types/api";

export function ServiceCard({ service }: { service: Servicio }) {
  const esCombo = service.name.trim().toLowerCase() === "combo completo";
  return (
    <article className={`public-service-card ${esCombo ? "public-service-featured" : ""}`}>
      <div aria-hidden="true" className="mb-6 text-3xl text-accent">✂</div>
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
        <span className="rounded-full border border-current/20 px-3 py-1 text-xs">
          <span className="sr-only">Duración: </span>{formatearDuracion(service.durationMin)}
        </span>
        {esCombo && <span className="text-[10px] font-bold tracking-widest uppercase">Todo en uno</span>}
      </div>
      <h3 className="text-2xl font-semibold leading-tight tracking-tight">{service.name}</h3>
      <p className={`mt-4 flex-1 text-sm leading-7 ${esCombo ? "text-white" : "text-muted"}`}>
        {esCombo ? "Incluye corte, barba y cejas. Los tres servicios, en una sola reserva." : service.description || "Elegí este servicio y encontrá tu próximo horario disponible."}
      </p>
      <div className="my-7 border-t border-current/15 pt-6">
        <p className="text-3xl font-semibold tracking-tight">
          <span className="sr-only">Precio: </span>{formatearPrecio(service.price)}
        </p>
        <p className={`mt-2 text-xs ${esCombo ? "text-white" : "text-muted"}`}>Pesos argentinos · Precio final</p>
      </div>
      <EnlaceBoton href={rutaReserva({ servicio: service.id })} variant="secondary" className={`public-card-button w-full ${esCombo ? "public-card-button-light" : ""}`} aria-label={`Reservar turno para ${service.name}`}>
        Elegir servicio <span aria-hidden="true">↗</span>
      </EnlaceBoton>
    </article>
  );
}
