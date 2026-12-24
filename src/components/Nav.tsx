"use client";

import { ChartColumn, ListChecks, PackagePlus, UsersRound, Warehouse } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const VOCI = [
  { href: "/storico", label: "Storico", Icona: ChartColumn },
  { href: "/magazzino", label: "Magazzino", Icona: Warehouse },
  { href: "/carico", label: "Carico", Icona: PackagePlus },
  { href: "/elenchi", label: "Elenchi", Icona: ListChecks },
  { href: "/persone", label: "Persone", Icona: UsersRound },
];

const COLONNE = ["", "grid-cols-1", "grid-cols-2", "grid-cols-3"];

// In the header on large screens, at the bottom within thumb reach on phones.
export function Nav({ admin, moduli }: { admin: boolean; moduli: string[] }) {
  const path = usePathname();
  const voci = admin ? VOCI : moduli.map((id) => VOCI.find((voce) => voce.href === `/${id}`)!);
  return (
    <nav
      aria-label="Sezioni"
      className={`su-notte fixed inset-x-0 bottom-0 z-20 grid ${admin ? "grid-cols-5" : COLONNE[voci.length]} bg-notte-scuro pb-[env(safe-area-inset-bottom)] text-white md:static md:flex md:gap-1 md:bg-transparent md:pb-0`}
    >
      {voci.map(({ href, label, Icona }) => {
        const attiva = path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={attiva ? "page" : undefined}
            className={`flex flex-col items-center gap-1 border-t-[3px] px-1 py-2 text-xs font-semibold md:border-t-0 md:border-b-[3px] md:px-3 md:pb-[13px] md:pt-4 md:text-[15px] ${
              attiva ? "border-sole text-white" : "border-transparent text-[#c3cee6] hover:text-white"
            }`}
          >
            <Icona className="h-5 w-5 md:hidden" aria-hidden />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
