'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { Student, Subject } from '@/types';
import { toast } from '@/components/ui/Toast';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function StudentEditModal({ student, onClose }: { student: Student; onClose: () => void }) {
  const { updateStudent } = useStore();
  const [name, setName]   = useState(student.name);
  const [email, setEmail] = useState(student.email);
  const [study, setStudy] = useState(student.study || 'صباحي');
  const [subjects, setSubjects] = useState<Subject[]>(student.subjects.map((s) => ({ ...s })));

  function setSub(i: number, patch: Partial<Subject>) {
    setSubjects((prev) => prev.map((s, idx) => (idx === i ? { ...s, ...patch } : s)));
  }

  function addSub() {
    setSubjects((prev) => [...prev, { sem: 1, name: '', code: '', score: 0, exam: 0, total: 0, result: 'ناجح', notes: '' }]);
  }

  function removeSub(i: number) {
    setSubjects((prev) => prev.filter((_, idx) => idx !== i));
  }

  function save() {
    if (!name.trim()) { toast('اسم الطالب لا يمكن أن يكون فارغاً', 'error'); return; }
    const cleaned = subjects.filter((s) => s.name.trim()).map((s) => ({
      ...s,
      total: s.score,
      result: (s.result || (s.score >= 50 ? 'ناجح' : 'راسب')).trim(),
    }));
    updateStudent(student.code, { name: name.trim(), email: email.trim(), study, subjects: cleaned });
    toast(`✅ تم تحديث بيانات الطالب`, 'success');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
      <div className="rounded-2xl p-6 w-full max-w-[720px] max-h-[90vh] overflow-y-auto" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
        <div className="flex items-center justify-between mb-4">
          <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>✏️ تعديل بيانات الطالب</div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
        </div>

        <div className="rounded-xl p-3 mb-4 text-xs flex items-center gap-2" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
          <span style={{ color: 'var(--tm)' }}>الكود الجامعي:</span>
          <span style={{ color: 'var(--gold)', fontFamily: 'monospace', direction: 'ltr' }}>{student.code}</span>
        </div>

        <div className="grid grid-cols-2 gap-3 mb-4">
          <Field label="اسم الطالب الرباعي" required>
            <input value={name} onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
          </Field>
          <Field label="نوع الدراسة">
            <select value={study} onChange={(e) => setStudy(e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE}>
              <option value="صباحي">صباحي</option>
              <option value="مسائي">مسائي</option>
            </select>
          </Field>
          <Field label="البريد الإلكتروني">
            <input value={email} onChange={(e) => setEmail(e.target.value)} dir="ltr"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
          </Field>
        </div>

        <div className="flex items-center justify-between mb-2">
          <div className="text-xs font-bold" style={{ color: 'var(--ts)' }}>📚 المواد ({subjects.length})</div>
          <button onClick={addSub}
            className="text-[11px] font-bold px-3 py-1.5 rounded-lg"
            style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.3)', color: 'var(--gold)', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}>
            + إضافة مادة
          </button>
        </div>

        <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                {['#', 'اسم المادة', 'الفصل', 'الدرجة', 'النتيجة', 'ملاحظات', ''].map((h) => (
                  <th key={h} style={{ textAlign: 'right', padding: '8px 10px', fontSize: 10, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {subjects.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', fontSize: 12, color: 'var(--tm)' }}>لا توجد مواد — اضغط «إضافة مادة»</td></tr>
              ) : subjects.map((sub, i) => (
                <tr key={i} style={{ borderBottom: '1px solid rgba(31,45,69,0.4)' }}>
                  <td style={{ padding: '8px 10px', fontSize: 10, color: 'var(--tm)' }}>{i + 1}</td>
                  <td style={{ padding: '6px 10px' }}>
                    <input value={sub.name} onChange={(e) => setSub(i, { name: e.target.value })} placeholder="اسم المادة"
                      className="w-full rounded-md px-2 py-1.5 text-xs outline-none" style={{ ...FIELD_STYLE, minWidth: 120 }} />
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <select value={sub.sem} onChange={(e) => setSub(i, { sem: Number(e.target.value) as 1 | 2 })}
                      className="rounded-md px-2 py-1.5 text-xs outline-none" style={FIELD_STYLE}>
                      <option value={1}>الأول</option>
                      <option value={2}>الثاني</option>
                    </select>
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <input type="number" min={0} max={100} value={sub.score}
                      onChange={(e) => setSub(i, { score: Number(e.target.value) || 0 })}
                      className="rounded-md px-2 py-1.5 text-xs outline-none" style={{ ...FIELD_STYLE, width: 70 }} />
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <select value={sub.result} onChange={(e) => setSub(i, { result: e.target.value })}
                      className="rounded-md px-2 py-1.5 text-xs outline-none" style={FIELD_STYLE}>
                      <option value="ناجح">ناجح</option>
                      <option value="راسب">راسب</option>
                      <option value="دور ثاني">دور ثاني</option>
                    </select>
                  </td>
                  <td style={{ padding: '6px 10px' }}>
                    <input value={sub.notes} onChange={(e) => setSub(i, { notes: e.target.value })} placeholder="—"
                      className="w-full rounded-md px-2 py-1.5 text-xs outline-none" style={{ ...FIELD_STYLE, minWidth: 90 }} />
                  </td>
                  <td style={{ padding: '6px 10px', textAlign: 'center' }}>
                    <button onClick={() => removeSub(i)}
                      className="w-7 h-7 rounded-md flex items-center justify-center text-sm"
                      style={{ background: 'var(--fail-g)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', cursor: 'pointer' }}
                      title="حذف المادة">
                      🗑
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex gap-3 mt-5">
          <button onClick={save} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>💾  حفظ التغييرات</button>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إلغاء</button>
        </div>
      </div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1" style={{ color: 'var(--ts)' }}>
        <span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>
        {label}{required && <span style={{ color: '#FCA5A5' }}> *</span>}
      </div>
      {children}
    </div>
  );
}
