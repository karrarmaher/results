'use client';

import AdminSidebar from '@/components/admin/AdminSidebar';
import ForcePasswordChange from '@/components/admin/ForcePasswordChange';
import { useStore } from '@/lib/store';
import { useState } from 'react';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const { currentUser, login } = useStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  async function tryLogin() {
    setError(false);
    const ok = await login(username, password);
    if (!ok) setError(true);
  }

  if (!currentUser) {
    return (
      <div className="min-h-[calc(100vh-90px)] flex items-center justify-center anim-fadeIn p-6">
        <div className="max-w-[400px] w-full p-8 rounded-2xl text-center" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="w-16 h-16 mx-auto mb-4 rounded-xl flex items-center justify-center text-3xl" style={{ background: 'var(--gold-g)', color: 'var(--gold)' }}>
            🔒
          </div>
          <h2 className="text-xl font-black mb-2" style={{ color: 'var(--tp)' }}>تسجيل الدخول للإدارة</h2>
          <p className="text-xs mb-8" style={{ color: 'var(--tm)' }}>الرجاء إدخال بيانات الدخول للمتابعة</p>

          <input
            value={username} onChange={e => setUsername(e.target.value)}
            placeholder="اسم المستخدم"
            className="w-full mb-3 px-4 py-3 rounded-xl outline-none text-sm"
            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }}
            dir="ltr"
            autoComplete="username"
          />
          <input
            type="password"
            value={password} onChange={e => setPassword(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') tryLogin(); }}
            placeholder="كلمة المرور"
            className="w-full mb-4 px-4 py-3 rounded-xl outline-none text-sm"
            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }}
            dir="ltr"
            autoComplete="current-password"
          />

          {error && <div className="text-xs text-red-400 mb-4">اسم المستخدم أو كلمة المرور غير صحيحة</div>}

          <button
            onClick={tryLogin}
            className="w-full py-3 rounded-xl font-black gold-btn"
            style={{ fontFamily: 'Cairo, sans-serif' }}
          >
            دخول
          </button>
        </div>
      </div>
    );
  }

  // Force a password change before granting access to any admin content.
  if (currentUser.mustChangePassword) {
    return <ForcePasswordChange />;
  }

  return (
    <div className="flex min-h-[calc(100vh-90px)]">
      <AdminSidebar />
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
