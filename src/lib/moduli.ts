// The screens an operator can have, chosen in Accessi. "base" ones are what everyone gets when nobody has chosen.
export const MODULI = [
  { id: "carico", nome: "Carico", base: true },
  { id: "magazzino", nome: "Magazzino", base: true },
  { id: "storico", nome: "Storico dei carichi di tutti (sola lettura)", base: false },
] as const;
export type Modulo = (typeof MODULI)[number]["id"];

// scelti null = never chosen.
export function moduliDi(ruolo: string, scelti: string[] | null): Modulo[] {
  return MODULI.filter((item) => ruolo === "admin" || (scelti ? scelti.includes(item.id) : item.base)).map((item) => item.id);
}
