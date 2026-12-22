import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import { ConfermaElimina } from "@/components/ConfermaElimina";
import { AzioniMagazzino } from "@/components/MagazzinoForms";
import { eliminaMovimentoAction, scortaMinimaAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import { getCatalogo, listFornitori } from "@/lib/catalogo";
import { formatGiorno, formatQuantita, isoDay } from "@/lib/format";
import { listGiacenze, listMovimenti, stato, type Giacenza } from "@/lib/magazzino";
import { coloreDi } from "@/lib/materiali";

export const dynamic = "force-dynamic";

const PESO = { negativa: 0, sotto: 1, ok: 2 };
const AVVISO = { negativa: "Giacenza negativa: manca un arrivo", sotto: "Sotto la scorta minima", ok: null };

export default async function MagazzinoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await requirePage("admin");
  const [params, giacenze, movimenti, catalogo, fornitori] = await Promise.all([
    searchParams,
    listGiacenze(),
    listMovimenti(),
    getCatalogo(),
    listFornitori(),
  ]);
  const daCorreggere = giacenze.find((row) => row.materiale === params.correggi && row.unita === params.unita);
  const correggi = daCorreggere ? { materiale: daCorreggere.materiale, unita: daCorreggere.unita } : null;
  // What needs attention comes first.
  const ordinate = [...giacenze].sort((a, b) => PESO[stato(a)] - PESO[stato(b)]);
  const allarmi = giacenze.filter((row) => stato(row) !== "ok").length;

  return (
    <main>
      <h1 className="titolo">Magazzino</h1>
      <p className="mb-5 mt-1.5 text-tenue">
        {allarmi > 0
          ? `${allarmi} ${allarmi === 1 ? "materiale" : "materiali"} da controllare, in cima all'elenco.`
          : "La giacenza è quello che è arrivato, meno quello che è stato caricato, più o meno le tue correzioni."}
      </p>

      <AzioniMagazzino
        key={correggi ? `${correggi.materiale}-${correggi.unita}` : "chiuso"}
        catalogo={catalogo}
        fornitori={fornitori}
        giacenze={giacenze.map(({ materiale, unita, giacenza }) => ({ materiale, unita, giacenza }))}
        oggi={isoDay(new Date())}
        correggi={correggi}
      />

      {giacenze.length === 0 ? (
        <p className="pannello p-6 text-tenue">Il magazzino è vuoto. Registra il primo arrivo per iniziare a vedere le giacenze.</p>
      ) : (
        <ul className="pannello divide-y divide-linea">
          {ordinate.map((row) => (
            <Scorta key={`${row.materiale}-${row.unita}`} row={row} colore={coloreDi(catalogo, row.materiale)} />
          ))}
        </ul>
      )}

      <section className="mt-10">
        <h2 className="sottotitolo mb-3">Arrivi e correzioni</h2>
        {movimenti.length === 0 ? (
          <p className="pannello p-6 text-tenue">Ancora nessun movimento.</p>
        ) : (
          <ul className="pannello divide-y divide-linea">
            {movimenti.map((row) => (
              <li key={row.id} className="grid grid-cols-[1fr_auto_auto] items-center gap-x-3 px-4 py-2.5 sm:grid-cols-[6.5rem_1.4fr_1.6fr_9rem_auto]">
                <span className="hidden tabular-nums text-tenue sm:block">{formatGiorno(row.data)}</span>
                <span className="min-w-0 font-semibold leading-snug">
                  {row.materiale}
                  <span className="block text-sm font-normal text-tenue">
                    {row.tipo === "arrivo" ? "Arrivo" : "Correzione"}
                    <span className="sm:hidden"> del {formatGiorno(row.data)}</span>
                  </span>
                </span>
                <span className="hidden text-sm text-tenue sm:block">
                  {[row.fornitore, row.documento && `DDT ${row.documento}`, row.nota].filter(Boolean).join(", ")}
                </span>
                <span className="cifra text-right">
                  {row.quantita > 0 ? "+" : ""}
                  {formatQuantita(row.quantita)} {row.unita}
                </span>
                <ConfermaElimina action={eliminaMovimentoAction} id={row.id} cosa={`il movimento di ${formatQuantita(row.quantita)} ${row.unita} di ${row.materiale}`} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}

function Scorta({ row, colore }: { row: Giacenza; colore: string }) {
  const s = stato(row);
  const entrato = row.arrivi + row.rettifiche;
  // The bar is the share still there of all that came in; the notch is the minimum stock.
  const scala = Math.max(entrato, row.giacenza, (row.minimo ?? 0) * 1.25);
  const quota = scala > 0 ? Math.min(100, Math.max(0, (row.giacenza / scala) * 100)) : 0;
  const tacca = row.minimo !== null && scala > 0 ? (row.minimo / scala) * 100 : null;

  return (
    <li className="grid gap-x-8 gap-y-3 px-4 py-4 md:grid-cols-[1.2fr_1.6fr_auto] md:items-center">
      <div className="flex items-start justify-between gap-3 md:block">
        <div>
          <p className="font-semibold leading-snug">
            {row.materiale}
            {row.fuori_elenco && <span className="font-normal text-tenue"> (fuori elenco)</span>}
          </p>
          <p className="text-sm text-tenue">
            {row.ultimo_arrivo ? `Ultimo arrivo ${formatGiorno(row.ultimo_arrivo)}` : "Nessun arrivo registrato"}
          </p>
        </div>
        <p className={`cifra shrink-0 text-2xl md:hidden ${s === "ok" ? "" : "text-allarme"}`}>
          {formatQuantita(row.giacenza)} <span className="text-base font-medium">{row.unita}</span>
        </p>
      </div>

      <div className="flex items-center gap-5">
        <div className="min-w-0 flex-1">
          <div className="relative h-3 rounded bg-fondo">
            <span aria-hidden className="absolute inset-y-0 left-0 rounded" style={{ width: `${quota}%`, background: colore }} />
            {tacca !== null && <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-inchiostro" style={{ left: `${tacca}%` }} />}
          </div>
          <p className="mt-1.5 text-sm tabular-nums text-tenue">
            Arrivi {formatQuantita(row.arrivi)} {row.unita}, caricati {formatQuantita(row.caricato)} {row.unita}
            {row.rettifiche !== 0 && `, correzioni ${row.rettifiche > 0 ? "+" : ""}${formatQuantita(row.rettifiche)} ${row.unita}`}
          </p>
          {AVVISO[s] && (
            <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-allarme">
              <TriangleAlert className="h-4 w-4" aria-hidden /> {AVVISO[s]}
            </p>
          )}
        </div>
        <p className={`cifra hidden w-32 text-right text-2xl md:block ${s === "ok" ? "" : "text-allarme"}`}>
          {formatQuantita(row.giacenza)} <span className="text-base font-medium">{row.unita}</span>
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
      <form action={scortaMinimaAction} className="flex items-center gap-2 text-sm">
        <input type="hidden" name="materiale" value={row.materiale} />
        <input type="hidden" name="unita" value={row.unita} />
        <label className="flex items-center gap-2 text-tenue">
          Scorta minima
          <input
            name="minimo"
            inputMode="decimal"
            defaultValue={row.minimo === null ? "" : String(row.minimo).replace(".", ",")}
            aria-label={`Scorta minima di ${row.materiale} in ${row.unita}`}
            className="campo !mt-0 !w-20 !px-2 !py-1.5 text-right tabular-nums text-inchiostro"
          />
        </label>
        <button className="rounded-lg px-2 py-2 font-semibold text-notte hover:bg-fondo">Salva</button>
      </form>
      <Link
        href={`/magazzino?${new URLSearchParams({ correggi: row.materiale, unita: row.unita })}`}
        aria-label={`Correggi la giacenza di ${row.materiale}`}
        className="secondario text-sm"
      >
        Correggi
      </Link>
      </div>
    </li>
  );
}
