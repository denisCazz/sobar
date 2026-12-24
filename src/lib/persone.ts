"use server";

import { revalidatePath } from "next/cache";
import { requireUser, type Ruolo } from "./auth";
import { ACCOUNTS } from "./bootstrap";
import { query } from "./db";
import { testo } from "./input";
import { hashPassword } from "./password";

export type Persona = {
  id: number;
  username: string;
  nome: string;
  ruolo: Ruolo;
  attivo: boolean;
  /** "admin" and "operatore": they come from the server settings and cannot be deleted. */
  fisso: boolean;
  /** Managed from the shared sign-in (accessi-franchina): here it can only be detached. */
  collegata: boolean;
};

export type PersonaState = { ok: boolean; messaggio: string } | null;

const MIN_PASSWORD = 8;
const FISSI: string[] = ACCOUNTS.map((account) => account.username);

export async function listPersone(): Promise<Persona[]> {
  await requireUser("admin");
  const result = await query<Persona>(
    `SELECT id, username, nome, ruolo, attivo, username = ANY($1::text[]) AS fisso, accessi_id IS NOT NULL AS collegata
     FROM utenti ORDER BY username = 'admin' DESC, ruolo, nome`,
    [FISSI]
  );
  return result.rows;
}

export async function salvaPersonaAction(_state: PersonaState, formData: FormData): Promise<PersonaState> {
  await requireUser("admin");
  const id = Number(formData.get("id")) || null;
  const nome = testo(formData.get("nome"), 120);
  const username = String(formData.get("username") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const ruolo: Ruolo = formData.get("ruolo") === "admin" ? "admin" : "operatore";
  const attivo = formData.get("attivo") === "1";

  if (!nome) return { ok: false, messaggio: "Inserisci il nome." };
  if ((!id || password) && password.length < MIN_PASSWORD) {
    return { ok: false, messaggio: `La password deve avere almeno ${MIN_PASSWORD} caratteri.` };
  }

  if (id) {
    // The user name stays: the main admin cannot be changed, the fixed operator keeps its role.
    const updated = await query(
      `UPDATE utenti SET nome = $2, attivo = $3, password_hash = COALESCE($4, password_hash),
         ruolo = CASE WHEN username = ANY($6::text[]) THEN ruolo ELSE $5 END
       WHERE id = $1 AND username <> 'admin' AND accessi_id IS NULL`,
      [id, nome, attivo, password ? hashPassword(password) : null, ruolo, FISSI]
    );
    if (!updated.rowCount) return { ok: false, messaggio: "Questa persona non si modifica da qui." };
  } else {
    if (!/^[a-z0-9._@-]{3,80}$/.test(username)) {
      return { ok: false, messaggio: "Il nome utente deve avere almeno 3 caratteri: lettere, numeri, punto o trattino." };
    }
    const created = await query(
      `INSERT INTO utenti (username, nome, ruolo, attivo, password_hash) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (username) DO NOTHING`,
      [username, nome, ruolo, attivo, hashPassword(password)]
    );
    if (!created.rowCount) return { ok: false, messaggio: "Questo nome utente esiste già." };
  }
  revalidatePath("/persone");
  return { ok: true, messaggio: id ? `${nome}: modifiche salvate.` : `${nome} può accedere come "${username}".` };
}

export async function eliminaPersonaAction(formData: FormData) {
  const admin = await requireUser("admin");
  const id = Number(formData.get("id"));
  if (!id || id === admin.id) return;
  // The loads keep the person's name (carichi.utente_nome).
  await query(`DELETE FROM utenti WHERE id = $1 AND username <> ALL($2::text[]) AND accessi_id IS NULL`, [id, FISSI]);
  revalidatePath("/persone");
}

// Way back to the local sign-in, also when the shared one is down: the account keeps what it had
// and its own password, and its open sessions are closed.
export async function scollegaPersonaAction(formData: FormData) {
  await requireUser("admin");
  const id = Number(formData.get("id"));
  if (!id) return;
  await query(`UPDATE utenti SET accessi_id = NULL, sessioni = sessioni + 1 WHERE id = $1`, [id]);
  revalidatePath("/persone");
}
