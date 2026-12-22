import { Pool, types } from "pg";

types.setTypeParser(1082, (value) => value);

const globalForPg = globalThis as unknown as { pgPool?: Pool };

function getPool() {
  if (globalForPg.pgPool) return globalForPg.pgPool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL mancante");
  const pool = new Pool({
    connectionString,
    max: 8,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });
  globalForPg.pgPool = pool;
  return pool;
}

export async function query<T = Record<string, unknown>>(text: string, params?: unknown[]) {
  const result = await getPool().query(text, params);
  return { rows: result.rows as T[], rowCount: result.rowCount };
}

type Esegui = typeof query;

// All or nothing: used when one change touches several tables.
export async function transazione<T>(lavoro: (esegui: Esegui) => Promise<T>) {
  const client = await getPool().connect();
  const esegui: Esegui = async <R,>(text: string, params?: unknown[]) => {
    const result = await client.query(text, params);
    return { rows: result.rows as R[], rowCount: result.rowCount };
  };
  try {
    await client.query("BEGIN");
    const esito = await lavoro(esegui);
    await client.query("COMMIT");
    return esito;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
