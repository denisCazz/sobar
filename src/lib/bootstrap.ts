import crypto from "crypto";
import { query } from "./db";
import { CATEGORIE_INIZIALI, COLORI, MATERIALI_INIZIALI, UNITA_INIZIALI } from "./materiali";
import { hashPassword } from "./password";

const globalForBoot = globalThis as unknown as { sobarReady?: Promise<void> };

// Two fixed accounts, whose passwords come from the environment: change the variable and
// restart to reset one. Other people are added by the admin from the "Persone" page.
export const ACCOUNTS = [
  { username: "admin", nome: "Amministrazione", ruolo: "admin", env: "ADMIN_PASSWORD" },
  { username: "operatore", nome: "Operatore impianto", ruolo: "operatore", env: "OPERATORE_PASSWORD" },
] as const;

// First start only: one statement, so it is done entirely or not at all.
async function riempiElenchi() {
  const voci = [
    ...CATEGORIE_INIZIALI.map((nome, i) => ({ tipo: "categoria", nome, colore: COLORI[i] })),
    ...UNITA_INIZIALI.map((nome) => ({ tipo: "unita", nome })),
    ...MATERIALI_INIZIALI.map(({ nome, unita, gruppo }) => ({ tipo: "materiale", nome, unita, categoria: gruppo })),
  ];
  await query(
    `INSERT INTO voci (tipo, nome, unita, categoria, colore)
     SELECT tipo, nome, unita, categoria, colore FROM (
       SELECT 0 AS parte, n, x.tipo, x.nome, x.unita, x.categoria, x.colore
       FROM jsonb_array_elements($1::jsonb) WITH ORDINALITY AS e(v, n),
            jsonb_to_record(e.v) AS x(tipo text, nome text, unita text, categoria text, colore text)
       UNION ALL
       SELECT 1, 0, 'fornitore', f.fornitore, NULL, NULL, NULL
       FROM (SELECT DISTINCT trim(fornitore) AS fornitore FROM movimenti WHERE trim(fornitore) <> '') f
     ) tutte
     WHERE NOT EXISTS (SELECT 1 FROM voci)
     ORDER BY parte, n, nome
     ON CONFLICT DO NOTHING`,
    [JSON.stringify(voci)]
  );
}

async function setup() {
  await query(`
    CREATE TABLE IF NOT EXISTS utenti (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      nome TEXT NOT NULL,
      ruolo TEXT NOT NULL CHECK (ruolo IN ('admin', 'operatore')),
      password_hash TEXT NOT NULL,
      password_env TEXT
    );
    ALTER TABLE utenti ADD COLUMN IF NOT EXISTS attivo BOOLEAN NOT NULL DEFAULT true;
    -- The person of the shared sign-in (repo accessi-franchina) this account belongs to, if any.
    ALTER TABLE utenti ADD COLUMN IF NOT EXISTS accessi_id INTEGER UNIQUE;
    -- Raised to close the sessions already open without touching the local password.
    ALTER TABLE utenti ADD COLUMN IF NOT EXISTS sessioni INTEGER NOT NULL DEFAULT 0;
    -- Screens an operator can open; NULL = the usual ones.
    ALTER TABLE utenti ADD COLUMN IF NOT EXISTS moduli TEXT[];
    CREATE TABLE IF NOT EXISTS carichi (
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      materiale TEXT NOT NULL,
      fuori_elenco BOOLEAN NOT NULL DEFAULT false,
      quantita NUMERIC(12, 3) NOT NULL CHECK (quantita > 0),
      unita TEXT NOT NULL,
      utente_id INTEGER REFERENCES utenti(id) ON DELETE SET NULL,
      utente_nome TEXT NOT NULL
    );
    -- created_at is when the load was made; registrato_at when it reached the server (null on
    -- older rows: same moment). chiave comes from the phone, so a load sent twice counts once.
    ALTER TABLE carichi ADD COLUMN IF NOT EXISTS registrato_at TIMESTAMPTZ;
    ALTER TABLE carichi ALTER COLUMN registrato_at SET DEFAULT now();
    ALTER TABLE carichi ADD COLUMN IF NOT EXISTS chiave UUID;
    CREATE UNIQUE INDEX IF NOT EXISTS carichi_chiave_idx ON carichi (chiave);
    CREATE INDEX IF NOT EXISTS carichi_created_at_idx ON carichi (created_at DESC);
    -- Stock movements other than loads: arrivals (always positive) and inventory
    -- adjustments (signed). Stock = arrivals + adjustments - loads, per material and unit.
    CREATE TABLE IF NOT EXISTS movimenti (
      id SERIAL PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      data DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Europe/Rome')::date),
      tipo TEXT NOT NULL CHECK (tipo IN ('arrivo', 'rettifica')),
      materiale TEXT NOT NULL,
      fuori_elenco BOOLEAN NOT NULL DEFAULT false,
      quantita NUMERIC(12, 3) NOT NULL,
      unita TEXT NOT NULL,
      fornitore TEXT,
      documento TEXT,
      nota TEXT,
      utente_nome TEXT NOT NULL
    );
    -- Who registered it, so that an operator can undo their own arrival (null on older rows).
    ALTER TABLE movimenti ADD COLUMN IF NOT EXISTS utente_id INTEGER REFERENCES utenti(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS movimenti_data_idx ON movimenti (data DESC, id DESC);
    -- Optional minimum stock per material: below it the stock is flagged.
    CREATE TABLE IF NOT EXISTS scorte_minime (
      materiale TEXT NOT NULL,
      unita TEXT NOT NULL,
      minimo NUMERIC(12, 3) NOT NULL,
      PRIMARY KEY (materiale, unita)
    );
    -- The lists offered in the forms, managed in /elenchi. unita and categoria are the names of
    -- other entries; loads and movements keep names too, so renaming updates them all.
    CREATE TABLE IF NOT EXISTS voci (
      id SERIAL PRIMARY KEY,
      tipo TEXT NOT NULL CHECK (tipo IN ('materiale', 'categoria', 'unita', 'fornitore')),
      nome TEXT NOT NULL,
      unita TEXT,
      categoria TEXT,
      colore TEXT,
      attivo BOOLEAN NOT NULL DEFAULT true
    );
    CREATE UNIQUE INDEX IF NOT EXISTS voci_nome_idx ON voci (tipo, lower(nome));
  `);
  await riempiElenchi();

  for (const account of ACCOUNTS) {
    const password = process.env[account.env];
    if (!password) throw new Error(`${account.env} mancante`);
    const existing = await query<{ password_env: string | null }>(
      `SELECT password_env FROM utenti WHERE username = $1`,
      [account.username]
    );
    // Rehash only when the variable changed, so a restart does not rewrite every hash.
    const fingerprint = fingerprintOf(password);
    if (existing.rows[0]?.password_env === fingerprint) continue;
    await query(
      `INSERT INTO utenti (username, nome, ruolo, password_hash, password_env)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (username) DO UPDATE
       SET ruolo = EXCLUDED.ruolo, password_hash = EXCLUDED.password_hash, password_env = EXCLUDED.password_env`,
      [account.username, account.nome, account.ruolo, hashPassword(password), fingerprint]
    );
  }
}

function fingerprintOf(password: string) {
  return crypto
    .createHmac("sha256", process.env.AUTH_SECRET || "")
    .update(password)
    .digest("hex");
}

export function ensureReady() {
  if (!globalForBoot.sobarReady) {
    globalForBoot.sobarReady = setup().catch((error) => {
      globalForBoot.sobarReady = undefined;
      throw error;
    });
  }
  return globalForBoot.sobarReady;
}
