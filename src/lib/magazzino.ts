import { ensureReady } from "./bootstrap";
import { query } from "./db";
import type { Riga } from "./input";

export type Giacenza = {
  materiale: string;
  unita: string;
  arrivi: number;
  rettifiche: number;
  caricato: number;
  giacenza: number;
  minimo: number | null;
  fuori_elenco: boolean;
  ultimo_arrivo: string | null;
};

export type Movimento = {
  id: number;
  data: string;
  tipo: "arrivo" | "rettifica";
  materiale: string;
  quantita: number;
  unita: string;
  fornitore: string | null;
  documento: string | null;
  nota: string | null;
  utente_nome: string;
  utente_id: number | null;
  created_at: string;
};

// Book stock per material and unit: arrivals + adjustments - loads.
const GIACENZE = `
  WITH m AS (
    SELECT materiale, unita,
      sum(quantita) FILTER (WHERE tipo = 'arrivo') AS arrivi,
      sum(quantita) FILTER (WHERE tipo = 'rettifica') AS rettifiche,
      max(data) FILTER (WHERE tipo = 'arrivo') AS ultimo_arrivo,
      bool_or(fuori_elenco) AS fuori_elenco
    FROM movimenti GROUP BY materiale, unita
  ),
  c AS (
    SELECT materiale, unita, sum(quantita) AS caricato, bool_or(fuori_elenco) AS fuori_elenco
    FROM carichi GROUP BY materiale, unita
  ),
  k AS (
    SELECT materiale, unita FROM m
    UNION SELECT materiale, unita FROM c
    UNION SELECT materiale, unita FROM scorte_minime
  )
  SELECT k.materiale, k.unita,
    COALESCE(m.arrivi, 0)::float8 AS arrivi,
    COALESCE(m.rettifiche, 0)::float8 AS rettifiche,
    COALESCE(c.caricato, 0)::float8 AS caricato,
    (COALESCE(m.arrivi, 0) + COALESCE(m.rettifiche, 0) - COALESCE(c.caricato, 0))::float8 AS giacenza,
    s.minimo::float8 AS minimo,
    COALESCE(m.fuori_elenco, false) OR COALESCE(c.fuori_elenco, false) AS fuori_elenco,
    to_char(m.ultimo_arrivo, 'YYYY-MM-DD') AS ultimo_arrivo
  FROM k
  LEFT JOIN m ON m.materiale = k.materiale AND m.unita = k.unita
  LEFT JOIN c ON c.materiale = k.materiale AND c.unita = k.unita
  LEFT JOIN scorte_minime s ON s.materiale = k.materiale AND s.unita = k.unita
`;

export async function listGiacenze() {
  await ensureReady();
  const result = await query<Giacenza>(`${GIACENZE} ORDER BY k.materiale, k.unita`);
  return result.rows;
}

export async function giacenzaDi(materiale: string, unita: string) {
  await ensureReady();
  const result = await query<{ giacenza: number }>(
    `SELECT giacenza FROM (${GIACENZE}) g WHERE materiale = $1 AND unita = $2`,
    [materiale, unita]
  );
  return result.rows[0]?.giacenza ?? 0;
}

export type FiltriMovimenti = {
  dal: string | null;
  al: string | null;
  materiale: string | null;
  /** Part of the name. */
  fornitore: string | null;
  tipo: Movimento["tipo"] | null;
};

// Every condition is off when its parameter is null.
const DOVE = `
  WHERE ($1::date IS NULL OR data >= $1::date)
    AND ($2::date IS NULL OR data <= $2::date)
    AND ($3::text IS NULL OR materiale = $3)
    AND ($4::text IS NULL OR strpos(lower(fornitore), lower($4)) > 0)
    AND ($5::text IS NULL OR tipo = $5)
`;
const parametri = (f?: FiltriMovimenti) => [f?.dal ?? null, f?.al ?? null, f?.materiale ?? null, f?.fornitore ?? null, f?.tipo ?? null];

export async function listMovimenti(limit = 200, filtri?: FiltriMovimenti) {
  await ensureReady();
  const result = await query<Movimento>(
    `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, tipo, materiale, quantita::float8 AS quantita, unita,
            fornitore, documento, nota, utente_nome, utente_id, created_at
     FROM movimenti ${DOVE} ORDER BY movimenti.data DESC, id DESC LIMIT ${Math.max(1, Math.floor(limit))}`,
    parametri(filtri)
  );
  return result.rows;
}

export async function totaliMovimenti(filtri: FiltriMovimenti) {
  await ensureReady();
  const result = await query<{ tipo: Movimento["tipo"]; materiale: string; unita: string; totale: number; movimenti: number }>(
    `SELECT tipo, materiale, unita, sum(quantita)::float8 AS totale, count(*)::int AS movimenti
     FROM movimenti ${DOVE} GROUP BY tipo, materiale, unita ORDER BY tipo, materiale, unita`,
    parametri(filtri)
  );
  return result.rows;
}

export type DettagliArrivo = { data: string | null; fornitore: string | null; documento: string | null; nota: string | null };

// Without a date the arrival is of today, in Italian time.
export async function registraArrivo(user: { id: number; nome: string }, riga: Riga, dettagli: DettagliArrivo) {
  await ensureReady();
  await query(
    `INSERT INTO movimenti (data, tipo, materiale, fuori_elenco, quantita, unita, fornitore, documento, nota, utente_nome, utente_id)
     VALUES (COALESCE($1::date, (now() AT TIME ZONE 'Europe/Rome')::date), 'arrivo', $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [dettagli.data, riga.materiale, riga.fuoriElenco, riga.quantita, riga.unita, dettagli.fornitore, dettagli.documento, dettagli.nota, user.nome, user.id]
  );
  // A new supplier is offered the next time.
  if (dettagli.fornitore) await query(`INSERT INTO voci (tipo, nome) VALUES ('fornitore', $1) ON CONFLICT DO NOTHING`, [dettagli.fornitore]);
}

export function stato(row: Pick<Giacenza, "giacenza" | "minimo">): "negativa" | "sotto" | "ok" {
  if (row.giacenza < 0) return "negativa";
  if (row.minimo !== null && row.giacenza <= row.minimo) return "sotto";
  return "ok";
}
