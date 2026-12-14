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

export function equipoPublico<T extends { displayName: string }>(perfiles: T[]): T[] {
  return negocio.equipo.flatMap(({ nombre }) => {
    const perfil = perfiles.find((p) => p.displayName.trim().toLowerCase() === nombre.toLowerCase());
    return perfil ? [perfil] : [];
  });
}
