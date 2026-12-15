"use client";

import { useRef, useState } from "react";
import { ALTRO, GRUPPI, MATERIALI, UNITA, type Unita, isUnita } from "@/lib/materiali";

export const label = "block text-xs font-semibold uppercase tracking-wide text-[#7a7368]";
export const field =
  "mt-1.5 w-full rounded-xl border border-[#d9d0bf] bg-white px-3 py-3 text-base outline-none ring-[#1d6b3a] focus:ring-2";

export type Extra = { materiale: string; unita: string };

// Material dropdown (list + names typed before + "Altro" with free text), quantity and unit.
// Field names: materiale, altro, quantita, unita. Remount it (key) to clear it.
export function MaterialeCampi({
  extra,
  etichetta = "Cosa carichi",
  etichettaQuantita = "Quantità",
}: {
  extra: Extra[];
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
      <label className="block">
        <span className={label}>{etichetta}</span>
        <select name="materiale" required value={scelta} onChange={(event) => scegli(event.target.value)} className={field}>
          <option value="" disabled>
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
            className={`${field} tabular text-2xl font-semibold`}
          />
        </label>
        <fieldset>
          <legend className={label}>Unità</legend>
          <div className="mt-1.5 flex overflow-hidden rounded-xl border border-[#d9d0bf] bg-white">
            {UNITA.map((item) => (
              <label
                key={item}
                className={`cursor-pointer px-4 py-3.5 text-base font-semibold ${
                  unita === item ? "bg-[#134828] text-white" : "text-[#3f3a33] hover:bg-[#f3efe6]"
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
      className={`rounded-xl px-3 py-2.5 text-sm font-medium ${
        state.ok ? "bg-emerald-100 text-emerald-950" : "bg-red-100 text-red-900"
      }`}
    >
      {state.messaggio}
    </p>
  );
}
