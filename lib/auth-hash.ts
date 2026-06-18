// Client-side password hashing using the Web Crypto API.
// We do NOT use the server-side `crypto` module here — this file is shared
// between client components and the auth flow.

const PEPPER = 'ikc-results-2024-pepper';

/** Returns a hex-encoded SHA-256 of (plaintext + pepper). */
export async function hashPasswordClient(plain: string): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    // Last-ditch fallback (very weak — only for SSR / oldenvironments)
    return 'plain:' + plain;
  }
  const encoder = new TextEncoder();
  const data = encoder.encode(plain + PEPPER);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Marker used to identify already-hashed values (so we don't double-hash). */
const HEX64 = /^[a-f0-9]{64}$/;

export function looksHashed(s: string | undefined | null): boolean {
  return typeof s === 'string' && HEX64.test(s);
}

// ---- Strong password generator --------------------------------------------

// Avoid ambiguous chars (0/O, 1/l/I, etc.) so users can read & re-type.
const LOWER = 'abcdefghijkmnpqrstuvwxyz';
const UPPER = 'ABCDEFGHJKMNPQRSTUVWXYZ';
const DIGIT = '23456789';
const SYM   = '!@#$%^&*-_=+?';

/**
 * Cryptographically strong random password using crypto.getRandomValues.
 * Guarantees at least one of each pool to satisfy strength checks.
 */
export function generateStrongPassword(length = 14): string {
  if (length < 8) length = 8;
  if (length > 64) length = 64;

  const pools = [LOWER, UPPER, DIGIT, SYM];
  const all = pools.join('');
  const bytes = new Uint8Array(length * 2); // a little headroom

  if (typeof crypto === 'undefined' || !crypto.getRandomValues) {
    // Fallback (only for SSR/old envs) — still random enough for non-security demos
    let s = '';
    pools.forEach((p) => { s += p[Math.floor(Math.random() * p.length)]; });
    while (s.length < length) s += all[Math.floor(Math.random() * all.length)];
    return shuffle(s);
  }

  crypto.getRandomValues(bytes);

  // Take one from each pool first
  const required = pools.map((p, i) => p[bytes[i] % p.length]);

  // Fill the rest from the combined pool
  const rest: string[] = [];
  for (let i = pools.length; rest.length < length - pools.length; i++) {
    rest.push(all[bytes[i] % all.length]);
  }

  return shuffle(required.concat(rest).join(''));
}

function shuffle(s: string): string {
  const arr = s.split('');
  const rand = new Uint32Array(arr.length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(rand);
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = (rand[i] || Math.floor(Math.random() * 0xffffffff)) % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr.join('');
}

/**
 * Quick strength assessment: returns a score 0-4 + a label.
 * Used to nudge users to stronger passwords without hard-blocking.
 */
export interface StrengthResult {
  score: 0 | 1 | 2 | 3 | 4;
  label: string;
  color: string;
  feedback: string[];
}

export function passwordStrength(pwd: string): StrengthResult {
  const feedback: string[] = [];
  let score = 0;

  if (pwd.length >= 8)  score++; else feedback.push('على الأقل 8 أحرف');
  if (pwd.length >= 12) score++;
  if (/[a-z]/.test(pwd) && /[A-Z]/.test(pwd)) score++; else feedback.push('أحرف كبيرة وصغيرة');
  if (/\d/.test(pwd))   score++; else feedback.push('رقم على الأقل');
  if (/[^A-Za-z0-9]/.test(pwd)) score++; else feedback.push('رمز خاص (!@#$...)');

  // Penalize common patterns
  if (/^(?:password|123456|qwerty|admin|test)/i.test(pwd)) score = Math.min(score, 1);
  if (/^(.)\1+$/.test(pwd)) score = 0;

  const clamped = Math.min(4, Math.max(0, score)) as 0 | 1 | 2 | 3 | 4;
  const labels = ['ضعيفة جداً', 'ضعيفة', 'متوسطة', 'قوية', 'قوية جداً'];
  const colors = ['#EF4444', '#F59E0B', '#FCD34D', '#22C87A', '#10B981'];
  return { score: clamped, label: labels[clamped], color: colors[clamped], feedback };
}
