'use client';

import { useEffect, useState } from 'react';
import { MailConfig, DEFAULT_MAIL_CONFIG, isMailConfigured, parseDotEnv } from '@/lib/mail-config';
import { useStore } from '@/lib/store';
import { toast } from '@/components/ui/Toast';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function MailSettingsPage() {
  const { mailConfig, saveMailConfig, currentUser } = useStore();
  const isSuper = currentUser?.role === 'super';
  const [cfg, setCfg]   = useState<MailConfig>(DEFAULT_MAIL_CONFIG);
  const [saved, setSaved] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [envText, setEnvText] = useState('');

  // Hydrate the form from the database-backed config (shared across browsers).
  useEffect(() => {
    setCfg(mailConfig);
  }, [mailConfig]);

  function set<K extends keyof MailConfig>(key: K, value: MailConfig[K]) {
    setCfg((prev) => ({ ...prev, [key]: value }));
    setSaved(false);
  }

  async function save() {
    if (!isSuper) {
      toast('فقط المدير الرئيسي يمكنه حفظ إعدادات البريد', 'error');
      return;
    }
    if (!cfg.host || !cfg.username || !cfg.password || !cfg.fromAddress) {
      toast('أكمل الحقول الأساسية', 'error');
      return;
    }
    const ok = await saveMailConfig(cfg);
    if (ok) {
      setSaved(true);
      toast('✅ تم حفظ إعدادات SMTP في الخادم — متاحة على كل الأجهزة', 'success');
    } else {
      toast('❌ فشل حفظ الإعدادات', 'error');
    }
  }

  function importEnv() {
    if (!envText.trim()) { toast('ألصق محتوى ملف .env أولاً', 'error'); return; }
    const parsed = parseDotEnv(envText);
    setCfg((prev) => ({ ...prev, ...parsed }));
    setEnvText('');
    setSaved(false);
    toast(`✅ تم استيراد ${Object.keys(parsed).length} قيمة من .env`, 'success');
  }

  async function testConnection() {
    setTesting(true);
    try {
      const res = await fetch('/api/mail/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cfg),
      });
      const data = await res.json();
      if (data.ok) toast(data.message || '✅ الاتصال ناجح', 'success');
      else         toast(`❌ فشل الاتصال: ${data.error}`, 'error');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast(`❌ خطأ: ${msg}`, 'error');
    } finally {
      setTesting(false);
    }
  }

  async function sendTestMail() {
    if (!testTo.trim()) { toast('أدخل بريداً تجريبياً', 'error'); return; }
    if (!isMailConfigured(cfg)) { toast('أكمل الإعدادات واحفظها أولاً', 'error'); return; }
    setTesting(true);
    try {
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: cfg,
          to: testTo.trim(),
          subject: 'إيميل تجريبي — نظام النتائج',
          text: 'هذا إيميل اختبار من نظام نتائج كلية الإمام الكاظم. إذا وصلتك هذه الرسالة، فإن إعدادات SMTP تعمل بنجاح ✅',
        }),
      });
      const data = await res.json();
      if (data.ok) toast(`✅ تم إرسال إيميل تجريبي إلى ${testTo}`, 'success');
      else         toast(`❌ فشل الإرسال: ${data.error}`, 'error');
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast(`❌ خطأ: ${msg}`, 'error');
    } finally {
      setTesting(false);
    }
  }

  const ready = isMailConfigured(cfg);

  return (
    <div className="p-6 anim-fadeIn">
      <div className="mb-6">
        <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>إعدادات البريد الإلكتروني (SMTP)</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>
          أعدّ خادم SMTP لإرسال نتائج الطلاب مباشرةً من النظام بدون استخدام برنامج البريد الافتراضي.
        </p>
      </div>

      {/* Status banner */}
      <div
        className="rounded-2xl px-5 py-4 mb-5 flex items-center gap-3 text-sm"
        style={{
          background: ready ? 'var(--pass-g)' : 'var(--warn-g)',
          border: `1px solid ${ready ? 'rgba(34,200,122,0.3)' : 'rgba(245,158,11,0.3)'}`,
          color: ready ? 'var(--pass)' : 'var(--warn)',
        }}
      >
        <span style={{ fontSize: 20 }}>{ready ? '✓' : '⚠️'}</span>
        <div style={{ flex: 1, fontWeight: 600 }}>
          {ready
            ? `الإعدادات مكتملة — جاهز للإرسال من ${cfg.fromAddress}`
            : 'الإعدادات غير مكتملة — لا يمكن استخدام الإرسال التلقائي حتى تُكمل الحقول.'}
        </div>
        {saved && <span className="text-[11px]" style={{ color: 'var(--pass)' }}>💾 محفوظة</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Form */}
        <div className="lg:col-span-2 rounded-2xl p-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2.5 text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>⚙️</div>
            خادم SMTP
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label="MAIL_HOST" required>
              <input value={cfg.host} onChange={(e) => set('host', e.target.value)}
                placeholder="ikuc.edu.iq" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_PORT" required>
              <input type="number" value={cfg.port} onChange={(e) => set('port', Number(e.target.value) || 587)}
                placeholder="587" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_USERNAME" required>
              <input value={cfg.username} onChange={(e) => set('username', e.target.value)}
                placeholder="results" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_PASSWORD" required>
              <div style={{ position: 'relative' }}>
                <input
                  value={cfg.password} onChange={(e) => set('password', e.target.value)}
                  type={showPwd ? 'text' : 'password'} dir="ltr"
                  className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
                  style={{ ...FIELD_STYLE, paddingLeft: 44 }} />
                <button
                  type="button"
                  onClick={() => setShowPwd((p) => !p)}
                  className="absolute"
                  style={{ left: 8, top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: 'var(--ts)', cursor: 'pointer', fontSize: 16 }}
                  title={showPwd ? 'إخفاء' : 'إظهار'}
                >
                  {showPwd ? '🙈' : '👁'}
                </button>
              </div>
            </Field>

            <Field label="MAIL_ENCRYPTION">
              <select value={cfg.encryption} onChange={(e) => set('encryption', e.target.value as MailConfig['encryption'])}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE}>
                <option value="tls">TLS (STARTTLS — للبورت 587)</option>
                <option value="ssl">SSL (للبورت 465)</option>
                <option value="none">بدون تشفير</option>
              </select>
            </Field>

            <div /> {/* spacer */}

            <Field label="MAIL_FROM_ADDRESS" required>
              <input value={cfg.fromAddress} onChange={(e) => set('fromAddress', e.target.value)}
                placeholder="results@ikuc.edu.iq" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_FROM_NAME (الاسم العربي — يظهر في نص الإيميل)">
              <input value={cfg.fromName} onChange={(e) => set('fromName', e.target.value)}
                placeholder="كلية الإمام الكاظم"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_FROM_NAME_ASCII (موصى به — يمنع تحذير Gmail)">
              <input value={cfg.fromNameAscii || ''} onChange={(e) => set('fromNameAscii', e.target.value)}
                placeholder="IKC - Imam Al-Kadhum College" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>

            <Field label="MAIL_REPLY_TO (اختياري — للرد على الإيميل)">
              <input value={cfg.replyTo || ''} onChange={(e) => set('replyTo', e.target.value)}
                placeholder="info@ikuc.edu.iq" dir="ltr"
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
            </Field>
          </div>

          <div className="mt-3 rounded-xl px-4 py-3 text-[11px] leading-7" style={{ background: 'var(--info-g)', border: '1px solid rgba(59,130,246,0.25)', color: '#93C5FD' }}>
            ℹ️ Gmail يُحذِّر «<strong>abnormal characters</strong>» إذا كان اسم المُرسِل عربياً مع إيميل لاتيني.
            <br/>
            ضع اسماً <strong>لاتينياً</strong> في حقل <code style={{ color: 'var(--gold)' }}>MAIL_FROM_NAME_ASCII</code> — سيُستخدم في حقل المُرسِل لمنع التحذير، بينما يبقى الاسم العربي داخل نص الإيميل.
          </div>

          <div className="flex gap-3 mt-5 flex-wrap">
            <button onClick={save}
              className="gold-btn px-6 py-2.5 rounded-xl text-sm font-black"
              style={{ fontFamily: 'Cairo, sans-serif' }}>
              💾 حفظ الإعدادات
            </button>
            <button onClick={testConnection} disabled={testing}
              className="px-5 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: testing ? 'not-allowed' : 'pointer', opacity: testing ? 0.6 : 1 }}>
              {testing ? '⏳ جاري الفحص...' : '🔌 فحص الاتصال'}
            </button>
          </div>

          {/* Send test mail */}
          <div className="mt-6 pt-5" style={{ borderTop: '1px solid var(--border)' }}>
            <div className="text-xs font-bold mb-2" style={{ color: 'var(--ts)' }}>إرسال إيميل تجريبي</div>
            <div className="flex gap-2 items-stretch">
              <input value={testTo} onChange={(e) => setTestTo(e.target.value)}
                placeholder="أدخل بريداً للاختبار" dir="ltr"
                className="flex-1 rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
              <button onClick={sendTestMail} disabled={testing || !ready}
                className="gold-btn px-5 py-2.5 rounded-xl text-xs font-black whitespace-nowrap"
                style={{ fontFamily: 'Cairo, sans-serif', cursor: testing || !ready ? 'not-allowed' : 'pointer', opacity: testing || !ready ? 0.5 : 1 }}>
                📧 إرسال اختبار
              </button>
            </div>
          </div>
        </div>

        {/* Sidebar — import .env + tips */}
        <div className="space-y-5">
          {/* Import .env */}
          <div className="rounded-2xl p-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div className="text-sm font-bold mb-2" style={{ color: 'var(--tp)' }}>📥 استيراد من .env</div>
            <div className="text-[11px] leading-6 mb-3" style={{ color: 'var(--tm)' }}>
              ألصق محتوى ملف <code style={{ color: 'var(--gold)' }}>.env</code> (Laravel-style) لاستيراد القيم تلقائياً.
            </div>
            <textarea
              value={envText}
              onChange={(e) => setEnvText(e.target.value)}
              rows={7}
              dir="ltr"
              placeholder={`MAIL_HOST=ikuc.edu.iq\nMAIL_PORT=587\nMAIL_USERNAME=results\nMAIL_PASSWORD=...\nMAIL_FROM_ADDRESS=results@ikuc.edu.iq`}
              className="w-full rounded-xl px-3 py-2 text-[11px] outline-none resize-y"
              style={{ ...FIELD_STYLE, fontFamily: 'monospace' }}
            />
            <button onClick={importEnv}
              className="w-full mt-3 px-4 py-2 rounded-xl text-xs font-bold"
              style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.3)', color: 'var(--gold)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
              ⬇️ استيراد القيم
            </button>
          </div>

          {/* Tips */}
          <div className="rounded-2xl p-5 text-[11px] leading-7" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--tm)' }}>
            <div className="text-sm font-bold mb-2" style={{ color: 'var(--tp)' }}>💡 ملاحظات</div>
            <ul className="space-y-1" style={{ paddingInlineStart: 16, listStyleType: 'disc' }}>
              <li>المنفذ <strong style={{ color: 'var(--gold)' }}>587</strong> يحتاج <strong>TLS</strong>.</li>
              <li>المنفذ <strong style={{ color: 'var(--gold)' }}>465</strong> يحتاج <strong>SSL</strong>.</li>
              <li>الإعدادات تُحفظ في <strong style={{ color: 'var(--gold)' }}>الخادم</strong> ويضبطها المدير الرئيسي مرة واحدة — وتظهر تلقائياً على كل الأجهزة والمتصفحات.</li>
              <li>يمكن للمدير الرئيسي تعديلها في أي وقت من هذه الصفحة.</li>
              <li>لو فشل الفحص، تأكد من أن الخادم يقبل اتصالات من جهازك (firewall/whitelist).</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1" style={{ color: 'var(--ts)', fontFamily: 'monospace' }}>
        <span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>
        {label}{required && <span style={{ color: '#FCA5A5' }}> *</span>}
      </div>
      {children}
    </div>
  );
}
