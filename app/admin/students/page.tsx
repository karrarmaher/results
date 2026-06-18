'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { getVerdict } from '@/lib/data';
import Badge from '@/components/ui/Badge';
import Link from 'next/link';

const PER = 15;

export default function StudentsPage() {
  const { getStudentList, deleteStudent } = useStore();
  const [search, setSearch] = useState('');
  const [branchF, setBranchF] = useState('');
  const [resultF, setResultF] = useState('');
  const [batchF, setBatchF] = useState('');
  const [page, setPage] = useState(1);

  const all = getStudentList();
  const branches = [...new Set(all.map((s) => s.branch))];
  const batches = [...new Set(all.map((s) => s.batch).filter(Boolean))];

  const filtered = all.filter((s) => {
    const q = search.toLowerCase();
    const matchQ = !q || s.name.includes(q) || s.code.toLowerCase().includes(q);
    const matchB = !branchF || s.branch === branchF;
    const matchR = !resultF || getVerdict(s) === resultF;
    const matchBatch = !batchF || s.batch === batchF;
    return matchQ && matchB && matchR && matchBatch;
  });

  const pages = Math.ceil(filtered.length / PER) || 1;
  const slice = filtered.slice((page - 1) * PER, page * PER);



  return (
    <div className="p-4 sm:p-6 anim-fadeIn">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between mb-6 gap-4">
        <div>
          <h1 className="text-lg sm:text-xl font-black" style={{ color: 'var(--tp)' }}>قاعدة بيانات الطلاب</h1>
          <p className="text-[10px] sm:text-xs mt-1" style={{ color: 'var(--tm)' }}>{all.length} طالب مسجل في النظام</p>
        </div>
      </div>

      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        {/* Toolbar */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-4 flex-wrap gap-3" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="text-xs sm:text-sm font-bold" style={{ color: 'var(--tp)' }}>🎓 الطلاب</div>
          <div className="flex items-center gap-2 flex-wrap w-full sm:w-auto">
            <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="بحث بالاسم أو الكود..."
              className="rounded-xl px-3 py-2 text-[11px] sm:text-xs outline-none flex-1 sm:w-44 transition-all"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }} />
            
            <select value={batchF} onChange={(e) => { setBatchF(e.target.value); setPage(1); }}
              className="rounded-xl px-3 py-2 text-[11px] sm:text-xs outline-none"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
              <option value="">كل المجموعات</option>
              {batches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>

            <select value={branchF} onChange={(e) => { setBranchF(e.target.value); setPage(1); }}
              className="rounded-xl px-3 py-2 text-[11px] sm:text-xs outline-none"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
              <option value="">كل الفروع</option>
              {branches.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>

            <select value={resultF} onChange={(e) => { setResultF(e.target.value); setPage(1); }}
              className="rounded-xl px-3 py-2 text-[11px] sm:text-xs outline-none"
              style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
              <option value="">كل النتائج</option>
              <option value="ناجح">ناجح</option>
              <option value="راسب">راسب</option>
              <option value="دور ثاني">دور ثاني</option>
            </select>
          </div>
        </div>

        {/* Table */}
        {slice.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-5xl mb-4 opacity-50">🎓</div>
            <div className="text-sm font-bold mb-1" style={{ color: 'var(--ts)' }}>لا توجد نتائج</div>
            <div className="text-xs" style={{ color: 'var(--tm)' }}>ارفع ملف أكسل أو غيّر الفلتر</div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 800 }}>
              <thead>
                <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                  {['#', 'الطالب', 'الكود', 'القسم', 'الفرع', 'المواد', 'القرار', 'الإيميل', 'إجراء'].map((h) => (
                    <th key={h} style={{ textAlign: 'right', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {slice.map((s, i) => {
                  const verdict = getVerdict(s);
                  return (
                    <tr key={s.code} style={{ borderBottom: i < slice.length - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                      <td style={{ padding: '13px 16px', fontSize: 11, color: 'var(--tm)' }}>{(page - 1) * PER + i + 1}</td>
                      <td style={{ padding: '13px 16px' }}>
                        <Link href={`/student/${s.code}`} className="text-sm font-bold no-underline" style={{ color: 'var(--tp)' }}>{s.name}</Link>
                        <div style={{ fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)', marginTop: 2 }}>{s.code}</div>
                      </td>
                      <td style={{ padding: '13px 16px', fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)' }}>{s.code}</td>
                      <td style={{ padding: '13px 16px', fontSize: 12, color: 'var(--ts)' }}>{s.dept}</td>
                      <td style={{ padding: '13px 16px', fontSize: 13, color: 'var(--ts)' }}>{s.branch}</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center', fontSize: 11, color: 'var(--tm)' }}>{s.subjects.length}</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center' }}><Badge verdict={verdict} /></td>
                      <td style={{ padding: '13px 16px', fontSize: 11, color: 'var(--info)' }}>{s.email || '—'}</td>
                      <td style={{ padding: '13px 16px', textAlign: 'center' }}>
                        <div style={{ display: 'flex', gap: 5, justifyContent: 'center' }}>
                          <Link href={`/student/${s.code}`}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-sm no-underline"
                            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)' }}>
                            👁️
                          </Link>
                          <button onClick={() => { if (confirm(`حذف ${s.name}؟`)) deleteStudent(s.code); }}
                            className="w-8 h-8 rounded-lg flex items-center justify-center text-sm"
                            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer' }}>
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 flex-wrap gap-3" style={{ borderTop: '1px solid var(--border)' }}>
          <span className="text-[10px] sm:text-xs" style={{ color: 'var(--tm)' }}>{filtered.length} طالب — صفحة {page} من {pages}</span>
          <div className="flex gap-1 sm:gap-1.5 flex-wrap">
            {Array.from({ length: pages }, (_, i) => i + 1).map((p) => (
              <button key={p} onClick={() => setPage(p)}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg text-[10px] sm:text-xs font-semibold transition-all"
                style={{ background: p === page ? 'var(--gold)' : 'var(--card2)', color: p === page ? '#0B0F19' : 'var(--ts)', border: `1px solid ${p === page ? 'var(--gold)' : 'var(--border2)'}`, cursor: 'pointer' }}>
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
