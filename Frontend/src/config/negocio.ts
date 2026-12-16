// Información pública del negocio; el catálogo, los precios y los perfiles vienen de la API.
export const negocio = {
  nombre: "BarberOS",
  direccion: "General Paz 757",
  horarios: [
    { dias: "Lunes a sábado", horas: "09:00–13:00 · 16:00–21:00" },
    { dias: "Domingo", horas: "Cerrado" },
  ],
  equipo: [
    { nombre: "Facu", avatar: "/avatars/facu.svg" },
    { nombre: "Mati", avatar: "/avatars/mati.svg" },
    { nombre: "Gustavo", avatar: "/avatars/gustavo.svg" },
    { nombre: "Gabriel", avatar: "/avatars/gabriel.svg" },
  ],
} as const;

/** Orden de presentación; la API decide qué perfiles pueden mostrarse. */
export function equipoPublico<T extends { displayName: string }>(perfiles: readonly T[]): T[] {
  const orden = new Map<string, number>(negocio.equipo.map(({ nombre }, indice) => [nombre.toLowerCase(), indice]));
  const posicion = (perfil: T) => orden.get(perfil.displayName.trim().toLowerCase()) ?? orden.size;
  // Sort estable sobre una copia: incluye todos, conserva IDs y el orden API de los nuevos.
  return [...perfiles].sort((a, b) => posicion(a) - posicion(b));
}
