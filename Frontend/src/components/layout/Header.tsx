import Link from "next/link";
import { Navbar } from "./Navbar";

export function Header() {
  return (
    <header className="public-theme relative z-40 border-b border-line">
      <div className="relative mx-auto flex min-h-20 max-w-7xl items-center justify-between gap-4 px-5 sm:px-8 lg:px-12">
        <Link href="/" aria-label="BarberOS, inicio" className="inline-flex min-h-11 items-center gap-2 text-2xl font-bold tracking-tight">
          <span aria-hidden="true" className="mr-1 flex size-9 items-center justify-center rounded-lg bg-[#2563EB] text-sm text-white">B/</span>
          Barber<span className="text-[#91B5FF]">OS</span>
        </Link>
        <Navbar />
      </div>
    </header>
  );
}
