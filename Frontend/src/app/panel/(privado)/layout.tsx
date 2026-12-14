import type { Metadata } from "next";
import type { ReactNode } from "react";
import { ProveedorSesion } from "@/components/panel/ProveedorSesion";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function LayoutPrivado({ children }: { children: ReactNode }) {
  return (
    <div className="public-theme panel-theme"><div className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
      <ProveedorSesion>{children}</ProveedorSesion>
    </div></div>
  );
}
