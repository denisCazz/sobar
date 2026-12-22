import { ensureReady } from "./bootstrap";
import { query } from "./db";
import type { Riga } from "./input";
import { GIORNI_INDIETRO, MATERIALI } from "./materiali";

export type Carico = {
  id: number;
  created_at: string;
  registrato_at: string;
  materiale: string;
  fuori_elenco: boolean;
  quantita: number;
  unita: string;
  utente_nome: string;
  utente_id: number | null;
};

export type Filtri = {
  dal: string | null;
  al: string | null;
  materiale: string | null;
  operatore: string | null;
};

const COLUMNS = `id, created_at, COALESCE(registrato_at, created_at) AS registrato_at, materiale, fuori_elenco, quantita::float8 AS quantita, unita, utente_nome, utente_id`;

// Days are counted in Italian time, whatever the server's timezone.
const DAY = `(created_at AT TIME ZONE 'Europe/Rome')::date`;

function where(filtri: Filtri) {
  const parts: string[] = [];
  const params: unknown[] = [];
  if (filtri.dal) {
    params.push(filtri.dal);
    parts.push(`${DAY} >= $${params.length}::date`);
  }
  if (filtri.al) {
    params.push(filtri.al);
    parts.push(`${DAY} <= $${params.length}::date`);
  }
  if (filtri.materiale) {
    params.push(filtri.materiale);
    parts.push(`materiale = $${params.length}`);
  }
  if (filtri.operatore) {
    params.push(filtri.operatore);
    parts.push(`utente_nome = $${params.length}`);
  }
  return { sql: parts.length ? `WHERE ${parts.join(" AND ")}` : "", params };
}

export async function listCarichi(filtri: Filtri, limit = 1000) {
  await ensureReady();
  const w = where(filtri);
  const result = await query<Carico>(
    `SELECT ${COLUMNS} FROM carichi ${w.sql} ORDER BY created_at DESC, id DESC LIMIT ${Math.max(1, Math.floor(limit))}`,
    w.params
  );
  return result.rows;
}

export async function countCarichi(filtri: Filtri) {
  await ensureReady();
  const w = where(filtri);
  const result = await query<{ n: number }>(`SELECT count(*)::int AS n FROM carichi ${w.sql}`, w.params);
  return result.rows[0]?.n ?? 0;
}

export async function totaliPerMateriale(filtri: Filtri) {
  await ensureReady();
  const w = where(filtri);
  const result = await query<{ materiale: string; unita: string; totale: number; carichi: number; fuori_elenco: boolean }>(
    `SELECT materiale, unita, sum(quantita)::float8 AS totale, count(*)::int AS carichi, bool_or(fuori_elenco) AS fuori_elenco
     FROM carichi ${w.sql}
     GROUP BY materiale, unita
     ORDER BY sum(quantita) DESC`,
    w.params
  );
  return result.rows;
}

export type Giorno = { periodo: string; materiale: string; unita: string; totale: number };

// Totals per day, or per month (YYYY-MM) for long periods.
export async function andamento(filtri: Filtri, perMese: boolean) {
  await ensureReady();
  const w = where(filtri);
  const result = await query<Giorno>(
    `SELECT to_char(${DAY}, '${perMese ? "YYYY-MM" : "YYYY-MM-DD"}') AS periodo, materiale, unita, sum(quantita)::float8 AS totale
     FROM carichi ${w.sql} GROUP BY 1, 2, 3 ORDER BY 1`,
    w.params
  );
  return result.rows;
}

export async function primoCarico(filtri: Filtri) {
  await ensureReady();
  const w = where(filtri);
  const result = await query<{ giorno: string | null }>(`SELECT to_char(min(${DAY}), 'YYYY-MM-DD') AS giorno FROM carichi ${w.sql}`, w.params);
  return result.rows[0]?.giorno ?? null;
}

// One-tap buttons: what this person loads most often, then what the others load.
export async function piuUsati(userId: number, limit = 6) {
  await ensureReady();
  const result = await query<{ materiale: string }>(
    `SELECT materiale FROM carichi WHERE created_at > now() - interval '60 days'
     GROUP BY materiale
     ORDER BY count(*) FILTER (WHERE utente_id = $1) DESC, count(*) DESC, max(created_at) DESC LIMIT $2`,
    [userId, limit]
  );
  return result.rows.map((row) => row.materiale);
}

