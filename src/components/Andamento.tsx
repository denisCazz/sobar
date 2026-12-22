"use client";

import { useState } from "react";
import { FUORI_ELENCO, categoriaDi, coloreCategoria, type Catalogo } from "@/lib/materiali";

type Riga = { periodo: string; materiale: string; unita: string; totale: number };

const num = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1, useGrouping: "always" });
const NOMI: Record<string, string> = { t: "Tonnellate", "m³": "Metri cubi" };

function nome(periodo: string, lungo = false) {
  const mese = periodo.length === 7;
  const date = new Date(`${mese ? `${periodo}-01` : periodo}T12:00:00Z`);
  const formato: Intl.DateTimeFormatOptions = mese
    ? { month: lungo ? "long" : "short", year: lungo ? "numeric" : undefined }
    : lungo
      ? { weekday: "long", day: "numeric", month: "long" }
      : { day: "numeric", month: "short" };
  return new Intl.DateTimeFormat("it-IT", { timeZone: "UTC", ...formato }).format(date);
}

// Round step for the axis: 1, 2 or 5 times a power of ten.
function tetto(max: number) {
  const grezzo = max / 2;
  const potenza = 10 ** Math.floor(Math.log10(grezzo));
  const passo = [1, 2, 5, 10].map((n) => n * potenza).find((n) => n >= grezzo) ?? grezzo;
  return { passo, massimo: passo * 2 };
}

// Loads per day (or month), one chart per unit: tonnes and cubic metres are never summed.
export function Andamento({ catalogo, righe, periodi, unita }: { catalogo: Catalogo; righe: Riga[]; periodi: string[]; unita: string }) {
  const [attivo, setAttivo] = useState<number | null>(null);
  const ordine = [...catalogo.categorie.map((item) => item.nome), FUORI_ELENCO];
  const mie = righe.filter((riga) => riga.unita === unita);
  const colonne = periodi.map((periodo) => {
    const gruppi = new Map<string, number>();
    for (const riga of mie) if (riga.periodo === periodo) gruppi.set(categoriaDi(catalogo, riga.materiale), (gruppi.get(categoriaDi(catalogo, riga.materiale)) || 0) + riga.totale);
    const parti = ordine.filter((gruppo) => gruppi.has(gruppo)).map((gruppo) => ({ gruppo, valore: gruppi.get(gruppo)! }));
    return { periodo, parti, totale: parti.reduce((somma, parte) => somma + parte.valore, 0) };
  });
  const { passo, massimo } = tetto(Math.max(...colonne.map((c) => c.totale), 1));
  const presenti = ordine.filter((gruppo) => colonne.some((c) => c.parti.some((p) => p.gruppo === gruppo)));
  const salto = Math.max(1, Math.ceil(periodi.length / 6));
  const scelta = attivo === null ? null : colonne[attivo];

  return (
    <figure>
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4">
        <span className="font-semibold">{NOMI[unita] ?? unita} al {periodi[0]?.length === 7 ? "mese" : "giorno"}</span>
      </figcaption>
      <div className="relative mt-3 grid grid-cols-[auto_1fr] gap-x-2">
        <div aria-hidden className="relative h-40 w-9 text-right text-xs tabular-nums text-tenue">
          {[2, 1, 0].map((n) => (
            <span key={n} className="absolute right-0 -translate-y-1/2" style={{ top: `${100 - n * 50}%` }}>{num.format(n * passo)}</span>
          ))}
        </div>
        <div className="relative h-40" onPointerLeave={() => setAttivo(null)}>
          {[0, 50, 100].map((top) => (
            <span key={top} aria-hidden className="absolute inset-x-0 h-px bg-linea" style={{ top: `${top}%` }} />
          ))}
          <div className="absolute inset-0 flex">
            {colonne.map((colonna, i) => (
              <div
                key={colonna.periodo}
                tabIndex={colonna.totale > 0 ? 0 : -1}
                role="img"
                aria-label={`${nome(colonna.periodo, true)}: ${num.format(colonna.totale)} ${unita}`}
                onPointerEnter={() => setAttivo(i)}
                onFocus={() => setAttivo(i)}
                onBlur={() => setAttivo(null)}
                className={`flex h-full min-w-0 flex-1 items-end justify-center rounded-t ${attivo === i ? "bg-notte/8" : ""}`}
              >
                <div className="flex w-[70%] max-w-6 flex-col-reverse gap-[2px] overflow-hidden rounded-t" style={{ height: `${(colonna.totale / massimo) * 100}%` }}>
                  {colonna.parti.map((parte) => (
                    <span key={parte.gruppo} className="min-h-[2px]" style={{ flex: `${parte.valore} 1 0`, background: coloreCategoria(catalogo, parte.gruppo) }} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          {scelta && scelta.totale > 0 && attivo !== null && (
            <div
              className="pointer-events-none absolute bottom-full z-10 mb-1 w-max max-w-64 rounded-lg bg-notte-scuro px-3 py-2 text-sm text-white"
              style={attivo < periodi.length / 2 ? { left: `${(attivo / periodi.length) * 100}%` } : { right: `${100 - ((attivo + 1) / periodi.length) * 100}%` }}
            >
              <p className="flex justify-between gap-4 font-bold">
                <span className="first-letter:uppercase">{nome(scelta.periodo, true)}</span>
                <span className="tabular-nums">{num.format(scelta.totale)} {unita}</span>
              </p>
              {scelta.parti.length > 1 && [...scelta.parti].reverse().map((parte) => (
                <p key={parte.gruppo} className="mt-1 flex items-center gap-2">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: coloreCategoria(catalogo, parte.gruppo) }} />
                  <span className="flex-1">{parte.gruppo}</span>
                  <span className="tabular-nums">{num.format(parte.valore)}</span>
                </p>
              ))}
            </div>
          )}
        </div>
        <span />
        <div aria-hidden className="mt-1.5 flex text-xs text-tenue">
          {periodi.map((periodo, i) => (
            <span key={periodo} className="relative h-4 min-w-0 flex-1">
              {i % salto === 0 && (
                <span className={`absolute whitespace-nowrap ${periodi.length > 12 ? "left-0" : "left-1/2 -translate-x-1/2"}`}>{nome(periodo)}</span>
              )}
            </span>
          ))}
        </div>
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-tenue">
        {presenti.map((gruppo) => (
          <li key={gruppo} className="flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-sm" style={{ background: coloreCategoria(catalogo, gruppo) }} /> {gruppo}
          </li>
        ))}
      </ul>
    </figure>
  );
}
