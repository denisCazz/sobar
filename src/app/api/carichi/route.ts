import { NextResponse, type NextRequest } from "next/server";
import { currentUser, puo } from "@/lib/auth";
import { registraCarico } from "@/lib/carichi";
import { getCatalogo } from "@/lib/catalogo";
import { leggiRiga } from "@/lib/input";
import { GIORNI_INDIETRO } from "@/lib/materiali";

export const dynamic = "force-dynamic";

const errore = (messaggio: string, status = 400) => NextResponse.json({ errore: messaggio }, { status });

// A route and not a server action: the phone needs a time limit and must tell a refused load
// (400) from one to send again later.
export async function POST(request: NextRequest) {
  const user = await currentUser();
  if (!user) return errore("Rientra con nome utente e password.", 401);
  // Not a 400: the phone keeps the load and sends it if the screen is given back.
  if (!puo(user, "carico")) return errore("Non puoi registrare carichi.", 403);
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return errore("Richiesta non valida.");

  // Only the load's owner can send it, if someone else signed in on the same phone meanwhile.
  if (body.utente !== user.id) return errore("Questo carico è di un'altra persona.", 409);
  const chiave = String(body.chiave ?? "");
  if (!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(chiave)) return errore("Richiesta non valida.");

  const campi = new FormData();
  for (const nome of ["materiale", "quantita", "unita"]) campi.set(nome, String(body[nome] ?? ""));
  const riga = leggiRiga(campi, await getCatalogo());
  if ("errore" in riga) return errore(riga.errore);

  const quando = body.quando ? String(body.quando) : null;
  if (quando && (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(quando) || Number.isNaN(Date.parse(`${quando}Z`)) || new Date(`${quando}Z`).toISOString().slice(0, 16) !== quando)) {
    return errore("Data o ora non valida.");
  }
  const fa = Number(body.faMs);
  const faMs = Number.isFinite(fa) ? Math.min(Math.max(fa, 0), 1e11) : 0;
  if (!(await registraCarico(user, { ...riga, chiave, quando, faMs }))) {
    return errore(`L'orario non può essere nel futuro né più vecchio di ${GIORNI_INDIETRO} giorni.`);
  }
  return NextResponse.json({ ok: true });
}
