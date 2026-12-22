"use client";

import { useActionState, useState } from "react";
import { registraArrivoAction, rettificaAction } from "@/lib/actions";
import { Esito, MaterialeCampi, field, inviaCon, label, useChiave, type Extra } from "./MaterialeCampi";

const box = "pannello space-y-4 p-4 sm:p-6";
const button = "azione w-full py-3.5 text-lg";

export function ArrivoForm({ extra, oggi }: { extra: Extra[]; oggi: string }) {
  const [state, action, pending] = useActionState(registraArrivoAction, null);
  const key = useChiave(state);

  return (
    <form onSubmit={inviaCon(action)} className={box}>
      <div>
        <h2 className="sottotitolo">Registra un arrivo</h2>
        <p className="mt-1 text-tenue">Materiale entrato in magazzino: aumenta la giacenza.</p>
      </div>
      <MaterialeCampi key={key} extra={extra} etichetta="Materiale arrivato" />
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
          <input name="fornitore" maxLength={200} placeholder="Es. Az. agricola Rossi, campo Cascina Nuova…" className={field} />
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

export function RettificaForm({ extra }: { extra: Extra[] }) {
  const [state, action, pending] = useActionState(rettificaAction, null);
  const key = useChiave(state);

  return (
    <form onSubmit={inviaCon(action)} className={box}>
      <div>
        <h2 className="sottotitolo">Inventario</h2>
        <p className="mt-1 text-tenue">
          Scrivi quanto c&apos;è davvero: la differenza dalla giacenza calcolata diventa una rettifica.
        </p>
      </div>
      <MaterialeCampi key={key} extra={extra} etichetta="Materiale contato" etichettaQuantita="Quantità contata" />
      <label key={`nota-${key}`} className="block">
        <span className={label}>Nota</span>
        <input name="nota" maxLength={500} placeholder="Es. Inventario di fine mese" className={field} />
      </label>
      <Esito state={state} />
      <button disabled={pending} className={button}>
        {pending ? "Salvataggio…" : "Aggiorna giacenza"}
      </button>
    </form>
  );
}

// Both forms stay closed until needed: the page is first of all the stock list.
export function AzioniMagazzino({ extra, oggi }: { extra: Extra[]; oggi: string }) {
  const [aperto, setAperto] = useState<"arrivo" | "inventario" | null>(null);
  const alterna = (quale: "arrivo" | "inventario") => setAperto(aperto === quale ? null : quale);

  return (
    <div className="mb-6">
      <div className="flex flex-wrap gap-2">
        <button type="button" aria-expanded={aperto === "arrivo"} onClick={() => alterna("arrivo")} className="azione">
          Registra arrivo
        </button>
        <button type="button" aria-expanded={aperto === "inventario"} onClick={() => alterna("inventario")} className="secondario">
          Fai inventario
        </button>
      </div>
      {aperto && (
        <div className="mt-4 max-w-2xl">
          {aperto === "arrivo" ? <ArrivoForm extra={extra} oggi={oggi} /> : <RettificaForm extra={extra} />}
          <button type="button" onClick={() => setAperto(null)} className="mt-2 rounded-lg px-2 py-2 font-semibold text-notte hover:underline">
            Chiudi
          </button>
        </div>
      )}
    </div>
  );
}
