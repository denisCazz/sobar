import Link from "next/link";
import { annullaCaricoAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import { countCarichi, listCarichi, opzioniFiltri, parseFiltri, totaliPerMateriale, type Filtri } from "@/lib/carichi";
import { formatDateTime, formatQuantita, isoDay } from "@/lib/format";

export const dynamic = "force-dynamic";

const LIMITE = 500;
const field = "mt-1 w-full rounded-xl border border-[#d9d0bf] bg-white px-3 py-2 text-sm outline-none focus:border-[#1d6b3a]";
const label = "block text-xs font-semibold uppercase tracking-wide text-[#7a7368]";

function qs(filtri: Filtri) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filtri)) if (value) params.set(key, value);
  return params.toString();
}

export default async function StoricoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePage("admin");
  const params = await searchParams;
  const filtri = parseFiltri(params);
  // First visit: the last 30 days.
  if (!("dal" in params) && !("al" in params)) {
    filtri.dal = isoDay(new Date(Date.now() - 29 * 86_400_000));
  }

  const [righe, totale, totali, opzioni] = await Promise.all([
    listCarichi(filtri, LIMITE),
    countCarichi(filtri),
    totaliPerMateriale(filtri),
    opzioniFiltri(),
  ]);
  const query = qs(filtri);

  return (
    <main>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Storico carichi</h1>
          <p className="text-sm text-[#5c564c]">Cosa è stato caricato nell&apos;impianto, da chi e quando.</p>
        </div>
        <a
          href={`/api/export${query ? `?${query}` : ""}`}
          className="rounded-lg border border-[#d9d0bf] bg-white px-3 py-2 text-sm font-medium hover:border-[#1d6b3a]"
        >
          Scarica CSV
        </a>
      </div>

      <form method="get" className="grid gap-3 rounded-2xl border border-[#e4dccb] bg-[#fffdf8] p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.4fr_1fr_auto]">
        <label>
          <span className={label}>Dal</span>
          <input type="date" name="dal" defaultValue={filtri.dal ?? ""} className={field} />
        </label>
        <label>
          <span className={label}>Al</span>
          <input type="date" name="al" defaultValue={filtri.al ?? ""} className={field} />
        </label>
        <label>
          <span className={label}>Materiale</span>
          <select name="materiale" defaultValue={filtri.materiale ?? ""} className={field}>
            <option value="">Tutti</option>
            {opzioni.materiali.map((nome) => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
          </select>
        </label>
        <label>
          <span className={label}>Operatore</span>
          <select name="operatore" defaultValue={filtri.operatore ?? ""} className={field}>
            <option value="">Tutti</option>
            {opzioni.operatori.map((nome) => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-2">
          <button className="rounded-xl bg-[#134828] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1d6b3a]">Filtra</button>
          <Link href="/storico?dal=" className="rounded-xl px-2 py-2 text-sm text-[#5c564c] hover:underline">
            Tutto
          </Link>
        </div>
      </form>

      <section className="mt-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-[#7a7368]">Totali del periodo</h2>
        <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {totali.map((row) => (
            <div key={`${row.materiale}-${row.unita}`} className="rounded-2xl border border-[#e4dccb] bg-[#fffdf8] px-4 py-3">
              <p className="truncate text-sm font-medium text-[#3f3a33]" title={row.materiale}>
                {row.materiale}
                {row.fuori_elenco && <Nuovo />}
              </p>
              <p className="tabular mt-1 text-2xl font-semibold">
                {formatQuantita(row.totale)} <span className="text-base font-medium text-[#6b645a]">{row.unita}</span>
              </p>
              <p className="tabular text-xs text-[#8a8174]">{row.carichi} carichi</p>
            </div>
          ))}
          {totali.length === 0 && (
            <p className="rounded-2xl border border-[#e4dccb] bg-[#fffdf8] px-4 py-6 text-sm text-[#6b645a] sm:col-span-2 lg:col-span-4">
              Nessun carico nel periodo scelto.
            </p>
          )}
        </div>
      </section>

      <section className="mt-6 overflow-x-auto rounded-2xl border border-[#e4dccb] bg-[#fffdf8]">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-[#efe7d8] text-[11px] font-semibold uppercase tracking-wide text-[#7a7368]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Data e ora</th>
              <th className="px-4 py-2.5 font-semibold">Materiale</th>
              <th className="px-4 py-2.5 text-right font-semibold">Quantità</th>
              <th className="px-4 py-2.5 font-semibold">Operatore</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0e9dc]">
            {righe.map((row) => (
              <tr key={row.id} className="hover:bg-[#fbf7ef]">
                <td className="tabular whitespace-nowrap px-4 py-2.5 text-[#5c564c]">{formatDateTime(row.created_at)}</td>
                <td className="px-4 py-2.5 font-medium">
                  {row.materiale}
                  {row.fuori_elenco && <Nuovo />}
                </td>
                <td className="tabular whitespace-nowrap px-4 py-2.5 text-right font-semibold">
                  {formatQuantita(row.quantita)} {row.unita}
                </td>
                <td className="px-4 py-2.5 text-[#5c564c]">{row.utente_nome}</td>
                <td className="px-4 py-2.5 text-right">
                  <form action={annullaCaricoAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="text-xs text-[#8a8174] hover:text-red-800">Elimina</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {righe.length === 0 && <p className="px-4 py-8 text-sm text-[#6b645a]">Nessun carico con questi filtri.</p>}
        {totale > righe.length && (
          <p className="border-t border-[#efe7d8] px-4 py-2.5 text-xs text-[#6b645a]">
            Mostrati gli ultimi {righe.length} di {totale} carichi: restringi il periodo o scarica il CSV per vederli tutti.
          </p>
        )}
      </section>
    </main>
  );
}

function Nuovo() {
  return (
    <span
      title="Scritto a mano dall'operatore: non è nell'elenco dei materiali"
      className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-950"
    >
      fuori elenco
    </span>
  );
}
