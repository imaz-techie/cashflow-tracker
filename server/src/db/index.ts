import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { Pool, types } from 'pg';
import { config, shouldUseSsl } from '../config';

// Return DATE columns as plain YYYY-MM-DD strings (no timezone shifting).
types.setTypeParser(1082, (value: string) => value);

export interface Db {
  query<T = Record<string, unknown>>(
    text: string,
    values?: unknown[]
  ): Promise<{ rows: T[]; rowCount: number | null }>;
}

export interface DatabaseHandle {
  db: Db;
  mode: 'postgres' | 'memory';
  close: () => Promise<void>;
}

function resolveSchemaPath(): string {
  const candidates = [
    path.resolve(__dirname, '../../sql/schema.sql'),
    path.resolve(process.cwd(), 'server/sql/schema.sql'),
    path.resolve(process.cwd(), 'sql/schema.sql')
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error(
    `schema.sql not found. Looked in:\n${candidates.map((item) => ` - ${item}`).join('\n')}`
  );
}

function readCoreSchema(): string {
  return fs.readFileSync(resolveSchemaPath(), 'utf8');
}

async function createMemoryDatabase(): Promise<Db> {
  // Lazy import keeps the emulator out of the production execution path.
  const { newDb, DataType } = await import('pg-mem');
  const memory = newDb({ autoCreateForeignKeyIndices: true });

  memory.public.registerFunction({
    name: 'gen_random_uuid',
    returns: DataType.uuid,
    impure: true,
    implementation: () => randomUUID()
  });
  memory.public.registerFunction({
    name: 'version',
    returns: DataType.text,
    implementation: () => 'PostgreSQL (pg-mem emulator)'
  });
  memory.public.registerFunction({
    name: 'current_database',
    returns: DataType.text,
    implementation: () => 'cashflow'
  });

  const adapter = memory.adapters.createPg();
  const pool = new adapter.Pool();
  await pool.query(readCoreSchema());
  return pool as unknown as Db;
}

export async function createDatabase(): Promise<DatabaseHandle> {
  if (config.databaseUrl) {
    const pool = new Pool({
      connectionString: config.databaseUrl,
      ssl: shouldUseSsl(config.databaseUrl) ? { rejectUnauthorized: false } : undefined,
      // Vercel serverless prefers a tiny pool; keep a normal pool for local/dev.
      max: process.env.VERCEL ? 1 : 10,
      idleTimeoutMillis: process.env.VERCEL ? 5_000 : 30_000,
      connectionTimeoutMillis: 15_000
    });

    try {
      await pool.query(readCoreSchema());
    } catch (error) {
      console.error('[db] Could not apply schema on startup:', (error as Error).message);
      // A reachable database with a pre-migrated schema is still usable.
    }

    // Best-effort health check so misconfiguration fails fast and clearly.
    try {
      await pool.query('SELECT 1');
    } catch (error) {
      throw new Error(
        `Unable to connect to PostgreSQL. Check DATABASE_URL. (${(error as Error).message})`
      );
    }

    return {
      db: pool,
      mode: 'postgres',
      close: () => pool.end()
    };
  }

  if (config.isProduction) {
    throw new Error('DATABASE_URL is required in production. Point it at your Neon PostgreSQL database.');
  }

  console.warn(
    '[db] DATABASE_URL is not set — using an in-memory PostgreSQL emulator.\n' +
      '     Data will be lost when the server restarts. Set DATABASE_URL (Neon) for persistence.'
  );

  return {
    db: await createMemoryDatabase(),
    mode: 'memory',
    close: async () => undefined
  };
}
