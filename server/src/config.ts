import dns from 'node:dns';
import 'dotenv/config';

// Prefer IPv4 when a host publishes both A and AAAA records. Some networks
// advertise IPv6 without a working route, which makes pg stall on those
// addresses before falling back to IPv4.
dns.setDefaultResultOrder('ipv4first');

const isProduction = process.env.NODE_ENV === 'production';

function resolveCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  // Empty/"*" → allow all (app.ts treats [] as origin: true). Useful on Vercel.
  if (!raw || raw === '*') {
    return isProduction ? [] : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  }
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const config = {
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL?.trim() || '',
  isProduction,
  corsOrigins: resolveCorsOrigins()
};

/** Neon (and most hosted Postgres) require SSL. Local Postgres does not. */
export function shouldUseSsl(connectionString: string): boolean {
  if (/sslmode=disable/i.test(connectionString)) return false;
  if (/sslmode=(require|verify-ca|verify-full)/i.test(connectionString)) return true;
  return !/localhost|127\.0\.0\.1|::1/i.test(connectionString);
}
