import { ArrivoForm, RettificaForm } from "@/components/MagazzinoForms";
import { eliminaMovimentoAction, scortaMinimaAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import { materialiAggiuntivi } from "@/lib/carichi";
import { formatQuantita, isoDay } from "@/lib/format";
import { listGiacenze, listMovimenti, stato } from "@/lib/magazzino";

export const dynamic = "force-dynamic";

function formatGiorno(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y}`;
}

const tone = {
  negativa: "bg-red-100 text-red-900",
  sotto: "bg-amber-100 text-amber-950",
  ok: "bg-emerald-100 text-emerald-950",
};
const toneLabel = { negativa: "Negativa", sotto: "Sotto scorta", ok: "OK" };

export default async function MagazzinoPage() {
  await requirePage("admin");
  const [giacenze, movimenti, extra] = await Promise.all([listGiacenze(), listMovimenti(), materialiAggiuntivi()]);
  const allarmi = giacenze.filter((row) => stato(row) !== "ok").length;

  return (
    <main>
      <div className="mb-5">
        <h1 className="text-2xl font-semibold tracking-tight">Magazzino</h1>
        <p className="text-sm text-[#5c564c]">
          Giacenza = arrivi + rettifiche d&apos;inventario − carichi dell&apos;operatore.
          {allarmi > 0 && <span className="font-semibold text-red-800"> {allarmi} materiali da controllare.</span>}
        </p>
      </div>

      <section className="overflow-x-auto rounded-2xl border border-[#e4dccb] bg-[#fffdf8]">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#efe7d8] text-[11px] font-semibold uppercase tracking-wide text-[#7a7368]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Materiale</th>
              <th className="px-4 py-2.5 text-right font-semibold">Arrivi</th>
              <th className="px-4 py-2.5 text-right font-semibold">Rettifiche</th>
              <th className="px-4 py-2.5 text-right font-semibold">Caricato</th>
              <th className="px-4 py-2.5 text-right font-semibold">Giacenza</th>
              <th className="px-4 py-2.5 font-semibold">Scorta minima</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0e9dc]">
            {giacenze.map((row) => {
              const s = stato(row);
              return (
                <tr key={`${row.materiale}-${row.unita}`}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium">
                      {row.materiale}
                      {row.fuori_elenco && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-950">
                          fuori elenco
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-[#8a8174]">
                      {row.ultimo_arrivo ? `Ultimo arrivo ${formatGiorno(row.ultimo_arrivo)}` : "Nessun arrivo registrato"}
                    </p>
                  </td>
                  <td className="tabular px-4 py-2.5 text-right">{formatQuantita(row.arrivi)}</td>
                  <td className="tabular px-4 py-2.5 text-right">
                    {row.rettifiche === 0 ? "—" : `${row.rettifiche > 0 ? "+" : ""}${formatQuantita(row.rettifiche)}`}
                  </td>
                  <td className="tabular px-4 py-2.5 text-right">{formatQuantita(row.caricato)}</td>
                  <td className="px-4 py-2.5 text-right">
                    <span className={`tabular inline-block rounded-full px-2.5 py-1 font-semibold ${tone[s]}`} title={toneLabel[s]}>
                      {formatQuantita(row.giacenza)} {row.unita}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <form action={scortaMinimaAction} className="flex items-center gap-1.5">
                      <input type="hidden" name="materiale" value={row.materiale} />
                      <input type="hidden" name="unita" value={row.unita} />
                      <input
                        name="minimo"
                        inputMode="decimal"
                        defaultValue={row.minimo === null ? "" : String(row.minimo).replace(".", ",")}
                        placeholder="—"
                        aria-label={`Scorta minima di ${row.materiale}`}
                        className="tabular w-20 rounded-lg border border-[#d9d0bf] bg-white px-2 py-1 text-right text-sm"
                      />
                      <span className="text-xs text-[#8a8174]">{row.unita}</span>
                      <button className="rounded-lg px-2 py-1 text-xs font-medium text-[#1d6b3a] hover:bg-emerald-50">Salva</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {giacenze.length === 0 && (
          <p className="px-4 py-8 text-sm text-[#6b645a]">Magazzino vuoto: registra il primo arrivo qui sotto.</p>
        )}
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <ArrivoForm extra={extra} oggi={isoDay(new Date())} />
        <RettificaForm extra={extra} />
      </div>

      <section className="mt-6 overflow-x-auto rounded-2xl border border-[#e4dccb] bg-[#fffdf8]">
        <h2 className="border-b border-[#efe7d8] px-4 py-3 text-lg font-semibold">Ultimi movimenti di magazzino</h2>
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#efe7d8] text-[11px] font-semibold uppercase tracking-wide text-[#7a7368]">
            <tr>
              <th className="px-4 py-2.5 font-semibold">Data</th>
              <th className="px-4 py-2.5 font-semibold">Tipo</th>
              <th className="px-4 py-2.5 font-semibold">Materiale</th>
              <th className="px-4 py-2.5 text-right font-semibold">Quantità</th>
              <th className="px-4 py-2.5 font-semibold">Fornitore / documento</th>
              <th className="px-4 py-2.5 font-semibold">Nota</th>
              <th className="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody className="divide-y divide-[#f0e9dc]">
            {movimenti.map((row) => (
              <tr key={row.id}>
                <td className="tabular whitespace-nowrap px-4 py-2.5 text-[#5c564c]">{formatGiorno(row.data)}</td>
                <td className="px-4 py-2.5">{row.tipo === "arrivo" ? "Arrivo" : "Rettifica"}</td>
                <td className="px-4 py-2.5 font-medium">{row.materiale}</td>
                <td className="tabular whitespace-nowrap px-4 py-2.5 text-right font-semibold">
                  {row.tipo === "rettifica" && row.quantita > 0 ? "+" : ""}
                  {formatQuantita(row.quantita)} {row.unita}
                </td>
                <td className="px-4 py-2.5 text-[#5c564c]">
                  {[row.fornitore, row.documento && `DDT ${row.documento}`].filter(Boolean).join(" · ") || "—"}
                </td>
                <td className="px-4 py-2.5 text-[#5c564c]">{row.nota || "—"}</td>
                <td className="px-4 py-2.5 text-right">
                  <form action={eliminaMovimentoAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="text-xs text-[#8a8174] hover:text-red-800">Elimina</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {movimenti.length === 0 && <p className="px-4 py-6 text-sm text-[#6b645a]">Nessun movimento registrato.</p>}
      </section>
    </main>
  );
}
