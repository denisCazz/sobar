import { Download } from "lucide-react";
import Link from "next/link";
import { Andamento } from "@/components/Andamento";
import { ConfermaElimina } from "@/components/ConfermaElimina";
import { annullaCaricoAction } from "@/lib/actions";
import { requirePage } from "@/lib/auth";
import {
  andamento,
  countCarichi,
  listCarichi,
  opzioniFiltri,
  parseFiltri,
  primoCarico,
  totaliPerMateriale,
  type Carico,
  type Filtri,
} from "@/lib/carichi";
import { getCatalogo } from "@/lib/catalogo";
import { formatGiornoEsteso, formatQuantita, formatTime, isoDay } from "@/lib/format";
import { coloreDi, ordinaUnita } from "@/lib/materiali";

export const dynamic = "force-dynamic";

const LIMITE = 500;
const GIORNO = 86_400_000;

function qs(filtri: Partial<Filtri>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filtri)) if (value) params.set(key, value);
  return params.toString();
}

// Every day (or month) between the two dates, so days without loads stay visible.
function periodiTra(dal: string, al: string, perMese: boolean) {
  const periodi: string[] = [];
  for (let t = Date.parse(`${dal}T12:00:00Z`); t <= Date.parse(`${al}T12:00:00Z`); t += GIORNO) {
    const periodo = new Date(t).toISOString().slice(0, perMese ? 7 : 10);
    if (periodi.at(-1) !== periodo) periodi.push(periodo);
  }
  return periodi;
}

