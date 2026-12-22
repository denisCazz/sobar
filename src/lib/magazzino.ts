import { ensureReady } from "./bootstrap";
import { query } from "./db";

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

export async function listMovimenti(limit = 200) {
  await ensureReady();
  const result = await query<Movimento>(
    `SELECT id, to_char(data, 'YYYY-MM-DD') AS data, tipo, materiale, quantita::float8 AS quantita, unita,
            fornitore, documento, nota, utente_nome, utente_id, created_at
     FROM movimenti ORDER BY data DESC, id DESC LIMIT ${Math.max(1, Math.floor(limit))}`
  );
  return result.rows;
}

export function stato(row: Pick<Giacenza, "giacenza" | "minimo">): "negativa" | "sotto" | "ok" {
  if (row.giacenza < 0) return "negativa";
  if (row.minimo !== null && row.giacenza <= row.minimo) return "sotto";
  return "ok";
}
