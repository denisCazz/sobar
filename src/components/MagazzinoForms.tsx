"use client";

import { useActionState } from "react";
import { registraArrivoAction, rettificaAction } from "@/lib/actions";
import { Esito, MaterialeCampi, field, label, type Extra } from "./MaterialeCampi";

const box = "space-y-4 rounded-2xl border border-[#e4dccb] bg-[#fffdf8] p-5";
const button =
  "w-full rounded-xl bg-[#134828] px-4 py-3 text-base font-semibold text-white hover:bg-[#1d6b3a] disabled:opacity-60";

export function ArrivoForm({ extra, oggi }: { extra: Extra[]; oggi: string }) {
  const [state, action, pending] = useActionState(registraArrivoAction, null);
  const key = state?.ok ? state.at : "arrivo";

  return (
    <form action={action} className={box}>
      <div>
        <h2 className="text-lg font-semibold">Registra un arrivo</h2>
        <p className="text-sm text-[#5c564c]">Materiale entrato in magazzino: aumenta la giacenza.</p>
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
  const key = state?.ok ? state.at : "rettifica";

  return (
    <form action={action} className={box}>
      <div>
        <h2 className="text-lg font-semibold">Inventario</h2>
        <p className="text-sm text-[#5c564c]">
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
