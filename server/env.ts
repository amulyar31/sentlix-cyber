import crypto from 'node:crypto';
import path from 'node:path';

export const APP_PORT = Number.parseInt(process.env.PORT || '3000', 10) || 3000;

export const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export const ENV_ADMIN_EMAIL = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
export const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || '';
export const ENV_ADMIN_PASSWORD_HASH = (process.env.ADMIN_PASSWORD_HASH || '').trim();

const defaultDataPath = path.resolve(process.cwd(), 'data', 'sentlix-store.json');
export const DATA_FILE_PATH = process.env.DATA_FILE
  ? path.resolve(process.cwd(), process.env.DATA_FILE)
  : defaultDataPath;

export const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
export const MAX_SCAN_RECORDS = 1000;
export const MAX_AUDIT_LOGS = 500;

export function hasEnvAdminCredentials(): boolean {
  return Boolean(ENV_ADMIN_EMAIL && (ENV_ADMIN_PASSWORD_HASH || ENV_ADMIN_PASSWORD));
}
