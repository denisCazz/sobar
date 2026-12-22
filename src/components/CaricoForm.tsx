"use client";

import { useActionState } from "react";
import { registraCaricoAction } from "@/lib/actions";
import { Esito, MaterialeCampi, inviaCon, useChiave, type Extra } from "./MaterialeCampi";

export function CaricoForm({ extra, rapidi }: { extra: Extra[]; rapidi: string[] }) {
  const [state, action, pending] = useActionState(registraCaricoAction, null);
  const chiave = useChiave(state);

  return (
    <form onSubmit={inviaCon(action)} className="pannello space-y-5 p-4 sm:p-6">
      <Esito state={state} />
      {/* After a successful load the fields start over, ready for the next one. */}
      <MaterialeCampi key={chiave} extra={extra} rapidi={rapidi} etichetta="Cosa carichi" />
      <button disabled={pending} className="azione w-full py-4 text-xl">
        {pending ? "Registrazione…" : "Registra carico"}
      </button>
    </form>
  );
}
