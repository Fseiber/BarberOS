import type { Metadata } from "next";
import { CuentaCliente } from "@/components/panel/CuentaCliente";

export const metadata: Metadata = { title: "Mi cuenta | BarberOS", robots: { index: false, follow: false } };
export default function CuentaPage() {
  return <div className="public-theme panel-theme auth-page"><div className="mx-auto max-w-lg px-5 py-14 sm:py-20">
    <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8"><CuentaCliente /></div>
  </div></div>;
}
