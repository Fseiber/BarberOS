import type { Rol } from "@/types/api";

// Capacidades de presentación: el backend sigue siendo quien autoriza cada petición.
export function permisosPanel(rol: Rol) {
  return {
    esAdmin: rol === "ADMIN",
    pendientes: rol === "ADMIN" ? [] : rol === "BARBER" ? ["Horarios"] : [],
  };
}
