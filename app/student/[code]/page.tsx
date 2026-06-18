'use client';

import { use, useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSettings } from '@/lib/settings';
import { getVerdict, Evaluation } from '@/lib/data';
import { getStudentResultAction, PublicResult } from '@/lib/actions';
import Badge from '@/components/ui/Badge';
import Celebration from '@/components/student/Celebration';

const EVAL_STYLE: Record<Evaluation['tone'], { bg: string; color: string; border: string }> = {
  excellent: { bg: 'linear-gradient(135deg,rgba(34,200,122,0.25),rgba(34,200,122,0.10))', color: '#34D399', border: 'rgba(34,200,122,0.4)' },
  verygood:  { bg: 'linear-gradient(135deg,rgba(59,130,246,0.25),rgba(59,130,246,0.10))', color: '#60A5FA', border: 'rgba(59,130,246,0.4)' },
  good:      { bg: 'linear-gradient(135deg,rgba(212,168,67,0.25),rgba(212,168,67,0.10))', color: '#FCD34D', border: 'rgba(212,168,67,0.4)' },
  medium:    { bg: 'linear-gradient(135deg,rgba(249,115,22,0.25),rgba(249,115,22,0.10))', color: '#FB923C', border: 'rgba(249,115,22,0.4)' },
  pass:      { bg: 'linear-gradient(135deg,rgba(168,168,168,0.25),rgba(168,168,168,0.10))', color: '#D1D5DB', border: 'rgba(168,168,168,0.4)' },
  fail:      { bg: 'linear-gradient(135deg,rgba(239,68,68,0.25),rgba(239,68,68,0.10))', color: '#FCA5A5', border: 'rgba(239,68,68,0.4)' },
};

