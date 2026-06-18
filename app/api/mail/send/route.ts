import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import path from 'path';
import fs from 'fs';
import type { MailConfig } from '@/lib/mail-config';
import {
  validateEmail,
  stripHeaderInjection,
  isInternalHost,
  isAllowedSmtpPort,
  checkRateLimit,
  getClientIp,
  isSameOrigin,
  tooLarge,
  safeErrorMessage,
} from '@/lib/security';
import { getSession } from '@/lib/session';

export const runtime = 'nodejs';

// 1 MB cap on body — prevents memory-exhaustion DoS via huge JSON
const MAX_BODY_BYTES = 1 * 1024 * 1024;
// 1000 sends per IP per minute - allowed for batch results
const RATE_MAX = 1000;
const RATE_WINDOW_MS = 60 * 1000;
// Subject and text caps — defends against using us as a free relay for huge spam
const MAX_SUBJECT = 300;
const MAX_TEXT = 100_000;
const MAX_HTML = 500_000;

interface SendRequest {
  config: MailConfig;
  to: string;
  subject: string;
  text: string;
  html?: string;
}

function buildTransport(cfg: MailConfig) {
  const secure = cfg.encryption === 'ssl' || cfg.port === 465;
  const requireTLS = cfg.encryption === 'tls' && !secure;
  return nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure,
    requireTLS,
    auth: { user: cfg.username, pass: cfg.password },
    tls: { rejectUnauthorized: false },
    name: cfg.fromAddress.split('@')[1] || undefined,
    // Hard timeouts so we don't tie up the server on slow/black-holed SMTP servers
    connectionTimeout: 15_000,
    greetingTimeout:   10_000,
    socketTimeout:     30_000,
  });
}

function buildFromAddress(cfg: MailConfig) {
  const name = stripHeaderInjection(
    (cfg.fromNameAscii && cfg.fromNameAscii.trim()) || cfg.fromName || ''
  );
  if (!name) return cfg.fromAddress;
  return { name, address: cfg.fromAddress };
}

function generateMessageId(domain: string): string {
  const random = Math.random().toString(36).slice(2) + Date.now().toString(36);
  return `<${random}@${domain.replace(/[^A-Za-z0-9.\-]/g, '')}>`;
}

export async function POST(req: Request) {
  // 0. Authentication — only logged-in admins may send mail.
  if (!(await getSession())) {
    return NextResponse.json({ ok: false, error: 'غير مصرح: يجب تسجيل الدخول' }, { status: 401 });
  }

  // 1. CSRF / origin check
  if (!isSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: 'الطلب من مصدر غير مصرَّح به' }, { status: 403 });
  }

  // 2. Body size guard
  if (tooLarge(req, MAX_BODY_BYTES)) {
    return NextResponse.json({ ok: false, error: 'حجم الطلب كبير جداً' }, { status: 413 });
  }

  // 3. Rate limit (per IP)
  const ip = getClientIp(req);
  const rl = checkRateLimit(`mail:send:${ip}`, RATE_MAX, RATE_WINDOW_MS);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `محاولات إرسال كثيرة. حاول بعد ${rl.retryAfterSec}s` },
      { status: 429, headers: { 'Retry-After': String(rl.retryAfterSec) } },
    );
  }

  // 4. Parse + validate body
  let body: SendRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: 'صيغة JSON غير صحيحة' }, { status: 400 });
  }
  const { config, to, subject, text, html } = body || ({} as SendRequest);
  if (!config || typeof config !== 'object') {
    return NextResponse.json({ ok: false, error: 'الإعدادات مفقودة' }, { status: 400 });
  }

  // 5. SMTP config validation
  if (!config.host || !config.username || !config.password || !config.fromAddress) {
    return NextResponse.json({ ok: false, error: 'إعدادات SMTP ناقصة' }, { status: 400 });
  }
  if (isInternalHost(config.host)) {
    return NextResponse.json({ ok: false, error: 'مضيف SMTP غير مسموح به' }, { status: 400 });
  }
  if (!Number.isFinite(config.port) || !isAllowedSmtpPort(config.port)) {
    return NextResponse.json({ ok: false, error: 'منفذ SMTP غير مسموح به' }, { status: 400 });
  }
  const fromAddr = validateEmail(config.fromAddress);
  if (!fromAddr) {
    return NextResponse.json({ ok: false, error: 'عنوان المُرسِل غير صالح' }, { status: 400 });
  }

  // 6. Recipient + content validation
  const recipient = validateEmail(to);
  if (!recipient) {
    return NextResponse.json({ ok: false, error: 'بريد المستقبل غير صالح' }, { status: 400 });
  }
  const cleanSubject = stripHeaderInjection(subject || '').slice(0, MAX_SUBJECT);
  if (!cleanSubject) {
    return NextResponse.json({ ok: false, error: 'العنوان مطلوب' }, { status: 400 });
  }
  const cleanText = (text || '').slice(0, MAX_TEXT);
  if (!cleanText) {
    return NextResponse.json({ ok: false, error: 'محتوى الرسالة مطلوب' }, { status: 400 });
  }
  const cleanHtml = html ? String(html).slice(0, MAX_HTML) : undefined;

  // Reply-To validation (optional)
  const replyTo = config.replyTo ? (validateEmail(config.replyTo) || fromAddr) : fromAddr;

  try {
    const transporter = buildTransport({ ...config, fromAddress: fromAddr });
    const senderDomain = fromAddr.split('@')[1] || 'localhost';

    const attachments: Array<{ filename: string; path: string; cid: string }> = [];
    const logoPath = path.join(process.cwd(), 'public', 'Logo-email.svg');
    if (fs.existsSync(logoPath)) {
      attachments.push({ filename: 'logo.svg', path: logoPath, cid: 'ikc-logo' });
    }

    const info = await transporter.sendMail({
      from: buildFromAddress({ ...config, fromAddress: fromAddr }),
      to: recipient,
      envelope: { from: fromAddr, to: recipient },
      sender: fromAddr,
      subject: cleanSubject,
      text: cleanText,
      ...(cleanHtml ? { html: cleanHtml } : {}),
      attachments,
      messageId: generateMessageId(senderDomain),
      date: new Date(),
      replyTo,
      headers: {
        'X-Mailer': 'IKC Results System v1.0',
        'X-Priority': '3',
        'X-Auto-Response-Suppress': 'OOF, AutoReply',
        'Content-Language': 'ar-IQ',
        'Auto-Submitted': 'auto-generated',
      },
      textEncoding: 'base64',
    });

    return NextResponse.json({ ok: true, messageId: info.messageId, accepted: info.accepted });
  } catch (e: unknown) {
    // Log full error server-side, return sanitized message to client
    console.error('[mail/send] error:', e);
    return NextResponse.json(
      { ok: false, error: safeErrorMessage(e, 'فشل إرسال الإيميل') },
      { status: 500 },
    );
  }
}
