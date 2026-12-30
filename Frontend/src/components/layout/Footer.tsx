import { Brand } from "@/components/ui/Brand";
import Link from "next/link";
import { negocio } from "@/config/negocio";

export function Footer() {
  return (
    <footer className="public-theme border-t border-line">
      <div className="mx-auto grid max-w-7xl gap-9 px-5 py-12 sm:grid-cols-2 sm:px-8 lg:grid-cols-[1.4fr_1fr_1fr] lg:px-12">
        <div>
          <Link href="/" className="inline-flex min-h-11 items-center text-2xl font-bold tracking-tight"><Brand /></Link>
          <p className="mt-3 max-w-xs text-sm leading-7 text-muted">Tu estilo. Tu tiempo. Tu barbería.</p>
        </div>
        <div>
          <p className="public-kicker mb-4">Encontranos</p>
          <p className="text-sm">{negocio.direccion}</p>
          <Link href="/#contacto" className="mt-2 inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4">Ver horarios</Link>
        </div>
        <div>
          <p className="public-kicker mb-4">Horarios</p>
          {negocio.horarios.map((horario) => (
            <p key={horario.dias} className="mb-3 text-sm leading-6 text-muted">{horario.dias}<span className="block text-foreground">{horario.horas}</span></p>
          ))}
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl flex-col gap-2 border-t border-line px-5 py-5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <p>BarberOS · {negocio.direccion}</p>
        <Link className="inline-flex min-h-11 w-fit items-center underline underline-offset-4" href="/panel/login">Acceso del personal ↗</Link>
      </div>
    </footer>
  );
}
