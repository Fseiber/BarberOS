export function EstadoVacio({ titulo, descripcion, className = "" }: { titulo: string; descripcion?: string; className?: string }) {
  return (
    <div className={`rounded-sm border border-dashed border-line p-8 text-center ${className}`}>
      <p className="font-display text-2xl">{titulo}</p>
      {descripcion && <p className="mx-auto mt-3 max-w-md text-sm leading-7 text-muted">{descripcion}</p>}
    </div>
  );
}
