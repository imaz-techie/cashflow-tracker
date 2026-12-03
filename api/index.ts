import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createApp } from '../server/src/app';
import { createDatabase } from '../server/src/db';

type ExpressApp = ReturnType<typeof createApp>;

let appPromise: Promise<ExpressApp> | null = null;

function getApp(): Promise<ExpressApp> {
  if (!appPromise) {
    appPromise = createDatabase()
      .then(({ db, mode }) => createApp(db, { mode, serveClient: false }))
      .catch((error) => {
        appPromise = null;
        throw error;
      });
  }
  return appPromise;
}

export default async function handler(req: VercelRequest, res: VercelResponse): Promise<void> {
  const app = await getApp();
  app(req as Parameters<ExpressApp>[0], res as Parameters<ExpressApp>[1]);
}
