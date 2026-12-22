import Link from "next/link";
import { logoutAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  const links =
    user.ruolo === "admin"
      ? [
          { href: "/storico", label: "Storico" },
          { href: "/magazzino", label: "Magazzino" },
          { href: "/carico", label: "Nuovo carico" },
          { href: "/persone", label: "Persone" },
        ]
      : [];

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-[#d9d0bf] bg-[#134828] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3">
          <Link href="/" className="flex items-center gap-3">
            <img src="/logo-franchina.png" alt="" className="h-10 w-10 rounded-xl bg-white object-contain" />
            <span>
              <span className="block text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-100">Sobar Energia</span>
              <span className="block text-base font-semibold leading-tight">Carichi biogas</span>
            </span>
          </Link>
          <div className="flex flex-wrap items-center gap-1 text-sm sm:gap-3">
            {links.map((link) => (
              <Link key={link.href} href={link.href} className="rounded-lg px-2.5 py-1.5 hover:bg-white/10">
                {link.label}
              </Link>
            ))}
            <span className="hidden text-emerald-100 sm:inline">{user.nome}</span>
            <form action={logoutAction}>
              <button className="rounded-lg border border-white/20 px-3 py-1.5 text-sm hover:bg-white/10">Esci</button>
            </form>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}