export default function StudentResultPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const { settings } = useSettings();
  const router = useRouter();

  const [student, setStudent] = useState<PublicResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [semFilter, setSemFilter] = useState<0 | 1 | 2>(0);
  const [showCelebration, setShowCelebration] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    getStudentResultAction(decodeURIComponent(code))
      .then((res) => { if (alive) { setStudent(res); setLoading(false); } })
      .catch(() => { if (alive) { setStudent(null); setLoading(false); } });
    return () => { alive = false; };
  }, [code]);

  useEffect(() => {
    if (student && !student.blocked) {
      setTimeout(() => setShowCelebration(true), 400);
    }
  }, [student]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <span className="anim-spin w-10 h-10 rounded-full inline-block" style={{ border: '3px solid var(--border2)', borderTopColor: 'var(--gold)' }} />
        <div className="text-sm font-bold" style={{ color: 'var(--tm)' }}>جارٍ تحميل النتيجة…</div>
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="text-6xl">🔍</div>
        <div className="text-lg font-bold" style={{ color: 'var(--ts)' }}>الطالب غير موجود</div>
        <button onClick={() => router.push('/')} className="gold-btn px-6 py-2 rounded-xl text-sm font-black" style={{ fontFamily: 'Cairo, sans-serif' }}>← عودة للبحث</button>
      </div>
    );
  }

  if (student.blocked) {
    return (
      <div className="max-w-[720px] mx-auto px-5 py-10 anim-fadeIn">
        <div className="flex items-center justify-between mb-6">
          <button onClick={() => router.push('/')} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all" style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
            ← بحث جديد
          </button>
        </div>

        <div className="rounded-2xl p-10 text-center" style={{ background: 'linear-gradient(135deg,#1A0D0D,#0D0A0A)', border: '1px solid rgba(239,68,68,0.35)' }}>
          <div className="text-6xl mb-4">🚫</div>
          <div className="text-2xl font-black mb-2" style={{ color: '#FCA5A5' }}>نتيجتك محجوبة</div>
          <div className="text-base font-bold mb-4" style={{ color: 'var(--tp)' }}>راجع القسم العلمي</div>

          <div className="inline-block px-6 py-3 rounded-xl mb-5" style={{ background: 'rgba(255,255,255,0.04)', border: '1px solid var(--border2)' }}>
            <div className="text-[11px] mb-1" style={{ color: 'var(--tm)' }}>الكود الجامعي</div>
            <div className="text-lg font-black" style={{ color: 'var(--gold)', fontFamily: 'monospace', letterSpacing: 2, direction: 'ltr' }}>{student.code}</div>
          </div>

          <div className="text-sm leading-7 max-w-md mx-auto" style={{ color: 'var(--ts)' }}>
            عزيزي الطالب <span style={{ color: 'var(--tp)', fontWeight: 700 }}>{student.name}</span>،<br/>
            تم حجب عرض نتيجتك مؤقتاً. يرجى مراجعة القسم العلمي
            {student.dept && student.dept !== 'غير محدد' ? <> (<span style={{ color: 'var(--gold)' }}>{student.dept}</span>)</> : null}
            {' '}لاستكمال الإجراءات.
          </div>
        </div>

        <div className="flex items-center justify-between px-5 py-3.5 mt-5 rounded-2xl text-[11px]" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--tm)' }}>
          <div className="flex items-center gap-2 font-semibold text-xs" style={{ color: 'var(--gold)' }}>🏛️ كلية الإمام الكاظم (عليه السلام)</div>
          <div>نتيجة ألكترونية — {new Date().getFullYear()}</div>
        </div>
      </div>
    );
  }

  const verdict = getVerdict(student);
  const overall = student.overallEvaluation;
  const passed = student.subjects.filter((s) => s.result === 'ناجح').length;
  const failed = student.subjects.filter((s) => s.result !== 'ناجح').length;
  const filteredSubs = semFilter === 0 ? student.subjects : student.subjects.filter((s) => s.sem === semFilter);

  return (
    <>
      {showCelebration && (
        <Celebration name={student.name} passed={passed} total={student.subjects.length} hasFail={verdict !== 'ناجح'} onDismiss={() => setShowCelebration(false)} />
      )}
      <div className="max-w-[1100px] mx-auto px-4 sm:px-5 py-5 sm:py-7 pb-16 anim-fadeIn">
        <div className="flex items-center justify-between mb-5 sm:mb-6">
          <button onClick={() => router.push('/')} className="flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all" style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
            ← بحث جديد
          </button>
          <div className="text-[10px] sm:text-xs" style={{ color: 'var(--tm)' }}>
            <span className="anim-pulse inline-block w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full ml-1 sm:ml-2" style={{ background: 'var(--pass)' }} />
            تاريخ الاستعلام: {new Date().toLocaleDateString('ar-IQ', { year: 'numeric', month: 'long', day: 'numeric' })}
          </div>
        </div>

        {/* Hero */}
        <div className="rounded-2xl p-5 sm:p-7 mb-4 sm:mb-5 relative overflow-hidden" style={{ background: 'linear-gradient(135deg,#0D1820,#0B1A14)', border: '1px solid var(--border)' }}>
          <span className="absolute bottom-[-10px] sm:bottom-[-16px] left-2 sm:left-4 text-[70px] sm:text-[110px] font-black pointer-events-none select-none" style={{ color: 'rgba(255,255,255,0.02)', lineHeight: 1 }}>IKC</span>
          <div className="flex items-center gap-4 sm:gap-5 mb-5 sm:mb-6 relative z-10">
            <div className="w-12 h-12 sm:w-16 sm:h-16 rounded-xl sm:rounded-2xl flex items-center justify-center text-xl sm:text-2xl font-black flex-shrink-0" style={{ background: 'linear-gradient(135deg,var(--gold-dark),var(--gold))', color: '#0B0F19', boxShadow: '0 8px 24px rgba(212,168,67,0.3)' }}>{student.name[0]}</div>
            <div>
              <div className="text-lg sm:text-xl font-black mb-0.5 sm:mb-1" style={{ color: '#fff' }}>{student.name}</div>
              <span className="text-[10px] px-2 py-0.5 rounded-md" style={{ color: 'rgba(255,255,255,0.4)', background: 'rgba(255,255,255,0.06)', fontFamily: 'monospace', direction: 'ltr', display: 'inline-block' }}>{student.code}</span>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px rounded-xl overflow-hidden relative z-10" style={{ background: 'rgba(255,255,255,0.05)' }}>
            {[{ lbl: 'القسم العلمي', val: student.dept }, { lbl: 'المرحلة', val: 'المرحلة ' + student.stage }, { lbl: 'الفرع', val: student.branch }, { lbl: 'العام الدراسي', val: settings.academicYear }].map((m) => (
              <div key={m.lbl} className="p-3 sm:p-4" style={{ background: 'rgba(255,255,255,0.03)' }}>
                <div className="text-[9px] sm:text-[10px] mb-1" style={{ color: 'rgba(255,255,255,0.35)' }}>{m.lbl}</div>
                <div className="text-xs sm:text-sm font-bold truncate" style={{ color: '#fff' }}>{m.val}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Overall evaluation or single final result card */}
        {student.subjects.length === 0 ? (
          <div className="rounded-2xl p-8 sm:p-10 text-center mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div className="text-[11px] sm:text-xs font-semibold mb-3" style={{ color: 'var(--tm)' }}>🎓 القرار النهائي للعام الدراسي</div>
            <div className="text-3xl sm:text-4xl font-black mb-4" style={{ color: verdict === 'ناجح' ? 'var(--pass)' : verdict === 'راسب' ? '#FCA5A5' : 'var(--warn)' }}>
              {verdict}
            </div>
            <div className="inline-flex">
              <Badge verdict={verdict} size="md" />
            </div>
            <div className="text-xs sm:text-sm mt-5 max-w-md mx-auto" style={{ color: 'var(--ts)', lineHeight: 1.8 }}>
              تم تحميل النتيجة الإجمالية للعام الدراسي الحالي بنجاح. في حال وجود أي استفسار يرجى مراجعة القسم العلمي المعني.
            </div>
          </div>
        ) : (
          (() => {
            const ovStyle = EVAL_STYLE[overall.tone];
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 mb-4 sm:mb-5">
                <div className="rounded-2xl p-5 sm:p-6" style={{ background: ovStyle.bg, border: `1px solid ${ovStyle.border}` }}>
                  <div className="text-[10px] sm:text-[11px] font-semibold mb-2" style={{ color: 'var(--tm)' }}>📊 التقدير العام</div>
                  <div className="text-2xl sm:text-3xl font-black mb-1 leading-none" style={{ color: ovStyle.color }}>{overall.label}</div>
                  <div className="text-[10px] sm:text-[11px]" style={{ color: 'var(--tm)' }}>تقدير عام للأداء</div>
                </div>
                <div className="rounded-2xl p-5 sm:p-6" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <div className="text-[10px] sm:text-[11px] font-semibold mb-2" style={{ color: 'var(--tm)' }}>✅ المواد الناجحة</div>
                  <div className="text-3xl sm:text-4xl font-black mb-1 leading-none" style={{ color: 'var(--pass)' }}>{passed}</div>
                  <div className="text-[10px] sm:text-[11px]" style={{ color: 'var(--tm)' }}>من {student.subjects.length} مادة</div>
                </div>
                <div className="rounded-2xl p-5 sm:p-6" style={{ background: 'var(--card)', border: `1px solid ${verdict === 'راسب' ? 'rgba(239,68,68,0.3)' : 'var(--border)'}` }}>
                  <div className="text-[10px] sm:text-[11px] font-semibold mb-2" style={{ color: 'var(--tm)' }}>🎓 القرار النهائي</div>
                  <div className="text-lg sm:text-xl font-black mb-2" style={{ color: verdict === 'ناجح' ? 'var(--pass)' : verdict === 'راسب' ? '#FCA5A5' : 'var(--warn)' }}>{verdict === 'ناجح' && overall.tone === 'excellent' ? 'ناجح بامتياز' : verdict}</div>
                  <Badge verdict={verdict} size="md" />
                  {failed > 0 && <div className="text-[10px] sm:text-[11px] mt-1" style={{ color: '#FCA5A5' }}>{failed} مادة راسبة</div>}
                </div>
              </div>
            );
          })()
        )}

        {/* Sem tabs — hidden when student has only one semester (e.g., cumulative "الكل" upload) */}
        {(() => {
          const sems = new Set(student.subjects.map((s) => s.sem));
          if (sems.size <= 1) return null;
          return (
            <div className="flex gap-0 mb-4 w-fit p-1 rounded-xl" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
              {(['كل المواد', 'الفصل الأول', 'الفصل الثاني'] as const).map((lbl, idx) => (
                <button key={idx} onClick={() => setSemFilter(idx as 0|1|2)} className="px-6 py-2 rounded-lg text-sm font-bold transition-all" style={{ background: semFilter === idx ? 'var(--gold)' : 'transparent', color: semFilter === idx ? '#0B0F19' : 'var(--tm)', fontFamily: 'Cairo, sans-serif', border: 'none', cursor: 'pointer' }}>{lbl}</button>
              ))}
            </div>
          );
        })()}

        {/* Table */}
        {student.subjects.length > 0 && (
          <div className="rounded-2xl overflow-hidden mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
              <div className="flex items-center gap-2.5 text-sm font-bold" style={{ color: 'var(--tp)' }}>
                <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>📋</div>
                نتائج المواد الدراسية
              </div>
              <span className="text-[11px] font-bold px-3 py-1 rounded-xl" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.25)', color: 'var(--gold)' }}>{filteredSubs.length} مادة</span>
            </div>
            {/* Mobile View */}
            <div className="md:hidden flex flex-col gap-3 p-4">
              {filteredSubs.map((sub, i) => {
                const isPassed = sub.result === 'ناجح';
                const ev = sub.evaluation;
                const evStyle = EVAL_STYLE[ev.tone];
                const showSemCol = new Set(student.subjects.map((s) => s.sem)).size > 1;
                return (
                  <div key={i} className="rounded-xl p-4" style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <div className="font-bold text-sm" style={{ color: 'var(--tp)' }}>{sub.name}</div>
                      </div>
                      {showSemCol && <div className="text-[10px] px-2 py-1 rounded" style={{ background: 'var(--card2)', color: 'var(--tm)' }}>ف{sub.sem === 1 ? '١' : '٢'}</div>}
                    </div>
                    <div className="flex justify-between items-center mb-1">
                      <span style={{
                        display: 'inline-flex', alignItems: 'center', gap: 6,
                        padding: '4px 10px', borderRadius: 8,
                        background: evStyle.bg, border: `1px solid ${evStyle.border}`,
                        color: evStyle.color, fontWeight: 700, fontSize: 11,
                      }}>
                        <span style={{
                          width: 18, height: 18, borderRadius: '50%',
                          background: 'rgba(0,0,0,0.25)',
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          fontSize: 9, fontWeight: 900,
                        }}>{ev.letter}</span>
                        {ev.label}
                      </span>

                    </div>
                    {sub.notes && (
                      <div className="text-[10px] pt-3 mt-3 border-t" style={{ borderColor: 'var(--border)', color: 'var(--tm)' }}>
                        <span className="font-bold">ملاحظات:</span> {sub.notes}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Desktop View */}
            <div className="hidden md:block overflow-x-auto">
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
                <thead>
                  <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                    {(() => {
                      const sems = new Set(student.subjects.map((s) => s.sem));
                      const headers = sems.size > 1
                        ? ['#', 'المادة', 'الفصل', 'التقدير', 'ملاحظات']
                        : ['#', 'المادة', 'التقدير', 'ملاحظات'];
                      return headers.map((h) => (
                        <th key={h} style={{ textAlign: 'right', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)', letterSpacing: .5 }}>{h}</th>
                      ));
                    })()}
                  </tr>
                </thead>
                <tbody>
                  {filteredSubs.map((sub, i) => {
                    const isPassed = sub.result === 'ناجح';
                    const ev = sub.evaluation;
                    const evStyle = EVAL_STYLE[ev.tone];
                    const showSemCol = new Set(student.subjects.map((s) => s.sem)).size > 1;
                    return (
                      <tr key={i} style={{ borderBottom: i < filteredSubs.length - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                        <td style={{ padding: '14px 16px', fontSize: 11, color: 'var(--tm)' }}>{i + 1}</td>
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tp)' }}>{sub.name}</div>
                        </td>
                        {showSemCol && <td style={{ padding: '14px 16px', fontSize: 11, color: 'var(--tm)' }}>ف{sub.sem === 1 ? '١' : '٢'}</td>}
                        <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                          <span style={{
                            display: 'inline-flex', alignItems: 'center', gap: 8,
                            padding: '6px 14px', borderRadius: 10,
                            background: evStyle.bg, border: `1px solid ${evStyle.border}`,
                            color: evStyle.color, fontWeight: 700, fontSize: 13,
                          }}>
                            <span style={{
                              width: 24, height: 24, borderRadius: '50%',
                              background: 'rgba(0,0,0,0.25)',
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              fontSize: 11, fontWeight: 900,
                            }}>{ev.letter}</span>
                            {ev.label}
                          </span>
                        </td>

                        <td style={{ padding: '14px 16px', fontSize: 11, color: 'var(--tm)' }}>{sub.notes || '—'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between px-5 py-3.5 rounded-2xl text-[11px]" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--tm)' }}>
          <div className="flex items-center gap-2 font-semibold text-xs" style={{ color: 'var(--gold)' }}>🏛️ كلية الإمام الكاظم (عليه السلام)</div>
          <div>نتيجة ألكترونية — {new Date().getFullYear()}</div>
        </div>
      </div>
    </>
  );
}
