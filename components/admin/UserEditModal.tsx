'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { useSettings } from '@/lib/settings';
import { toast } from '@/components/ui/Toast';
import { AdminUser } from '@/types';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function UserEditModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const { updateAdmin, currentUser } = useStore();
  const { settings } = useSettings();
  const [name, setName]     = useState(user.name);
  const [role, setRole]     = useState<AdminUser['role']>(user.role);
  const [branch, setBranch] = useState(user.branch || '');

  // Don't allow demoting yourself
  const isSelf = currentUser?.id === user.id;

  function save() {
    if (!name.trim()) { toast('الاسم مطلوب', 'error'); return; }
    if (role === 'branch' && !branch) { toast('اختر الفرع للأدمن الفرعي', 'error'); return; }
    if (isSelf && role !== 'super') { toast('لا يمكنك تخفيض صلاحية حسابك', 'error'); return; }

    updateAdmin(user.id, {
      name: name.trim(),
      role,
      branch: role === 'branch' ? branch : undefined,
    });
    toast(`✅ تم تحديث ${name}`, 'success');
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
      <div className="rounded-2xl p-7 w-full max-w-[480px]" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>✏️ تعديل المستخدم</div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
        </div>

        <div className="rounded-xl p-3 mb-4 text-xs" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
          <span style={{ color: 'var(--tm)' }}>اسم المستخدم: </span>
          <strong style={{ color: 'var(--gold)', fontFamily: 'monospace', direction: 'ltr' }}>{user.username}</strong>
          <span className="text-[10px] mr-2" style={{ color: 'var(--tm)' }}>(لا يمكن تغييره)</span>
        </div>

        <Field label="الاسم الكامل" required>
          <input value={name} onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE} />
        </Field>

        <Field label="الصلاحية">
          <select value={role} onChange={(e) => setRole(e.target.value as AdminUser['role'])}
            disabled={isSelf}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
            style={{ ...FIELD_STYLE, opacity: isSelf ? 0.5 : 1, cursor: isSelf ? 'not-allowed' : 'pointer' }}>
            <option value="super">أدمن رئيسي (كامل الصلاحيات)</option>
            <option value="branch">أدمن فرعي (فرع محدد فقط)</option>
          </select>
          {isSelf && <div className="text-[10px] mt-1" style={{ color: 'var(--tm)' }}>لا يمكنك تغيير صلاحية حسابك بنفسك</div>}
        </Field>

        {role === 'branch' && (
          <Field label="الفرع" required>
            <select value={branch} onChange={(e) => setBranch(e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none" style={FIELD_STYLE}>
              <option value="">— اختر الفرع —</option>
              {settings.branches.map((b) => <option key={b} value={b}>{b}</option>)}
              {branch && !settings.branches.includes(branch) && <option value={branch}>{branch}</option>}
            </select>
          </Field>
        )}

        <div className="flex gap-3 mt-5">
          <button onClick={save} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>💾 حفظ التغييرات</button>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إلغاء</button>
        </div>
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
