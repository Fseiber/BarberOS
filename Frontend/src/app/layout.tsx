import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Footer } from "@/components/layout/Footer";
import { Header } from "@/components/layout/Header";
import "./globals.css";

export const metadata: Metadata = {
  icons: { icon: "/icon.svg" },
  title: "BarberOS | El oficio de cuidar tu estilo",
  description:
    "Una nueva experiencia para tu barbería. Conocé BarberOS: estilo, atención y organización en un solo lugar.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es-AR" data-scroll-behavior="smooth">
      <body className="flex min-h-screen flex-col">
        <a
          href="#contenido"
          className="sr-only z-50 bg-foreground px-5 py-3 text-background focus:not-sr-only focus:absolute focus:top-3 focus:left-3"
        >
          Saltar al contenido
        </a>
        <Header />
        <main id="contenido" className="flex-1" tabIndex={-1}>
          {children}
        </main>
        <Footer />
      </body>
    </html>
  );
}
