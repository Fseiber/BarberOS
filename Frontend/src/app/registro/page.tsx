import type { Metadata } from "next";
import { FormularioRegistro } from "@/components/panel/FormularioRegistro";

export const metadata: Metadata = { title: "Crear cuenta | BarberOS", robots: { index: false, follow: false } };
export default function RegistroPage() {
  return <div className="public-theme panel-theme auth-page"><div className="mx-auto max-w-lg px-5 py-14 sm:py-20">
    <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <p className="eyebrow mb-4">Tu cuenta</p>
      <h1 className="font-display text-4xl leading-tight">Sumate a BarberOS</h1>
      <p className="mt-4 text-sm leading-7 text-muted">Creá tu cuenta y disfrutá de la experiencia de la barbería.</p>
      <FormularioRegistro />
    </div>
  </div></div>;
}
