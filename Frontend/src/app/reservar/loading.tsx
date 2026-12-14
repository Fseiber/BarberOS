import { EstadoCarga } from "@/components/ui/EstadoCarga";

export default function Loading() {
  return (
    <div className="public-theme booking-theme"><div className="mx-auto max-w-6xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <EstadoCarga mensaje="Preparando la reserva…" />
    </div></div>
  );
}
