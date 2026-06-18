'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { hashPasswordClient, looksHashed, passwordStrength } from '@/lib/auth-hash';
import { toast } from '@/components/ui/Toast';
import PasswordField from './PasswordField';
import { AdminUser } from '@/types';

interface Props {
  /** The admin user whose password we're changing. */
  user: AdminUser;
  /** When true, require entering the current password (for self-change). */
  requireCurrent?: boolean;
  onClose: () => void;
}

export default function ChangePasswordModal({ user, requireCurrent, onClose }: Props) {
  const { admins, changePassword } = useStore();
  const [current, setCurrent] = useState('');
  const [next, setNext]       = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (requireCurrent) {
      if (!current) { toast('أدخل كلمة المرور الحالية', 'error'); return; }
      const stored = admins.find((a) => a.id === user.id)?.password;
      if (!stored) { toast('تعذّر التحقق من الحساب', 'error'); return; }
      const ok = looksHashed(stored)
        ? (await hashPasswordClient(current)) === stored
        : current === stored;
      if (!ok) { toast('كلمة المرور الحالية غير صحيحة', 'error'); return; }
    }
    if (!next || next.length < 8) { toast('كلمة المرور الجديدة قصيرة (8 أحرف فأكثر)', 'error'); return; }
    if (next !== confirm) { toast('كلمتا المرور غير متطابقتين', 'error'); return; }
    const score = passwordStrength(next).score;
    if (score < 2 && !confirm) {
      toast('كلمة المرور ضعيفة جداً — استخدم زر التوليد العشوائي 🎲', 'error');
      return;
    }

    setBusy(true);
    const ok = await changePassword(user.id, next);
    setBusy(false);
    if (ok) {
      toast(`✅ تم تحديث كلمة مرور ${user.name}`, 'success');
      onClose();
    } else {
      toast('فشل تحديث كلمة المرور', 'error');
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
      <div className="rounded-2xl p-7 w-full max-w-[460px]" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
        <div className="flex items-center justify-between mb-5">
          <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>🔐 تغيير كلمة المرور</div>
          <button onClick={onClose} className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
        </div>

        <div className="rounded-xl p-3 mb-4 text-xs flex items-center gap-2" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
          <span style={{ color: 'var(--tm)' }}>المستخدم:</span>
          <strong style={{ color: 'var(--tp)' }}>{user.name}</strong>
          <span style={{ color: 'var(--gold)', fontFamily: 'monospace', direction: 'ltr', marginInlineStart: 'auto' }}>{user.username}</span>
        </div>

        {requireCurrent && (
          <div className="mb-3">
            <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ts)' }}>كلمة المرور الحالية</div>
            <PasswordField value={current} onChange={setCurrent} placeholder="كلمة المرور الحالية" showStrength={false} />
          </div>
        )}

        <div className="mb-3">
          <div className="text-[11px] font-bold mb-1.5 flex items-center justify-between" style={{ color: 'var(--ts)' }}>
            <span>كلمة المرور الجديدة</span>
            <span className="text-[10px] font-normal" style={{ color: 'var(--tm)' }}>اضغط 🎲 لتوليد قوية</span>
          </div>
          <PasswordField value={next} onChange={setNext} placeholder="كلمة المرور الجديدة" />
        </div>

        <div className="mb-4">
          <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ts)' }}>تأكيد كلمة المرور</div>
          <PasswordField value={confirm} onChange={setConfirm} placeholder="أعد إدخال كلمة المرور" showStrength={false} />
          {confirm && next && confirm !== next && (
            <div className="text-[10px] mt-1" style={{ color: '#FCA5A5' }}>⚠️ كلمتا المرور غير متطابقتين</div>
          )}
        </div>

        <div className="flex gap-3 mt-5">
          <button onClick={save} disabled={busy} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif', opacity: busy ? 0.6 : 1 }}>
            {busy ? '⏳ جاري الحفظ...' : '💾 حفظ كلمة المرور الجديدة'}
          </button>
          <button onClick={onClose} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
            إلغاء
          </button>
        </div>
      </div>
    </div>
  );
}
