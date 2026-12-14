import type { Metadata } from "next";
import { GestionReserva } from "@/components/reservas/GestionReserva";

export const metadata: Metadata = {
  title: "Tu reserva | BarberOS",
  // La página es personal: no debe indexarse.
  robots: { index: false, follow: false },
};

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ [clave: string]: string | string[] | undefined }>;
};

export default async function ReservaPage({ params, searchParams }: Props) {
  const [{ id }, consulta] = await Promise.all([params, searchParams]);
  return (
    <div className="public-theme booking-theme"><div className="mx-auto max-w-4xl px-5 py-10 sm:px-8 sm:py-14 lg:px-12">
      <GestionReserva id={id} recienCreada={consulta.nueva === "1"} />
    </div></div>
  );
}
