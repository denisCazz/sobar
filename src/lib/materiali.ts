// The lists live in the database (table voci) and the admin manages them in /elenchi.
// Here: the starting lists, used once to fill the table, and helpers that work on a catalogue.

// Value of the dropdown entry that opens the free-text field.
export const ALTRO = "__altro__";

// An operator can undo a load of theirs for this long; the admin always can.
export const ANNULLA_MINUTI = 15;

// How far back the time of a load can be set.
export const GIORNI_INDIETRO = 31;

export const UNITA_INIZIALI = ["t", "m³", "kg"];

export const MATERIALI_INIZIALI: { nome: string; unita: string; gruppo: string }[] = [
  { nome: "Insilato di mais", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Insilato di triticale", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Insilato di sorgo", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Insilato d'erba / loiessa", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Pastone di mais", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Granella / farina di mais", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Paglia", unita: "t", gruppo: "Colture e insilati" },
  { nome: "Liquame bovino", unita: "m³", gruppo: "Effluenti zootecnici" },
  { nome: "Letame bovino", unita: "t", gruppo: "Effluenti zootecnici" },
  { nome: "Liquame suino", unita: "m³", gruppo: "Effluenti zootecnici" },
  { nome: "Pollina", unita: "t", gruppo: "Effluenti zootecnici" },
  { nome: "Siero di latte", unita: "m³", gruppo: "Sottoprodotti" },
  { nome: "Polpe di barbabietola", unita: "t", gruppo: "Sottoprodotti" },
  { nome: "Scarti ortofrutticoli", unita: "t", gruppo: "Sottoprodotti" },
  { nome: "Sansa di olive", unita: "t", gruppo: "Sottoprodotti" },
  { nome: "Vinacce", unita: "t", gruppo: "Sottoprodotti" },
  { nome: "Glicerina", unita: "t", gruppo: "Sottoprodotti" },
  { nome: "Cloruro ferrico (desolforante)", unita: "kg", gruppo: "Additivi" },
  { nome: "Integratore enzimatico / oligoelementi", unita: "kg", gruppo: "Additivi" },
];

export const CATEGORIE_INIZIALI = [...new Set(MATERIALI_INIZIALI.map((item) => item.gruppo))];

export type Catalogo = {
  /** Hidden entries stay here, to recognise and colour old loads: the forms skip them. */
  materiali: { nome: string; unita: string; categoria: string; attivo: boolean }[];
  categorie: { nome: string; colore: string }[];
  unita: { nome: string; attivo: boolean }[];
  /** Names typed by hand in the last year and not in the list. */
  aMano: { materiale: string; unita: string }[];
};

// Chart colours, given to the categories in this order (checked for colour-blind readers).
export const COLORI = ["#1a9850", "#9a4f1c", "#eda100", "#4a6ee0", "#d6457f", "#0b8f9c", "#7a4bb8", "#b8433a"];
export const GRIGIO = "#8b93a7";
export const FUORI_ELENCO = "Fuori elenco";

export function normalizza(nome: string) {
  return nome.trim().replace(/\s+/g, " ");
}

export function materialeNoto(catalogo: Catalogo, nome: string) {
  const key = normalizza(nome).toLowerCase();
  return catalogo.materiali.find((item) => item.nome.toLowerCase() === key) ?? null;
}

export function categoriaDi(catalogo: Catalogo, nome: string) {
  return materialeNoto(catalogo, nome)?.categoria ?? FUORI_ELENCO;
}

export function coloreCategoria(catalogo: Catalogo, categoria: string) {
  return catalogo.categorie.find((item) => item.nome === categoria)?.colore ?? GRIGIO;
}

export function coloreDi(catalogo: Catalogo, nome: string) {
  return coloreCategoria(catalogo, categoriaDi(catalogo, nome));
}

export function isUnita(catalogo: Catalogo, value: string) {
  return catalogo.unita.some((item) => item.nome === value);
}

export function unitaAttive(catalogo: Catalogo) {
  return catalogo.unita.filter((item) => item.attivo).map((item) => item.nome);
}

export function unitaDi(catalogo: Catalogo, nome: string) {
  return materialeNoto(catalogo, nome)?.unita ?? catalogo.aMano.find((item) => item.materiale === nome)?.unita ?? null;
}

// What the forms offer: one group per category, then what was typed by hand.
export function gruppiProposti(catalogo: Catalogo) {
  return [
    ...catalogo.categorie.map(({ nome, colore }) => ({
      nome,
      colore,
      materiali: catalogo.materiali.filter((item) => item.attivo && item.categoria === nome).map((item) => item.nome),
    })),
    { nome: "Scritti a mano in passato", colore: GRIGIO, materiali: [...new Set(catalogo.aMano.map((item) => item.materiale))] },
  ].filter((gruppo) => gruppo.materiali.length > 0);
}

// Units in the order of the list; any that is no longer there goes last.
export function ordinaUnita(catalogo: Catalogo, presenti: Iterable<string>) {
  const ordine = catalogo.unita.map((item) => item.nome);
  const posto = (nome: string) => (ordine.includes(nome) ? ordine.indexOf(nome) : ordine.length);
  return [...new Set(presenti)].sort((a, b) => posto(a) - posto(b));
}
