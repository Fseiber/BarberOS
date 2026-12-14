import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps } from "react";

type Variante = "primary" | "secondary";

/** Clases compartidas por Button y EnlaceBoton para que se vean igual. */
export function clasesBoton(variant: Variante = "primary", className = "") {
  const appearance =
    variant === "primary"
      ? "border-accent bg-accent text-background"
      : "border-line bg-transparent text-foreground";
  return `inline-flex min-h-12 items-center justify-center gap-3 rounded-sm border px-6 py-3 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent enabled:hover:brightness-110 disabled:cursor-not-allowed ${appearance} ${className}`;
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variante;
};

export function Button({
  children,
  className = "",
  variant = "primary",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={clasesBoton(variant, className)} {...props}>
      {children}
    </button>
  );
}

type EnlaceBotonProps = ComponentProps<typeof Link> & { variant?: Variante };

/** Enlace de navegación con apariencia de botón. */
export function EnlaceBoton({ variant = "primary", className = "", ...props }: EnlaceBotonProps) {
  return <Link className={`${clasesBoton(variant, className)} hover:brightness-110`} {...props} />;
}
