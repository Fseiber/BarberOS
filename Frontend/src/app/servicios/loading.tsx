import { EstadoCarga } from "@/components/ui/EstadoCarga";

export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-6 py-14 sm:py-20 lg:px-12">
      <EstadoCarga mensaje="Cargando servicios…" />
    </div>
  );
}
