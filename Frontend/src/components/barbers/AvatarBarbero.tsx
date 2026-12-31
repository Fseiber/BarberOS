import type { Barbero } from "@/types/api";

const FONDOS = ["#263C58", "#513248", "#25483F", "#554124", "#3D3557", "#28505C"];

/** El color depende de la identidad persistente, incluso si cambia el nombre. */
export function colorAvatar(id: string): string {
  let hash = 0;
  for (const letra of id) hash = (hash * 31 + letra.codePointAt(0)!) >>> 0;
  return FONDOS[hash % FONDOS.length];
}

export function AvatarBarbero({ barbero, className = "" }: { barbero: Pick<Barbero, "id" | "displayName">; className?: string }) {
  // El contrato público actual no tiene foto/avatar. No se inventan imágenes de personas.
  const iniciales = barbero.displayName.trim().split(/\s+/u).slice(0, 2).map(p => Array.from(p)[0] ?? "").join("").toLocaleUpperCase("es-AR") || "?";
  return <span aria-hidden="true" className={`barber-initials ${className}`} style={{ backgroundColor: colorAvatar(barbero.id) }}>{iniciales}</span>;
}
