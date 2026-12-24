"use client";

import { useActionState, useEffect, useState } from "react";
import { eliminaPersonaAction, salvaPersonaAction, scollegaPersonaAction, type Persona } from "@/lib/persone";
import type { Ruolo } from "@/lib/auth";

const RUOLI: { value: Ruolo; label: string; descrizione: string }[] = [
  { value: "operatore", label: "Operatore", descrizione: "Carico: registra e vede i suoi del giorno. Magazzino: vede le giacenze e registra gli arrivi." },
  { value: "admin", label: "Admin", descrizione: "Vede e fa tutto: storico, correzioni, elenchi e persone." },
];

const input = "campo";

export function PersonePanel({ persone, mioId }: { persone: Persona[]; mioId: number }) {
  // null = closed, 0 = new person, otherwise the id being edited.
  const [aperta, setAperta] = useState<number | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);

  const fatto = (messaggio: string) => {
    setAvviso(messaggio);
    setAperta(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="font-semibold text-campo empty:hidden sm:empty:block">{avviso}</p>
        <button
          type="button"
          onClick={() => {
            setAvviso(null);
            setAperta(aperta === 0 ? null : 0);
          }}
          className="azione"
        >
          Nuova persona
        </button>
      </div>

      {aperta === 0 && <PersonaForm onDone={fatto} onCancel={() => setAperta(null)} />}

      <ul className="pannello divide-y divide-linea">
        {persone.map((persona) =>
          aperta === persona.id ? (
            <li key={persona.id}>
              <PersonaForm persona={persona} onDone={fatto} onCancel={() => setAperta(null)} />
            </li>
          ) : (
            <li key={persona.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
              <div className="min-w-0">
                <p className="font-semibold">
                  {persona.nome}
                  <span className={`ml-2 rounded px-2 py-0.5 text-xs font-medium ${persona.ruolo === "admin" ? "bg-notte text-white" : "bg-[#dff3e6] text-[#0b4a26]"}`}>
                    {persona.ruolo === "admin" ? "Admin" : "Operatore"}
                  </span>
                  {!persona.attivo && <span className="ml-2 rounded bg-[#fdecea] px-2 py-0.5 text-xs font-medium text-allarme">Sospeso</span>}
                </p>
                <p className="break-all text-sm text-tenue">{persona.username}</p>
              </div>
              {persona.username === "admin" ? (
                <span className="text-xs text-tenue">Amministratore principale</span>
              ) : persona.collegata ? (
                <form
                  action={scollegaPersonaAction}
                  onSubmit={(event) => {
                    if (!window.confirm(`Scollegare ${persona.nome} da Accessi? Si gestirà di nuovo da qui, con la password di questa app.`)) event.preventDefault();
                  }}
                  className="flex items-center gap-3"
                >
                  <input type="hidden" name="id" value={persona.id} />
                  <span className="text-xs text-tenue">Si gestisce da Accessi</span>
                  <button className="secondario">Scollega</button>
                </form>
              ) : (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAvviso(null);
                      setAperta(persona.id);
                    }}
                    className="secondario"
                  >
                    Modifica
                  </button>
                  {persona.id !== mioId && !persona.fisso && (
                    <form
                      action={eliminaPersonaAction}
                      onSubmit={(event) => {
                        if (!window.confirm(`Eliminare l'accesso di ${persona.nome}?`)) event.preventDefault();
                      }}
                    >
                      <input type="hidden" name="id" value={persona.id} />
                      <button aria-label={`Elimina ${persona.nome}`} className="elimina">
                        Elimina
                      </button>
                    </form>
                  )}
                </div>
              )}
            </li>
          )
        )}
      </ul>
    </div>
  );
}

function PersonaForm({ persona, onDone, onCancel }: { persona?: Persona; onDone: (messaggio: string) => void; onCancel: () => void }) {
  const [state, action, pending] = useActionState(salvaPersonaAction, null);
  // Controlled fields: React resets uncontrolled ones after every submit, even a rejected one.
  const [nome, setNome] = useState(persona?.nome ?? "");
  const [username, setUsername] = useState(persona?.username ?? "");
  const [password, setPassword] = useState("");
  const [ruolo, setRuolo] = useState<Ruolo>(persona?.ruolo ?? "operatore");
  const [attivo, setAttivo] = useState(persona?.attivo ?? true);

  useEffect(() => {
    if (state?.ok) onDone(state.messaggio);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <form action={action} className="grid gap-3 pannello p-4 sm:p-6 sm:grid-cols-2">
      {persona && <input type="hidden" name="id" value={persona.id} />}
      <label className="block text-sm">
        <span className="font-medium">Nome e cognome</span>
        <input name="nome" required value={nome} onChange={(event) => setNome(event.target.value)} className={input} />
      </label>
      <label className="block text-sm">
        <span className="font-medium">Nome utente</span>
        <input name="username" required autoComplete="off" autoCapitalize="none" readOnly={Boolean(persona)} value={username} onChange={(event) => setUsername(event.target.value)} className={`${input} read-only:bg-fondo`} />
      </label>
      <label className="block text-sm">
        <span className="font-medium">{persona ? "Nuova password (vuota = resta quella attuale)" : "Password (almeno 8 caratteri)"}</span>
        <input name="password" type="text" autoComplete="off" required={!persona} minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className={input} />
      </label>
      <label className="block text-sm">
        <span className="font-medium">Ruolo</span>
        <select name="ruolo" disabled={persona?.fisso} value={ruolo} onChange={(event) => setRuolo(event.target.value as Ruolo)} className={input}>
          {RUOLI.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-tenue">{RUOLI.find((item) => item.value === ruolo)?.descrizione}</span>
      </label>
      <label className="inline-flex items-center gap-2 text-sm sm:col-span-2">
        <input type="checkbox" name="attivo" value="1" checked={attivo} onChange={(event) => setAttivo(event.target.checked)} className="h-4 w-4 accent-notte" />
        <span>Accesso attivo</span>
      </label>
      {state && !state.ok && <p role="alert" className="rounded-lg bg-[#fdecea] px-3 py-2.5 font-medium text-allarme sm:col-span-2">{state.messaggio}</p>}
      <div className="flex gap-2 sm:col-span-2">
        <button disabled={pending} className="azione">
          {pending ? "Salvo…" : "Salva"}
        </button>
        <button type="button" onClick={onCancel} className="secondario">Annulla</button>
      </div>
    </form>
  );
}
