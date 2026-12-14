import Image from "next/image";
import { EnlaceBoton } from "@/components/ui/Button";
import { negocio } from "@/config/negocio";
import { rutaReserva } from "@/lib/formato";
import type { Barbero, ServicioDeBarbero } from "@/types/api";

type BarberCardProps = { barber: Barbero; servicios?: ServicioDeBarbero[] | null };

export function BarberCard({ barber, servicios }: BarberCardProps) {
  const presentacion = negocio.equipo.find((persona) => persona.nombre.toLowerCase() === barber.displayName.trim().toLowerCase());
  return (
    <article className="public-barber-card">
      <div className="public-avatar-panel">
        <span aria-hidden="true" className="absolute top-5 left-5 text-xs font-medium tracking-widest text-[#A9C6FF]">BARBEROS / EQUIPO</span>
        <Image src={presentacion?.avatar ?? "/avatars/barber-1.svg"} alt={`Avatar ilustrado de ${barber.displayName}`} width={260} height={260} className="relative mt-3 h-60 w-60 max-w-full object-contain" />
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="public-kicker mb-2">Tu próximo turno con</p>
        <h3 className="text-3xl font-semibold tracking-tight">{barber.displayName}</h3>
        <div className="mt-5 flex-1">
          {servicios && servicios.length > 0 && (
            <ul aria-label={`Servicios de ${barber.displayName}`} className="flex flex-wrap gap-2">
              {servicios.map((servicio) => (
                <li key={servicio.id} className="rounded-md border border-line px-2 py-1 text-[11px] leading-5 text-muted">{servicio.name}</li>
              ))}
            </ul>
          )}
          {servicios?.length === 0 && <p className="text-sm text-muted">Todavía no tiene servicios asignados.</p>}
          {servicios === null && <p className="text-sm text-muted">No pudimos consultar sus servicios. Podés reintentarlo al reservar.</p>}
        </div>
        <EnlaceBoton href={rutaReserva({ barbero: barber.id })} variant="secondary" className="public-card-button mt-6 w-full" aria-label={`Reservar turno con ${barber.displayName}`}>
          Reservar con {barber.displayName} <span aria-hidden="true">↗</span>
        </EnlaceBoton>
      </div>
    </article>
  );
}
