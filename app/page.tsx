'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getStudentResultAction, getPublicStudentCountAction } from '@/lib/actions';


export default function HomePage() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [total, setTotal] = useState(0);
  const router = useRouter();

  useEffect(() => {
    getPublicStudentCountAction().then(setTotal).catch(() => {});
  }, []);

  async function doSearch() {
    // Normalize: trim, strip internal whitespace, uppercase, convert Arabic-Indic digits to ASCII
    const arabicDigits: Record<string, string> = { '٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9' };
    const normalized = code
      .trim()
      .replace(/\s+/g, '')
      .replace(/[٠-٩]/g, (d) => arabicDigits[d] || d)
      .toUpperCase();
    if (!normalized) return;
    setError(false);
    setLoading(true);
    // The lookup happens on the server and returns ONLY this one student's
    // result — the browser never receives the rest of the database.
    try {
      const result = await getStudentResultAction(normalized);
      if (result) { router.push(`/student/${encodeURIComponent(result.code)}`); return; }
      setError(true);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-[calc(100vh-90px)] flex flex-col items-center justify-center px-4 sm:px-5 py-8 sm:py-10 relative overflow-hidden">
      <div className="absolute pointer-events-none" style={{ top: -200, right: -200, width: 600, height: 600, background: 'rgba(212,168,67,0.05)', borderRadius: '50%', filter: 'blur(80px)' }} />
      <div className="absolute pointer-events-none" style={{ bottom: -150, left: -100, width: 400, height: 400, background: 'rgba(34,200,122,0.04)', borderRadius: '50%', filter: 'blur(60px)' }} />

      <div className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-semibold px-3 sm:px-4 py-1 sm:py-1.5 rounded-full mb-4 sm:mb-5" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.3)', color: 'var(--gold-light)' }}>
        <span className="anim-pulse w-1.5 h-1.5 rounded-full inline-block" style={{ background: 'var(--gold-light)' }} />
        نتائج الفصل الدراسي
      </div>

      <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-center mb-2 leading-tight px-2">
        الاستعلام عن <span className="gold-text">النتائج الدراسية</span>
      </h1>
      <p className="text-xs sm:text-sm text-center mb-8 sm:mb-12 leading-6 sm:leading-8 px-4" style={{ color: 'var(--ts)' }}>
        أدخل الكود الجامعي الخاص بك للاطلاع على نتائجك التفصيلية
      </p>

      <div className="w-full max-w-[520px] relative z-10" style={{ background: 'var(--card)', border: '1px solid var(--border2)', borderRadius: 22, padding: '24px 20px', boxShadow: '0 32px 64px rgba(0,0,0,0.45)' }}>
        <div className="p-0 sm:p-9">
          <div className="text-[10px] sm:text-xs font-bold mb-2 flex items-center gap-1.5" style={{ color: 'var(--ts)' }}>
            <span className="inline-block w-[3px] h-[11px] sm:h-[13px] rounded-sm" style={{ background: 'var(--gold)' }} />
            الكود الجامعي
          </div>
          <input
            value={code}
            onChange={(e) => { setCode(e.target.value); setError(false); }}
            onKeyDown={(e) => e.key === 'Enter' && doSearch()}
            placeholder="أدخل الكود الجامعي هنا"
            dir="ltr" maxLength={40}
            className="w-full h-12 sm:h-14 rounded-xl text-base sm:text-lg text-center mb-4 outline-none transition-all"
            style={{ background: 'var(--card2)', border: `1.5px solid ${error ? 'var(--fail)' : 'var(--border2)'}`, color: 'var(--tp)', fontFamily: 'Cairo, monospace', letterSpacing: 2, padding: '0 15px' }}
          />
          <button onClick={doSearch} disabled={loading} className="w-full rounded-xl font-black flex items-center justify-center gap-2 gold-btn" style={{ height: 48, fontFamily: 'Cairo, sans-serif' }}>
            {loading ? <span className="anim-spin w-5 h-5 rounded-full inline-block" style={{ border: '2.5px solid rgba(11,15,25,0.3)', borderTopColor: '#0B0F19' }} /> : '🔍  بحث عن النتيجة'}
          </button>
          {error && <div className="mt-3 text-[11px] sm:text-sm text-center rounded-xl px-4 py-2.5 sm:py-3" style={{ background: 'var(--fail-g)', border: '1px solid rgba(239,68,68,0.25)', color: '#FCA5A5' }}>⚠️ لم يتم العثور على الكود. تحقق من الكود أو تواصل مع القسم.</div>}

        </div>
      </div>

      <div className="flex gap-6 sm:gap-9 mt-10 sm:mt-12 relative z-10">
        {[{ val: total || 1240, lbl: 'طالب مسجل' }, { val: 11, lbl: 'فرع' }, { val: 8, lbl: 'قسم علمي' }].map((s) => (
          <div key={s.lbl} className="text-center">
            <div className="text-2xl sm:text-3xl font-black gold-text leading-none">{s.val}</div>
            <div className="text-[9px] sm:text-[10px] mt-1" style={{ color: 'var(--tm)' }}>{s.lbl}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
