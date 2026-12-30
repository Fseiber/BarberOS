import { Brand } from "@/components/ui/Brand";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { permisosPanel } from "@/lib/permisos-panel";
import type { Usuario } from "@/types/api";

export function MarcoPanel({ usuario, cerrarSesion, children }: {
  usuario: Usuario; cerrarSesion: () => void; children: ReactNode;
}) {
  const ruta = usePathname();
  const permisos = permisosPanel(usuario.role.name);
  return (
    <div className="panel-shell">
      <aside className="panel-sidebar">
        <div>
          <p className="eyebrow mb-3">Espacio de trabajo</p>
          <p><Brand /><span className="mt-2 block text-xs text-muted">Panel de trabajo</span></p>
        </div>
        <nav aria-label="Secciones del panel" className="mt-6">
          {[{ href: "/panel/agenda", texto: "Agenda" }, ...(permisos.esAdmin ? [
            { href: "/panel/servicios", texto: "Servicios" },
            { href: "/panel/barberos", texto: "Barberos" },
            { href: "/panel/horarios", texto: "Horarios" },
          ] : [])].map((enlace) => (
            <Link key={enlace.href} href={enlace.href} aria-current={ruta === enlace.href ? "page" : undefined}
              className={ruta === enlace.href ? "panel-menu-active" : "mt-1 flex min-h-12 items-center justify-between rounded-lg px-4 py-3 text-sm text-muted hover:text-foreground"}>
              {enlace.texto}<span aria-hidden="true">↗</span>
            </Link>
          ))}
          {permisos.pendientes.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-[10px] tracking-widest text-muted uppercase">Próximas etapas</p>
              <ul className="flex flex-wrap gap-2 lg:block">
                {permisos.pendientes.map((seccion) => <li key={seccion} className="panel-menu-pending"><span>{seccion}</span><span className="text-[10px]">Próximamente</span></li>)}
              </ul>
            </div>
          )}
        </nav>
        <div className="mt-7 border-t border-line pt-5 lg:mt-auto">
          <p className="text-sm font-medium">{usuario.name} {usuario.surname}</p>
          <p className="mt-2 text-xs text-muted">{permisos.esAdmin ? "Administración" : "Barbero"}</p>
          <Button variant="secondary" className="public-secondary mt-4 w-full" onClick={cerrarSesion}>Cerrar sesión</Button>
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
