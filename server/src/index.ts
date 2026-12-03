import 'dotenv/config';
import { createApp } from './app';
import { config } from './config';
import { createDatabase } from './db';

async function main(): Promise<void> {
  const database = await createDatabase();
  const app = createApp(database.db, {
    mode: database.mode,
    serveClient: config.isProduction
  });

  const server = app.listen(config.port, () => {
    console.log(`\n  CashFlow API ready → http://localhost:${config.port}`);
    console.log(`  Database mode: ${database.mode}`);
    if (database.mode === 'memory') {
      console.log('  Set DATABASE_URL in server/.env to persist data in Neon PostgreSQL.\n');
    } else {
      console.log('  Connected to PostgreSQL (Neon ready).\n');
    }
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[api] ${signal} received, shutting down...`);
    server.close(async () => {
      await database.close().catch(() => undefined);
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

main().catch((error) => {
  console.error('[api] Failed to start:', error instanceof Error ? error.message : error);
  process.exit(1);
});
