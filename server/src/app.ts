import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { Db } from './db';
import { config } from './config';
import { errorHandler, notFoundHandler, ok } from './lib/http';
import { transactionsRouter } from './routes/transactions.routes';
import { dashboardRouter } from './routes/dashboard.routes';
import { reportsRouter } from './routes/reports.routes';
import { settingsRouter } from './routes/settings.routes';

export interface AppOptions {
  mode?: 'postgres' | 'memory';
  serveClient?: boolean;
}

export function createApp(db: Db, options: AppOptions = {}): express.Express {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    cors({
      origin: config.corsOrigins.length > 0 ? config.corsOrigins : true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      exposedHeaders: ['Content-Disposition']
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    ok(res, { status: 'ok', database: options.mode ?? 'postgres', time: new Date().toISOString() });
  });

  app.use('/api/transactions', transactionsRouter(db));
  app.use('/api/dashboard', dashboardRouter(db));
  app.use('/api/reports', reportsRouter(db));
  app.use('/api/settings', settingsRouter(db));

  app.use('/api', notFoundHandler);

  if (options.serveClient) {
    const clientDist = path.resolve(__dirname, '../../client/dist');
    if (fs.existsSync(clientDist)) {
      app.use(express.static(clientDist));
      app.get('*', (_req, res) => res.sendFile(path.join(clientDist, 'index.html')));
    }
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
