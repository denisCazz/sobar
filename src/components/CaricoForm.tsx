"use client";

import { Check, CloudOff, List } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import type { Quantita } from "@/lib/carichi";
import { formatGiorno, formatQuantita, isoDay } from "@/lib/format";
import { leggiRiga, numero } from "@/lib/input";
import { COLORE_GRUPPO, GRUPPI, MATERIALI, UNITA, gruppoDi, isUnita, normalizza, type Unita } from "@/lib/materiali";
import type { Extra } from "./MaterialeCampi";
import { cambiaCoda, invia, leggiCoda, nuovaChiave, type InAttesa } from "./coda";

type Avviso = { tipo: "ok" | "attesa" | "errore"; testo: string };

export function CaricoForm({
  utente,
  extra,
  rapidi,
  quantita: ultime,
}: {
  utente: number;
  extra: Extra[];
  rapidi: string[];
  /** Last quantities of each material. */
  quantita: Record<string, Quantita[]>;
}) {
  const router = useRouter();
  const [materiale, setMateriale] = useState("");
  const [quantita, setQuantita] = useState("");
  const [unita, setUnita] = useState<Unita>("t");
  const [quando, setQuando] = useState<{ giorno: string; ora: string } | null>(null);
  const [avviso, setAvviso] = useState<Avviso | null>(null);
  const [invio, setInvio] = useState(false);
  const [coda, setCoda] = useState<InAttesa[]>([]);
  const foglio = useRef<HTMLDialogElement>(null);
  const cima = useRef<HTMLDivElement>(null);
  const occupato = useRef(false);

  const aggiornaCoda = useCallback(() => setCoda(leggiCoda().filter((riga) => riga.utente === utente)), [utente]);

  const svuotaCoda = useCallback(async () => {
    if (occupato.current) return;
    occupato.current = true;
    let inviati = 0;
    for (const riga of leggiCoda()) {
      if (riga.utente !== utente || riga.errore) continue;
      const risposta = await invia(riga);
      if (risposta.esito === "ok") {
        cambiaCoda((righe) => righe.filter((altra) => altra.chiave !== riga.chiave));
        inviati++;
      } else if (risposta.esito === "rifiutato") {
        cambiaCoda((righe) => righe.map((altra) => (altra.chiave === riga.chiave ? { ...altra, errore: risposta.errore } : altra)));
      } else {
        break;
      }
    }
    occupato.current = false;
    aggiornaCoda();
    if (inviati) {
      setAvviso({ tipo: "ok", testo: inviati === 1 ? "Inviato il carico che era in attesa." : `Inviati i ${inviati} carichi che erano in attesa.` });
      router.refresh();
    }
  }, [aggiornaCoda, router, utente]);

  // Sends what is waiting: on opening, when the connection or the page comes back, every 30 seconds.
  useEffect(() => {
    aggiornaCoda();
    svuotaCoda();
    const riprova = () => {
      if (document.visibilityState === "visible" && leggiCoda().length) svuotaCoda();
    };
    const timer = setInterval(riprova, 30_000);
    addEventListener("online", riprova);
    document.addEventListener("visibilitychange", riprova);
    return () => {
      clearInterval(timer);
      removeEventListener("online", riprova);
      document.removeEventListener("visibilitychange", riprova);
    };
  }, [aggiornaCoda, svuotaCoda]);

  function scegli(nome: string) {
    setMateriale(nome);
    setAvviso(null);
    const solita = ultime[nome]?.[0]?.unita ?? MATERIALI.find((item) => item.nome === nome)?.unita ?? extra.find((item) => item.materiale === nome)?.unita;
    if (solita && isUnita(solita)) setUnita(solita);
    foglio.current?.close();
  }

  function mostra(nuovo: Avviso) {
    setAvviso(nuovo);
    setTimeout(() => cima.current?.scrollIntoView({ block: "nearest" }), 0);
  }

  async function registra(event: FormEvent) {
    event.preventDefault();
    if (invio) return;
    const campi = new FormData();
    campi.set("materiale", materiale);
    campi.set("quantita", quantita);
    campi.set("unita", unita);
    const riga = leggiRiga(campi);
    if ("errore" in riga) return mostra({ tipo: "errore", testo: riga.errore });
    if (quando && (!quando.giorno || !quando.ora)) return mostra({ tipo: "errore", testo: "Indica giorno e ora, oppure scegli Adesso." });

    const carico: InAttesa = {
      chiave: nuovaChiave(),
      utente,
      materiale,
      quantita,
      unita,
      quando: quando ? `${quando.giorno}T${quando.ora}` : null,
      premuto: Date.now(),
    };
    const cosa = `${formatQuantita(riga.quantita)} ${unita} di ${riga.materiale}`;
    setInvio(true);
    const risposta = await invia(carico);
    setInvio(false);
    if (risposta.esito === "rifiutato") return mostra({ tipo: "errore", testo: risposta.errore });
    if (risposta.esito === "ok") {
      mostra({ tipo: "ok", testo: `Registrato: ${cosa}.` });
      router.refresh();
    } else if (!cambiaCoda((righe) => [...righe, carico])) {
      return mostra({ tipo: "errore", testo: "Non inviato: manca la linea. Riprova tra poco." });
    } else {
      aggiornaCoda();
      mostra(
        risposta.esito === "fuori"
          ? { tipo: "attesa", testo: `Salvato sul telefono: ${cosa}. Esci e rientra per inviarlo.` }
          : { tipo: "attesa", testo: `Salvato sul telefono: ${cosa}. Parte da solo quando torna la linea.` }
      );
    }
    setMateriale("");
    setQuantita("");
    setQuando(null);
  }

  const pulsanti = materiale && !rapidi.includes(materiale) ? [materiale, ...rapidi.slice(0, 5)] : rapidi;
  const valore = numero(quantita);
  const pronto = Boolean(materiale && valore && valore > 0);

  return (
    <div ref={cima} className="scroll-mt-32">
      {avviso && (
        <p
          role="status"
          className={`mb-3 flex items-center gap-3 rounded-xl px-4 py-3.5 text-lg font-semibold leading-snug ${
            { ok: "bg-campo text-white", attesa: "bg-[#fff0b3] text-[#4a3800]", errore: "bg-[#fdecea] text-allarme" }[avviso.tipo]
          }`}
        >
          {avviso.tipo === "ok" && <Check aria-hidden className="h-7 w-7 shrink-0" strokeWidth={3} />}
          {avviso.tipo === "attesa" && <CloudOff aria-hidden className="h-6 w-6 shrink-0" />}
          {avviso.testo}
        </p>
      )}

      {coda.length > 0 && (
        <section className="mb-3 rounded-xl bg-[#fff0b3] px-4 py-3 text-[#4a3800]">
          <h2 className="font-bold">Da inviare, salvati su questo telefono</h2>
          <ul>
            {coda.map((riga) => (
              <li key={riga.chiave} className="flex items-center justify-between gap-3">
                <span>
                  {riga.quantita} {riga.unita} di {riga.materiale}
                  {riga.errore && <strong className="block text-allarme">{riga.errore}</strong>}
                </span>
                <button
                  type="button"
                  className="min-h-11 shrink-0 px-2 font-semibold underline"
                  onClick={() => {
                    if (!window.confirm(`Eliminare ${riga.quantita} ${riga.unita} di ${riga.materiale}?`)) return;
                    cambiaCoda((righe) => righe.filter((altra) => altra.chiave !== riga.chiave));
                    aggiornaCoda();
                  }}
                >
                  Elimina
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={registra} noValidate className="pannello space-y-5 p-4 sm:p-6">
        <fieldset>
          <legend className="sottotitolo mb-2">Cosa</legend>
          <div className="grid grid-cols-2 gap-2">
            {pulsanti.map((nome) => (
              <button
                key={nome}
                type="button"
                aria-pressed={materiale === nome}
                onClick={() => scegli(nome)}
                style={{ borderLeftColor: COLORE_GRUPPO[gruppoDi(nome)] }}
                className={`min-h-14 rounded-lg border-l-[6px] px-3 py-1.5 text-left font-semibold leading-tight [overflow-wrap:anywhere] ${
                  materiale === nome ? "bg-notte text-white" : "bg-fondo"
                }`}
              >
                {nome}
              </button>
            ))}
          </div>
          <button type="button" onClick={() => foglio.current?.showModal()} className="secondario mt-2 flex min-h-12 w-full items-center justify-center gap-2">
            <List aria-hidden className="h-5 w-5" /> Altro materiale
          </button>
        </fieldset>

        <div>
          <label htmlFor="quantita" className="sottotitolo">Quanto</label>
          <div className="mt-2 flex gap-2">
            <input
              id="quantita"
              name="quantita"
              inputMode="decimal"
              autoComplete="off"
              enterKeyHint="done"
              placeholder="0"
              value={quantita}
              onChange={(event) => setQuantita(event.target.value.replace(/[^\d.,]/g, ""))}
              className="campo cifra !mt-0 !h-14 min-w-0 flex-1 !text-3xl"
            />
            <div role="radiogroup" aria-label="Unità di misura" className="flex h-14 shrink-0 gap-1 rounded-lg bg-fondo p-1">
              {UNITA.map((item) => (
                <label
                  key={item}
                  className={`grid min-w-12 cursor-pointer place-items-center rounded-md px-2 text-lg font-semibold has-focus-visible:outline-3 has-focus-visible:outline-notte ${unita === item ? "bg-notte text-white" : ""}`}
                >
                  <input type="radio" name="unita" value={item} checked={unita === item} onChange={() => setUnita(item)} className="sr-only" />
                  {item}
                </label>
              ))}
            </div>
          </div>
          {ultime[materiale] && (
            <div role="group" aria-label="Ultime quantità" className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-sm text-tenue">Ultime:</span>
              {ultime[materiale].map((voce) => (
                <button
                  key={`${voce.quantita}${voce.unita}`}
                  type="button"
                  onClick={() => {
                    setQuantita(String(voce.quantita).replace(".", ","));
                    if (isUnita(voce.unita)) setUnita(voce.unita);
                  }}
                  className="cifra min-h-11 rounded-lg bg-fondo px-3"
                >
                  {formatQuantita(voce.quantita)} {voce.unita}
                </button>
              ))}
            </div>
          )}
        </div>

        <fieldset>
          <legend className="sottotitolo mb-2">Quando</legend>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-fondo p-1">
            {[
              { nome: "Adesso", attivo: !quando, premi: () => setQuando(null) },
              { nome: "Altro orario", attivo: Boolean(quando), premi: () => setQuando(quando ?? { giorno: isoDay(new Date()), ora: "" }) },
            ].map(({ nome, attivo, premi }) => (
              <button key={nome} type="button" aria-pressed={attivo} onClick={premi} className={`min-h-12 rounded-md font-semibold ${attivo ? "bg-notte text-white" : ""}`}>
                {nome}
              </button>
            ))}
          </div>
          {quando && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <label>
                <span className="etichetta">Giorno</span>
                <input type="date" max={isoDay(new Date())} value={quando.giorno} onChange={(event) => setQuando({ ...quando, giorno: event.target.value })} className="campo" />
              </label>
              <label>
                <span className="etichetta">Ora</span>
                <input type="time" value={quando.ora} onChange={(event) => setQuando({ ...quando, ora: event.target.value })} className="campo" />
              </label>
            </div>
          )}
        </fieldset>

        {/* The button says what is about to be saved, to catch a wrong tap or a misplaced comma. */}
        <button disabled={invio} className="azione min-h-16 w-full text-xl leading-tight">
          {invio ? "Registro…" : pronto ? `Registra ${formatQuantita(valore!)} ${unita} di ${materiale}` : "Registra carico"}
          {pronto && !invio && quando?.giorno && quando.ora && (
            <span className="block text-base font-semibold">
              {quando.giorno === isoDay(new Date()) ? "oggi" : formatGiorno(quando.giorno)} alle {quando.ora}
            </span>
          )}
        </button>
      </form>

      <Elenco foglio={foglio} extra={extra} scegli={scegli} />
    </div>
  );
}

// The full list of materials, with large rows; at the end a field for what is missing.
function Elenco({ foglio, extra, scegli }: { foglio: React.RefObject<HTMLDialogElement | null>; extra: Extra[]; scegli: (nome: string) => void }) {
  const [altro, setAltro] = useState("");
  const gruppi = [
    ...GRUPPI.map((gruppo) => ({ gruppo, nomi: MATERIALI.filter((item) => item.gruppo === gruppo).map((item) => item.nome) })),
    { gruppo: "Scritti a mano in passato", nomi: extra.map((item) => item.materiale) },
  ];
  return (
    <dialog ref={foglio} aria-labelledby="titolo-elenco" className="foglio" onClick={(event) => event.target === event.currentTarget && event.currentTarget.close()}>
      <div className="sticky top-0 flex items-center justify-between border-b border-linea bg-white py-2 pl-4 pr-2">
        <h2 id="titolo-elenco" className="sottotitolo">Scegli il materiale</h2>
        <button type="button" onClick={() => foglio.current?.close()} className="min-h-12 px-3 font-semibold text-notte">Chiudi</button>
      </div>
      <div className="px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
        <form
          className="border-b border-linea py-4"
          onSubmit={(event) => {
            event.preventDefault();
            const nome = normalizza(altro);
            if (!nome) return;
            scegli(MATERIALI.find((item) => item.nome.toLowerCase() === nome.toLowerCase())?.nome ?? nome);
            setAltro("");
          }}
        >
          <label>
            <span className="etichetta">Non è in elenco? Scrivilo</span>
            <span className="mt-1.5 flex gap-2">
              <input value={altro} onChange={(event) => setAltro(event.target.value)} maxLength={120} placeholder="Es. Scarti di patate" className="campo !mt-0 min-w-0 flex-1" />
              <button className="secondario">Usa</button>
            </span>
          </label>
        </form>
        {gruppi.map(({ gruppo, nomi }) =>
          nomi.length ? (
            <section key={gruppo} className="mt-4">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-tenue">
                <span aria-hidden className="h-3 w-3 rounded-sm" style={{ background: COLORE_GRUPPO[gruppo] ?? COLORE_GRUPPO["Fuori elenco"] }} />
                {gruppo}
              </h3>
              <ul className="divide-y divide-linea">
                {nomi.map((nome) => (
                  <li key={nome}>
                    <button type="button" onClick={() => scegli(nome)} className="min-h-13 w-full py-2 text-left text-lg font-semibold">{nome}</button>
                  </li>
                ))}
              </ul>
            </section>
          ) : null
        )}
      </div>
    </dialog>
  );
}
