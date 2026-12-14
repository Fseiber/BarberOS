import type { Metadata } from "next";
import { HorariosPanel } from "@/components/panel/HorariosPanel";

export const metadata: Metadata = { title: "Horarios | Panel BarberOS" };

export default function HorariosPage() {
  return <HorariosPanel />;
}
