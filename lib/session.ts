// Server-only admin session handling.
// Stateless, HMAC-signed token stored in an httpOnly cookie. This is the single
// source of truth for "is the caller an authenticated admin" — the client store
// can NOT be trusted for authorization (a student can forge it).
//
// DO NOT import this file into a client component — it relies on `next/headers`,
// which is server-only and will fail to bundle on the client anyway.
import { cookies } from 'next/headers';
import { createHmac, timingSafeEqual } from 'crypto';

const COOKIE_NAME = 'ikc_admin_session';
const MAX_AGE_SEC = 8 * 60 * 60; // 8 hours

export interface SessionPayload {
  id: string;
  role: 'super' | 'branch';
  branch?: string | null;
  exp: number; // unix seconds
}

function secret(): string {
  return process.env.SESSION_SECRET || 'ikc-results-insecure-default-secret';
}

function b64url(buf: Buffer | string): string {
  return Buffer.from(buf).toString('base64url');
}

function sign(data: string): string {
  return createHmac('sha256', secret()).update(data).digest('base64url');
}

function encode(payload: SessionPayload): string {
  const body = b64url(JSON.stringify(payload));
  return `${body}.${sign(body)}`;
}

function decode(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const dot = token.lastIndexOf('.');
  if (dot <= 0) return null;
  const body = token.slice(0, dot);
  const mac = token.slice(dot + 1);

  const expected = sign(body);
  // Constant-time compare to avoid timing oracles on the signature.
  const a = Buffer.from(mac);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString()) as SessionPayload;
    if (!payload || typeof payload.exp !== 'number' || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/** Issue a session cookie for an authenticated admin. */
export async function createSession(admin: { id: string; role: 'super' | 'branch'; branch?: string | null }): Promise<void> {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_SEC;
  const token = encode({ id: admin.id, role: admin.role, branch: admin.branch ?? null, exp });
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: MAX_AGE_SEC,
  });
}

/** Read & verify the current admin session, or null if not authenticated. */
export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  return decode(store.get(COOKIE_NAME)?.value);
}

/** Throw if not authenticated; optionally require the super role. */
export async function requireAdmin(opts?: { super?: boolean }): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new Error('غير مصرح: يجب تسجيل الدخول');
  if (opts?.super && session.role !== 'super') throw new Error('غير مصرح: هذه العملية تتطلب صلاحية المدير العام');
  return session;
}

export async function clearSession(): Promise<void> {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}
