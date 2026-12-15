"use server";

import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, checkPassword, createSessionToken, requireUser, sessionCookie, type Ruolo } from "./auth";
import { ensureReady } from "./bootstrap";
import { query } from "./db";
import { formatQuantita } from "./format";
import { data, leggiRiga, numero, testo } from "./input";
import { giacenzaDi } from "./magazzino";
import { ANNULLA_MINUTI, isUnita } from "./materiali";


// Basic brute-force brake on the login, per IP.
const globalForLogin = globalThis as unknown as { sobarFails?: Map<string, { n: number; t: number }> };
const fails = (globalForLogin.sobarFails ??= new Map());

export async function loginAction(_state: { error: string } | null, formData: FormData) {
  await ensureReady();
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const f = fails.get(ip) || { n: 0, t: 0 };
  if (f.n >= 8 && Date.now() - f.t < 10 * 60_000) {
    return { error: "Troppi tentativi. Riprova tra 10 minuti." };
  }

  const username = String(formData.get("username") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const found = await query<{ username: string; nome: string; ruolo: Ruolo; password_hash: string }>(
    `SELECT username, nome, ruolo, password_hash FROM utenti WHERE username = $1`,
    [username]
  );
  const user = found.rows[0];
  if (!user || !checkPassword(password, user.password_hash)) {
    fails.set(ip, { n: f.n + 1, t: Date.now() });
    return { error: "Utente o password non validi." };
  }
  fails.delete(ip);
  const jar = await cookies();
  jar.set(sessionCookie(createSessionToken({ username: user.username, nome: user.nome, ruolo: user.ruolo })));
  redirect("/");
}

export async function logoutAction() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
  redirect("/login");
}

export type CaricoState = { ok: boolean; messaggio: string; at: number } | null;

export async function registraCaricoAction(_state: CaricoState, formData: FormData): Promise<CaricoState> {
  const user = await requireUser();
  await ensureReady();
  const riga = leggiRiga(formData);
  if ("errore" in riga) return { ok: false, messaggio: riga.errore, at: Date.now() };

  await query(
    `INSERT INTO carichi (materiale, fuori_elenco, quantita, unita, utente_id, utente_nome)
     VALUES ($1, $2, $3, $4, (SELECT id FROM utenti WHERE username = $5), $6)`,
    [riga.materiale, riga.fuoriElenco, riga.quantita, riga.unita, user.username, user.nome]
  );
  revalidatePath("/carico");
  revalidatePath("/storico");
  revalidatePath("/magazzino");
  return {
    ok: true,
    messaggio: `Registrato: ${formatQuantita(riga.quantita)} ${riga.unita} di ${riga.materiale}.`,
    at: Date.now(),
  };
}

// --- magazzino (solo admin) ---

export async function registraArrivoAction(_state: CaricoState, formData: FormData): Promise<CaricoState> {
  const user = await requireUser("admin");
  await ensureReady();
  const riga = leggiRiga(formData);
  if ("errore" in riga) return { ok: false, messaggio: riga.errore, at: Date.now() };
  await query(
    `INSERT INTO movimenti (data, tipo, materiale, fuori_elenco, quantita, unita, fornitore, documento, nota, utente_nome)
     VALUES (COALESCE($1::date, (now() AT TIME ZONE 'Europe/Rome')::date), 'arrivo', $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      data(formData.get("data")),
      riga.materiale,
      riga.fuoriElenco,
      riga.quantita,
      riga.unita,
      testo(formData.get("fornitore")),
      testo(formData.get("documento"), 60),
      testo(formData.get("nota"), 500),
      user.nome,
    ]
  );
  revalidatePath("/magazzino");
  return {
    ok: true,
    messaggio: `Arrivo registrato: ${formatQuantita(riga.quantita)} ${riga.unita} di ${riga.materiale}.`,
    at: Date.now(),
  };
}

// The admin enters what was actually counted; the difference from the book stock
// becomes an adjustment movement.
export async function rettificaAction(_state: CaricoState, formData: FormData): Promise<CaricoState> {
  const user = await requireUser("admin");
  await ensureReady();
  const riga = leggiRiga(formData, { zeroOk: true });
  if ("errore" in riga) return { ok: false, messaggio: riga.errore, at: Date.now() };
  const attuale = await giacenzaDi(riga.materiale, riga.unita);
  const differenza = Math.round((riga.quantita - attuale) * 1000) / 1000;
  if (differenza === 0) {
    return { ok: true, messaggio: `La giacenza di ${riga.materiale} era già ${formatQuantita(attuale)} ${riga.unita}.`, at: Date.now() };
  }
  await query(
    `INSERT INTO movimenti (tipo, materiale, fuori_elenco, quantita, unita, nota, utente_nome)
     VALUES ('rettifica', $1, $2, $3, $4, $5, $6)`,
    [riga.materiale, riga.fuoriElenco, differenza, riga.unita, testo(formData.get("nota"), 500) || "Inventario", user.nome]
  );
  revalidatePath("/magazzino");
  return {
    ok: true,
    messaggio: `Giacenza di ${riga.materiale} portata a ${formatQuantita(riga.quantita)} ${riga.unita} (${differenza > 0 ? "+" : ""}${formatQuantita(differenza)}).`,
    at: Date.now(),
  };
}

export async function eliminaMovimentoAction(formData: FormData) {
  await requireUser("admin");
  const id = Number(formData.get("id"));
  if (!id) return;
  await query(`DELETE FROM movimenti WHERE id = $1`, [id]);
  revalidatePath("/magazzino");
}

export async function scortaMinimaAction(formData: FormData) {
  await requireUser("admin");
  const materiale = testo(formData.get("materiale"), 120);
  const unita = String(formData.get("unita") || "");
  if (!materiale || !isUnita(unita)) return;
  const minimo = numero(formData.get("minimo"));
  if (minimo === null || minimo <= 0) {
    await query(`DELETE FROM scorte_minime WHERE materiale = $1 AND unita = $2`, [materiale, unita]);
  } else {
    await query(
      `INSERT INTO scorte_minime (materiale, unita, minimo) VALUES ($1, $2, $3)
       ON CONFLICT (materiale, unita) DO UPDATE SET minimo = EXCLUDED.minimo`,
      [materiale, unita, minimo]
    );
  }
  revalidatePath("/magazzino");
}

export async function annullaCaricoAction(formData: FormData) {
  const user = await requireUser();
  const id = Number(formData.get("id"));
  if (!id) return;
  if (user.ruolo === "admin") {
    await query(`DELETE FROM carichi WHERE id = $1`, [id]);
  } else {
    await query(
      `DELETE FROM carichi
       WHERE id = $1
         AND utente_id = (SELECT id FROM utenti WHERE username = $2)
         AND created_at > now() - make_interval(mins => $3)`,
      [id, user.username, ANNULLA_MINUTI]
    );
  }
  revalidatePath("/carico");
  revalidatePath("/storico");
  revalidatePath("/magazzino");
}
