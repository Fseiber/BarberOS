import Image from "next/image";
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
            <p className="public-kicker mb-7 flex items-center gap-3"><span className="size-2 rounded-full bg-accent" aria-hidden="true" />BARBERÍA / {negocio.direccion}</p>
            <h1 id="welcome-title" className="font-display max-w-2xl text-[clamp(2.8rem,6vw,5.6rem)] leading-[1.02] font-medium tracking-[-0.045em]">
              Tu estilo.<br /><span className="text-[#EF5960]">Tu momento.</span>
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
          <figure className="public-hero-art">
            <Image src="/images/barberia-editorial.svg" alt="Ilustración de un sillón de barbería frente a un espejo iluminado" width={720} height={760} priority className="w-full object-cover" />
            <figcaption className="hero-caption"><span className="brand-stripe" /><span>El oficio de cuidar tu estilo.</span><small>Ilustración de ambientación</small></figcaption>
          </figure>
        </div>
      </section>

      <section aria-label="Reservar en BarberOS" className="experience-strip">
        {[["01", "Elegí tu estilo", "Servicios, precios y duraciones claros."], ["02", "Encontrá tu momento", "Elegí profesional y un horario disponible."], ["03", "Gestioná tu visita", "Guardá el acceso privado de tu reserva."]].map(([numero, titulo, texto]) => <div key={numero}><span>{numero}</span><h2>{titulo}</h2><p>{texto}</p></div>)}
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
