'use client';

import { useState } from 'react';
import * as XLSX from 'xlsx';
import { useStore } from '@/lib/store';
import Badge from '@/components/ui/Badge';
import { toast } from '@/components/ui/Toast';
import { getVerdict } from '@/lib/data';
import { useRef } from 'react';
import { buildResultEmailHtml, buildResultEmailText } from '@/lib/mail-template';
import { useSettings } from '@/lib/settings';

type Mode = 'email' | 'code';

export default function SendPage() {
  const { getStudentList, markSent, toggleBlocked, mailConfig } = useStore();
  const { settings } = useSettings();
  const [search, setSearch] = useState('');
  const [modal, setModal] = useState<{ student: ReturnType<typeof getStudentList>[0]; mode: Mode } | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailName, setEmailName] = useState('');
  const [emailMsg, setEmailMsg] = useState('');
  const [mode, setMode] = useState<Mode>('email');

  const cancelRef = useRef(false);
  const [progress, setProgress] = useState<{ total: number, current: number, success: number, failed: number, isSending: boolean, paused: boolean } | null>(null);
  const [failedStudents, setFailedStudents] = useState<ReturnType<typeof getStudentList>>([]);

  const students = getStudentList().filter((s) => {
    const q = search.toLowerCase();
    return !q || s.name.includes(q) || s.code.toLowerCase().includes(q);
  });

  function openEmail(s: ReturnType<typeof getStudentList>[0]) {
    setEmailTo(s.email || '');
    setEmailName(s.name);
    setMode('email');
    setModal({ student: s, mode: 'email' });
  }

  function openCode(s: ReturnType<typeof getStudentList>[0]) {
    setMode('code');
    setModal({ student: s, mode: 'code' });
  }

  async function execSend() {
    if (mode === 'email') {
      if (!emailTo) { toast('أدخل البريد الإلكتروني', 'error'); return; }
      
      const config = mailConfig;
      if (!config.host || !config.username) {
        toast('يرجى ضبط إعدادات SMTP أولاً', 'error');
        return;
      }

      toast('جاري الإرسال...', 'info');
      try {
        const baseUrl = settings.systemUrl || (typeof window !== 'undefined' ? window.location.origin : '');
        const url = `${baseUrl.replace(/\/$/, '')}/student/${encodeURIComponent(modal!.student.code)}`;
        const opts = {
          student: modal!.student,
          resultUrl: url,
          collegeName: settings.collegeName,
          systemName: settings.systemName,
          academicYear: settings.academicYear,
        };
        const html = buildResultEmailHtml(opts);
        const text = buildResultEmailText(opts);

        const res = await fetch('/api/mail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config,
            to: emailTo,
            subject: modal?.student.blocked ? 'إشعار: نتيجتك محجوبة - كلية الإمام الكاظم' : 'كود الاستعلام عن نتيجتك - كلية الإمام الكاظم',
            text,
            html
          })
        });
        const data = await res.json();
        if (data.ok) {
          if (modal) markSent(modal.student.code);
          setModal(null);
          const note = modal?.student.blocked ? ' (محجوبة — راجع القسم العلمي)' : '';
          toast('✅ تم إرسال النتيجة إلى ' + emailTo + note, 'success');
        } else {
          toast('❌ فشل الإرسال: ' + data.error, 'error');
        }
      } catch (err) {
        toast('❌ حدث خطأ أثناء الإرسال', 'error');
      }
    } else {
      if (modal) navigator.clipboard.writeText(modal.student.code).then(() => toast('✅ تم نسخ الكود: ' + modal.student.code, 'success'));
    }
  }

  async function performBulkSend(studentsToProcess: ReturnType<typeof getStudentList>) {
    const config = mailConfig;
    if (!config.host || !config.username) {
      toast('يرجى ضبط إعدادات SMTP أولاً من صفحة الإعدادات', 'error');
      return;
    }
    
    setProgress({ total: studentsToProcess.length, current: 0, success: 0, failed: 0, isSending: true, paused: false });
    setFailedStudents([]);
    
    let successCount = 0;
    let failedCount = 0;
    const newFailed = [];
    
    for (let i = 0; i < studentsToProcess.length; i++) {
      if (cancelRef.current) {
        break;
      }
      
      const s = studentsToProcess[i];
      setProgress(prev => prev ? { ...prev, current: i + 1 } : prev);
      
      if (!s.email) {
        failedCount++;
        newFailed.push(s);
        setProgress(prev => prev ? { ...prev, failed: failedCount } : prev);
        continue;
      }
      
      try {
        const baseUrl = settings.systemUrl || (typeof window !== 'undefined' ? window.location.origin : '');
        const url = `${baseUrl.replace(/\/$/, '')}/student/${encodeURIComponent(s.code)}`;
        const opts = {
          student: s,
          resultUrl: url,
          collegeName: settings.collegeName,
          systemName: settings.systemName,
          academicYear: settings.academicYear,
        };
        const html = buildResultEmailHtml(opts);
        const text = buildResultEmailText(opts);
        const subject = s.blocked ? 'إشعار: نتيجتك محجوبة - كلية الإمام الكاظم' : 'كود الاستعلام عن نتيجتك - كلية الإمام الكاظم';

        const res = await fetch('/api/mail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ config, to: s.email, subject, text, html })
        });
        
        const data = await res.json();
        if (data.ok) {
          successCount++;
          markSent(s.code);
          setProgress(prev => prev ? { ...prev, success: successCount } : prev);
        } else {
          failedCount++;
          newFailed.push(s);
          setProgress(prev => prev ? { ...prev, failed: failedCount } : prev);
        }
      } catch (err) {
        failedCount++;
        newFailed.push(s);
        setProgress(prev => prev ? { ...prev, failed: failedCount } : prev);
      }
      
      // تأخير بسيط لمنع الحظر (Rate limit)
      await new Promise(r => setTimeout(r, 250));
    }
    
    setProgress(prev => prev ? { ...prev, isSending: false } : prev);
    setFailedStudents(newFailed);
    toast(`تم الانتهاء: نجاح ${successCount}، فشل ${failedCount}`, 'info');
  }

  function startBulkSend() {
    cancelRef.current = false;
    performBulkSend(getStudentList());
  }

  function retryFailed() {
    cancelRef.current = false;
    performBulkSend(failedStudents);
  }

  function stopSending() {
    cancelRef.current = true;
    setProgress(prev => prev ? { ...prev, isSending: false, paused: true } : prev);
  }

  function exportCodes() {
    const wb = XLSX.utils.book_new();
    const data = [['اسم الطالب', 'الكود الجامعي', 'المجموعة', 'الفرع', 'القرار', 'الإيميل', 'حالة النتيجة'],
      ...getStudentList().map((s) => [s.name, s.code, s.batch || '—', s.branch, getVerdict(s), s.email, s.blocked ? 'محجوبة — راجع القسم العلمي' : 'متاحة'])];
    const ws = XLSX.utils.aoa_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, ws, 'الأكواد');
    XLSX.writeFile(wb, 'ikc-codes-export.xlsx');
    toast('⬇️ تم تصدير الأكواد', 'info');
  }

  return (
    <div className="p-6 anim-fadeIn">
      <div className="mb-6">
        <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>إرسال النتائج</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>إرسال النتائج بالإيميل أو تصدير الأكواد</p>
      </div>

      {progress && (
        <div className="mb-6 p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="flex justify-between items-center mb-3">
            <div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>تقدم الإرسال: {progress.current} / {progress.total}</div>
            <div className="flex gap-2">
              {progress.isSending ? (
                <button onClick={stopSending} className="text-xs px-3 py-1.5 rounded-lg font-bold" style={{ background: 'var(--fail-g)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.2)', cursor: 'pointer' }}>إيقاف مؤقت</button>
              ) : failedStudents.length > 0 ? (
                <button onClick={retryFailed} className="text-xs px-3 py-1.5 rounded-lg font-bold" style={{ background: 'var(--gold-g)', color: 'var(--gold)', border: '1px solid rgba(212,168,67,0.2)', cursor: 'pointer' }}>إعادة إرسال الفاشلة ({failedStudents.length})</button>
              ) : null}
            </div>
          </div>
          <div className="w-full h-2 rounded-full overflow-hidden mb-3" style={{ background: 'var(--bg)' }}>
            <div className="h-full transition-all duration-300" style={{ width: `${(progress.current / progress.total) * 100}%`, background: 'var(--gold)' }} />
          </div>
          <div className="flex gap-4 text-xs font-bold" style={{ color: 'var(--tm)' }}>
            <div>✅ نجاح: <span style={{ color: 'var(--pass)' }}>{progress.success}</span></div>
            <div>❌ فشل: <span style={{ color: 'var(--fail)' }}>{progress.failed}</span></div>
          </div>
        </div>
      )}

      {/* Modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="rounded-2xl p-8 w-full max-w-[540px]" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
            <div className="flex items-center justify-between mb-5">
              <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>📧 إرسال النتيجة</div>
              <button onClick={() => setModal(null)} className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
            </div>

            {/* Mode selector */}
            <div className="grid grid-cols-2 gap-3 mb-5">
              {([['email', '📧', 'إرسال بالإيميل', 'مباشرة للطالب'], ['code', '🔑', 'تصدير كود', 'كود للاستعلام']] as const).map(([m, ic, t, s]) => (
                <div key={m} onClick={() => setMode(m)}
                  className="rounded-xl p-4 text-center cursor-pointer transition-all"
                  style={{ background: mode === m ? 'var(--gold-g)' : 'var(--card)', border: `2px solid ${mode === m ? 'var(--gold)' : 'var(--border2)'}` }}>
                  <div className="text-3xl mb-2">{ic}</div>
                  <div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>{t}</div>
                  <div className="text-[10px]" style={{ color: 'var(--tm)' }}>{s}</div>
                </div>
              ))}
            </div>

            {mode === 'email' ? (
              <>
                <div className="mb-4">
                  <div className="text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: 'var(--ts)' }}><span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>البريد الإلكتروني</div>
                  <input value={emailTo} onChange={(e) => setEmailTo(e.target.value)} dir="ltr" className="w-full rounded-xl px-4 py-2.5 text-sm outline-none" style={{ background: 'var(--card2)', border: '1.5px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }} />
                </div>
                <div className="mb-4">
                  <div className="text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: 'var(--ts)' }}><span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>اسم الطالب</div>
                  <input value={emailName} onChange={(e) => setEmailName(e.target.value)} className="w-full rounded-xl px-4 py-2.5 text-sm outline-none" style={{ background: 'var(--card2)', border: '1.5px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }} />
                </div>
                <div className="mb-4">
                  <div className="text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: 'var(--ts)' }}><span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>رسالة إضافية</div>
                  <textarea value={emailMsg} onChange={(e) => setEmailMsg(e.target.value)} rows={3} className="w-full rounded-xl px-4 py-2.5 text-sm outline-none resize-y" style={{ background: 'var(--card2)', border: '1.5px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }} placeholder="ملاحظات للطالب..." />
                </div>
              </>
            ) : (
              <div className="text-center py-4">
                <div className="text-xs mb-3" style={{ color: 'var(--tm)' }}>الكود الجامعي للطالب</div>
                <div className="text-2xl font-black py-4 px-6 rounded-xl mb-3" style={{ background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--gold)', fontFamily: 'monospace', letterSpacing: 4, direction: 'ltr' }}>
                  {modal.student.code}
                </div>
                <div className="text-xs" style={{ color: 'var(--tm)' }}>يستخدم الطالب هذا الكود في نظام الاستعلام</div>
              </div>
            )}

            <div className="flex gap-3 mt-5">
              <button onClick={execSend} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>
                {mode === 'email' ? '📧  إرسال الآن' : '📋  نسخ الكود'}
              </button>
              <button onClick={() => setModal(null)} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Quick actions */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div onClick={progress?.isSending ? undefined : startBulkSend} className={`rounded-2xl p-5 transition-all ${progress?.isSending ? 'opacity-50' : 'cursor-pointer hover:-translate-y-0.5'}`} style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="text-3xl mb-3">📧</div>
          <div className="text-lg font-black mb-1" style={{ color: 'var(--gold)' }}>إرسال جماعي تسلسلي</div>
          <div className="text-xs" style={{ color: 'var(--tm)' }}>إرسال الكود لجميع الطلاب بفاصل زمني لتجنب الحظر</div>
        </div>
        <div onClick={exportCodes} className="rounded-2xl p-5 cursor-pointer transition-all hover:-translate-y-0.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="text-3xl mb-3">🔑</div>
          <div className="text-lg font-black mb-1" style={{ color: 'var(--info)' }}>تصدير الأكواد</div>
          <div className="text-xs" style={{ color: 'var(--tm)' }}>تصدير ملف أكسل بجميع أكواد الطلاب</div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>📨 إرسال فردي</div>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="بحث..."
            className="rounded-xl px-3 py-2 text-xs outline-none w-48"
            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }} />
        </div>
        <div className="overflow-x-auto">
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                {['الطالب', 'الكود', 'المجموعة', 'الفرع', 'القرار', 'الإيميل', 'الحالة', 'حجب النتيجة', 'إجراء'].map((h) => (
                  <th key={h} style={{ textAlign: 'right', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {students.map((s, i) => {
                const verdict = getVerdict(s);
                return (
                  <tr key={s.code} style={{ borderBottom: i < students.length - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                    <td style={{ padding: '13px 16px' }}><div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>{s.name}</div></td>
                    <td style={{ padding: '13px 16px', fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)' }}>{s.code}</td>
                    <td style={{ padding: '13px 16px', fontSize: 11 }}>
                      {s.batch
                        ? <span style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 8, background: 'var(--gold-g)', color: 'var(--gold)', border: '1px solid rgba(212,168,67,0.25)', fontWeight: 600, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={s.batch}>{s.batch}</span>
                        : <span style={{ color: 'var(--tm)' }}>—</span>}
                    </td>
                    <td style={{ padding: '13px 16px', fontSize: 13, color: 'var(--ts)' }}>{s.branch}</td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}><Badge verdict={verdict} /></td>
                    <td style={{ padding: '13px 16px', fontSize: 11, color: 'var(--info)' }}>{s.email || '—'}</td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                      {s.sent
                        ? <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ background: 'var(--pass-g)', color: 'var(--pass)', border: '1px solid rgba(34,200,122,0.25)' }}>✓ أُرسل</span>
                        : <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg" style={{ background: 'var(--hover)', color: 'var(--tm)', border: '1px solid var(--border)' }}>لم يُرسل</span>
                      }
                    </td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                      <button
                        onClick={() => toggleBlocked(s.code)}
                        title={s.blocked ? 'إلغاء الحجب' : 'حجب النتيجة'}
                        className="text-[11px] font-bold px-3 py-1.5 rounded-lg transition-all"
                        style={s.blocked
                          ? { background: 'var(--fail-g)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.4)', cursor: 'pointer' }
                          : { background: 'var(--hover)', color: 'var(--tm)', border: '1px solid var(--border2)', cursor: 'pointer' }}
                      >
                        {s.blocked ? '🚫 محجوبة' : '🔓 متاحة'}
                      </button>
                    </td>
                    <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: 5, justifyContent: 'center' }}>
                        <button onClick={() => openEmail(s)} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', cursor: 'pointer' }}>📧</button>
                        <button onClick={() => openCode(s)} className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', cursor: 'pointer' }}>🔑</button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
