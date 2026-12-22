"use client";

import { useState, useTransition } from "react";
import type { TipoVoce, Voce } from "@/lib/catalogo";
import { eliminaVoceAction, mostraVoceAction, salvaVoceAction, type VoceState } from "@/lib/elenchi";
import { unitaAttive, type Catalogo } from "@/lib/materiali";
import { Esito, inviaCon } from "./MaterialeCampi";

const NUOVO: Record<TipoVoce, string> = {
  materiale: "Nuovo materiale",
  categoria: "Nuova categoria",
  unita: "Nuova unità",
  fornitore: "Nuovo fornitore",
};
const ESEMPIO: Record<TipoVoce, string> = {
  materiale: "Es. Scarti di patate",
  categoria: "Es. Scarti alimentari",
  unita: "Es. q, balle, litri",
  fornitore: "Es. Az. agricola Rossi",
};

type Nuova = { nome: string; unita?: string };

export function ElenchiPanel({ tipo, voci, catalogo }: { tipo: TipoVoce; voci: Voce[]; catalogo: Catalogo }) {
  // Id being edited, or a new entry (with the name already there when it was typed by hand).
  const [aperta, setAperta] = useState<number | Nuova | null>(null);
  const [avviso, setAvviso] = useState<VoceState>(null);
  const apri = (quale: number | Nuova | null) => {
    setAvviso(null);
    setAperta(quale);
  };
  const fatto = (stato: VoceState) => {
    setAvviso(stato);
    setAperta(null);
  };
  const scheda = (voce?: Voce, nuova?: Nuova) => (
    <VoceForm key={voce?.id ?? nuova?.nome ?? "nuova"} tipo={tipo} voce={voce} nuova={nuova} catalogo={catalogo} fatto={fatto} chiudi={() => apri(null)} />
  );

  const riga = (voce: Voce) =>
    aperta === voce.id ? (
      <li key={voce.id}>{scheda(voce)}</li>
    ) : (
      <li key={voce.id} className="flex items-center gap-3 px-4 py-2.5">
        {voce.colore && <span aria-hidden className="h-5 w-5 shrink-0 rounded" style={{ background: voce.colore }} />}
        <span className={`min-w-0 flex-1 font-semibold leading-snug [overflow-wrap:anywhere] ${voce.attivo ? "" : "text-tenue"}`}>
          {voce.nome}
          {!voce.attivo && <span className="ml-2 rounded bg-fondo px-2 py-0.5 text-xs font-medium">Nascosto</span>}
          {tipo === "categoria" && <span className="block text-sm font-normal text-tenue">{voce.usi === 1 ? "1 materiale" : `${voce.usi} materiali`}</span>}
        </span>
        {voce.unita && <span className="shrink-0 text-tenue">{voce.unita}</span>}
        <button type="button" onClick={() => apri(voce.id)} aria-label={`Modifica ${voce.nome}`} className="secondario min-h-11 text-sm">
          Modifica
        </button>
      </li>
    );

  return (
    <div className="space-y-4">
      <Esito state={avviso} />
      {aperta !== null && typeof aperta === "object" ? (
        <div className="pannello">{scheda(undefined, aperta)}</div>
      ) : (
        <button type="button" onClick={() => apri({ nome: "" })} className="azione">
          {NUOVO[tipo]}
        </button>
      )}

      {tipo === "materiale" && catalogo.aMano.length > 0 && (
        <section>
          <h2 className="sottotitolo mb-2">Scritti a mano, non ancora in elenco</h2>
          <ul className="pannello divide-y divide-linea">
            {catalogo.aMano.map((item) => (
              <li key={item.materiale} className="flex items-center gap-3 px-4 py-2.5">
                <span className="min-w-0 flex-1 font-semibold [overflow-wrap:anywhere]">{item.materiale}</span>
                <span className="text-tenue">{item.unita}</span>
                <button
                  type="button"
                  aria-label={`Metti in elenco ${item.materiale}`}
                  onClick={() => {
                    apri({ nome: item.materiale, unita: item.unita });
                    scrollTo({ top: 0 });
                  }}
                  className="secondario min-h-11 text-sm"
                >
                  Metti in elenco
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tipo === "materiale" ? (
        catalogo.categorie.map(({ nome, colore }) => {
          const mie = voci.filter((voce) => voce.categoria === nome);
          return mie.length ? (
            <section key={nome}>
              <h2 className="sottotitolo mb-2 flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 rounded-sm" style={{ background: colore }} /> {nome}
              </h2>
              <ul className="pannello divide-y divide-linea">{mie.map(riga)}</ul>
            </section>
          ) : null;
        })
      ) : voci.length ? (
        <ul className="pannello divide-y divide-linea">{voci.map(riga)}</ul>
      ) : (
        <p className="pannello p-5 text-tenue">Ancora nessuno. Aggiungilo qui, oppure scrivilo quando registri un arrivo.</p>
      )}
    </div>
  );
}

function VoceForm({
  tipo,
  voce,
  nuova,
  catalogo,
  fatto,
  chiudi,
}: {
  tipo: TipoVoce;
  voce?: Voce;
  nuova?: Nuova;
  catalogo: Catalogo;
  fatto: (stato: VoceState) => void;
  chiudi: () => void;
}) {
  const [occupato, avvia] = useTransition();
  const [errore, setErrore] = useState<VoceState>(null);
  const [nome, setNome] = useState(voce?.nome ?? nuova?.nome ?? "");
  // The page shows the result: after a change this row may be gone or moved.
  const esegui = (azione: typeof salvaVoceAction) => (dati: FormData) =>
    avvia(async () => {
      const stato = await azione(null, dati);
      if (stato?.ok) fatto(stato);
      else setErrore(stato);
    });
  const con = (campi: Record<string, string>) => {
    const dati = new FormData();
    for (const [chiave, valore] of Object.entries(campi)) dati.set(chiave, valore);
    return dati;
  };
  const unita = [...new Set([...unitaAttive(catalogo), ...(voce?.unita ? [voce.unita] : [])])];

  return (
    <form onSubmit={inviaCon(esegui(salvaVoceAction))} className="grid gap-3 p-4 sm:grid-cols-2 sm:p-6">
      <h2 className="sottotitolo sm:col-span-2">{voce ? `Modifica ${voce.nome}` : NUOVO[tipo]}</h2>
      <input type="hidden" name="tipo" value={tipo} />
      {voce && <input type="hidden" name="id" value={voce.id} />}
      <label className="sm:col-span-2">
        <span className="etichetta">Nome</span>
        <input name="nome" required autoFocus autoComplete="off" value={nome} onChange={(event) => setNome(event.target.value)} maxLength={tipo === "unita" ? 12 : 120} placeholder={ESEMPIO[tipo]} className="campo" />
        {voce && nome.trim() !== voce.nome && tipo !== "categoria" && (
          <span className="mt-1 block text-sm text-tenue">Il nuovo nome vale anche per tutto quello già registrato.</span>
        )}
      </label>
      {tipo === "materiale" && (
        <>
          <label>
            <span className="etichetta">Categoria</span>
            <select name="categoria" required defaultValue={voce?.categoria ?? ""} className="campo">
              <option value="">Scegli…</option>
              {catalogo.categorie.map((item) => (
                <option key={item.nome} value={item.nome}>{item.nome}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="etichetta">Unità proposta</span>
            <select name="unita" required defaultValue={voce?.unita ?? nuova?.unita ?? unita[0]} className="campo">
              {unita.map((item) => (
                <option key={item} value={item}>{item}</option>
              ))}
            </select>
          </label>
        </>
      )}
      {errore && (
        <div className="sm:col-span-2">
          <Esito state={errore} />
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
        <button disabled={occupato} className="azione">{occupato ? "Salvo…" : voce ? "Salva" : "Aggiungi"}</button>
        <button type="button" onClick={chiudi} className="secondario min-h-12">Annulla</button>
        {voce && tipo !== "categoria" && (voce.usi > 0 || !voce.attivo) && (
          <button type="button" disabled={occupato} onClick={() => esegui(mostraVoceAction)(con({ id: String(voce.id), attivo: voce.attivo ? "0" : "1" }))} className="secondario min-h-12 sm:ml-auto">
            {voce.attivo ? "Nascondi" : "Mostra di nuovo"}
          </button>
        )}
        {voce && voce.usi === 0 && (
          <button
            type="button"
            disabled={occupato}
            onClick={() => {
              if (window.confirm(`Eliminare ${voce.nome}?`)) esegui(eliminaVoceAction)(con({ id: String(voce.id) }));
            }}
            className="elimina min-h-12 px-3 sm:ml-auto"
          >
            Elimina
          </button>
        )}
      </div>
      {voce && voce.usi > 0 && (
        <p className="text-sm text-tenue sm:col-span-2">
          {tipo === "categoria" ? "Per eliminarla, sposta prima i suoi materiali in un'altra categoria." : "È già usato nei dati: si può nascondere dagli elenchi, non eliminare."}
        </p>
      )}
    </form>
  );
}
