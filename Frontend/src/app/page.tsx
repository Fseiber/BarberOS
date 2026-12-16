import Link from "next/link";
import { EnlaceBoton } from "@/components/ui/Button";
import { ErrorRecargable } from "@/components/ui/ErrorRecargable";
import { EstadoVacio } from "@/components/ui/EstadoVacio";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { ServiceCard } from "@/components/services/ServiceCard";
import { BarberCard } from "@/components/barbers/BarberCard";
import { cargarBarberos, cargarServicios } from "@/lib/datos-publicos";
import { negocio, equipoPublico } from "@/config/negocio";

export default async function HomePage() {
  const [servicios, barberos] = await Promise.all([cargarServicios(), cargarBarberos()]);
  const equipo = barberos.datos ? equipoPublico(barberos.datos) : undefined;

  return (
    <div className="public-theme">
      <section id="inicio" aria-labelledby="welcome-title" className="public-hero border-b border-line">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-5 py-12 sm:px-8 sm:py-20 lg:grid-cols-[1.15fr_1fr] lg:gap-12 lg:px-12 lg:py-24">
          <div className="relative">
            <p className="public-kicker mb-7 flex items-center gap-3"><span className="size-2 rounded-full bg-[#2563EB]" aria-hidden="true" />BARBERÍA / {negocio.direccion}</p>
            <h1 id="welcome-title" className="max-w-2xl text-[clamp(2.8rem,6vw,5.6rem)] leading-[1.02] font-bold tracking-[-0.065em]">
              Hacete un tiempo.<br /><span className="text-[#91B5FF]">Salí con estilo.</span>
            </h1>
            <p className="mt-7 max-w-md text-base leading-8 text-muted sm:text-lg">
              Corte, barba y esos detalles que hacen la diferencia.
              Elegí tu servicio, tu barbero y el momento para vos.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <EnlaceBoton href="/reservar" className="public-primary">Reservar turno <span aria-hidden="true">↗</span></EnlaceBoton>
              <EnlaceBoton href="/servicios" variant="secondary" className="public-secondary">Explorar servicios</EnlaceBoton>
            </div>
            <p className="mt-7 flex items-center gap-3 text-xs text-muted"><span aria-hidden="true" className="h-px w-7 bg-[#596171]" />Sin crear una cuenta. Elegís y reservás online.</p>
          </div>
          <div className="public-hero-art" aria-hidden="true">
            <div className="relative z-10 flex items-center justify-between px-6 pt-6 text-[10px] font-semibold tracking-[0.2em] text-[#BAC7E4]"><span>BARBEROS</span><span>EL OFICIO, HOY.</span></div>
            <svg viewBox="0 0 420 410" fill="none" className="relative z-10 mx-auto w-full max-w-md">
              <ellipse cx="210" cy="354" rx="120" ry="18" fill="#080B11" opacity=".5" />
              <path d="M86 319h250M58 273h306M58 227h306M86 181h250M130 135h162" stroke="#3D588A" strokeOpacity=".24" />
              <path d="M130 135v184m80-200v210m80-194v184" stroke="#3D588A" strokeOpacity=".24" />
              <rect x="166" y="47" width="88" height="43" rx="15" fill="#B6C1D5" />
              <path d="M175 67h70" stroke="#64718A" strokeWidth="2" />
              <rect x="119" y="93" width="182" height="150" rx="40" fill="#152139" stroke="#8198BE" strokeWidth="2" />
              <path d="M156 119v93m54-102v110m54-101v93" stroke="#3A537C" strokeWidth="2" />
              <path d="M101 215v52m218-52v52" stroke="#9AAAC2" strokeWidth="8" strokeLinecap="round" />
              <rect x="77" y="203" width="61" height="17" rx="8" fill="#1B2E50" stroke="#8198BE" />
              <rect x="282" y="203" width="61" height="17" rx="8" fill="#1B2E50" stroke="#8198BE" />
              <rect x="105" y="246" width="210" height="43" rx="18" fill="#2563EB" stroke="#82A8FF" strokeWidth="2" />
              <path d="M139 270h142" stroke="#6492F8" strokeWidth="2" />
              <path d="M210 290v41" stroke="#A6B5CD" strokeWidth="12" />
              <path d="m189 288-16 34h74l-16-34" fill="#536A91" />
              <ellipse cx="210" cy="342" rx="69" ry="12" fill="#8296B6" />
              <path d="M199 310h45v13h-45" fill="#1A2E50" stroke="#A6B5CD" />
            </svg>
            <div className="relative z-10 flex items-end justify-between gap-4 border-t border-white/10 px-6 py-5">
              <p className="text-2xl leading-tight font-semibold tracking-tight">Un lugar.<br />Tu propio estilo.</p>
              <span className="text-4xl text-[#7FA5FF]">↗</span>
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="services-title" className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 lg:px-12">
        <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div id="services-title"><SectionTitle eyebrow="01 / Lo que hacemos" title="El detalle cambia todo." description="Elegí lo que necesitás. Precios claros y un horario para vos." /></div>
          <Link href="/servicios" className="public-text-link">Todos los servicios <span aria-hidden="true">↗</span></Link>
        </div>
        {servicios.error && <ErrorRecargable error={servicios.error} titulo="No pudimos cargar los servicios" />}
        {servicios.datos?.length === 0 && <EstadoVacio titulo="Todavía no hay servicios disponibles" />}
        {servicios.datos && servicios.datos.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{servicios.datos.map((service) => <ServiceCard key={service.id} service={service} />)}</div>}
      </section>

      <section aria-labelledby="barbers-title" className="border-y border-line bg-surface/40">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 sm:py-24 lg:px-12">
          <div className="mb-10 flex flex-col justify-between gap-5 md:flex-row md:items-end">
            <div id="barbers-title"><SectionTitle eyebrow="02 / El equipo" title="Elegí con quién." description="Conocé a nuestros profesionales y elegí con quién reservar tu próximo turno." /></div>
            <Link href="/barberos" className="public-text-link">Conocer al equipo <span aria-hidden="true">↗</span></Link>
          </div>
          {barberos.error && <ErrorRecargable error={barberos.error} titulo="No pudimos cargar los barberos" />}
          {equipo?.length === 0 && <EstadoVacio titulo="Todavía no hay barberos disponibles" />}
          {equipo && equipo.length > 0 && <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">{equipo.map((barber) => <BarberCard key={barber.id} barber={barber} servicios={barber.servicios} />)}</div>}
          <p className="mt-5 text-xs text-muted">Avatares ilustrados de presentación.</p>
        </div>
      </section>

      <section id="contacto" aria-labelledby="contact-title" className="mx-auto grid max-w-7xl gap-10 px-5 py-16 sm:px-8 sm:py-24 lg:grid-cols-2 lg:gap-20 lg:px-12">
        <div>
          <p className="public-kicker mb-5">03 / Nos encontramos acá</p>
          <h2 id="contact-title" className="text-4xl leading-tight font-semibold tracking-[-0.045em] sm:text-5xl">Tu barbería.<br />A tu tiempo.</h2>
          <p className="mt-6 text-xl font-medium">{negocio.direccion}</p>
          <p className="mt-3 max-w-md text-sm leading-7 text-muted">Estamos de lunes a sábado, por la mañana y por la tarde. Consultá los horarios libres y organizá tu próxima visita.</p>
          <EnlaceBoton href="/reservar" className="public-primary mt-7">Elegir mi horario <span aria-hidden="true">↗</span></EnlaceBoton>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-9">
          <p className="public-kicker mb-7">Horarios de atención</p>
          <dl className="space-y-6">
            {negocio.horarios.map((horario) => <div key={horario.dias} className="border-b border-line pb-6 last:border-0 last:pb-0"><dt className="mb-3 text-lg font-medium">{horario.dias}</dt><dd className="text-sm leading-7 text-muted">{horario.horas}</dd></div>)}
          </dl>
          <p className="mt-7 border-t border-line pt-5 text-xs text-muted">Hora de Argentina · America/Argentina/Buenos_Aires</p>
        </div>
      </section>
    </div>
  );
}
