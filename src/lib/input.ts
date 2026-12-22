import { ALTRO, isUnita, materialeNoto, normalizza, type Catalogo } from "./materiali";

export type Riga = { materiale: string; fuoriElenco: boolean; quantita: number; unita: string };

// Reads material (from the list or typed), quantity and unit from the shared form fields.
export function leggiRiga(formData: FormData, catalogo: Catalogo, { zeroOk = false } = {}): Riga | { errore: string } {
  const scelta = String(formData.get("materiale") || "");
  let materiale = scelta === ALTRO ? normalizza(String(formData.get("altro") || "")) : normalizza(scelta);
  if (!materiale) return { errore: scelta === ALTRO ? "Scrivi il nome del materiale." : "Scegli il materiale." };
  if (materiale.length > 120) return { errore: "Nome del materiale troppo lungo." };
  // A name typed by hand that matches the list is saved as the list entry.
  const noto = materialeNoto(catalogo, materiale);
  if (noto) materiale = noto.nome;

  const quantita = numero(formData.get("quantita"));
  if (quantita === null || quantita < 0 || (!zeroOk && quantita === 0)) {
    return { errore: zeroOk ? "Inserisci una quantità valida." : "Inserisci una quantità maggiore di zero." };
  }
  if (quantita > 100000) return { errore: "Quantità troppo alta: controlla il valore." };
  const unita = String(formData.get("unita") || "");
  if (!isUnita(catalogo, unita)) return { errore: "Scegli l'unità di misura." };
  return { materiale, fuoriElenco: !noto, quantita, unita };
}

export function numero(value: FormDataEntryValue | null) {
  const text = String(value ?? "").replace(/\s/g, "").replace(",", ".");
  if (!text) return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

export function testo(value: FormDataEntryValue | null, max = 200) {
  const text = String(value ?? "").trim().slice(0, max);
  return text || null;
}

export function data(value: FormDataEntryValue | null) {
  const text = String(value ?? "").trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : null;
}
