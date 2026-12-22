// Loads waiting on the phone until the server has them.
export type InAttesa = {
  chiave: string;
  utente: number;
  materiale: string;
  quantita: string;
  unita: string;
  /** Italian date and time chosen by hand (YYYY-MM-DDTHH:MM), or null for "now". */
  quando: string | null;
  /** Phone clock when the button was pressed. */
  premuto: number;
  /** The server refused it: not sent again. */
  errore?: string;
};

const CHIAVE = "sobar-carichi-in-attesa";

export function leggiCoda(): InAttesa[] {
  try {
    const righe = JSON.parse(localStorage.getItem(CHIAVE) || "[]");
    return Array.isArray(righe) ? righe : [];
  } catch {
    return [];
  }
}

// Read again before each change: another tab may have changed the list.
export function cambiaCoda(cambia: (righe: InAttesa[]) => InAttesa[]) {
  try {
    localStorage.setItem(CHIAVE, JSON.stringify(cambia(leggiCoda())));
    return true;
  } catch {
    return false;
  }
}

export type Invio = { esito: "ok" } | { esito: "rifiutato"; errore: string } | { esito: "fuori" } | { esito: "riprova" };

export async function invia({ premuto, ...riga }: InAttesa): Promise<Invio> {
  try {
    const res = await fetch("/api/carichi", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // How long ago, not at what time: a phone with a wrong clock does no harm.
      body: JSON.stringify({ ...riga, faMs: Date.now() - premuto }),
      signal: AbortSignal.timeout(12_000),
    });
    if (res.ok) return { esito: "ok" };
    if (res.status === 401) return { esito: "fuori" };
    if (res.status === 400) return { esito: "rifiutato", errore: (await res.json()).errore };
  } catch {
    // No connection, or too slow.
  }
  return { esito: "riprova" };
}

// crypto.randomUUID needs https; this works everywhere.
export function nuovaChiave() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
