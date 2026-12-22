"use client";

import { useActionState, useState } from "react";
import { registraArrivoAction, rettificaAction } from "@/lib/actions";
import { formatQuantita } from "@/lib/format";
import { numero } from "@/lib/input";
import { ALTRO, type Catalogo } from "@/lib/materiali";
import { Esito, MaterialeCampi, field, inviaCon, label, useChiave, type Scelta } from "./MaterialeCampi";

const box = "pannello space-y-4 p-4 sm:p-6";
const button = "azione w-full py-3.5 text-lg";

export function ArrivoForm({ catalogo, fornitori, oggi }: { catalogo: Catalogo; fornitori: string[]; oggi: string }) {
  const [state, action, pending] = useActionState(registraArrivoAction, null);
  const key = useChiave(state);

  return (
    <form onSubmit={inviaCon(action)} className={box}>
      <div>
        <h2 className="sottotitolo">Registra un arrivo</h2>
        <p className="mt-1 text-tenue">Materiale entrato in magazzino: aumenta la giacenza.</p>
      </div>
      <MaterialeCampi key={key} catalogo={catalogo} etichetta="Materiale arrivato" />
      <div key={`dettagli-${key}`} className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className={label}>Data</span>
          <input type="date" name="data" defaultValue={oggi} className={field} />
        </label>
        <label className="block">
          <span className={label}>DDT / documento</span>
          <input name="documento" maxLength={60} placeholder="Facoltativo" className={field} />
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Fornitore / provenienza</span>
          <input name="fornitore" list="fornitori" maxLength={200} autoComplete="off" placeholder="Scegli dall'elenco o scrivine uno nuovo" className={field} />
          <datalist id="fornitori">
            {fornitori.map((nome) => (
              <option key={nome} value={nome} />
            ))}
          </datalist>
        </label>
        <label className="block sm:col-span-2">
          <span className={label}>Nota</span>
          <input name="nota" maxLength={500} placeholder="Facoltativa" className={field} />
        </label>
      </div>
      <Esito state={state} />
      <button disabled={pending} className={button}>
        {pending ? "Salvataggio…" : "Registra arrivo"}
      </button>
    </form>
  );
}

export type Giacente = { materiale: string; unita: string; giacenza: number };

// "The app says X, I counted Y": the difference is shown before saving.
export function CorreggiForm({ catalogo, giacenze, iniziale }: { catalogo: Catalogo; giacenze: Giacente[]; iniziale: Iniziale }) {
  const [state, action, pending] = useActionState(rettificaAction, null);
  const key = useChiave(state);
  const [scelta, setScelta] = useState<Scelta | null>(null);
  const [perChiave, setPerChiave] = useState(key);
  // After saving, the fields start over.
  if (perChiave !== key) {
    setPerChiave(key);
    setScelta(null);
  }

  const { materiale, unita, quantita } = scelta ?? { ...(iniziale ?? { materiale: "", unita: "" }), quantita: "" };
  const scelto = Boolean(materiale) && materiale !== ALTRO;
  const adesso = giacenze.find((row) => row.materiale === materiale && row.unita === unita)?.giacenza ?? 0;
  const contate = numero(quantita);
  const differenza = contate === null ? null : Math.round((contate - adesso) * 1000) / 1000;

  return (
    <form onSubmit={inviaCon(action)} className={box}>
      <div>
        <h2 className="sottotitolo">Correggi giacenza</h2>
        <p className="mt-1 text-tenue">
          Usala quando il numero dell&apos;app non è quello vero. Scrivi quanto materiale c&apos;è adesso: alla differenza pensa l&apos;app.
        </p>
      </div>
      <MaterialeCampi
        key={key}
        catalogo={catalogo}
        iniziale={iniziale}
        etichetta="Materiale"
        etichettaQuantita="Quanto ce n'è davvero?"
        unitaPreferita={(nome) => giacenze.find((row) => row.materiale === nome)?.unita}
        suCambio={setScelta}
      />
      {scelto && (
        <p aria-live="polite" className="rounded-lg bg-fondo px-4 py-3">
          Per l&apos;app adesso ce ne sono <strong className="cifra">{formatQuantita(adesso)} {unita}</strong>.
          {differenza !== null && (
            <span className="block font-semibold">
              {differenza === 0
                ? "È lo stesso numero: non serve correggere."
                : `${differenza > 0 ? "Ne aggiungo" : "Ne tolgo"} ${formatQuantita(Math.abs(differenza))} ${unita}.`}
            </span>
          )}
        </p>
      )}
      <label key={`nota-${key}`} className="block">
        <span className={label}>Motivo</span>
        <input name="nota" maxLength={500} placeholder="Facoltativo, es. misurato in trincea" className={field} />
      </label>
      <Esito state={state} />
      <button disabled={pending} className={button}>
        {pending ? "Salvataggio…" : scelto && contate !== null ? `Correggi a ${formatQuantita(contate)} ${unita}` : "Correggi giacenza"}
      </button>
    </form>
  );
}

type Iniziale = { materiale: string; unita: string } | null;

// Both forms stay closed until needed: the page is first of all the stock list.
// Remount it (key) to open the correction of another material.
export function AzioniMagazzino({
  catalogo,
  fornitori,
  giacenze,
  oggi,
  correggi,
  admin,
}: {
  catalogo: Catalogo;
  fornitori: string[];
  giacenze: Giacente[];
  oggi: string;
  /** Material whose "Correggi" was pressed in the list. */
  correggi: Iniziale;
  /** Operators only register arrivals. */
  admin: boolean;
}) {
  const [aperto, setAperto] = useState<"arrivo" | "correggi" | null>(correggi ? "correggi" : null);
  const alterna = (quale: "arrivo" | "correggi") => setAperto(aperto === quale ? null : quale);

  return (
    <div className="mb-6">
      <div className={`grid gap-2 sm:flex ${admin ? "grid-cols-2" : ""}`}>
        <button type="button" aria-expanded={aperto === "arrivo"} onClick={() => alterna("arrivo")} className="azione !px-2 leading-tight sm:!px-4.5">
          Registra arrivo
        </button>
        {admin && (
        <button type="button" aria-expanded={aperto === "correggi"} onClick={() => alterna("correggi")} className="secondario !px-2 leading-tight sm:!px-3.5">
          Correggi giacenza
        </button>
        )}
      </div>
      {aperto && (
        <div className="mt-4 max-w-2xl">
          {aperto === "arrivo" ? (
            <ArrivoForm catalogo={catalogo} fornitori={fornitori} oggi={oggi} />
          ) : (
            <CorreggiForm catalogo={catalogo} giacenze={giacenze} iniziale={correggi} />
          )}
          <button type="button" onClick={() => setAperto(null)} className="mt-2 rounded-lg px-2 py-2 font-semibold text-notte hover:underline">
            Chiudi
          </button>
        </div>
      )}
    </div>
  );
}
