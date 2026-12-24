import { LogOut } from "lucide-react";
import Link from "next/link";
import { Assistente } from "@/components/Assistente";
import { Nav } from "@/components/Nav";
import { logoutAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePage();
  const assistente = user.ruolo === "admin" && process.env.ASSISTENTE_TOKEN ? process.env.ASSISTENTE_URL : undefined;

  return (
    // With the assistant there is more room at the bottom, so its button never covers the last row.
    <div className={`min-h-screen ${assistente ? "pb-[calc(9.5rem+env(safe-area-inset-bottom))] lg:pb-20" : "pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0"}`}>
      <header className="sticky top-0 z-20 bg-notte-scuro text-white">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-6 px-4">
          <Link href="/" className="flex items-center gap-2.5">
            <img src="/logo-franchina.png" alt="" className="h-9 w-9 object-contain" />
            <span className="text-lg font-bold [font-stretch:112%]">Sobar Energia</span>
          </Link>
          <Nav admin={user.ruolo === "admin"} moduli={user.moduli} />
          <form action={logoutAction} className="flex items-center gap-3 text-sm">
            <span className="hidden text-[#c3cee6] lg:inline">{user.nome}</span>
            <button className="-mr-2 inline-flex items-center gap-1.5 rounded-lg p-2 font-semibold hover:bg-white/10">
              <LogOut className="h-4 w-4" aria-hidden /> Esci
            </button>
          </form>
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6 md:py-8">{children}</div>
      {assistente && <Assistente url={assistente} />}
    </div>
  );
}
