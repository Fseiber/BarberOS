import { AvatarBarbero } from "@/components/barbers/AvatarBarbero";
import { EnlaceBoton } from "@/components/ui/Button";
import { rutaReserva } from "@/lib/formato";
import type { Barbero, ServicioDeBarbero } from "@/types/api";

type BarberCardProps = { barber: Barbero; servicios?: ServicioDeBarbero[] | null };

export function BarberCard({ barber, servicios }: BarberCardProps) {
  return (
    <article className="public-barber-card">
      <AvatarBarbero barbero={barber} />
      <div className="min-w-0 flex-1">
        <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{barber.displayName}</h3>
        {barber.bio?.trim() && <p className="mt-2 text-sm leading-6 text-muted">{barber.bio}</p>}
        <div className="mt-3">
          {servicios && servicios.length > 0 && (
            <ul aria-label={`Servicios de ${barber.displayName}`} className="flex flex-wrap gap-2">
              {servicios.map((servicio) => (
                <li key={servicio.id} className="rounded-md border border-line px-2 py-1 text-xs leading-5 text-muted">{servicio.name}</li>
              ))}
            </ul>
          )}
          {servicios?.length === 0 && <p className="text-sm text-muted">Todavía no tiene servicios asignados.</p>}
          {servicios === null && <p className="text-sm text-muted">No pudimos consultar sus servicios. Podés reintentarlo al reservar.</p>}
        </div>
        <EnlaceBoton href={rutaReserva({ barbero: barber.id })} variant="secondary" className="public-card-button mt-4" aria-label={`Reservar turno con ${barber.displayName}`}>
          Reservar <span aria-hidden="true">↗</span>
        </EnlaceBoton>
      </div>
    </article>
  );
}
