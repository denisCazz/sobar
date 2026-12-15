import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const SESSION_COOKIE = "sobar_session";
const SESSION_DAYS = 30;

export type Ruolo = "admin" | "operatore";
export type Utente = { username: string; nome: string; ruolo: Ruolo };

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value) throw new Error("AUTH_SECRET mancante");
  return value;
}

// scrypt with a per-user salt: "salt:hash", both hex.
export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 32).toString("hex");
  return `${salt}:${hash}`;
}

export function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const left = crypto.scryptSync(password, salt, 32);
  const right = Buffer.from(hash, "hex");
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function createSessionToken(user: Utente) {
  const payload = Buffer.from(
    JSON.stringify({ ...user, exp: Date.now() + 1000 * 60 * 60 * 24 * SESSION_DAYS }),
    "utf8"
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function sessionCookie(token: string) {
  return {
    name: SESSION_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * SESSION_DAYS,
  };
}

export function verifySessionToken(token?: string | null): Utente | null {
  if (!token || !token.includes(".")) return null;
  const [payload, sig] = token.split(".");
  if (!payload || !sig) return null;
  const expected = crypto.createHmac("sha256", secret()).update(payload).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !crypto.timingSafeEqual(left, right)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Partial<Utente> & {
      exp?: number;
    };
    if (!parsed.username || !parsed.exp || Date.now() > parsed.exp) return null;
    if (parsed.ruolo !== "admin" && parsed.ruolo !== "operatore") return null;
    return { username: parsed.username, nome: parsed.nome || parsed.username, ruolo: parsed.ruolo };
  } catch {
    return null;
  }
}

export async function currentUser() {
  const jar = await cookies();
  return verifySessionToken(jar.get(SESSION_COOKIE)?.value);
}

// For pages: sends to the login, or to the home of the user's role.
export async function requirePage(ruolo?: Ruolo) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (ruolo && user.ruolo !== ruolo) redirect("/");
  return user;
}

// For actions and API routes: throws instead of redirecting.
export async function requireUser(ruolo?: Ruolo) {
  const user = await currentUser();
  if (!user) throw new Error("Non autorizzato");
  if (ruolo && user.ruolo !== ruolo) throw new Error("Non autorizzato");
  return user;
}
