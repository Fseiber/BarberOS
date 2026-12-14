export function EstadoCarga({ mensaje = "Cargando…", className = "" }: { mensaje?: string; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={`flex items-center gap-3 py-6 text-sm text-muted ${className}`}>
      <span
        aria-hidden="true"
        className="size-4 animate-spin rounded-full border-2 border-accent/30 border-t-accent motion-reduce:animate-none"
      />
      {mensaje}
    </div>
  );
}
