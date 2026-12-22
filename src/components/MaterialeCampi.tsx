"use client";

import { startTransition, useRef, useState, type FormEvent } from "react";
import { ALTRO, COLORE_GRUPPO, GRUPPI, MATERIALI, UNITA, type Unita, gruppoDi, isUnita } from "@/lib/materiali";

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

export type Extra = { materiale: string; unita: string };

// Material dropdown (list + names typed before + "Altro" with free text), quantity and unit.
// Field names: materiale, altro, quantita, unita. Remount it (key) to clear it.
export function MaterialeCampi({
  extra,
  etichetta = "Cosa carichi",
  etichettaQuantita = "Quantità",
  rapidi = [],
}: {
  extra: Extra[];
  /** Materials shown as one-tap buttons above the full list. */
  rapidi?: string[];
  etichetta?: string;
  etichettaQuantita?: string;
}) {
  const [scelta, setScelta] = useState("");
  const [unita, setUnita] = useState<Unita>("t");
  const altroRef = useRef<HTMLInputElement>(null);

  function scegli(value: string) {
    setScelta(value);
    if (value === ALTRO) {
      setTimeout(() => altroRef.current?.focus(), 0);
      return;
    }
    const known = MATERIALI.find((item) => item.nome === value) ?? extra.find((item) => item.materiale === value);
    if (known && isUnita(known.unita)) setUnita(known.unita);
  }

  return (
    <>
      {rapidi.length > 0 && (
        <div role="group" aria-label="I materiali che carichi di più" className="grid grid-cols-2 gap-2">
          {rapidi.map((nome) => (
            <button
              key={nome}
              type="button"
              aria-pressed={scelta === nome}
              onClick={() => scegli(nome)}
              style={{ borderLeftColor: COLORE_GRUPPO[gruppoDi(nome)] }}
              className={`min-h-16 rounded-lg border-l-[6px] px-3 py-2 text-left font-semibold leading-tight ${
                scelta === nome ? "bg-notte text-white" : "bg-fondo hover:bg-[#dfe6f1]"
              }`}
            >
              {nome}
            </button>
          ))}
        </div>
      )}
      <label className="block">
        <span className={label}>{rapidi.length > 0 ? "Oppure scegli dall'elenco" : etichetta}</span>
        <select name="materiale" required value={scelta} onChange={(event) => scegli(event.target.value)} className={field}>
          <option value="">
            Scegli il materiale…
          </option>
          {GRUPPI.map((gruppo) => (
            <optgroup key={gruppo} label={gruppo}>
              {MATERIALI.filter((item) => item.gruppo === gruppo).map((item) => (
                <option key={item.nome} value={item.nome}>
                  {item.nome}
                </option>
              ))}
            </optgroup>
          ))}
          {extra.length > 0 && (
            <optgroup label="Inseriti a mano in passato">
              {extra.map((item) => (
                <option key={`${item.materiale}-${item.unita}`} value={item.materiale}>
                  {item.materiale}
                </option>
              ))}
            </optgroup>
          )}
          <option value={ALTRO}>Altro: non è nell&apos;elenco…</option>
        </select>
      </label>

      {scelta === ALTRO && (
        <label className="block">
          <span className={label}>Scrivi il materiale</span>
          <input ref={altroRef} name="altro" required maxLength={120} placeholder="Es. Scarti di patate" className={field} />
        </label>
      )}

      <div className="grid grid-cols-[1fr_auto] items-end gap-3">
        <label className="block">
          <span className={label}>{etichettaQuantita}</span>
          <input
            name="quantita"
            required
            inputMode="decimal"
            autoComplete="off"
            pattern="[0-9]+([.,][0-9]{1,3})?"
            title="Un numero, con al massimo 3 decimali"
            placeholder="0"
            className={`${field} cifra !min-h-[50px] !py-1 !text-3xl`}
          />
        </label>
        <fieldset>
          <legend className={label}>Unità</legend>
          <div className="mt-1.5 flex gap-1 rounded-lg bg-fondo p-1">
            {UNITA.map((item) => (
              <label
                key={item}
                className={`grid h-[42px] min-w-12 cursor-pointer place-items-center rounded-md px-3 font-semibold has-focus-visible:outline-3 has-focus-visible:outline-notte ${
                  unita === item ? "bg-notte text-white" : "hover:bg-white"
                }`}
              >
                <input
                  type="radio"
                  name="unita"
                  value={item}
                  checked={unita === item}
                  onChange={() => setUnita(item)}
                  className="sr-only"
                />
                {item}
              </label>
            ))}
          </div>
        </fieldset>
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
