import { cache } from "react";
import { ensureReady } from "./bootstrap";
import { query } from "./db";
import type { Catalogo } from "./materiali";

export type TipoVoce = "materiale" | "categoria" | "unita" | "fornitore";
export type Voce = {
  id: number;
  tipo: TipoVoce;
  nome: string;
  unita: string | null;
  categoria: string | null;
  colore: string | null;
  attivo: boolean;
  /** Loads, movements or materials that use it: it can be hidden but not deleted. */
  usi: number;
};

export const getCatalogo = cache(async (): Promise<Catalogo> => {
  await ensureReady();
  const [voci, aMano] = await Promise.all([
    query<Omit<Voce, "usi">>(`SELECT id, tipo, nome, unita, categoria, colore, attivo FROM voci WHERE tipo <> 'fornitore' ORDER BY id`),
    query<{ materiale: string; unita: string }>(
      `SELECT DISTINCT ON (lower(materiale)) materiale, unita
       FROM (
         SELECT materiale, unita, created_at FROM carichi WHERE fuori_elenco
         UNION ALL
         SELECT materiale, unita, created_at FROM movimenti WHERE fuori_elenco
       ) x
       WHERE created_at > now() - interval '365 days'
         AND NOT EXISTS (SELECT 1 FROM voci v WHERE v.tipo = 'materiale' AND lower(v.nome) = lower(x.materiale))
       ORDER BY lower(materiale), created_at DESC`
    ),
  ]);
  const di = (tipo: TipoVoce) => voci.rows.filter((voce) => voce.tipo === tipo);
  return {
    materiali: di("materiale").map(({ nome, unita, categoria, attivo }) => ({ nome, unita: unita!, categoria: categoria!, attivo })),
    categorie: di("categoria").map(({ nome, colore }) => ({ nome, colore: colore! })),
    unita: di("unita").map(({ nome, attivo }) => ({ nome, attivo })),
    aMano: aMano.rows,
  };
});

export async function listVoci() {
  await ensureReady();
  const result = await query<Voce>(
    `SELECT id, tipo, nome, unita, categoria, colore, attivo, (CASE tipo
       WHEN 'materiale' THEN (SELECT count(*) FROM carichi c WHERE c.materiale = v.nome) + (SELECT count(*) FROM movimenti m WHERE m.materiale = v.nome)
       WHEN 'unita' THEN (SELECT count(*) FROM carichi c WHERE c.unita = v.nome) + (SELECT count(*) FROM movimenti m WHERE m.unita = v.nome)
         + (SELECT count(*) FROM voci x WHERE x.tipo = 'materiale' AND x.unita = v.nome)
       WHEN 'categoria' THEN (SELECT count(*) FROM voci x WHERE x.tipo = 'materiale' AND x.categoria = v.nome)
       ELSE 0 END)::int AS usi
     FROM voci v ORDER BY CASE WHEN tipo = 'fornitore' THEN lower(nome) END, id`
  );
  return result.rows;
}

export async function listFornitori() {
  await ensureReady();
  const result = await query<{ nome: string }>(`SELECT nome FROM voci WHERE tipo = 'fornitore' AND attivo ORDER BY lower(nome)`);
  return result.rows.map((row) => row.nome);
}
