'use client';

import { useStore } from '@/lib/store';
import { getVerdict, getAvg } from '@/lib/data';
import Badge from '@/components/ui/Badge';
import Link from 'next/link';

function StatCard({ icon, val, label, sub, color }: { icon: string; val: number; label: string; sub?: string; color: string }) {
  return (
    <div className="rounded-2xl p-3 sm:p-5 relative overflow-hidden transition-all hover:-translate-y-0.5"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
      <div className="absolute pointer-events-none" style={{ top: -20, left: -20, width: 80, height: 80, borderRadius: '50%', background: color, opacity: .15 }} />
      <div className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center text-lg sm:text-xl mb-2 sm:mb-3" style={{ background: color + '1a' }}>{icon}</div>
      <div className="text-2xl sm:text-4xl font-black mb-1 leading-none" style={{ color }}>{val}</div>
      <div className="text-[10px] sm:text-xs font-semibold" style={{ color: 'var(--tm)' }}>{label}</div>
      {sub && <div className="text-[9px] sm:text-[10px] mt-1" style={{ color: 'var(--tm)' }}>{sub}</div>}
    </div>
  );
}

export default function AdminDashboard() {
  const { getStudentList, sentCount } = useStore();
  const students = getStudentList();
  const total = students.length;
  const passed = students.filter((s) => getVerdict(s) === 'ناجح').length;
  const failed = total - passed;
  const passPct = total ? Math.round((passed / total) * 100) : 0;

  const byBranch: Record<string, { t: number; p: number }> = {};
  students.forEach((s) => {
    if (!byBranch[s.branch]) byBranch[s.branch] = { t: 0, p: 0 };
    byBranch[s.branch].t++;
    if (getVerdict(s) === 'ناجح') byBranch[s.branch].p++;
  });

  return (
    <div className="p-4 sm:p-6 anim-fadeIn">
      <div className="mb-6">
        <h1 className="text-lg sm:text-xl font-black" style={{ color: 'var(--tp)' }}>لوحة المعلومات</h1>
        <p className="text-[10px] sm:text-xs mt-1" style={{ color: 'var(--tm)' }}>نظرة عامة على نتائج الفصل الدراسي 2023-2024</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard icon="🎓" val={total}    label="إجمالي الطلاب"  color="var(--gold)" />
        <StatCard icon="✅" val={passed}   label="طالب ناجح"     sub={`${passPct}% نسبة النجاح`} color="var(--pass)" />
        <StatCard icon="❌" val={failed}   label="طالب راسب"     sub={`${100 - passPct}% نسبة الرسوب`} color="var(--fail)" />
        <StatCard icon="📬" val={sentCount} label="إيميل أُرسل"  color="var(--info)" />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-5 mb-6">
        {/* Branch bars */}
        <div className="rounded-2xl p-4 sm:p-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>📈</div>
            توزيع النتائج حسب الفرع
          </div>
          {Object.keys(byBranch).length === 0 ? (
            <div className="text-center py-8 text-[10px] sm:text-xs" style={{ color: 'var(--tm)' }}>ارفع بيانات لعرض الإحصاء</div>
          ) : (
            Object.entries(byBranch).map(([br, v]) => (
              <div key={br} className="flex items-center gap-3 mb-3">
                <div className="text-[10px] sm:text-xs w-16 sm:w-20 text-left" style={{ color: 'var(--tm)', flexShrink: 0 }}>{br}</div>
                <div className="flex-1 h-1.5 sm:h-2 rounded-full overflow-hidden" style={{ background: 'var(--border2)' }}>
                  <div className="h-full rounded-full transition-all" style={{ width: `${Math.round((v.p / v.t) * 100)}%`, background: 'linear-gradient(90deg,var(--gold-dark),var(--gold))' }} />
                </div>
                <div className="text-[10px] sm:text-xs font-bold w-8" style={{ color: 'var(--tp)', flexShrink: 0 }}>{Math.round((v.p / v.t) * 100)}%</div>
              </div>
            ))
          )}
        </div>

        {/* Pie */}
        <div className="rounded-2xl p-4 sm:p-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>🥧</div>
            نسب النجاح الكلية
          </div>
          {total === 0 ? (
            <div className="text-center py-8 text-[10px] sm:text-xs" style={{ color: 'var(--tm)' }}>ارفع بيانات لعرض النسب</div>
          ) : (
            <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-8 py-2">
              <svg width="120" height="120" viewBox="0 0 130 130" className="sm:w-[130px] sm:h-[130px]">
                {(() => {
                  const r = 55, cx = 65, cy = 65;
                  const pAngle = (passPct / 100) * 2 * Math.PI;
                  const x1 = cx + r * Math.sin(pAngle);
                  const y1 = cy - r * Math.cos(pAngle);
                  const passArc = passPct >= 100
                    ? `M ${cx} ${cy - r} A ${r} ${r} 0 1 1 ${cx - 0.01} ${cy - r} Z`
                    : `M ${cx} ${cy - r} A ${r} ${r} 0 ${passPct > 50 ? 1 : 0} 1 ${x1} ${y1} L ${cx} ${cy} Z`;
                  const failArc = 100 - passPct > 0
                    ? `M ${x1} ${y1} A ${r} ${r} 0 ${100 - passPct > 50 ? 1 : 0} 1 ${cx} ${cy - r} L ${cx} ${cy} Z`
                    : '';
                  return (
                    <>
                      <circle cx={cx} cy={cy} r={r} fill="var(--card2)" />
                      {passPct > 0 && <path d={passArc} fill="#22C87A" opacity={0.85} />}
                      {failArc && <path d={failArc} fill="#EF4444" opacity={0.7} />}
                      <circle cx={cx} cy={cy} r={30} fill="var(--card)" />
                      <text x={cx} y={cy - 4} textAnchor="middle" fontSize={14} fontWeight={900} fill="#D4A843" fontFamily="Cairo">{passPct}%</text>
                      <text x={cx} y={cy + 11} textAnchor="middle" fontSize={9} fill="#475569" fontFamily="Cairo">ناجح</text>
                    </>
                  );
                })()}
              </svg>
              <div className="flex sm:flex-col gap-4 sm:gap-2.5">
                {[{ color: '#22C87A', label: `ناجح: ${passed}`, pct: passPct }, { color: '#EF4444', label: `راسب: ${failed}`, pct: 100 - passPct }].map((item) => (
                  <div key={item.label} className="flex items-center gap-2 text-[11px] sm:text-xs" style={{ color: 'var(--ts)' }}>
                    <div className="w-2 sm:w-2.5 h-2 sm:h-2.5 rounded-full flex-shrink-0" style={{ background: item.color }} />
                    {item.label} ({item.pct}%)
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Recent table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-4 sm:px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--tp)' }}>📋 آخر النتائج المحملة</div>
          <Link href="/admin/students" className="text-[10px] sm:text-xs font-semibold no-underline" style={{ color: 'var(--gold)' }}>عرض الكل ←</Link>
        </div>
        {students.length === 0 ? (
          <div className="text-center py-14">
            <div className="text-5xl mb-4 opacity-50">📊</div>
            <div className="text-sm font-bold mb-2" style={{ color: 'var(--ts)' }}>لا توجد بيانات</div>
            <div className="text-xs" style={{ color: 'var(--tm)' }}>ارفع ملف أكسل لبدء عرض النتائج</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 800 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                  {['#', 'الطالب', 'الكود', 'الفرع', 'ف1', 'ف2', 'القرار', 'الإيميل'].map((h) => (
                    <th key={h} style={{ textAlign: 'right', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {students.slice(0, 8).map((s, i) => {
                  const verdict = getVerdict(s);
                  const s1 = s.subjects.filter((x) => x.sem === 1).length;
                  const s2 = s.subjects.filter((x) => x.sem === 2).length;
                  return (
                    <tr key={s.code} style={{ borderBottom: i < Math.min(students.length, 8) - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                      <td style={{ padding: '13px 16px', fontSize: 11, color: 'var(--tm)' }}>{i + 1}</td>
                      <td style={{ padding: '13px 16px' }}><Link href={`/student/${s.code}`} className="text-sm font-bold no-underline" style={{ color: 'var(--tp)' }}>{s.name}</Link></td>
                      <td style={{ padding: '13px 16px', fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)' }}>{s.code}</td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: 'var(--ts)' }}>{s.branch}</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center', fontSize: 11, color: 'var(--tm)' }}>{s1} مادة</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center', fontSize: 11, color: 'var(--tm)' }}>{s2} مادة</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center' }}><Badge verdict={verdict} /></td>
                      <td style={{ padding: '13px 16px', fontSize: 11, color: 'var(--info)' }}>{s.email || '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
