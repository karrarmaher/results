'use client';

import { useState, useMemo, useEffect } from 'react';
import Link from 'next/link';
import { useStore, BatchSummary } from '@/lib/store';
import { Student } from '@/types';
import { toast } from '@/components/ui/Toast';
import { isMailConfigured } from '@/lib/mail-config';
import { buildResultEmailHtml, buildResultEmailText } from '@/lib/mail-template';
import { useSettings } from '@/lib/settings';

type Filter = 'all' | 'unsent' | 'sent';
type Method = 'smtp' | 'mailto';

export default function BatchSendModal({ batch, onClose }: { batch: BatchSummary; onClose: () => void }) {
  const { getStudentList, markSent, mailConfig: mailCfg } = useStore();
  const { settings } = useSettings();
  const [filter, setFilter] = useState<Filter>('all');
  const [search, setSearch] = useState('');
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [method, setMethod] = useState<Method>('smtp');

  useEffect(() => {
    setMethod(isMailConfigured(mailCfg) ? 'smtp' : 'mailto');
  }, [mailCfg]);

  const smtpReady = isMailConfigured(mailCfg);

  const students = useMemo(
    () => getStudentList().filter((s) => (s.batch || '— بدون مجموعة —') === batch.name),
    [getStudentList, batch.name]
  );

  const counts = useMemo(() => {
    const total = students.length;
    const sent = students.filter((s) => s.sent).length;
    const blocked = students.filter((s) => s.blocked).length;
    return { total, sent, unsent: total - sent, blocked };
  }, [students]);

  const filtered = students.filter((s) => {
    if (filter === 'sent'   && !s.sent) return false;
    if (filter === 'unsent' && s.sent)  return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q);
  });

  // Build the public lookup URL using the student code (browser-only)
  function buildResultUrl(s: Student): string {
    const baseUrl = settings.systemUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    return `${baseUrl.replace(/\/$/, '')}/student/${encodeURIComponent(s.code)}`;
  }

  function buildBody(s: Student): { text: string; html: string } {
    const url = buildResultUrl(s);
    const opts = {
      student: s,
      resultUrl: url,
      collegeName: settings.collegeName,
      systemName:  settings.systemName,
      academicYear: settings.academicYear,
    };
    return {
      text: buildResultEmailText(opts),
      html: buildResultEmailHtml(opts),
    };
  }

  async function sendViaSmtp(s: Student): Promise<boolean> {
    try {
      const { text, html } = buildBody(s);
      const res = await fetch('/api/mail/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          config: mailCfg,
          to: s.email,
          subject: s.blocked ? 'إشعار: نتيجتك محجوبة - كلية الإمام الكاظم' : 'كود الاستعلام عن نتيجتك - كلية الإمام الكاظم',
          text,
          html,
        }),
      });
      const data = await res.json();
      if (data.ok) return true;
      toast(`❌ فشل إرسال ${s.name}: ${data.error || 'خطأ غير معروف'}`, 'error');
      return false;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      toast(`❌ خطأ شبكة (${s.name}): ${msg}`, 'error');
      return false;
    }
  }

  function openMailto(s: Student) {
    const { text } = buildBody(s);
    const subject = encodeURIComponent(s.blocked ? 'إشعار: نتيجتك محجوبة - كلية الإمام الكاظم' : 'كود الاستعلام عن نتيجتك - كلية الإمام الكاظم');
    const body = encodeURIComponent(text);
    window.open(`mailto:${s.email}?subject=${subject}&body=${body}`, '_blank');
  }

  async function sendOne(s: Student) {
    if (!s.email) { toast(`لا يوجد بريد إلكتروني للطالب ${s.name}`, 'error'); return; }
    setBusyCode(s.code);
    try {
      if (method === 'smtp') {
        if (!smtpReady) {
          toast('إعدادات SMTP غير مكتملة — انتقل إلى «إعدادات البريد»', 'error');
          return;
        }
        const ok = await sendViaSmtp(s);
        if (ok) {
          markSent(s.code);
          toast(`✅ أُرسل إلى ${s.name} (${s.email})`, 'success');
        }
      } else {
        openMailto(s);
        markSent(s.code);
        toast(`📨 تم تحضير الإيميل وتعليم ${s.name} كمُرسل`, 'success');
      }
    } finally {
      setBusyCode(null);
    }
  }

  async function resendOne(s: Student) {
    if (!confirm(`الطالب «${s.name}» تم إرساله مسبقاً.\n\nهل تريد إعادة الإرسال؟`)) return;
    await sendOne(s);
  }

  async function sendAllUnsent() {
    const targets = students.filter((s) => !s.sent && s.email);
    if (targets.length === 0) { toast('لا يوجد طلاب يحتاجون إرسالاً', 'info'); return; }
    if (method === 'smtp' && !smtpReady) {
      toast('إعدادات SMTP غير مكتملة — انتقل إلى «إعدادات البريد»', 'error');
      return;
    }
    if (!confirm(`سيتم إرسال ${targets.length} إيميل عبر ${method === 'smtp' ? 'خادم SMTP' : 'برنامج البريد المحلي'}. متابعة؟`)) return;

    if (method === 'smtp') {
      let ok = 0, fail = 0;
      for (const s of targets) {
        setBusyCode(s.code);
        const success = await sendViaSmtp(s);
        if (success) { markSent(s.code); ok++; } else { fail++; }
      }
      setBusyCode(null);
      toast(`✅ تم إرسال ${ok} نجاح${fail ? ` — ${fail} فشل` : ''}`, fail ? 'info' : 'success');
    } else {
      targets.forEach((s, i) => {
        setTimeout(() => {
          openMailto(s);
          markSent(s.code);
        }, i * 250);
      });
      toast(`✅ جاري التحضير لإرسال ${targets.length} إيميل`, 'success');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
      <div className="rounded-2xl w-full max-w-[860px] max-h-[92vh] overflow-hidden flex flex-col" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>

        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border)' }}>
          <div>
            <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>
              📧 إرسال نتائج المجموعة
            </div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--tm)' }}>
              <span style={{ color: 'var(--gold)', fontWeight: 700 }}>🏷️ {batch.name}</span>
              {' — '}{batch.dept || '—'} • المرحلة {batch.stage || '—'}
            </div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
        </div>

        {/* Method selector */}
        <div className="px-6 py-3 flex items-center justify-between gap-3 flex-wrap" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="text-xs flex items-center gap-2" style={{ color: 'var(--ts)' }}>
            <span>طريقة الإرسال:</span>
            <div className="flex gap-1.5 p-1 rounded-lg" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
              <button
                onClick={() => setMethod('smtp')}
                disabled={!smtpReady}
                className="px-3 py-1.5 rounded-md text-[11px] font-bold"
                title={smtpReady ? 'إرسال مباشر عبر خادم SMTP' : 'إعدادات SMTP غير مكتملة'}
                style={{
                  background: method === 'smtp' ? 'var(--gold)' : 'transparent',
                  color: method === 'smtp' ? '#0B0F19' : (smtpReady ? 'var(--ts)' : 'var(--tm)'),
                  border: 'none',
                  cursor: smtpReady ? 'pointer' : 'not-allowed',
                  fontFamily: 'Cairo, sans-serif',
                  opacity: smtpReady ? 1 : 0.5,
                }}>
                ⚡ SMTP {smtpReady ? '✓' : '✗'}
              </button>
              <button
                onClick={() => setMethod('mailto')}
                className="px-3 py-1.5 rounded-md text-[11px] font-bold"
                title="فتح برنامج البريد الافتراضي"
                style={{
                  background: method === 'mailto' ? 'var(--gold)' : 'transparent',
                  color: method === 'mailto' ? '#0B0F19' : 'var(--ts)',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'Cairo, sans-serif',
                }}>
                📨 برنامج البريد
              </button>
            </div>
          </div>
          <div className="text-[11px]" style={{ color: 'var(--tm)' }}>
            {method === 'smtp' && smtpReady && <>📤 من <strong style={{ color: 'var(--gold)' }}>{mailCfg.fromAddress}</strong> عبر <code>{mailCfg.host}:{mailCfg.port}</code></>}
            {method === 'smtp' && !smtpReady && (
              <Link href="/admin/mail" className="no-underline" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                ⚙️ اضبط إعدادات SMTP أولاً ←
              </Link>
            )}
            {method === 'mailto' && '🖥️ سيفتح برنامج البريد المحلي على جهازك'}
          </div>
        </div>

        {/* Stat bar */}
        <div className="px-6 py-3 grid grid-cols-4 gap-3" style={{ borderBottom: '1px solid var(--border)', background: 'rgba(255,255,255,0.02)' }}>
          {[
            { lbl: 'إجمالي', val: counts.total,   color: 'var(--gold)' },
            { lbl: 'مُرسل',  val: counts.sent,    color: 'var(--pass)' },
            { lbl: 'لم يُرسل', val: counts.unsent, color: 'var(--warn)' },
            { lbl: 'محجوب',  val: counts.blocked, color: '#FCA5A5' },
          ].map((s) => (
            <div key={s.lbl} className="text-center">
              <div className="text-2xl font-black" style={{ color: s.color, lineHeight: 1 }}>{s.val}</div>
              <div className="text-[10px] mt-1" style={{ color: 'var(--tm)' }}>{s.lbl}</div>
            </div>
          ))}
        </div>

        {/* Toolbar */}
        <div className="px-6 py-3 flex items-center justify-between gap-3 flex-wrap" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex gap-1.5 p-1 rounded-xl" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
            {([
              ['all', 'الكل', counts.total],
              ['unsent', 'لم يُرسل', counts.unsent],
              ['sent', 'مُرسل', counts.sent],
            ] as const).map(([f, lbl, n]) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                style={{
                  background: filter === f ? 'var(--gold)' : 'transparent',
                  color: filter === f ? '#0B0F19' : 'var(--ts)',
                  border: 'none',
                  cursor: 'pointer',
                  fontFamily: 'Cairo, sans-serif',
                }}
              >
                {lbl} ({n})
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث..."
              className="rounded-xl px-3 py-2 text-xs outline-none"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif', minWidth: 180 }}
            />
            <button
              onClick={sendAllUnsent}
              disabled={counts.unsent === 0}
              className="gold-btn px-4 py-2 rounded-xl text-xs font-black"
              style={{ fontFamily: 'Cairo, sans-serif', opacity: counts.unsent === 0 ? 0.4 : 1, cursor: counts.unsent === 0 ? 'not-allowed' : 'pointer' }}
            >
              📧 إرسال للجميع غير المُرسَل ({counts.unsent})
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="flex-1 overflow-auto">
          {filtered.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-5xl mb-3 opacity-50">📭</div>
              <div className="text-sm font-bold mb-1" style={{ color: 'var(--ts)' }}>لا يوجد طلاب يطابقون الفلتر</div>
            </div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead style={{ position: 'sticky', top: 0, background: 'var(--surface)', zIndex: 1 }}>
                <tr>
                  {['#', 'الطالب', 'الكود', 'الإيميل', 'الحالة', 'إجراء'].map((h) => (
                    <th key={h} style={{ textAlign: 'right', padding: '10px 14px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((s, i) => {
                  const blocked = !!s.blocked;
                  return (
                    <tr key={s.code} style={{ borderBottom: '1px solid rgba(31,45,69,0.4)' }}>
                      <td style={{ padding: '10px 14px', fontSize: 11, color: 'var(--tm)' }}>{i + 1}</td>
                      <td style={{ padding: '10px 14px' }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tp)' }}>{s.name}</div>
                      </td>
                      <td style={{ padding: '10px 14px', fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)', direction: 'ltr' }}>{s.code}</td>
                      <td style={{ padding: '10px 14px', fontSize: 11, color: 'var(--info)', direction: 'ltr' }}>{s.email || <span style={{ color: 'var(--tm)' }}>—</span>}</td>
                      <td style={{ padding: '10px 14px' }}>
                        {blocked ? (
                          <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 8, background: 'var(--fail-g)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.3)', fontSize: 10, fontWeight: 700 }}>🚫 محجوب</span>
                        ) : s.sent ? (
                          <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 8, background: 'var(--pass-g)', color: 'var(--pass)', border: '1px solid rgba(34,200,122,0.3)', fontSize: 10, fontWeight: 700 }}>✓ مُرسل</span>
                        ) : (
                          <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 8, background: 'var(--hover)', color: 'var(--tm)', border: '1px solid var(--border2)', fontSize: 10, fontWeight: 700 }}>لم يُرسل</span>
                        )}
                      </td>
                      <td style={{ padding: '10px 14px' }}>
                        {s.sent ? (
                          <button
                            onClick={() => resendOne(s)}
                            disabled={busyCode === s.code || !s.email}
                            className="text-[11px] font-bold px-3 py-1.5 rounded-lg"
                            style={{
                              background: 'var(--card2)',
                              border: '1px solid var(--border2)',
                              color: 'var(--ts)',
                              cursor: busyCode === s.code || !s.email ? 'not-allowed' : 'pointer',
                              opacity: !s.email ? 0.4 : 1,
                              fontFamily: 'Cairo, sans-serif',
                            }}
                          >
                            🔁 إعادة الإرسال
                          </button>
                        ) : (
                          <button
                            onClick={() => sendOne(s)}
                            disabled={busyCode === s.code || !s.email}
                            className="text-[11px] font-black px-3 py-1.5 rounded-lg"
                            style={{
                              background: !s.email ? 'var(--card2)' : 'var(--gold)',
                              border: `1px solid ${!s.email ? 'var(--border2)' : 'var(--gold)'}`,
                              color: !s.email ? 'var(--tm)' : '#0B0F19',
                              cursor: busyCode === s.code || !s.email ? 'not-allowed' : 'pointer',
                              opacity: !s.email ? 0.5 : 1,
                              fontFamily: 'Cairo, sans-serif',
                            }}
                          >
                            📧 إرسال
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 flex items-center justify-between text-[11px]" style={{ borderTop: '1px solid var(--border)', color: 'var(--tm)' }}>
          <span>
            {method === 'smtp'
              ? '⚡ الإرسال مباشر عبر خادم SMTP — لا حاجة لفتح برنامج بريد'
              : '💡 الإرسال يفتح برنامج البريد الافتراضي مع نص النتيجة جاهز'}
          </span>
          <button onClick={onClose} className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إغلاق</button>
        </div>
      </div>
    </div>
  );
}
