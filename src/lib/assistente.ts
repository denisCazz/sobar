// What the shared assistant (repo assistente-gestionale) can do on loads and stock. The chat, the
// voice messages and the Conferma button live there; data, checks and rules stay here.
import crypto from "crypto";
import { andamento, countCarichi, listCarichi, opzioniFiltri, registraCarico, totaliPerMateriale, type Filtri } from "./carichi";
import { getCatalogo, listFornitori } from "./catalogo";
import { formatGiorno, formatQuantita, isoDay } from "./format";
import { leggiRiga, type Riga } from "./input";
import { listGiacenze, listMovimenti, registraArrivo, stato, totaliMovimenti, type FiltriMovimenti } from "./magazzino";
import { GIORNI_INDIETRO, categoriaDi, normalizza, unitaAttive, unitaDi, type Catalogo } from "./materiali";

/** Message for the person, shown as it is, unlike unexpected errors. */
export class Avviso extends Error {}

type Schema = Record<string, unknown>;
type Dati = Record<string, unknown>;
type Autore = { id: number; nome: string };
type Strumento = {
  nome: string;
  stato: string;
  descrizione: string;
  schema: Schema;
  conferma?: (d: Dati) => Promise<string>;
  esegui: (d: Dati, chi: Autore) => Promise<{ risultato: unknown; modificati?: string[] }>;
};

const no = (message: string): never => {
  throw new Avviso(message);
};

/* ---------- input ---------- */

