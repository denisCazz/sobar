import { CaricoForm } from "@/components/CaricoForm";
import { annullaCaricoAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import { carichiDiOggi, materialiAggiuntivi } from "@/lib/carichi";
import { formatQuantita, formatTime } from "@/lib/format";
import { ANNULLA_MINUTI } from "@/lib/materiali";

export const dynamic = "force-dynamic";

export default async function CaricoPage() {
  const user = await requirePage();
  const [extra, oggi] = await Promise.all([materialiAggiuntivi(), carichiDiOggi(user.username)]);
  const limite = Date.now() - ANNULLA_MINUTI * 60_000;

  const totali = new Map<string, number>();
  for (const row of oggi) totali.set(row.unita, (totali.get(row.unita) || 0) + row.quantita);

  return (
    <main className="mx-auto max-w-xl">
      <h1 className="text-2xl font-semibold tracking-tight">Nuovo carico</h1>
      <p className="text-sm text-[#5c564c]">Scegli cosa stai caricando nell&apos;impianto e quanto.</p>

      <div className="mt-5">
        <CaricoForm extra={extra} />
      </div>

      <section className="mt-8 rounded-2xl border border-[#e4dccb] bg-[#fffdf8] p-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="text-lg font-semibold">I tuoi carichi di oggi</h2>
          <p className="tabular text-sm text-[#5c564c]">
            {[...totali.entries()].map(([unita, totale]) => `${formatQuantita(totale)} ${unita}`).join(" · ") || "—"}
          </p>
        </div>
        <ul className="mt-3 divide-y divide-[#f0e9dc]">
          {oggi.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-3">
              <div className="min-w-0">
                <p className="truncate font-medium">{row.materiale}</p>
                <p className="tabular text-xs text-[#6b645a]">ore {formatTime(row.created_at)}</p>
              </div>
              <div className="flex shrink-0 items-center gap-3">
                <span className="tabular font-semibold">
                  {formatQuantita(row.quantita)} {row.unita}
                </span>
                {new Date(row.created_at).getTime() > limite && (
                  <form action={annullaCaricoAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="rounded-lg border border-[#e4dccb] px-2.5 py-1 text-xs text-red-800 hover:bg-red-50">
                      Annulla
                    </button>
                  </form>
                )}
              </div>
            </li>
          ))}
          {oggi.length === 0 && <li className="py-3 text-sm text-[#6b645a]">Nessun carico registrato oggi.</li>}
        </ul>
        <p className="mt-2 text-xs text-[#8a8174]">Un carico sbagliato si può annullare entro {ANNULLA_MINUTI} minuti.</p>
      </section>
    </main>
  );
}
