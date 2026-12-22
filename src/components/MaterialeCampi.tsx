"use client";

import { startTransition, useRef, useState, type FormEvent } from "react";
import { ALTRO, gruppiProposti, unitaAttive, unitaDi, type Catalogo } from "@/lib/materiali";

export const label = "etichetta";
export const field = "campo";

// Submits without React's automatic form reset, which would leave the browser showing the first
// material as if it had been chosen, and would empty the fields after an error.
export function inviaCon(action: (formData: FormData) => void) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };
}

// Changes only after a successful save: an error keeps what was typed.
export function useChiave(state: { ok: boolean; at: number } | null) {
  const [ultimo, setUltimo] = useState(0);
  if (state?.ok && state.at !== ultimo) setUltimo(state.at);
  return ultimo;
}

// Up to three units are buttons; more become a dropdown, to fit a phone. Field name: unita.
export function SceltaUnita({ catalogo, unita, cambia }: { catalogo: Catalogo; unita: string; cambia: (unita: string) => void }) {
  const attive = unitaAttive(catalogo);
  // A shortcut can bring back a unit that is no longer offered.
  const voci = attive.includes(unita) ? attive : [...attive, unita];
  if (voci.length > 3) {
    return (
      <select name="unita" aria-label="Unità di misura" value={unita} onChange={(event) => cambia(event.target.value)} className={`${field} !mt-0 !h-14 !w-auto max-w-32 shrink-0 text-lg font-semibold`}>
        {voci.map((nome) => (
          <option key={nome} value={nome}>{nome}</option>
        ))}
      </select>
    );
  }
  return (
    <div role="radiogroup" aria-label="Unità di misura" className="flex h-14 shrink-0 gap-1 rounded-lg bg-fondo p-1">
      {voci.map((nome) => (
        <label
          key={nome}
          className={`grid min-w-12 cursor-pointer place-items-center rounded-md px-2 text-lg font-semibold has-focus-visible:outline-3 has-focus-visible:outline-notte ${unita === nome ? "bg-notte text-white" : ""}`}
        >
          <input type="radio" name="unita" value={nome} checked={unita === nome} onChange={() => cambia(nome)} className="sr-only" />
          {nome}
        </label>
      ))}
    </div>
  );
}

export type Scelta = { materiale: string; unita: string; quantita: string };

// Material dropdown (lists + names typed before + "Altro" with free text), quantity and unit.
// Field names: materiale, altro, quantita, unita. Remount it (key) to clear it.
export function MaterialeCampi({
  catalogo,
  etichetta,
  etichettaQuantita = "Quantità",
  iniziale,
  unitaPreferita,
  suCambio,
}: {
  catalogo: Catalogo;
  etichetta: string;
  etichettaQuantita?: string;
  iniziale?: { materiale: string; unita: string } | null;
  unitaPreferita?: (materiale: string) => string | undefined;
  suCambio?: (scelta: Scelta) => void;
}) {
  const [scelta, setScelta] = useState<Scelta>({
    materiale: iniziale?.materiale ?? "",
    unita: iniziale?.unita ?? unitaAttive(catalogo)[0],
    quantita: "",
  });
  const altroRef = useRef<HTMLInputElement>(null);
  const gruppi = gruppiProposti(catalogo);
  const cambia = (parte: Partial<Scelta>) => {
    const nuova = { ...scelta, ...parte };
    setScelta(nuova);
    suCambio?.(nuova);
  };

  function scegli(materiale: string) {
    if (materiale === ALTRO) setTimeout(() => altroRef.current?.focus(), 0);
    cambia({ materiale, unita: unitaPreferita?.(materiale) ?? unitaDi(catalogo, materiale) ?? scelta.unita });
  }

  return (
    <>
      <label className="block">
        <span className={label}>{etichetta}</span>
        <select name="materiale" required value={scelta.materiale} onChange={(event) => scegli(event.target.value)} className={field}>
          <option value="">Scegli il materiale…</option>
          {/* Opened from the stock list, it may be a material that is now hidden. */}
          {iniziale && !gruppi.some((gruppo) => gruppo.materiali.includes(iniziale.materiale)) && <option value={iniziale.materiale}>{iniziale.materiale}</option>}
          {gruppi.map((gruppo) => (
            <optgroup key={gruppo.nome} label={gruppo.nome}>
              {gruppo.materiali.map((nome) => (
                <option key={nome} value={nome}>{nome}</option>
              ))}
            </optgroup>
          ))}
          <option value={ALTRO}>Altro: non è nell&apos;elenco…</option>
        </select>
      </label>

      {scelta.materiale === ALTRO && (
        <label className="block">
          <span className={label}>Scrivi il materiale</span>
          <input ref={altroRef} name="altro" required maxLength={120} placeholder="Es. Scarti di patate" className={field} />
        </label>
      )}

      <div>
        <label htmlFor="quantita-magazzino" className={label}>{etichettaQuantita}</label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="quantita-magazzino"
            name="quantita"
            required
            inputMode="decimal"
            autoComplete="off"
            pattern="[0-9]+([.,][0-9]{1,3})?"
            title="Un numero, con al massimo 3 decimali"
            placeholder="0"
            value={scelta.quantita}
            onChange={(event) => cambia({ quantita: event.target.value })}
            className={`${field} cifra !mt-0 !h-14 min-w-0 flex-1 !text-3xl`}
          />
          <SceltaUnita catalogo={catalogo} unita={scelta.unita} cambia={(unita) => cambia({ unita })} />
        </div>
      </div>
    </>
  );
}

export function Esito({ state }: { state: { ok: boolean; messaggio: string } | null }) {
  if (!state) return null;
  return (
    <p
      role="status"
      className={`rounded-lg px-3 py-3 font-semibold ${
        state.ok ? "bg-[#dff3e6] text-[#0b4a26]" : "bg-[#fdecea] text-allarme"
      }`}
    >
      {state.messaggio}
    </p>
  );
}