const GIORNO = 86_400_000;
const oggi = () => isoDay(new Date());
const giorniFa = (n: number) => isoDay(new Date(Date.now() - n * GIORNO));
// YYYY-MM-DDTHH:MM in Italian time.
const oraItaliana = (ms: number) => new Date(ms).toLocaleString("sv-SE", { timeZone: "Europe/Rome" }).slice(0, 16).replace(" ", "T");
const num = (n: number) => Math.round(n * 1000) / 1000;
const testo = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const chiave = (v: unknown) =>
  String(v ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const limite = (v: unknown, def: number, max: number) => Math.min(max, Math.max(1, Math.round(Number(v)) || def));

function giorno(d: Dati, k: string) {
  const v = testo(d[k]);
  if (!v) return null;
  const t = Date.parse(`${v}T00:00:00Z`);
  if (!/^20\d\d-\d\d-\d\d$/.test(v) || Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== v) no(`${k}: data non valida, usa AAAA-MM-GG`);
  return v;
}

function periodo(d: Dati) {
  const dal = giorno(d, "dal");
  const al = giorno(d, "al");
  if (dal && al && dal > al) no("Il periodo finisce prima di iniziare");
  return { dal, al };
}

// The name as it is stored: the same words, or the only one that contains them.
function trova(cosa: string, v: unknown, nomi: string[]) {
  const cerca = chiave(v);
  if (!cerca) return null;
  const unici = [...new Set(nomi)];
  const uguali = unici.filter((nome) => chiave(nome) === cerca);
  const simili = uguali.length ? uguali : unici.filter((nome) => cerca.split(" ").every((parola) => chiave(nome).includes(parola)));
  if (simili.length === 1) return simili[0];
  return no(
    simili.length ? `${cosa} "${testo(v)}": può essere ${simili.join(", ")}. Quale?` : `${cosa} "${testo(v)}" non trovato. Ci sono: ${unici.join(", ") || "nessuno"}`
  );
}

const nomiProposti = (catalogo: Catalogo) => [
  ...catalogo.materiali.filter((m) => m.attivo).map((m) => m.nome),
  ...catalogo.aMano.map((m) => m.materiale),
];

async function nomeMateriale(v: unknown) {
  if (!testo(v)) return null;
  const [catalogo, giacenze] = await Promise.all([getCatalogo(), listGiacenze()]);
  return trova("Materiale", v, [...catalogo.materiali.map((m) => m.nome), ...giacenze.map((g) => g.materiale)]);
}

// Same checks as the forms, plus one: a name that is not in the lists must be declared as new,
// otherwise a word misheard in a voice message would become a material.
async function riga(d: Dati): Promise<{ riga: Riga; avvisi: string[] }> {
  const catalogo = await getCatalogo();
  const nuovo = d.nuovo_materiale === true;
  const materiale = nuovo ? normalizza(testo(d.materiale, 121)) : trova("Materiale", d.materiale, nomiProposti(catalogo));
  if (!materiale) return no("Indica il materiale");
  if (typeof d.quantita !== "number" || !Number.isFinite(d.quantita) || d.quantita < 0.001) no("Indica una quantità maggiore di zero");
  const solita = unitaDi(catalogo, materiale);
  const unita = testo(d.unita) || solita || no("Indica l'unità di misura");
  if (!unitaAttive(catalogo).includes(unita) && unita !== solita) no(`Unità non valida, scegli tra ${unitaAttive(catalogo).join(", ")}`);

  const campi = new FormData();
  campi.set("materiale", materiale);
  campi.set("quantita", String(num(d.quantita as number)));
  campi.set("unita", unita);
  const letta = leggiRiga(campi, catalogo);
  if ("errore" in letta) return no(letta.errore);
  return {
    riga: letta,
    avvisi: [
      ...(solita ? [] : ["Attenzione: è un materiale nuovo, fuori elenco."]),
      ...(solita && solita !== unita ? [`Attenzione: di solito si registra in ${solita}, e le giacenze sono separate per unità.`] : []),
    ],
  };
}

const quanto = (q: number, unita: string) => `${formatQuantita(num(q))} ${unita}`;

async function giacenza(r: Riga) {
  return (await listGiacenze()).find((g) => g.materiale === r.materiale && g.unita === r.unita)?.giacenza ?? 0;
}

function momento(d: Dati) {
  const data = giorno(d, "data");
  const ora = testo(d.ora);
  if (ora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(ora)) no("ora: usa HH:MM");
  if (!ora) {
    if (data && data !== oggi()) no("Per un carico di un altro giorno serve anche l'ora, anche indicativa");
    return null;
  }
  const quando = `${data ?? oggi()}T${ora}`;
  if (quando > oraItaliana(Date.now())) no("L'orario è nel futuro: si registrano solo carichi già fatti");
  if (quando <= oraItaliana(Date.now() - GIORNI_INDIETRO * GIORNO)) no(`Si registrano carichi fino a ${GIORNI_INDIETRO} giorni indietro`);
  return quando;
}

async function preparaArrivo(d: Dati) {
  const letta = await riga(d);
  const data = giorno(d, "data") ?? oggi();
  if (data > oggi()) no("La data è nel futuro: si registrano solo arrivi già avvenuti");
  const scritto = testo(d.fornitore);
  // Same supplier with other capitals or accents: keep the name already in the list.
  const fornitore = (scritto && (await listFornitori()).find((nome) => chiave(nome) === chiave(scritto))) || scritto || null;
  return { ...letta, dettagli: { data, fornitore, documento: testo(d.documento, 60) || null, nota: testo(d.nota, 500) || null } };
}

/* ---------- tools ---------- */

const S = (description = ""): Schema => ({ type: "string", ...(description && { description }) });
const N = (description = ""): Schema => ({ type: "number", ...(description && { description }) });
const O = (properties: Schema, required: string[] = []): Schema => ({ type: "object", properties, required });
const MATERIALE = S("Nome, anche parziale");
const PERIODO: Schema = { dal: S("AAAA-MM-GG"), al: S("AAAA-MM-GG") };
const RIGA: Schema = {
  materiale: S("Nome dall'elenco dei materiali"),
  quantita: N("Nell'unità indicata"),
  unita: S("Predefinita quella del materiale"),
  nuovo_materiale: { type: "boolean", description: "true solo se la persona conferma che il materiale non è in elenco" },
};
const STATI = { negativa: "NEGATIVA", sotto: "sotto scorta", ok: "ok" } as const;

const strumenti: Strumento[] = [
  {
    nome: "giacenze",
    stato: "Guardo il magazzino",
    descrizione: "Quanto c'è di ogni materiale, con scorta minima, ultimo arrivo e quelli sotto scorta o in negativo.",
    schema: O({ materiale: MATERIALE, solo_da_controllare: { type: "boolean", description: "true: solo sotto scorta o in negativo" } }),
    async esegui(d) {
      const [materiale, tutte, catalogo] = await Promise.all([nomeMateriale(d.materiale), listGiacenze(), getCatalogo()]);
      const righe = tutte.filter((g) => (!materiale || g.materiale === materiale) && (d.solo_da_controllare !== true || stato(g) !== "ok"));
      return {
        risultato: {
          trovate: righe.length,
          giacenze: righe.map((g) => ({
            materiale: g.materiale,
            categoria: categoriaDi(catalogo, g.materiale),
            giacenza: num(g.giacenza),
            unita: g.unita,
            stato: STATI[stato(g)],
            scorta_minima: g.minimo ?? undefined,
            totale_arrivi: num(g.arrivi),
            totale_rettifiche: num(g.rettifiche) || undefined,
            totale_caricato: num(g.caricato),
            ultimo_arrivo: g.ultimo_arrivo ?? undefined,
          })),
          magazzino_link: "/magazzino",
        },
      };
    },
  },
  {
    nome: "elenca_movimenti",
    stato: "Guardo gli arrivi",
    descrizione: "Arrivi e rettifiche di magazzino, dal più recente, con i totali per materiale: per periodo, materiale o fornitore. I carichi nell'impianto sono in storico_carichi.",
    schema: O({
      ...PERIODO,
      materiale: MATERIALE,
      fornitore: S("Nome, anche parziale"),
      tipo: { type: "string", enum: ["arrivo", "rettifica"] },
      limite: N("Predefinito 30, massimo 150"),
    }),
    async esegui(d) {
      const tipo = testo(d.tipo);
      if (tipo && tipo !== "arrivo" && tipo !== "rettifica") no("tipo: scegli tra arrivo, rettifica");
      const filtri: FiltriMovimenti = {
        ...periodo(d),
        materiale: await nomeMateriale(d.materiale),
        fornitore: testo(d.fornitore) || null,
        tipo: (tipo as FiltriMovimenti["tipo"]) || null,
      };
      const [righe, totali] = await Promise.all([listMovimenti(limite(d.limite, 30, 150), filtri), totaliMovimenti(filtri)]);
      return {
        risultato: {
          trovati: totali.reduce((s, t) => s + t.movimenti, 0),
          totali,
          mostrati: righe.length,
          movimenti: righe.map((m) => ({
            data: m.data,
            tipo: m.tipo,
            materiale: m.materiale,
            quantita: m.quantita,
            unita: m.unita,
            fornitore: m.fornitore ?? undefined,
            documento: m.documento ?? undefined,
            nota: m.nota ?? undefined,
            registrato_da: m.utente_nome,
          })),
          magazzino_link: "/magazzino",
        },
      };
    },
  },
  {
    nome: "storico_carichi",
    stato: "Guardo i carichi",
    descrizione: "Cosa è stato caricato nell'impianto: totali per materiale, andamento e singoli carichi. Senza date sono gli ultimi 30 giorni.",
    schema: O({
      ...PERIODO,
      materiale: MATERIALE,
      operatore: S("Nome, anche parziale"),
      dividi_per: { type: "string", enum: ["giorno", "mese"], description: "Aggiunge i totali di ogni giorno o mese" },
      limite: N("Singoli carichi da mostrare: predefinito 20, massimo 150"),
    }),
    async esegui(d) {
      const { dal, al } = periodo(d);
      const filtri: Filtri = {
        dal: dal ?? (al ? null : giorniFa(29)),
        al,
        materiale: await nomeMateriale(d.materiale),
        operatore: testo(d.operatore) ? trova("Operatore", d.operatore, (await opzioniFiltri()).operatori) : null,
      };
      const dividi = testo(d.dividi_per);
      if (dividi && dividi !== "giorno" && dividi !== "mese") no("dividi_per: scegli tra giorno, mese");
      const [totale, totali, righe, serie] = await Promise.all([
        countCarichi(filtri),
        totaliPerMateriale(filtri),
        listCarichi(filtri, limite(d.limite, 20, 150)),
        dividi ? andamento(filtri, dividi === "mese") : null,
      ]);
      if (serie && serie.length > 400) no("Troppi dati divisi così: scegli un periodo più breve, un materiale o la divisione per mese");
      const link = new URLSearchParams(Object.entries(filtri).filter((voce): voce is [string, string] => Boolean(voce[1])));
      // Without dates in the address the page would go back to the last 30 days.
      if (!filtri.dal) link.set("dal", "");
      return {
        risultato: {
          periodo: { dal: filtri.dal ?? "inizio", al: filtri.al ?? "oggi" },
          carichi: totale,
          totali: totali.map((t) => ({ materiale: t.materiale, totale: num(t.totale), unita: t.unita, carichi: t.carichi })),
          ...(serie && { andamento: serie.map((g) => ({ ...g, totale: num(g.totale) })) }),
          mostrati: righe.length,
          ultimi: righe.map((c) => ({ quando: oraItaliana(new Date(c.created_at).getTime()), materiale: c.materiale, quantita: c.quantita, unita: c.unita, operatore: c.utente_nome })),
          storico_link: `/storico?${link}`,
        },
      };
    },
  },
  {
    nome: "registra_carico",
    stato: "Registro il carico",
    descrizione: "Registra un materiale già caricato nell'impianto biogas: scende la giacenza. Un materiale per chiamata.",
    schema: O({ ...RIGA, data: S("AAAA-MM-GG, predefinita oggi"), ora: S("HH:MM italiana, predefinita adesso; obbligatoria se non è oggi") }, ["materiale", "quantita"]),
    async conferma(d) {
      const { riga: r, avvisi } = await riga(d);
      const quando = momento(d);
      const dopo = (await giacenza(r)) - r.quantita;
      return [
        `Registrare il carico di ${quanto(r.quantita, r.unita)} di ${r.materiale}, ${quando ? `${formatGiorno(quando.slice(0, 10))} alle ${quando.slice(11)}` : "adesso"}?`,
        `In magazzino ne resteranno ${quanto(dopo, r.unita)}${dopo < 0 ? ": la giacenza va in negativo, forse manca un arrivo" : ""}.`,
        ...avvisi,
      ].join(" ");
    },
    async esegui(d, chi) {
      const { riga: r } = await riga(d);
      if (!(await registraCarico(chi, { ...r, chiave: crypto.randomUUID(), quando: momento(d), faMs: 0 }))) {
        no(`L'orario non può essere nel futuro né più vecchio di ${GIORNI_INDIETRO} giorni`);
      }
      return {
        modificati: ["/storico", "/carico", "/magazzino"],
        risultato: { registrato: true, materiale: r.materiale, quantita: r.quantita, unita: r.unita, giacenza_ora: num(await giacenza(r)), storico_link: "/storico" },
      };
    },
  },
  {
    nome: "registra_arrivo",
    stato: "Registro l'arrivo",
    descrizione: "Registra un materiale arrivato in magazzino: sale la giacenza. Un materiale per chiamata.",
    schema: O(
      { ...RIGA, data: S("AAAA-MM-GG, predefinita oggi"), fornitore: S(), documento: S("Numero del DDT"), nota: S() },
      ["materiale", "quantita"]
    ),
    async conferma(d) {
      const { riga: r, avvisi, dettagli } = await preparaArrivo(d);
      const extra = [dettagli.fornitore && `da ${dettagli.fornitore}`, dettagli.documento && `DDT ${dettagli.documento}`, dettagli.nota && `nota: ${dettagli.nota}`].filter(Boolean);
      return [
        `Registrare l'arrivo di ${quanto(r.quantita, r.unita)} di ${r.materiale} del ${formatGiorno(dettagli.data)}${extra.length ? `, ${extra.join(", ")}` : ""}?`,
        `In magazzino ce ne saranno ${quanto((await giacenza(r)) + r.quantita, r.unita)}.`,
        ...avvisi,
      ].join(" ");
    },
    async esegui(d, chi) {
      const { riga: r, dettagli } = await preparaArrivo(d);
      await registraArrivo(chi, r, dettagli);
      return {
        modificati: ["/magazzino"],
        risultato: { registrato: true, materiale: r.materiale, quantita: r.quantita, unita: r.unita, ...dettagli, giacenza_ora: num(await giacenza(r)), magazzino_link: "/magazzino" },
      };
    },
  },
];

const ISTRUZIONI = `Sobar Energia, impianto biogas del Gruppo Franchina: cosa si carica nell'impianto e cosa c'è in magazzino.
- "Carico" è il materiale messo nell'impianto (la giacenza scende); "arrivo" è quello consegnato in magazzino (la giacenza sale). "Ho caricato…" è un carico, "è arrivato / hanno scaricato…" è un arrivo. Se non è chiaro, chiedi.
- La giacenza è arrivi + rettifiche − carichi, separata per unità di misura: non sommare unità diverse.
- Un quintale è 0,1 t. Non convertire mai tra volume (m³) e peso: se l'unità non torna, chiedi.
- La tramoggia è una sola: non chiedere in quale digestore.
- Correggere una giacenza, cambiare scorte minime ed elenchi, eliminare carichi o movimenti si fa solo nell'app (Magazzino, Storico, Elenchi): dillo se lo chiedono.`;

export async function descrivi() {
  const [catalogo, fornitori] = await Promise.all([getCatalogo(), listFornitori()]);
  const materiali = [
    ...catalogo.materiali.filter((m) => m.attivo).map((m) => `${m.nome} | ${m.unita} | ${m.categoria}`),
    ...catalogo.aMano.map((m) => `${m.materiale} | ${m.unita} | fuori elenco`),
  ];
  return {
    nome: "Sobar",
    istruzioni: ISTRUZIONI,
    contesto: `Oggi: ${oggi()}.\nUnità: ${unitaAttive(catalogo).join(", ")}.\nFornitori: ${fornitori.join(", ") || "nessuno"}.\nMateriali (nome | unità | categoria):\n${materiali.join("\n")}`,
    vocabolario: `Biogas, tramoggia, digestore, insilato, giacenza, DDT. ${[...nomiProposti(catalogo), ...fornitori].join(", ")}`,
    esempi: ["Cosa c'è in magazzino a Sobar?", "Quanto abbiamo caricato questo mese?", "Cosa è sotto scorta?"],
    strumenti: strumenti.map((s) => ({ nome: s.nome, stato: s.stato, descrizione: s.descrizione, schema: s.schema, conferma: Boolean(s.conferma) })),
  };
}

const strumento = (nome: unknown) => strumenti.find((s) => s.nome === nome) ?? no("Strumento inesistente");
const oggetto = (d: unknown): Dati => (d && typeof d === "object" && !Array.isArray(d) ? (d as Dati) : no("Dati non validi"));

export async function conferma(nome: unknown, dati: unknown) {
  const s = strumento(nome);
  return { testo: await (s.conferma ?? (() => no("Questa azione non richiede conferma")))(oggetto(dati)) };
}

export async function esegui(nome: unknown, dati: unknown, chi: Autore) {
  const r = await strumento(nome).esegui(oggetto(dati), chi);
  return { risultato: r.risultato, modificati: r.modificati ?? [] };
}
