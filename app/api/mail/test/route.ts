import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import type { MailConfig } from '@/lib/mail-config';
import {
  isInternalHost,
  isAllowedSmtpPort,
  validateEmail,
  checkRateLimit,
  getClientIp,
  isSameOrigin,
  tooLarge,
  safeErrorMessage,
} from '@/lib/security';
import { getSession } from '@/lib/session';

export const runtime = 'nodejs';

const MAX_BODY_BYTES = 64 * 1024;
const RATE_MAX = 10;
const RATE_WINDOW_MS = 60 * 1000;

export async function POST(req: Request) {
  if (!(await getSession())) {
    return NextResponse.json({ ok: false, error: 'غير مصرح: يجب تسجيل الدخول' }, { status: 401 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: 'الطلب من مصدر غير مصرَّح به' }, { status: 403 });
  }
  if (tooLarge(req, MAX_BODY_BYTES)) {
    return NextResponse.json({ ok: false, error: 'حجم الطلب كبير جداً' }, { status: 413 });
  }

  const ip = getClientIp(req);
  const rl = checkRateLimit(`mail:test:${ip}`, RATE_MAX, RATE_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `محاولات فحص كثيرة. حاول بعد ${rl.retryAfterSec}s` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  let cfg: MailConfig;
  try {
    cfg = (await req.json()) as MailConfig;
  } catch {
    return NextResponse.json({ ok: false, error: 'صيغة JSON غير صحيحة' }, { status: 400 });
  }

  if (!cfg.host || !cfg.username || !cfg.password) {
    return NextResponse.json({ ok: false, error: 'الحقول الأساسية ناقصة (host/username/password)' }, { status: 400 });
  }
  if (isInternalHost(cfg.host)) {
    return NextResponse.json({ ok: false, error: 'مضيف SMTP غير مسموح به' }, { status: 400 });
  }
  if (!Number.isFinite(cfg.port) || !isAllowedSmtpPort(cfg.port)) {
    return NextResponse.json({ ok: false, error: 'منفذ SMTP غير مسموح به' }, { status: 400 });
  }
  if (cfg.fromAddress && !validateEmail(cfg.fromAddress)) {
    return NextResponse.json({ ok: false, error: 'عنوان المُرسِل غير صالح' }, { status: 400 });
  }

  const secure = cfg.encryption === 'ssl' || cfg.port === 465;
  const requireTLS = cfg.encryption === 'tls' && !secure;
  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure,
    requireTLS,
    auth: { user: cfg.username, pass: cfg.password },
    tls: { rejectUnauthorized: false },
    connectionTimeout: 10_000,
    greetingTimeout:   8_000,
    socketTimeout:     15_000,
  });

  try {
    await transporter.verify();
    return NextResponse.json({ ok: true, message: 'الاتصال بخادم SMTP ناجح ✅' });
  } catch (e: unknown) {
    console.error('[mail/test] error:', e);
    return NextResponse.json({ ok: false, error: safeErrorMessage(e, 'فشل الاتصال بـ SMTP') }, { status: 500 });
  }
}
