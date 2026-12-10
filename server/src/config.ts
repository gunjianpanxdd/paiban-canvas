import dotenv from 'dotenv';
import path from 'node:path';

// Load .env from the server root (one level above src/ at dev time, one level
// above dist/ after build). Both resolve to the server directory.
dotenv.config({ path: path.resolve(__dirname, '..', '.env') });

function readNumber(value: string | undefined, fallback: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export const PORT = readNumber(process.env.PORT, 8787);

const isProduction = process.env.NODE_ENV === 'production';

function resolveJwtSecret(): string {
  const configured = process.env.JWT_SECRET?.trim();
  if (configured) return configured;

  if (isProduction) {
    throw new Error(
      'JWT_SECRET is required in production. Set it in server/.env to a long random value (e.g. `openssl rand -hex 32`).',
    );
  }

  const ephemeral = `dev-ephemeral-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  console.warn(
    '[paiban-canvas] JWT_SECRET not set — using an ephemeral development secret. Tokens will be invalid after restart. Set JWT_SECRET in server/.env to keep sessions.',
  );
  return ephemeral;
}

export const JWT_SECRET: string = resolveJwtSecret();

export const ADMIN_EMAILS: Set<string> = new Set(
  (process.env.ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0),
);

export const INVITE_CODE: string =
  process.env.INVITE_CODE && process.env.INVITE_CODE.trim() !== ''
    ? process.env.INVITE_CODE.trim()
    : 'huaban2026';

export const CORS_ORIGIN: string =
  process.env.CORS_ORIGIN && process.env.CORS_ORIGIN.trim() !== ''
    ? process.env.CORS_ORIGIN.trim()
    : 'http://localhost:8788';
