// Biomasse e additivi caricati nell'impianto biogas di Sobar Energia.
// L'unità è quella proposta di solito: l'operatore può cambiarla.

// Value of the dropdown entry that opens the free-text field.
export const ALTRO = "__altro__";

// An operator can undo a load of theirs for this long; the admin always can.
export const ANNULLA_MINUTI = 15;

// How far back the time of a load can be set.
export const GIORNI_INDIETRO = 31;

export const UNITA = ["t", "m³", "kg"] as const;
export type Unita = (typeof UNITA)[number];

export type Materiale = { nome: string; unita: Unita; gruppo: string };

export const MATERIALI: Materiale[] = [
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

export const GRUPPI = [...new Set(MATERIALI.map((item) => item.gruppo))];

// Chart colours, one per group and always the same (checked for colour-blind readers).
export const FUORI_ELENCO = "Fuori elenco";
export const COLORE_GRUPPO: Record<string, string> = {
  "Colture e insilati": "#1a9850",
  "Effluenti zootecnici": "#9a4f1c",
  Sottoprodotti: "#eda100",
  Additivi: "#4a6ee0",
  [FUORI_ELENCO]: "#8b93a7",
};

export function gruppoDi(nome: string) {
  return materialeNoto(nome)?.gruppo ?? FUORI_ELENCO;
}

export function normalizza(nome: string) {
  return nome.trim().replace(/\s+/g, " ");
}

export function materialeNoto(nome: string) {
  const key = normalizza(nome).toLowerCase();
  return MATERIALI.find((item) => item.nome.toLowerCase() === key) ?? null;
}

export function isUnita(value: string): value is Unita {
  return (UNITA as readonly string[]).includes(value);
}
