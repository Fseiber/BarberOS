"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { EstadoCarga } from "@/components/ui/EstadoCarga";
import { MensajeError, type ErrorMostrable } from "@/components/ui/MensajeError";

/** Error de un componente de servidor con botón para volver a pedir los datos. */
export function ErrorRecargable({ error, titulo, className }: { error: ErrorMostrable; titulo?: string; className?: string }) {
  const router = useRouter();
  const [recargando, iniciar] = useTransition();
  if (recargando) return <EstadoCarga mensaje="Reintentando…" className={className} />;
  return (
    <MensajeError
      error={error}
      titulo={titulo}
      className={className}
      onReintentar={() => iniciar(() => router.refresh())}
    />
  );
}
