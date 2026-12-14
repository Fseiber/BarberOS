import type { Metadata } from "next";
import { BarberosPanel } from "@/components/panel/BarberosPanel";

export const metadata: Metadata = { title: "Barberos | Panel BarberOS" };

export default function BarberosPage() {
  return <BarberosPanel />;
}
