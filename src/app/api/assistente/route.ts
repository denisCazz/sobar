import crypto from "crypto";
import { NextResponse, type NextRequest } from "next/server";
import { Avviso, conferma, descrivi, esegui } from "@/lib/assistente";
import { autore } from "@/lib/assistente-accessi";
import { ensureReady } from "@/lib/bootstrap";

export const dynamic = "force-dynamic";

function autorizzato(request: NextRequest) {
  const secret = process.env.ASSISTENTE_TOKEN;
  const digest = (value: string) => crypto.createHash("sha256").update(value).digest();
  const given = (request.headers.get("authorization") || "").replace(/^Bearer /, "");
  return Boolean(secret) && crypto.timingSafeEqual(digest(given), digest(secret!));
}

// Called only by the assistant service, never by the browser.
export async function POST(request: NextRequest) {
  if (!autorizzato(request)) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  try {
    await ensureReady();
    const d = JSON.parse(String((await request.formData()).get("richiesta"))) as Record<string, unknown>;
    const chi = await autore(d.utente);
    if (!chi) return NextResponse.json({ error: "Operazione riservata all'amministratore" }, { status: 403 });
    if (d.azione === "descrivi") return NextResponse.json(await descrivi());
    if (d.azione === "conferma") return NextResponse.json(await conferma(d.strumento, d.dati));
    if (d.azione === "esegui") return NextResponse.json(await esegui(d.strumento, d.dati, chi));
    return NextResponse.json({ error: "Azione sconosciuta" }, { status: 400 });
  } catch (error) {
    if (error instanceof Avviso) return NextResponse.json({ error: error.message }, { status: 422 });
    console.error("Assistente", error);
    return NextResponse.json({ error: "Errore interno, operazione non riuscita" }, { status: 500 });
  }
}
