"use client";

import { useActionState } from "react";
import { loginAction } from "@/lib/actions";

type Stato = { error?: string; codice?: boolean; dati: FormData } | null;

// The phone code comes after the password: the first form stays here in memory and goes back with it.
async function entra(prima: Stato, modulo: FormData): Promise<Stato> {
  if (prima?.codice) modulo.forEach((valore, nome) => prima.dati.set(nome, valore));
  const dati = prima?.codice ? prima.dati : modulo;
  return { ...(await loginAction(dati)), dati };
}

export default function LoginPage() {
  const [state, action, pending] = useActionState(entra, null);

  return (
    <main className="grid min-h-screen grid-rows-[minmax(230px,38vh)_1fr] bg-white lg:grid-cols-[1.25fr_1fr] lg:grid-rows-1">
      <div className="relative overflow-hidden bg-notte text-white">
        <div className="relative z-10 p-6 lg:p-12">
          <p className="text-4xl font-extrabold leading-none [font-stretch:120%] lg:text-6xl">Sobar Energia</p>
          <p className="mt-3 max-w-xs text-lg text-[#d5def2]">Il registro di quello che entra nell&apos;impianto biogas.</p>
        </div>
        <Colline />
      </div>

      <div className="flex justify-center px-6 py-8 lg:items-center">
        <form action={action} className="w-full max-w-sm">
          <h1 className="titolo">Entra</h1>
          {state?.error && (
            <p role="alert" className="mt-4 rounded-lg bg-[#fdecea] px-3 py-2.5 font-medium text-allarme">
              {state.error}
            </p>
          )}
          {state?.codice ? (
            <label className="mt-6 block">
              <span className="etichetta">Codice a 6 cifre dal telefono</span>
              <input
                name="codice"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={7}
                autoFocus
                required
                className="campo py-3"
              />
            </label>
          ) : (
            <>
              <label className="mt-6 block">
                <span className="etichetta">Nome utente</span>
                <input name="username" autoComplete="username" autoCapitalize="none" required className="campo py-3" />
              </label>
              <label className="mt-4 block">
                <span className="etichetta">Password</span>
                <input name="password" type="password" autoComplete="current-password" required className="campo py-3" />
              </label>
            </>
          )}
          <button disabled={pending} className="azione mt-6 w-full py-3.5 text-lg">
            {pending ? "Accesso…" : "Entra"}
          </button>
        </form>
      </div>
    </main>
  );
}

// The sun and the fields of the Franchina logo.
function Colline() {
  return (
    <svg viewBox="0 0 800 420" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] w-full lg:h-[66%]">
      <circle className="sorge" cx="470" cy="210" r="130" fill="#ffd91f" />
      <path d="M0 250C140 170 330 170 520 290L800 420H0Z" fill="#c3d92e" />
      <path d="M0 295C150 225 320 232 480 330L620 420H0Z" fill="#22a745" />
      <path d="M0 345C130 295 260 305 380 372L450 420H0Z" fill="#0b7a4b" />
      <path d="M190 420C380 250 600 190 800 215V420Z" fill="#c3d92e" />
      <path d="M270 420C450 295 620 250 800 262V420Z" fill="#22a745" />
      <path d="M430 420C560 340 680 312 800 318V420Z" fill="#0b7a4b" />
    </svg>
  );
}
