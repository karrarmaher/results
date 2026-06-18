'use client';

import { useState } from 'react';
import { generateStrongPassword, passwordStrength } from '@/lib/auth-hash';
import { toast } from '@/components/ui/Toast';

interface Props {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  showStrength?: boolean;
  /** Length of generated passwords (default 14). */
  generateLength?: number;
}

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'monospace',
} as const;

/**
 * Password input with: show/hide toggle, generate-strong-password button,
 * copy-to-clipboard, and live strength meter.
 */
export default function PasswordField({ value, onChange, placeholder, showStrength = true, generateLength = 14 }: Props) {
  const [show, setShow] = useState(false);
  const strength = value ? passwordStrength(value) : null;

  function handleGenerate() {
    const pwd = generateStrongPassword(generateLength);
    onChange(pwd);
    setShow(true);
    // Best-effort clipboard copy (HTTPS / localhost only)
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(pwd).then(
        () => toast(`✅ كلمة مرور قوية تم توليدها ونسخها`, 'success'),
        () => toast('✅ كلمة مرور قوية تم توليدها', 'success'),
      );
    } else {
      toast('✅ كلمة مرور قوية تم توليدها', 'success');
    }
  }

  function handleCopy() {
    if (!value) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(value).then(
        () => toast('📋 تم نسخ كلمة المرور', 'info'),
        () => toast('فشل النسخ — حاول يدوياً', 'error'),
      );
    }
  }

  return (
    <div>
      <div style={{ position: 'relative' }}>
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          type={show ? 'text' : 'password'}
          placeholder={placeholder || 'كلمة المرور'}
          dir="ltr"
          autoComplete="new-password"
          className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
          style={{ ...FIELD_STYLE, paddingLeft: 96 }}
        />
        <div style={{ position: 'absolute', left: 6, top: '50%', transform: 'translateY(-50%)', display: 'flex', gap: 4 }}>
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            title={show ? 'إخفاء' : 'إظهار'}
            style={{ width: 28, height: 28, borderRadius: 6, background: 'transparent', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer', fontSize: 13 }}
          >
            {show ? '🙈' : '👁'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            title="نسخ"
            disabled={!value}
            style={{ width: 28, height: 28, borderRadius: 6, background: 'transparent', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: value ? 'pointer' : 'not-allowed', opacity: value ? 1 : 0.4, fontSize: 12 }}
          >
            📋
          </button>
          <button
            type="button"
            onClick={handleGenerate}
            title="توليد كلمة مرور قوية عشوائية"
            style={{ width: 28, height: 28, borderRadius: 6, background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.35)', color: 'var(--gold)', cursor: 'pointer', fontSize: 13 }}
          >
            🎲
          </button>
        </div>
      </div>

      {showStrength && strength && (
        <div className="mt-1.5 flex items-center gap-2">
          <div style={{ flex: 1, display: 'flex', gap: 3 }}>
            {[0, 1, 2, 3].map((i) => (
              <div key={i}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 2,
                  background: i < strength.score ? strength.color : 'var(--border)',
                  transition: 'background .2s',
                }} />
            ))}
          </div>
          <span style={{ color: strength.color, fontSize: 11, fontWeight: 700, minWidth: 70, textAlign: 'left' }}>
            {strength.label}
          </span>
        </div>
      )}

      {showStrength && strength && strength.score < 3 && strength.feedback.length > 0 && (
        <div className="text-[10px] mt-1" style={{ color: 'var(--tm)' }}>
          ينقص: {strength.feedback.join('، ')}
        </div>
      )}
    </div>
  );
}
