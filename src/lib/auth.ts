import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { ensureReady } from "./bootstrap";
import { segretoCodice } from "./codice";
import { query } from "./db";
import { moduliDi, type Modulo } from "./moduli";

export const SESSION_COOKIE = "sobar_session";
const SESSION_DAYS = 30;
// The main admin signs in with the phone code (lib/codice.ts) and again every week.
const ADMIN_DAYS = 7;

export type Ruolo = "admin" | "operatore";
export type Utente = { id: number; username: string; nome: string; ruolo: Ruolo; moduli: Modulo[] };

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET mancante");
  return value;
}

function sign(payload: string) {
  return crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
}

type Chiavi = { username: string; password_hash: string; sessioni: number };

// Changes with the password, so a reset closes the sessions already open. So does raising "sessioni"
// and, for the main admin, changing ADMIN_TOTP.
function versione({ username, password_hash, sessioni }: Chiavi) {
  const codice = username === "admin" ? segretoCodice() : "";
  return crypto.createHash("sha256").update((sessioni ? `${password_hash}:${sessioni}` : password_hash) + codice).digest("base64url").slice(0, 12);
}

export async function apriSessione(user: { id: number }) {
  const found = await query<Chiavi>(`SELECT username, password_hash, sessioni FROM utenti WHERE id = $1`, [user.id]);
  const durata = 60 * 60 * 24 * (found.rows[0].username === "admin" ? ADMIN_DAYS : SESSION_DAYS);
  const payload = Buffer.from(
    JSON.stringify({ id: user.id, v: versione(found.rows[0]), exp: Date.now() + durata * 1000 }),
    "utf8"
  ).toString("base64url");
  const jar = await cookies();
  jar.set(sessionCookie(`${payload}.${sign(payload)}`, durata));
}

function sessionCookie(token: string, maxAge: number) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
  };
}

function leggiToken(token?: string | null) {
  const [payload, sig] = (token || "").split(".");
  if (!payload || !sig) return null;
  const left = Buffer.from(sig);
  const right = Buffer.from(sign(payload));
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { id?: number; v?: string; exp?: number };
    if (!parsed.id || !parsed.v || !parsed.exp || Date.now() > parsed.exp) return null;
    return { id: parsed.id, v: parsed.v };
  } catch {
    return null;
  }
}

// Role and status are read from the database at every request:
// a change made by the admin applies at once, without waiting for a new login.
export const currentUser = cache(async (): Promise<Utente | null> => {
  const jar = await cookies();
  const session = leggiToken(jar.get(SESSION_COOKIE)?.value);
  if (!session) return null;
  await ensureReady();
  const found = await query<Omit<Utente, "moduli"> & Chiavi & { moduli: string[] | null }>(
    `SELECT id, username, nome, ruolo, moduli, password_hash, sessioni FROM utenti WHERE id = $1 AND attivo`,
    [session.id]
  );
  const row = found.rows[0];
  if (!row || versione(row) !== session.v) return null;
  return { id: row.id, username: row.username, nome: row.nome, ruolo: row.ruolo, moduli: moduliDi(row.ruolo, row.moduli) };
});

export function puo(user: Utente, serve: "admin" | Modulo) {
  return serve === "admin" ? user.ruolo === "admin" : user.moduli.includes(serve);
}

// For pages: sends to the login, or to the first screen the user can open.
export async function requirePage(serve?: "admin" | Modulo) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (serve && !puo(user, serve)) redirect("/");
  return user;
}

// For actions and API routes: throws instead of redirecting.
export async function requireUser(serve?: "admin" | Modulo) {
  const user = await currentUser();
  if (!user) throw new Error("Non autorizzato");
  if (serve && !puo(user, serve)) throw new Error("Non autorizzato");
  return user;
}
