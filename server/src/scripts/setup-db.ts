import fs from 'node:fs';
import path from 'node:path';
import { config } from '../config';
import { createDatabase } from '../db';

/**
 * Applies the schema (and optional triggers) to the configured Neon/PostgreSQL
 * database. Safe to run repeatedly.
 */
async function main(): Promise<void> {
  if (!config.databaseUrl) {
    console.error('DATABASE_URL is not set. Copy server/.env.example to server/.env and add your Neon URL.');
    process.exit(1);
  }

  const { db, close } = await createDatabase();
  const triggers = fs.readFileSync(path.resolve(__dirname, '../../sql/triggers.sql'), 'utf8');
  try {
    await db.query(triggers);
    console.log('Schema and triggers applied successfully.');
    console.log('You can now start the API and web app with `npm run dev`.');
  } finally {
    await close();
  }
}

main().catch((error) => {
  console.error('Database setup failed:', error instanceof Error ? error.message : error);
  process.exit(1);
});
