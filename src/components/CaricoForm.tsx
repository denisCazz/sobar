"use client";

import { useActionState } from "react";
import { registraCaricoAction } from "@/lib/actions";
import { Esito, MaterialeCampi, type Extra } from "./MaterialeCampi";

export function CaricoForm({ extra }: { extra: Extra[] }) {
  const [state, action, pending] = useActionState(registraCaricoAction, null);

  return (
    <form action={action} className="space-y-5 rounded-2xl border border-[#e4dccb] bg-[#fffdf8] p-5">
      {/* After a successful load the fields start over, ready for the next one. */}
      <MaterialeCampi key={state?.ok ? state.at : "campi"} extra={extra} />
      <Esito state={state} />
      <button
        disabled={pending}
        className="w-full rounded-xl bg-[#1d6b3a] px-4 py-4 text-lg font-semibold text-white hover:bg-[#134828] disabled:opacity-60"
      >
        {pending ? "Registrazione…" : "Registra carico"}
      </button>
    </form>
  );
}
