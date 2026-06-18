'use client';

import { useState } from 'react';
import { useStore, BatchSummary } from '@/lib/store';
import { useSettings } from '@/lib/settings';
import { toast } from '@/components/ui/Toast';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function BatchEditModal({ batch, onClose, onAddSemester }: { batch: BatchSummary; onClose: () => void; onAddSemester?: () => void }) {
  const { renameBatch, updateBatchMeta } = useStore();
  const { settings } = useSettings();
  const { branches: BRANCHES, departments: DEPARTMENTS, stages: STAGES } = settings;
  const [name, setName]   = useState(batch.name);
  const [branch, setBranch] = useState(batch.branch);
  const [dept, setDept]   = useState(batch.dept);
  const [stage, setStage] = useState(batch.stage);
  const [study, setStudy] = useState(batch.study || 'صباحي');

  function save() {
    if (!name.trim()) { toast('اسم المجموعة لا يمكن أن يكون فارغاً', 'error'); return; }
    updateBatchMeta(batch.name, { branch, dept, stage, study });
    if (name.trim() !== batch.name) renameBatch(batch.name, name.trim());
    toast(`✅ تم تحديث المجموعة (${batch.count} طالب)`, 'success');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
      <div className="rounded-2xl p-7 w-full max-w-[520px] max-h-[90vh] overflow-y-auto" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>✏️ تعديل المجموعة</div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
        </div>

        <div className="rounded-xl p-3 mb-4 text-xs" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.3)', color: 'var(--gold)' }}>
          ⚠️ التغييرات ستُطبَّق على <strong>{batch.count}</strong> طالب في هذه المجموعة.
        </div>

        <Field label="اسم المجموعة" required>
          <input value={name} onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
        </Field>

        <Field label="الفرع">
          <select value={branch} onChange={(e) => setBranch(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
            {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
            {!BRANCHES.includes(branch) && branch && <option value={branch}>{branch}</option>}
          </select>
        </Field>

        <Field label="القسم العلمي">
          <select value={dept} onChange={(e) => setDept(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
            {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            {!DEPARTMENTS.includes(dept) && dept && <option value={dept}>{dept}</option>}
          </select>
        </Field>

        <Field label="المرحلة">
          <select value={stage} onChange={(e) => setStage(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
            {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            {!STAGES.includes(stage) && stage && <option value={stage}>{stage}</option>}
          </select>
        </Field>

        <Field label="نوع الدراسة">
          <select value={study} onChange={(e) => setStudy(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
            <option value="صباحي">صباحي</option>
            <option value="مسائي">مسائي</option>
          </select>
        </Field>

        <div className="flex gap-3 mt-5">
          <button onClick={save} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>💾  حفظ التغييرات</button>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إلغاء</button>
        </div>

        {onAddSemester && (
          <button onClick={onAddSemester} className="w-full mt-3 py-3 rounded-xl text-sm font-bold transition-all" style={{ background: 'rgba(59,130,246,0.1)', border: '1px dashed rgba(59,130,246,0.4)', color: 'var(--info)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
            ➕ رفع نتائج فصل آخر لهذه المجموعة
          </button>
        )}
      </div>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1" style={{ color: 'var(--ts)' }}>
        <span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>
        {label}{required && <span style={{ color: '#FCA5A5' }}> *</span>}
      </div>
      {children}
    </div>
  );
}