export default async function StoricoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = (await requirePage("storico")).ruolo === "admin";
  const params = await searchParams;
  const filtri = parseFiltri(params);
  const oggi = isoDay(new Date());
  const giorniFa = (n: number) => isoDay(new Date(Date.now() - n * GIORNO));
  // First visit: the last 30 days.
  if (!("dal" in params) && !("al" in params)) filtri.dal = giorniFa(29);

  const inizio = filtri.dal ?? (await primoCarico(filtri)) ?? oggi;
  const fine = filtri.al ?? oggi;
  const perMese = (Date.parse(fine) - Date.parse(inizio)) / GIORNO > 62;

  const [righe, totale, totali, serie, opzioni, catalogo] = await Promise.all([
    listCarichi(filtri, LIMITE),
    countCarichi(filtri),
    totaliPerMateriale(filtri),
    andamento(filtri, perMese),
    opzioniFiltri(),
    getCatalogo(),
  ]);
  const query = qs(filtri);
  const periodi = periodiTra(inizio, fine, perMese);
  const unitaPresenti = ordinaUnita(catalogo, totali.map((riga) => riga.unita));
  // Kilograms are the additives: small amounts, the totals are enough.
  const conGrafico = unitaPresenti.filter((unita) => unita !== "kg");

  const perGiorno = new Map<string, Carico[]>();
  for (const riga of righe) {
    const giorno = isoDay(new Date(riga.created_at));
    perGiorno.set(giorno, [...(perGiorno.get(giorno) ?? []), riga]);
  }

  const altri = { materiale: filtri.materiale, operatore: filtri.operatore };
  const scorciatoie = [
    { label: "Oggi", dal: oggi },
    { label: "7 giorni", dal: giorniFa(6) },
    { label: "30 giorni", dal: giorniFa(29) },
    { label: "Quest'anno", dal: `${oggi.slice(0, 4)}-01-01` },
    { label: "Tutto", dal: null },
  ];

  return (
    <main>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="titolo">Storico carichi</h1>
        <a href={`/api/export${query ? `?${query}` : ""}`} className="secondario inline-flex items-center gap-2">
          <Download className="h-4 w-4" aria-hidden /> Scarica CSV
        </a>
      </div>

      <nav aria-label="Periodo" className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1">
        {scorciatoie.map(({ label, dal }) => {
          const attiva = filtri.dal === dal && !filtri.al;
          return (
            <Link
              key={label}
              href={`/storico?${dal ? "" : "dal=&"}${qs({ dal, ...altri })}`}
              aria-current={attiva ? "true" : undefined}
              className={`shrink-0 rounded-lg px-3.5 py-2 font-semibold ${attiva ? "bg-notte text-white" : "bg-white hover:bg-[#dfe6f1]"}`}
            >
              {label}
            </Link>
          );
        })}
      </nav>

      <form method="get" className="mt-3 grid grid-cols-2 items-end gap-3 lg:grid-cols-[1fr_1fr_1.5fr_1.2fr_auto]">
        <label>
          <span className="etichetta">Dal</span>
          <input type="date" name="dal" defaultValue={filtri.dal ?? ""} className="campo" />
        </label>
        <label>
          <span className="etichetta">Al</span>
          <input type="date" name="al" defaultValue={filtri.al ?? ""} className="campo" />
        </label>
        <label>
          <span className="etichetta">Materiale</span>
          <select name="materiale" defaultValue={filtri.materiale ?? ""} className="campo">
            <option value="">Tutti</option>
            {opzioni.materiali.map((nome) => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
          </select>
        </label>
        <label>
          <span className="etichetta">Operatore</span>
          <select name="operatore" defaultValue={filtri.operatore ?? ""} className="campo">
            <option value="">Tutti</option>
            {opzioni.operatori.map((nome) => (
              <option key={nome} value={nome}>{nome}</option>
            ))}
          </select>
        </label>
        <button className="col-span-2 rounded-lg bg-notte px-5 py-3 font-semibold text-white hover:bg-notte-scuro lg:col-span-1">Filtra</button>
      </form>

      {totale === 0 ? (
        <p className="pannello mt-6 p-6 text-tenue">Nessun carico con questi filtri. Prova ad allargare il periodo.</p>
      ) : (
        <>
          <div className={`mt-6 grid items-start gap-5 ${conGrafico.length ? "lg:grid-cols-[1.35fr_1fr]" : ""}`}>
            {conGrafico.length > 0 && (
              <section className="pannello space-y-8 p-4 sm:p-6">
                {conGrafico.map((unita) => (
                  <Andamento key={unita} catalogo={catalogo} righe={serie} periodi={periodi} unita={unita} />
                ))}
              </section>
            )}
            <section className="pannello p-4 sm:p-6">
              <h2 className="sottotitolo">Totale per materiale</h2>
              {unitaPresenti.map((unita) => {
                const mie = totali.filter((riga) => riga.unita === unita);
                const massimo = Math.max(...mie.map((riga) => riga.totale));
                return (
                  <ul key={unita} className="mt-4 space-y-3 border-linea [&+ul]:border-t [&+ul]:pt-4">
                    {mie.map((riga) => (
                      <li key={riga.materiale}>
                        <p className="flex items-baseline justify-between gap-3 leading-snug">
                          <span>{riga.materiale}</span>
                          <span className="cifra shrink-0">{formatQuantita(riga.totale)} {riga.unita}</span>
                        </p>
                        <span aria-hidden className="mt-1 block h-2 rounded-r" style={{ width: `${Math.max(1, (riga.totale / massimo) * 100)}%`, background: coloreDi(catalogo, riga.materiale) }} />
                      </li>
                    ))}
                  </ul>
                );
              })}
            </section>
          </div>

          <section className="mt-8">
            <h2 className="sottotitolo">
              {totale} {totale === 1 ? "carico" : "carichi"}
            </h2>
            {[...perGiorno.entries()].map(([giorno, carichi]) => (
              <div key={giorno} className="mt-4">
                <h3 className="mb-1.5 font-semibold text-tenue first-letter:uppercase">{formatGiornoEsteso(giorno)}</h3>
                <ul className="pannello divide-y divide-linea">
                  {carichi.map((riga) => (
                    <li key={riga.id} className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 px-3 py-2 sm:grid-cols-[auto_3.5rem_1.6fr_1fr_8rem_auto] sm:px-4">
                      <span aria-hidden className="h-8 w-1.5 rounded-full" style={{ background: coloreDi(catalogo, riga.materiale) }} />
                      <span className="hidden tabular-nums text-tenue sm:block">{formatTime(riga.created_at)}</span>
                      <span className="min-w-0 font-semibold leading-snug">
                        {riga.materiale}
                        {riga.fuori_elenco && <span className="font-normal text-tenue"> (fuori elenco)</span>}
                        <span className="block text-sm font-normal tabular-nums text-tenue sm:hidden">
                          {formatTime(riga.created_at)}, {riga.utente_nome}
                        </span>
                      </span>
                      <span className="hidden text-tenue sm:block">{riga.utente_nome}</span>
                      <span className="cifra text-right">{formatQuantita(riga.quantita)} {riga.unita}</span>
                      {admin && <ConfermaElimina action={annullaCaricoAction} id={riga.id} cosa={`il carico di ${formatQuantita(riga.quantita)} ${riga.unita} di ${riga.materiale}`} />}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {totale > righe.length && (
              <p className="mt-4 text-tenue">
                Qui vedi gli ultimi {righe.length} di {totale}: restringi il periodo o scarica il CSV per averli tutti.
              </p>
            )}
          </section>
        </>
      )}
    </main>
  );
}
