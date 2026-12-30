import type { Metadata } from "next";
import { FormularioLogin } from "@/components/panel/FormularioLogin";

export const metadata: Metadata = {
  title: "Iniciar sesión | BarberOS",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ [clave: string]: string | string[] | undefined }> };

export default async function LoginPage({ searchParams }: Props) {
  const { motivo } = await searchParams;
  return (
    <div className="public-theme panel-theme auth-page"><div className="mx-auto max-w-md px-5 py-14 sm:py-20"><div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
      <p className="eyebrow mb-4">Tu cuenta</p>
      <h1 className="font-display text-4xl leading-tight">Iniciá sesión</h1>
      <p className="mt-4 text-sm leading-7 text-muted">Accedé a tu cuenta de BarberOS.</p>
      <FormularioLogin sesionExpirada={motivo === "expirada"} />
    </div></div></div>
  );
}
