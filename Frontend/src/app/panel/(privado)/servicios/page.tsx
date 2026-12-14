import type { Metadata } from "next";
import { ServiciosPanel } from "@/components/panel/ServiciosPanel";

export const metadata: Metadata = { title: "Servicios | Panel BarberOS" };

export default function ServiciosPage() {
  return <ServiciosPanel />;
}
