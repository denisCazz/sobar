import crypto from "crypto";
import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

// A pass for the assistant service, valid a few minutes: the chat asks for another one when it expires.
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "Non autorizzato" }, { status: 401 });
  if (user.ruolo !== "admin") return NextResponse.json({ error: "Operazione riservata all'amministratore" }, { status: 403 });
  const secret = process.env.ASSISTENTE_TOKEN;
  if (!secret) return NextResponse.json({ error: "Assistente non configurato" }, { status: 503 });
  // Only the main admin also works on the other apps.
  const utente = `sobar:${user.id}${user.username === "admin" ? ":principale" : ""}`;
  const payload = Buffer.from(JSON.stringify({ utente, exp: Date.now() + 10 * 60_000 })).toString("base64url");
  const sig = crypto.createHmac("sha256", secret).update(`assistente:${payload}`).digest("base64url");
  return NextResponse.json({ token: `${payload}.${sig}` }, { headers: { "Cache-Control": "no-store" } });
}
