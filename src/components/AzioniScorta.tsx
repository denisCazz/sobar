"use client";

import Link from "next/link";
import { useState } from "react";
import { scortaMinimaAction } from "@/lib/actions";
import { formatQuantita } from "@/lib/format";

// On phones two equal buttons, and the minimum stock opens on demand; on large screens all in line.
export function AzioniScorta({ materiale, unita, minimo }: { materiale: string; unita: string; minimo: number | null }) {
  const [aperta, setAperta] = useState(false);
  return (
    <div className="grid grid-cols-2 gap-2 text-sm md:flex md:items-center md:gap-4">
      <Link
        href={`/magazzino?${new URLSearchParams({ correggi: materiale, unita })}`}
        aria-label={`Correggi la giacenza di ${materiale}`}
        className="secondario grid min-h-11 place-items-center text-center md:order-last"
      >
        Correggi
      </Link>
      <button type="button" aria-expanded={aperta} onClick={() => setAperta(!aperta)} className="secondario min-h-11 !px-2 leading-tight md:hidden">
        Scorta minima{minimo !== null && ` ${formatQuantita(minimo)} ${unita}`}
      </button>
      <form
        action={async (formData) => {
          await scortaMinimaAction(formData);
          setAperta(false);
        }}
        className={`col-span-2 items-center gap-2 ${aperta ? "flex" : "hidden"} md:flex`}
      >
        <input type="hidden" name="materiale" value={materiale} />
        <input type="hidden" name="unita" value={unita} />
        <label className="flex min-w-0 flex-1 items-center gap-2 text-tenue">
          <span className="hidden md:inline">Scorta minima</span>
          <span className="shrink-0 md:hidden">Avvisami sotto</span>
          <input
            key={minimo}
            name="minimo"
            inputMode="decimal"
            autoComplete="off"
            defaultValue={minimo === null ? "" : String(minimo).replace(".", ",")}
            aria-label={`Scorta minima di ${materiale} in ${unita}`}
            className="campo !mt-0 !px-2 !py-1.5 text-right tabular-nums text-inchiostro md:!w-20"
          />
          <span className="md:hidden">{unita}</span>
        </label>
        <button className="min-h-11 shrink-0 rounded-lg bg-notte px-4 font-semibold text-white md:bg-transparent md:px-2 md:text-notte md:hover:bg-fondo">Salva</button>
      </form>
    </div>
  );
}
