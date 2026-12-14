"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";

const links = [
  { href: "/", label: "Inicio" },
  { href: "/servicios", label: "Servicios" },
  { href: "/barberos", label: "Barberos" },
  { href: "/cuenta", label: "Mi cuenta" },
  { href: "/reservar", label: "Reservar" },
];

export function Navbar() {
  const pathname = usePathname();
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);

  function enlaces(movil = false) {
    return links.map((link) => (
      <li key={link.href}>
        <Link
          href={link.href}
          aria-current={pathname === link.href ? "page" : undefined}
          onClick={() => setAbierto(false)}
          className={`public-nav-link ${movil ? "w-full" : ""} ${link.href === "/reservar" ? "public-nav-cta" : ""}`}
        >
          {link.label}{link.href === "/reservar" && <span aria-hidden="true">↗</span>}
        </Link>
      </li>
    ));
  }

  return (
    <nav aria-label="Navegación principal" onKeyDown={(event) => {
      if (event.key === "Escape" && abierto) {
        setAbierto(false);
        boton.current?.focus();
      }
    }}>
      <ul className="hidden items-center gap-2 md:flex">{enlaces()}</ul>
      <button
        ref={boton}
        type="button"
        className="flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-lg border border-line px-3 text-sm md:hidden"
        aria-expanded={abierto}
        aria-controls="navegacion-movil"
        aria-label={abierto ? "Cerrar menú de navegación" : "Abrir menú de navegación"}
        onClick={() => setAbierto((actual) => !actual)}
      >
        {abierto ? "Cerrar" : "Menú"}
        <span aria-hidden="true" className="text-lg">{abierto ? "×" : "☰"}</span>
      </button>
      {abierto && (
        <ul id="navegacion-movil" className="public-mobile-menu md:hidden">{enlaces(true)}</ul>
      )}
    </nav>
  );
}
