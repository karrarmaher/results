'use client';

import { useState } from 'react';
import { useSettings, defaultAcademicYear } from '@/lib/settings';
import { toast } from '@/components/ui/Toast';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function SettingsPage() {
  const { settings, updateSettings, setBranches, setDepartments, setStages, resetDefaults } = useSettings();

  return (
    <div className="p-6 anim-fadeIn">
      <div className="mb-6 flex items-start justify-between gap-3 flex-wrap">
        <div>
          <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>إعدادات النظام</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>
            عدّل قوائم الفروع والأقسام والمراحل والعام الدراسي. الإعدادات تُحفظ تلقائياً وتُستخدم في كل مكان.
          </p>
        </div>
        <button
          onClick={() => {
            if (confirm('استرجاع الإعدادات الافتراضية؟ سيتم استبدال كل التخصيصات.')) {
              resetDefaults();
              toast('🔄 تم استرجاع الإعدادات الافتراضية', 'info');
            }
          }}
          className="px-4 py-2 rounded-xl text-xs font-bold"
          style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}
        >
          🔄 استرجاع الافتراضي
        </button>
      </div>

      {/* Top — academic year + names */}
      <div className="rounded-2xl p-6 mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5 text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>📅</div>
          إعدادات عامة
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="العام الدراسي" required>
            <div className="flex gap-2">
              <input
                value={settings.academicYear}
                onChange={(e) => updateSettings({ academicYear: e.target.value })}
                placeholder="2025 – 2026"
                className="flex-1 rounded-xl px-3 py-2.5 text-sm outline-none"
                style={FIELD_STYLE}
              />
              <button
                onClick={() => updateSettings({ academicYear: defaultAcademicYear() })}
                className="px-3 rounded-xl text-xs font-bold"
                style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer', whiteSpace: 'nowrap' }}
                title="إعادة الحساب من تاريخ اليوم"
              >
                🔁
              </button>
            </div>
          </Field>

          <Field label="اسم الكلية">
            <input
              value={settings.collegeName}
              onChange={(e) => updateSettings({ collegeName: e.target.value })}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={FIELD_STYLE}
            />
          </Field>

          <Field label="اسم النظام">
            <input
              value={settings.systemName}
              onChange={(e) => updateSettings({ systemName: e.target.value })}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={FIELD_STYLE}
            />
          </Field>

          <Field label="رابط النظام (URL)">
            <input
              value={settings.systemUrl}
              onChange={(e) => updateSettings({ systemUrl: e.target.value })}
              dir="ltr"
              placeholder="https://results.iku.edu.iq"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={FIELD_STYLE}
            />
          </Field>
        </div>
      </div>

      {/* Three lists */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <ListEditor
          title="🏛️ الفروع"
          description="فروع الكلية في المحافظات."
          items={settings.branches}
          setItems={setBranches}
          placeholder="مثال: بغداد"
          accent="var(--gold)"
        />
        <ListEditor
          title="🎓 الأقسام العلمية"
          description="الأقسام الأكاديمية المتاحة."
          items={settings.departments}
          setItems={setDepartments}
          placeholder="مثال: هندسة الحاسوب"
          accent="var(--info)"
        />
        <ListEditor
          title="📚 المراحل الدراسية"
          description="مراحل الدراسة (الأولى، الثانية…)."
          items={settings.stages}
          setItems={setStages}
          placeholder="مثال: الأولى"
          accent="var(--pass)"
        />
      </div>

      {/* Helper banner */}
      <div className="mt-5 rounded-xl px-5 py-3 text-[12px]" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.25)', color: 'var(--gold)' }}>
        💡 الإعدادات تُحفظ تلقائياً في متصفحك. يمكنك إضافة/حذف/تعديل أي قيمة، وستظهر فوراً في صفحة رفع النتائج وفي نوافذ تعديل المجموعات.
      </div>
    </div>
  );
}

