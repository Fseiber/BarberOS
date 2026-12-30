import { Brand } from "@/components/ui/Brand";
import Link from "next/link";
import { Navbar } from "./Navbar";

export function Header() {
  return (
    <header className="public-theme relative z-40 border-b border-line">
      <div className="relative mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <Link href="/" aria-label="BarberOS, inicio" className="inline-flex min-h-11 items-center gap-2 text-2xl font-bold tracking-tight">
          <Brand />
        </Link>
        <Navbar />
      </div>
    </header>
  );
}