export type Quantita = { quantita: number; unita: string };

// The last three different quantities of each material, offered as shortcuts.
export async function ultimeQuantita() {
  await ensureReady();
  const result = await query<Quantita & { materiale: string }>(
    `SELECT materiale, unita, quantita FROM (
       SELECT materiale, unita, quantita::float8 AS quantita, max(created_at) AS ultimo,
              row_number() OVER (PARTITION BY materiale ORDER BY max(created_at) DESC) AS n
       FROM carichi WHERE created_at > now() - interval '60 days' GROUP BY materiale, unita, quantita
     ) x WHERE n <= 3 ORDER BY materiale, n`
  );
  const mappa: Record<string, Quantita[]> = {};
  for (const { materiale, quantita, unita } of result.rows) (mappa[materiale] ??= []).push({ quantita, unita });
  return mappa;
}

// Today's loads, plus those entered today for an earlier day.
export async function carichiDiOggi(userId: number) {
  await ensureReady();
  const result = await query<Carico>(
    `SELECT ${COLUMNS} FROM carichi
     WHERE utente_id = $1
       AND (now() AT TIME ZONE 'Europe/Rome')::date IN (${DAY}, (registrato_at AT TIME ZONE 'Europe/Rome')::date)
     ORDER BY created_at DESC, id DESC`,
    [userId]
  );
  return result.rows;
}

export type NuovoCarico = Riga & { chiave: string; quando: string | null; faMs: number };

// "quando" is an Italian date and time chosen by hand; otherwise the load was made faMs ago
// (more than zero when the phone had no connection). Returns false when the moment is not acceptable.
export async function registraCarico(user: { id: number; nome: string }, carico: NuovoCarico) {
  await ensureReady();
  const momento = await query<{ t: string; ok: boolean }>(
    `SELECT t, t <= now() + interval '2 minutes' AND t > now() - make_interval(days => $3) AS ok
     FROM (SELECT COALESCE($1::timestamp AT TIME ZONE 'Europe/Rome', now() - $2::float8 * interval '1 millisecond') AS t) x`,
    [carico.quando, carico.faMs, GIORNI_INDIETRO]
  );
  if (!momento.rows[0].ok) return false;
  await query(
    `INSERT INTO carichi (created_at, materiale, fuori_elenco, quantita, unita, utente_id, utente_nome, chiave)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) ON CONFLICT (chiave) DO NOTHING`,
    [momento.rows[0].t, carico.materiale, carico.fuoriElenco, carico.quantita, carico.unita, user.id, user.nome, carico.chiave]
  );
  return true;
}

// Names for the dropdown: the standard list plus what was typed by hand in the last year
// (loads and stock movements),
// so a material entered by hand once is offered the next time.
export async function materialiAggiuntivi() {
  await ensureReady();
  const known = new Set(MATERIALI.map((item) => item.nome.toLowerCase()));
  const result = await query<{ materiale: string; unita: string }>(
    `SELECT DISTINCT ON (lower(materiale)) materiale, unita
     FROM (
       SELECT materiale, unita, created_at FROM carichi WHERE fuori_elenco
       UNION ALL
       SELECT materiale, unita, created_at FROM movimenti WHERE fuori_elenco
     ) x
     WHERE created_at > now() - interval '365 days'
     ORDER BY lower(materiale), created_at DESC`
  );
  return result.rows.filter((row) => !known.has(row.materiale.toLowerCase()));
}

export async function opzioniFiltri() {
  await ensureReady();
  const [materiali, operatori] = await Promise.all([
    query<{ materiale: string }>(`SELECT DISTINCT materiale FROM carichi ORDER BY materiale`),
    query<{ utente_nome: string }>(`SELECT DISTINCT utente_nome FROM carichi ORDER BY utente_nome`),
  ]);
  return {
    materiali: materiali.rows.map((row) => row.materiale),
    operatori: operatori.rows.map((row) => row.utente_nome),
  };
}

export function parseFiltri(params: Record<string, string | string[] | undefined>): Filtri {
  const one = (key: string) => {
    const value = params[key];
    const text = (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
    return text || null;
  };
  const date = (key: string) => {
    const value = one(key);
    return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
  };
  return { dal: date("dal"), al: date("al"), materiale: one("materiale"), operatore: one("operatore") };
}
