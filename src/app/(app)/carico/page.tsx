import { CaricoForm } from "@/components/CaricoForm";
import { annullaCaricoAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import { carichiDiOggi, materialiAggiuntivi, piuUsati } from "@/lib/carichi";
import { formatGiornoEsteso, formatQuantita, formatTime, isoDay } from "@/lib/format";
import { ANNULLA_MINUTI, COLORE_GRUPPO, UNITA, gruppoDi } from "@/lib/materiali";

export const dynamic = "force-dynamic";

export default async function CaricoPage() {
  const user = await requirePage();
  const [extra, oggi, rapidi] = await Promise.all([materialiAggiuntivi(), carichiDiOggi(user.username), piuUsati(user.username)]);
  const limite = Date.now() - ANNULLA_MINUTI * 60_000;

  const totali = new Map<string, number>();
  for (const row of oggi) totali.set(row.unita, (totali.get(row.unita) || 0) + row.quantita);

  return (
    <main className="mx-auto grid max-w-xl gap-8 lg:max-w-none lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-start lg:gap-10">
      <section>
        <h1 className="titolo mb-4">Nuovo carico</h1>
        <CaricoForm extra={extra} rapidi={rapidi} />
      </section>

      <section>
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 lg:min-h-[2.4rem]">
          <h2 className="sottotitolo">I tuoi carichi di oggi</h2>
          <p className="text-tenue first-letter:uppercase">{formatGiornoEsteso(isoDay(new Date()))}</p>
        </div>

        {oggi.length === 0 ? (
          <p className="pannello p-5 text-tenue">Ancora nessun carico. Il primo che registri compare qui.</p>
        ) : (
          <div className="pannello overflow-hidden">
            <dl className="flex flex-wrap gap-x-8 gap-y-2 bg-notte px-4 py-3 text-white">
              {UNITA.filter((unita) => totali.has(unita)).map((unita) => (
                <div key={unita}>
                  <dt className="sr-only">Totale in {unita}</dt>
                  <dd className="cifra text-2xl">
                    {formatQuantita(totali.get(unita)!)} <span className="text-base font-medium">{unita}</span>
                  </dd>
                </div>
              ))}
            </dl>
            <ul className="divide-y divide-linea">
              {oggi.map((row) => (
                <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                  <span aria-hidden className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: COLORE_GRUPPO[gruppoDi(row.materiale)] }} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{row.materiale}</p>
                    <p className="text-sm tabular-nums text-tenue">ore {formatTime(row.created_at)}</p>
                  </div>
                  <span className="cifra shrink-0 text-lg">
                    {formatQuantita(row.quantita)} {row.unita}
                  </span>
                  {new Date(row.created_at).getTime() > limite && (
                    <form action={annullaCaricoAction}>
                      <input type="hidden" name="id" value={row.id} />
                      <button aria-label={`Annulla il carico di ${row.materiale}`} className="secondario text-sm">Annulla</button>
                    </form>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        <p className="mt-3 text-sm text-tenue">Hai sbagliato? Puoi annullare un carico entro {ANNULLA_MINUTI} minuti.</p>
      </section>
    </main>
  );
}
