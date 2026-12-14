import type { Metadata } from "next";
import { EnlaceBoton } from "@/components/ui/Button";
import { SectionTitle } from "@/components/ui/SectionTitle";

export const metadata: Metadata = {
  title: "Página no encontrada | BarberOS",
  robots: { index: false },
};

export default function NotFound() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-14 sm:py-20 lg:px-12">
      <SectionTitle
        as="h1"
        eyebrow="Error 404"
        title="No encontramos esta página."
        description="Puede que la dirección esté mal escrita o que la página ya no exista."
      />
      <div className="mt-10 flex flex-wrap gap-4">
        <EnlaceBoton href="/">Volver al inicio</EnlaceBoton>
        <EnlaceBoton href="/reservar" variant="secondary">Reservar turno</EnlaceBoton>
      </div>
    </div>
  );
}
