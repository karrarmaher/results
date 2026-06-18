'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { passwordStrength } from '@/lib/auth-hash';
import { toast } from '@/components/ui/Toast';
import PasswordField from './PasswordField';

/**
 * Blocking screen shown when the logged-in admin must set their own password
 * before doing anything else (first login, or after a super-admin reset).
 * There is no "skip" — the only ways out are changing the password or logging out.
 */
export default function ForcePasswordChange() {
  const { currentUser, changeOwnPassword, logout } = useStore();
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!next || next.length < 8) { toast('كلمة المرور قصيرة (8 أحرف فأكثر)', 'error'); return; }
    if (next !== confirm) { toast('كلمتا المرور غير متطابقتين', 'error'); return; }
    if (passwordStrength(next).score < 2) { toast('كلمة المرور ضعيفة — استخدم زر التوليد 🎲', 'error'); return; }

    setBusy(true);
    const ok = await changeOwnPassword(next);
    setBusy(false);
    if (ok) toast('✅ تم تعيين كلمة المرور الجديدة', 'success');
    else toast('❌ فشل حفظ كلمة المرور', 'error');
  }

  return (
    <div className="min-h-[calc(100vh-90px)] flex items-center justify-center anim-fadeIn p-6">
      <div className="max-w-[460px] w-full p-8 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="text-center mb-6">
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl flex items-center justify-center text-3xl" style={{ background: 'var(--gold-g)', color: 'var(--gold)' }}>
            🔑
          </div>
          <h2 className="text-xl font-black mb-2" style={{ color: 'var(--tp)' }}>تعيين كلمة مرور جديدة</h2>
          <p className="text-xs leading-6" style={{ color: 'var(--tm)' }}>
            لأسباب أمنية، يجب عليك تعيين كلمة مرور خاصة بك قبل استخدام لوحة التحكم.
            {currentUser && <><br/>الحساب: <strong style={{ color: 'var(--gold)', fontFamily: 'monospace', direction: 'ltr' }}>{currentUser.username}</strong></>}
          </p>
        </div>

        <div className="mb-3">
          <div className="text-[11px] font-bold mb-1.5 flex items-center justify-between" style={{ color: 'var(--ts)' }}>
            <span>كلمة المرور الجديدة</span>
            <span className="text-[10px] font-normal" style={{ color: 'var(--tm)' }}>اضغط 🎲 لتوليد قوية</span>
          </div>
          <PasswordField value={next} onChange={setNext} placeholder="كلمة المرور الجديدة" />
        </div>

        <div className="mb-5">
          <div className="text-[11px] font-bold mb-1.5" style={{ color: 'var(--ts)' }}>تأكيد كلمة المرور</div>
          <PasswordField value={confirm} onChange={setConfirm} placeholder="أعد إدخال كلمة المرور" showStrength={false} />
          {confirm && next && confirm !== next && (
            <div className="text-[10px] mt-1" style={{ color: '#FCA5A5' }}>⚠️ كلمتا المرور غير متطابقتين</div>
          )}
        </div>

        <button onClick={save} disabled={busy} className="w-full py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif', opacity: busy ? 0.6 : 1 }}>
          {busy ? '⏳ جاري الحفظ...' : '💾 حفظ ومتابعة'}
        </button>
        <button onClick={logout} className="w-full mt-3 py-2.5 rounded-xl text-xs font-semibold" style={{ background: 'transparent', border: '1px solid var(--border2)', color: 'var(--tm)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
          تسجيل الخروج
        </button>
      </div>
    </div>
  );
}
