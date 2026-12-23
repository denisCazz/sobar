import { query } from "./db";

// Who is asking. People of this app are checked every time, so a suspension applies at once;
// the site and the assistant page only let the main admin in. Admins of another app are not admins
// here, unless they are the main admin.
export async function autore(utente: unknown) {
  const u = String(utente ?? "");
  const id = /^sobar:(\d{1,9})(:principale)?$/.exec(u)?.[1];
  if (!id && !/^(sito|autonomo):|:principale$/.test(u)) return null;
  const found = await query<{ id: number; nome: string }>(
    `SELECT id, nome FROM utenti WHERE attivo AND ruolo = 'admin' AND ${id ? "id = $1" : "username = $1"}`,
    [id ?? "admin"]
  );
  return found.rows[0] ?? null;
}
