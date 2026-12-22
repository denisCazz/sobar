"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "./auth";
import { ensureReady } from "./bootstrap";
import type { TipoVoce, Voce } from "./catalogo";
import { query, transazione } from "./db";
import { COLORI, GRIGIO, normalizza } from "./materiali";

export type VoceState = { ok: boolean; messaggio: string; at: number } | null;

const MASSIMO: Record<TipoVoce, number> = { materiale: 120, categoria: 60, unita: 12, fornitore: 200 };

const esito = (ok: boolean, messaggio: string): VoceState => {
  if (ok) revalidatePath("/", "layout");
  return { ok, messaggio, at: Date.now() };
};

export async function salvaVoceAction(_state: VoceState, formData: FormData): Promise<VoceState> {
  await requireUser("admin");
  await ensureReady();
  const tipo = String(formData.get("tipo")) as TipoVoce;
  if (!Object.hasOwn(MASSIMO, tipo)) return esito(false, "Richiesta non valida.");
  const id = Number(formData.get("id")) || null;
  const nome = normalizza(String(formData.get("nome") || ""));
  if (!nome) return esito(false, "Scrivi il nome.");
  if (nome.length > MASSIMO[tipo]) return esito(false, `Nome troppo lungo: al massimo ${MASSIMO[tipo]} caratteri.`);
  const unita = tipo === "materiale" ? String(formData.get("unita") || "") : null;
  const categoria = tipo === "materiale" ? String(formData.get("categoria") || "") : null;

  try {
    return await transazione(async (esegui) => {
      if (tipo === "materiale") {
        const trovate = await esegui(
          `SELECT 1 FROM voci WHERE (tipo = 'unita' AND nome = $1) OR (tipo = 'categoria' AND nome = $2) FOR SHARE`,
          [unita, categoria]
        );
        if (trovate.rowCount !== 2) return esito(false, "Scegli la categoria e l'unità.");
      }

      if (!id) {
        const usati = await esegui<{ colore: string }>(`SELECT colore FROM voci WHERE tipo = 'categoria'`);
        const colore = tipo === "categoria" ? (COLORI.find((c) => !usati.rows.some((riga) => riga.colore === c)) ?? GRIGIO) : null;
        await esegui(`INSERT INTO voci (tipo, nome, unita, categoria, colore) VALUES ($1, $2, $3, $4, $5)`, [tipo, nome, unita, categoria, colore]);
        if (tipo === "materiale") await accogli(esegui, nome);
        return esito(true, `Aggiunto: ${nome}.`);
      }

      const trovata = await esegui<Voce>(`SELECT * FROM voci WHERE id = $1 AND tipo = $2 FOR UPDATE`, [id, tipo]);
      const prima = trovata.rows[0];
      if (!prima) return esito(false, "Questa voce non c'è più: ricarica la pagina.");
      if (prima.nome !== nome) {
        const doppia = await esegui(`SELECT 1 FROM voci WHERE tipo = $1 AND lower(nome) = lower($2) AND id <> $3`, [tipo, nome, id]);
        if (doppia.rowCount) return esito(false, `"${nome}" c'è già.`);
        if (tipo === "materiale" || tipo === "unita") {
          // Taking a name already used in the records would mix two stocks, with no way back.
          const occupato = await esegui(
            `SELECT 1 FROM (SELECT ${tipo} AS nome FROM carichi UNION ALL SELECT ${tipo} FROM movimenti UNION ALL SELECT ${tipo} FROM scorte_minime) x
             WHERE lower(nome) = lower($1) AND nome <> $2 LIMIT 1`,
            [nome, prima.nome]
          );
          if (occupato.rowCount) return esito(false, `"${nome}" è già usato nei carichi o nel magazzino: scegli un altro nome.`);
          for (const tabella of ["carichi", "movimenti", "scorte_minime"]) {
            await esegui(`UPDATE ${tabella} SET ${tipo} = $1 WHERE ${tipo} = $2`, [nome, prima.nome]);
          }
        }
        if (tipo === "fornitore") await esegui(`UPDATE movimenti SET fornitore = $1 WHERE fornitore = $2`, [nome, prima.nome]);
        if (tipo === "unita" || tipo === "categoria") {
          await esegui(`UPDATE voci SET ${tipo} = $1 WHERE tipo = 'materiale' AND ${tipo} = $2`, [nome, prima.nome]);
        }
      }
      await esegui(`UPDATE voci SET nome = $2, unita = $3, categoria = $4 WHERE id = $1`, [id, nome, unita, categoria]);
      return esito(true, `Salvato: ${nome}.`);
    });
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return esito(false, `"${nome}" c'è già.`);
    throw error;
  }
}

