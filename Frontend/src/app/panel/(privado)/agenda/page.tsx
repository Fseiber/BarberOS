import type { Metadata } from "next";
import { Agenda } from "@/components/panel/Agenda";

export const metadata: Metadata = { title: "Agenda | Panel BarberOS" };

export default function AgendaPage() {
  return <Agenda />;
}