function ListEditor({
  title, description, items, setItems, placeholder, accent,
}: {
  title: string;
  description: string;
  items: string[];
  setItems: (next: string[]) => void;
  placeholder: string;
  accent: string;
}) {
  const [draft, setDraft] = useState('');
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editingVal, setEditingVal] = useState('');

  function add() {
    const v = draft.trim();
    if (!v) { toast('أدخل قيمة', 'error'); return; }
    if (items.includes(v)) { toast('هذه القيمة موجودة بالفعل', 'error'); return; }
    setItems([...items, v]);
    setDraft('');
    toast(`✅ أُضيفت: ${v}`, 'success');
  }

  function remove(i: number) {
    const v = items[i];
    if (!confirm(`حذف «${v}»؟`)) return;
    setItems(items.filter((_, idx) => idx !== i));
  }

  function startEdit(i: number) {
    setEditingIdx(i);
    setEditingVal(items[i]);
  }

  function saveEdit() {
    if (editingIdx === null) return;
    const v = editingVal.trim();
    if (!v) { toast('القيمة لا يمكن أن تكون فارغة', 'error'); return; }
    if (items.some((it, i) => i !== editingIdx && it === v)) {
      toast('قيمة مكررة', 'error'); return;
    }
    const next = [...items];
    next[editingIdx] = v;
    setItems(next);
    setEditingIdx(null);
    setEditingVal('');
    toast('✅ تم التحديث', 'success');
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    setItems(next);
  }

  return (
    <div className="rounded-2xl overflow-hidden flex flex-col" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
      <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="text-sm font-bold flex items-center justify-between" style={{ color: 'var(--tp)' }}>
          <span>{title}</span>
          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--gold-g)', color: accent }}>
            {items.length}
          </span>
        </div>
        <div className="text-[11px] mt-1" style={{ color: 'var(--tm)' }}>{description}</div>
      </div>

      <div className="p-3 flex gap-2" style={{ borderBottom: '1px solid var(--border)' }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
          placeholder={placeholder}
          className="flex-1 rounded-xl px-3 py-2 text-xs outline-none"
          style={{ ...FIELD_STYLE, borderColor: accent }}
        />
        <button
          onClick={add}
          className="px-4 py-2 rounded-xl text-xs font-black"
          style={{ background: accent, color: '#0B0F19', border: 'none', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}
        >
          + إضافة
        </button>
      </div>

      <div className="p-2 flex-1 overflow-y-auto" style={{ maxHeight: 360 }}>
        {items.length === 0 ? (
          <div className="text-center text-xs py-8" style={{ color: 'var(--tm)' }}>القائمة فارغة — أضف قيمة من الأعلى</div>
        ) : items.map((item, i) => (
          <div key={`${item}-${i}`}
            className="flex items-center gap-2 px-3 py-2 rounded-lg my-0.5"
            style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
            <span className="text-[10px]" style={{ color: 'var(--tm)', minWidth: 20 }}>{i + 1}.</span>

            {editingIdx === i ? (
              <>
                <input
                  value={editingVal}
                  onChange={(e) => setEditingVal(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditingIdx(null); }}
                  autoFocus
                  className="flex-1 rounded-md px-2 py-1 text-xs outline-none"
                  style={{ ...FIELD_STYLE, background: 'var(--card)' }}
                />
                <button onClick={saveEdit} title="حفظ"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                  style={{ background: 'var(--pass-g)', color: 'var(--pass)', border: '1px solid rgba(34,200,122,0.35)', cursor: 'pointer' }}>
                  ✓
                </button>
                <button onClick={() => setEditingIdx(null)} title="إلغاء"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                  style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--tm)', cursor: 'pointer' }}>
                  ✕
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm font-medium" style={{ color: 'var(--tp)' }}>{item}</span>
                <button onClick={() => move(i, -1)} disabled={i === 0} title="نقل لأعلى"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[10px]"
                  style={{ background: 'transparent', border: '1px solid var(--border2)', color: 'var(--tm)', cursor: i === 0 ? 'not-allowed' : 'pointer', opacity: i === 0 ? 0.3 : 1 }}>
                  ▲
                </button>
                <button onClick={() => move(i, 1)} disabled={i === items.length - 1} title="نقل لأسفل"
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[10px]"
                  style={{ background: 'transparent', border: '1px solid var(--border2)', color: 'var(--tm)', cursor: i === items.length - 1 ? 'not-allowed' : 'pointer', opacity: i === items.length - 1 ? 0.3 : 1 }}>
                  ▼
                </button>
                <button onClick={() => startEdit(i)} title="تعديل"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                  style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer' }}>
                  ✏️
                </button>
                <button onClick={() => remove(i)} title="حذف"
                  className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                  style={{ background: 'var(--fail-g)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', cursor: 'pointer' }}>
                  🗑
                </button>
              </>
            )}
          </div>
        ))}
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