// A material typed by hand in the past joins the list: its loads and stock take the list's name.
async function accogli(esegui: typeof query, nome: string) {
  for (const tabella of ["carichi", "movimenti"]) {
    await esegui(`UPDATE ${tabella} SET materiale = $1, fuori_elenco = false WHERE lower(materiale) = lower($1)`, [nome]);
  }
  await esegui(
    `INSERT INTO scorte_minime (materiale, unita, minimo)
     SELECT $1, unita, max(minimo) FROM scorte_minime WHERE lower(materiale) = lower($1) AND materiale <> $1 GROUP BY unita
     ON CONFLICT DO NOTHING`,
    [nome]
  );
  await esegui(`DELETE FROM scorte_minime WHERE lower(materiale) = lower($1) AND materiale <> $1`, [nome]);
}

// Hidden entries are no longer offered, but the past keeps them.
export async function mostraVoceAction(_state: VoceState, formData: FormData): Promise<VoceState> {
  await requireUser("admin");
  const id = Number(formData.get("id"));
  const attivo = formData.get("attivo") === "1";
  const trovata = await query<Voce>(`SELECT * FROM voci WHERE id = $1`, [id]);
  const voce = trovata.rows[0];
  if (!voce || voce.tipo === "categoria") return esito(false, "Richiesta non valida.");
  if (voce.tipo === "unita" && !attivo) {
    const usano = await query<{ n: number }>(`SELECT count(*)::int AS n FROM voci WHERE tipo = 'materiale' AND attivo AND unita = $1`, [voce.nome]);
    if (usano.rows[0].n) return esito(false, `${usano.rows[0].n} materiali usano ancora "${voce.nome}": cambia prima la loro unità.`);
    const altre = await query(`SELECT 1 FROM voci WHERE tipo = 'unita' AND attivo AND id <> $1`, [id]);
    if (!altre.rowCount) return esito(false, "Serve almeno un'unità di misura.");
  }
  if (voce.tipo === "materiale" && attivo) {
    // Its unit may have been hidden in the meantime.
    await query(`UPDATE voci SET attivo = true WHERE tipo = 'unita' AND nome = $1`, [voce.unita]);
  }
  await query(`UPDATE voci SET attivo = $2 WHERE id = $1`, [id, attivo]);
  return esito(true, attivo ? `${voce.nome} è di nuovo negli elenchi.` : `${voce.nome} non viene più proposto. I dati passati restano.`);
}

export async function eliminaVoceAction(_state: VoceState, formData: FormData): Promise<VoceState> {
  await requireUser("admin");
  const eliminata = await query<Voce>(
    `DELETE FROM voci v WHERE id = $1
       AND NOT (tipo = 'materiale' AND (EXISTS (SELECT 1 FROM carichi WHERE materiale = v.nome) OR EXISTS (SELECT 1 FROM movimenti WHERE materiale = v.nome)))
       AND NOT (tipo = 'unita' AND (EXISTS (SELECT 1 FROM carichi WHERE unita = v.nome) OR EXISTS (SELECT 1 FROM movimenti WHERE unita = v.nome)
         OR NOT EXISTS (SELECT 1 FROM voci x WHERE x.tipo = 'unita' AND x.attivo AND x.id <> v.id)))
       AND NOT (tipo IN ('unita', 'categoria') AND EXISTS (SELECT 1 FROM voci x WHERE x.tipo = 'materiale' AND v.nome = CASE v.tipo WHEN 'unita' THEN x.unita ELSE x.categoria END))
     RETURNING *`,
    [Number(formData.get("id"))]
  );
  const voce = eliminata.rows[0];
  if (!voce) return esito(false, "Non si può eliminare: è ancora in uso.");
  if (voce.tipo === "materiale" || voce.tipo === "unita") await query(`DELETE FROM scorte_minime WHERE ${voce.tipo} = $1`, [voce.nome]);
  return esito(true, `Eliminato: ${voce.nome}.`);
}
