'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from '@/lib/store';
import { useState } from 'react';
import ChangePasswordModal from '@/components/admin/ChangePasswordModal';

const items = [
  { href: '/admin',          icon: '📊', label: 'لوحة المعلومات', id: 'dashboard' },
  { href: '/admin/upload',   icon: '📂', label: 'رفع النتائج',    id: 'upload',   badge: 'جديد' },
  { href: '/admin/students', icon: '🎓', label: 'قاعدة الطلاب',   id: 'students', badgeDynamic: true },
  { href: '/admin/send',     icon: '📧', label: 'إرسال النتائج',   id: 'send' },
  { href: '/admin/mail',     icon: '⚙️', label: 'إعدادات البريد',  id: 'mail',     superOnly: true },
  { href: '/admin/branches', icon: '🏛️', label: 'الفروع والأقسام', id: 'branches', superOnly: true },
  { href: '/admin/announcements', icon: '📢', label: 'الإعلانات',  id: 'announcements', superOnly: true },
  { href: '/admin/users',    icon: '👥', label: 'المستخدمين',      id: 'users',    superOnly: true },
];

export default function AdminSidebar() {
  const path = usePathname();
  const { getStudentList, currentUser, logout } = useStore();
  const count = getStudentList().length;
  const [showPwd, setShowPwd] = useState(false);

  return (
    <aside
      className="w-[250px] flex-shrink-0 flex flex-col"
      style={{ background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}
    >
      {/* Brand */}
      <div className="flex items-center gap-3 p-4" style={{ borderBottom: '1px solid var(--border)' }}>
        <div className="w-11 h-11 flex items-center justify-center flex-shrink-0">
          <img src="/logo.png" alt="IKC Logo" className="w-full h-full object-contain" />
        </div>
        <div>
          <div className="text-sm font-extrabold" style={{ color: 'var(--tp)' }}>لوحة التحكم</div>
          <div className="text-[10px]" style={{ color: 'var(--tm)' }}>نظام النتائج</div>
        </div>
      </div>

      {/* Nav */}
      <div className="p-2 pt-3 flex-1">
        <div className="text-[10px] font-bold px-3 pb-2" style={{ color: 'var(--tm)', letterSpacing: '1.5px' }}>
          القائمة
        </div>
        {items.map((item) => {
          if (item.superOnly && currentUser?.role !== 'super') return null;
          const isActive =
            item.href === '/admin' ? path === '/admin' : path.startsWith(item.href);
          return (
            <Link
              key={item.id}
              href={item.href}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl mx-1 my-0.5 text-sm font-medium no-underline transition-all"
              style={{
                background: isActive ? 'var(--gold-g)' : 'transparent',
                color: isActive ? 'var(--gold)' : 'var(--ts)',
                border: isActive ? '1px solid rgba(212,168,67,0.2)' : '1px solid transparent',
              }}
            >
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center text-sm flex-shrink-0"
                style={{ background: isActive ? 'var(--gold-g)' : 'var(--card2)' }}
              >
                {item.icon}
              </div>
              {item.label}
              {item.badgeDynamic && (
                <span
                  className="mr-auto text-[10px] font-bold px-2 py-0.5 rounded-lg"
                  style={{
                    background: 'var(--gold-g)',
                    color: 'var(--gold)',
                    border: '1px solid rgba(212,168,67,0.2)',
                  }}
                >
                  {count}
                </span>
              )}
              {item.badge && !item.badgeDynamic && (
                <span
                  className="mr-auto text-[10px] font-bold px-2 py-0.5 rounded-lg"
                  style={{
                    background: 'var(--gold-g)',
                    color: 'var(--gold)',
                    border: '1px solid rgba(212,168,67,0.2)',
                  }}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>

      {/* Bottom */}
      <div className="p-4" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center text-sm font-black flex-shrink-0"
            style={{ background: 'linear-gradient(135deg,var(--gold-dark),var(--gold))', color: '#0B0F19' }}
          >
            {currentUser?.name?.[0] || 'أ'}
          </div>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div className="text-xs font-bold truncate" style={{ color: 'var(--tp)' }}>{currentUser?.name}</div>
            <div className="text-[10px] truncate" style={{ color: 'var(--tm)' }}>
              {currentUser?.role === 'super' ? 'ادمن رئيسي' : `ادمن - ${currentUser?.branch}`}
            </div>
          </div>
          <button
            onClick={() => setShowPwd(true)}
            className="opacity-60 hover:opacity-100 cursor-pointer text-base bg-transparent border-none"
            title="تغيير كلمة المرور">
            🔐
          </button>
          <button
            onClick={logout}
            className="opacity-60 hover:opacity-100 cursor-pointer text-base bg-transparent border-none"
            title="تسجيل الخروج">
            🚪
          </button>
        </div>
      </div>

      {showPwd && currentUser && (
        <ChangePasswordModal user={currentUser} requireCurrent onClose={() => setShowPwd(false)} />
      )}
    </aside>
  );
}
