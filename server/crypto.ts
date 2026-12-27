import crypto from 'node:crypto';
import { SESSION_SECRET, SESSION_TTL_MS } from './env.ts';
import type { UserRole } from './types.ts';

const SCRYPT_N = 16384;
const SCRYPT_R = 8;
const SCRYPT_P = 1;
const SCRYPT_KEYLEN = 64;

export interface SessionPayload {
  jti: string;
  sub: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

const activeSessions = new Map<string, SessionPayload>();

/**
 * Generates a salted scrypt password hash formatted as:
 * scrypt$<N>$<saltHex>$<derivedKeyHex>
 */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEYLEN, {
    N: SCRYPT_N,
    r: SCRYPT_R,
    p: SCRYPT_P,
  });
  return `scrypt$${SCRYPT_N}$${salt.toString('hex')}$${derived.toString('hex')}`;
}

/**
 * Verifies a plaintext password against a stored salted scrypt hash using constant-time comparison.
 */
export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || typeof storedHash !== 'string') {
    return false;
  }

  const parts = storedHash.split('$');
  if (parts.length !== 4 || parts[0] !== 'scrypt') {
    return false;
  }

  const cost = Number.parseInt(parts[1], 10);
  const saltHex = parts[2];
  const keyHex = parts[3];

  if (!Number.isFinite(cost) || cost < 1024 || cost > 131072) {
    return false;
  }
  if (!/^[0-9a-f]+$/i.test(saltHex) || !/^[0-9a-f]+$/i.test(keyHex)) {
    return false;
  }

  try {
    const salt = Buffer.from(saltHex, 'hex');
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length, {
      N: cost,
      r: SCRYPT_R,
      p: SCRYPT_P,
    });
    if (actual.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function timingSafeStringEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Perform a dummy comparison to keep timing behavior consistent
    const dummy = Buffer.alloc(bufA.length);
    crypto.timingSafeEqual(bufA, dummy);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function signTokenPayload(encodedPayload: string): string {
  return crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(encodedPayload)
    .digest('base64url');
}

export function createSessionToken(user: {
  id: string;
  email: string;
  name: string;
  role: UserRole;
}): { token: string; session: SessionPayload } {
  cleanupExpiredSessions();
  const payload: SessionPayload = {
    jti: crypto.randomUUID(),
    sub: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = signTokenPayload(encoded);
  activeSessions.set(payload.jti, payload);
  return { token: `${encoded}.${sig}`, session: payload };
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || typeof token !== 'string') {
    return null;
  }
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0 || dotIdx === token.length - 1) {
    return null;
  }
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expectedSig = signTokenPayload(encoded);

  if (!timingSafeStringEqual(sig, expectedSig)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || !parsed.jti || !parsed.exp || parsed.exp < Date.now()) {
      if (parsed?.jti) {
        activeSessions.delete(parsed.jti);
      }
      return null;
    }
    const stored = activeSessions.get(parsed.jti);
    if (!stored || stored.exp < Date.now()) {
      return null;
    }
    return stored;
  } catch {
    return null;
  }
}

export function revokeSessionToken(token: string | undefined): void {
  const session = verifySessionToken(token);
  if (session) {
    activeSessions.delete(session.jti);
  }
}

function cleanupExpiredSessions(): void {
  const now = Date.now();
  for (const [jti, session] of activeSessions.entries()) {
    if (session.exp < now) {
      activeSessions.delete(jti);
    }
  }
}
