import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { newDb, DataType } from 'pg-mem';
import type { Db } from './index';

/** Fresh emulated PostgreSQL database with the production schema applied. */
export async function createTestDatabase(): Promise<Db> {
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
    implementation: () => 'PostgreSQL (pg-mem test)'
  });

  const adapter = memory.adapters.createPg();
  const pool = new adapter.Pool();
  const schema = fs.readFileSync(path.resolve(__dirname, '../../sql/schema.sql'), 'utf8');
  await pool.query(schema);
  return pool as unknown as Db;
}
