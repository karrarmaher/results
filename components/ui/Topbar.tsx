'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useStore } from '@/lib/store';
import { useState } from 'react';

export default function Topbar() {
  const path = usePathname();
  const isAdmin = path.startsWith('/admin');
  const { currentUser } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <nav
      style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
      className="sticky top-0 z-[150] backdrop-blur-xl"
    >
      <div className="flex items-center justify-between px-4 sm:px-6 py-3 max-w-[1400px] mx-auto">
        {/* Brand */}
        <Link href="/" className="flex items-center gap-2 sm:gap-3 no-underline">
          <div className="w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center flex-shrink-0">
            <img src="/logo.png" alt="IKC Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <div className="text-[12px] sm:text-sm font-extrabold" style={{ color: 'var(--tp)' }}>كلية الإمام الكاظم (ع)</div>
            <div className="text-[10px] sm:text-xs" style={{ color: 'var(--tm)' }}>نظام النتائج الألكتروني</div>
          </div>
        </Link>

        {/* Desktop Nav */}
        <div className="hidden md:flex gap-1">
          <Link
            href="/"
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all no-underline ${
              !isAdmin
                ? 'text-[var(--gold)] bg-[var(--gold-g)]'
                : 'text-[var(--ts)] hover:bg-[var(--hover)] hover:text-[var(--tp)]'
            }`}
          >
            🎓 استعلام النتائج
          </Link>
          {currentUser && (
            <Link
              href="/admin"
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all no-underline ${
                isAdmin
                  ? 'text-[var(--gold)] bg-[var(--gold-g)]'
                  : 'text-[var(--ts)] hover:bg-[var(--hover)] hover:text-[var(--tp)]'
              }`}
            >
              ⚙️ لوحة التحكم
            </Link>
          )}
        </div>

        {/* Actions & Mobile Toggle */}
        <div className="flex items-center gap-2">
          {currentUser && (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                href="/admin/upload"
                className="px-4 py-2 rounded-lg text-xs font-bold no-underline transition-all"
                style={{ border: '1px solid var(--border2)', color: 'var(--ts)', background: 'transparent' }}
                onMouseEnter={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--gold)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--gold)';
                }}
                onMouseLeave={(e) => {
                  (e.currentTarget as HTMLElement).style.borderColor = 'var(--border2)';
                  (e.currentTarget as HTMLElement).style.color = 'var(--ts)';
                }}
              >
                ⬇️ قالب الأكسل
              </Link>
              <Link
                href="/admin/upload"
                className="px-4 py-2 rounded-lg text-xs font-black no-underline gold-btn"
                style={{ borderRadius: '9px' }}
              >
                📂 رفع نتائج
              </Link>
            </div>
          )}

          {/* Mobile Menu Toggle */}
          <button 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="md:hidden w-10 h-10 flex items-center justify-center rounded-xl transition-all"
            style={{ background: mobileMenuOpen ? 'var(--gold-g)' : 'var(--card2)', border: `1px solid ${mobileMenuOpen ? 'var(--gold)' : 'var(--border2)'}`, color: mobileMenuOpen ? 'var(--gold)' : 'var(--ts)' }}
          >
            {mobileMenuOpen ? '✕' : '☰'}
          </button>
        </div>
      </div>

      {/* Mobile Menu Overlay */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-[var(--border)] bg-[var(--surface)] p-4 anim-fadeIn">
          <div className="flex flex-col gap-2">
            <Link
              href="/"
              onClick={() => setMobileMenuOpen(false)}
              className={`px-4 py-3 rounded-xl text-sm font-bold no-underline transition-all ${
                !isAdmin ? 'bg-[var(--gold-g)] text-[var(--gold)]' : 'text-[var(--ts)] hover:bg-[var(--hover)]'
              }`}
            >
              🎓 استعلام النتائج
            </Link>
            {currentUser && (
              <>
                <Link
                  href="/admin"
                  onClick={() => setMobileMenuOpen(false)}
                  className={`px-4 py-3 rounded-xl text-sm font-bold no-underline transition-all ${
                    isAdmin ? 'bg-[var(--gold-g)] text-[var(--gold)]' : 'text-[var(--ts)] hover:bg-[var(--hover)]'
                  }`}
                >
                  ⚙️ لوحة التحكم
                </Link>
                <div className="h-px bg-[var(--border)] my-1" />
                <Link
                  href="/admin/upload"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 rounded-xl text-sm font-bold no-underline text-[var(--ts)] hover:bg-[var(--hover)] flex items-center gap-2"
                >
                  ⬇️ تحميل قالب الأكسل
                </Link>
                <Link
                  href="/admin/upload"
                  onClick={() => setMobileMenuOpen(false)}
                  className="px-4 py-3 rounded-xl text-sm font-black no-underline gold-btn flex items-center justify-center gap-2 mt-2"
                >
                  📂 رفع نتائج جديدة
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </nav>
  );
}
