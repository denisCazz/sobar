"use client";

import { useActionState } from "react";
import { loginAction } from "@/lib/actions";

const input =
  "mt-1 w-full rounded-xl border border-[#e4dccb] bg-white px-3 py-3 text-base outline-none ring-[#1d6b3a] focus:ring-2";

export default function LoginPage() {
  const [state, action, pending] = useActionState(loginAction, null);

  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-10">
      <form
        action={action}
        className="w-full max-w-md rounded-3xl border border-[#e4dccb] bg-[#fffdf8] p-8 shadow-[0_20px_60px_-30px_rgba(28,25,21,0.45)]"
      >
        <div className="flex items-center gap-4">
          <img src="/logo-franchina.png" alt="Franchina" className="h-16 w-16 rounded-2xl bg-white object-contain" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#1d6b3a]">Sobar Energia</p>
            <h1 className="text-2xl font-semibold tracking-tight">Carichi biogas</h1>
          </div>
        </div>
        <p className="mt-5 text-sm leading-6 text-[#5c564c]">
          Registro di cosa entra nell&apos;impianto. Accesso riservato.
        </p>
        {state?.error && (
          <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.error}
          </p>
        )}
        <label className="mt-6 block text-sm font-medium">
          Utente
          <input
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            required
            placeholder="operatore oppure admin"
            className={input}
          />
        </label>
        <label className="mt-4 block text-sm font-medium">
          Password
          <input name="password" type="password" autoComplete="current-password" required className={input} />
        </label>
        <button
          disabled={pending}
          className="mt-6 w-full rounded-xl bg-[#1d6b3a] px-4 py-3 text-base font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Accesso…" : "Entra"}
        </button>
      </form>
    </main>
  );
}
