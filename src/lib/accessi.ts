// What the shared sign-in (repo accessi-franchina) may ask this app. It decides who the people are and
// what they may do; accounts, data and checks stay here. The two fixed accounts are out of its reach.
import crypto from "crypto";
import { ACCOUNTS } from "./bootstrap";
import { query } from "./db";
import { MODULI } from "./moduli";
import { hashPassword } from "./password";

/** Message for the admin of Accessi. scollegata: the link was removed here and must be chosen again. */
export class Rifiuto extends Error {
  constructor(message: string, readonly scollegata = false) {
    super(message);
  }
}

type Dati = Record<string, unknown>;
const FISSI: string[] = ACCOUNTS.map((account) => account.username);

const no = (message: string, scollegata = false): never => {
  throw new Rifiuto(message, scollegata);
};

export async function elenco() {
  const persone = await query(
    `SELECT id, nome, username AS accesso, ruolo, attivo, accessi_id AS persona
     FROM utenti WHERE username <> ALL($1::text[]) ORDER BY nome, id`,
    [FISSI]
  );
  return { nome: "Sobar", moduli: MODULI, almenoUno: true, persone: persone.rows };
}

// Sent again until it gets an answer, so doing it twice must give the same result.
// collega: "nuovo" creates the account, an id takes over an existing one, null updates the linked one.
export async function salva(d: Dati) {
  const persona = Number(d.persona);
  const nome = String(d.nome ?? "").trim().slice(0, 120);
  const utente = String(d.utente ?? "").trim().toLowerCase();
  if (!Number.isInteger(persona) || persona < 1 || !nome || !/^[a-z0-9][a-z0-9._-]{1,59}$/.test(utente)) no("Dati della persona non validi");
  if (d.ruolo !== "admin" && d.ruolo !== "operatore") no("Ruolo non valido");
  const attivo = d.attivo === true;
  const scelti = Array.isArray(d.moduli) ? d.moduli.map(String) : null;
  const moduli = d.ruolo === "admin" || !scelti ? null : MODULI.map((item) => item.id).filter((modulo) => scelti.includes(modulo));
  if (attivo && moduli && !moduli.length) no("Serve almeno un modulo");

  let id = (await query<{ id: number }>(`SELECT id FROM utenti WHERE accessi_id = $1`, [persona])).rows[0]?.id;
  if (!id && d.collega === "nuovo") {
    const nuovo = await query<{ id: number }>(
      `INSERT INTO utenti (username, nome, ruolo, attivo, password_hash, accessi_id) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT DO NOTHING RETURNING id`,
      // Nobody knows this password: the only way in is Accessi.
      [utente, nome, d.ruolo, attivo, hashPassword(crypto.randomBytes(32).toString("hex")), persona]
    );
    id = nuovo.rows[0]?.id ?? no("In Sobar questo nome utente esiste già: se è la stessa persona collegalo, altrimenti eliminalo lì", true);
  } else if (!id && Number.isInteger(d.collega)) {
    const preso = await query<{ id: number }>(
      `UPDATE utenti SET accessi_id = $2 WHERE id = $1 AND accessi_id IS NULL AND username <> ALL($3::text[]) RETURNING id`,
      [d.collega, persona, FISSI]
    );
    id = preso.rows[0]?.id ?? no("Questo account non c'è più o è già di un'altra persona", true);
  }
  if (!id) no("Persona scollegata da Sobar: scegli di nuovo l'account", true);

  await query(
    `UPDATE utenti SET nome = $2, ruolo = $3, attivo = $4, sessioni = sessioni + $5, moduli = $7 WHERE id = $1 AND accessi_id = $6`,
    [id, nome, d.ruolo, attivo, d.chiudi === true || !attivo ? 1 : 0, persona, moduli]
  );
  return { ok: true, id };
}
