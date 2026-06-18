'use client';

import { useState, useEffect } from 'react';

type ToastType = 'success' | 'error' | 'info';
interface ToastItem { id: number; msg: string; type: ToastType; }

type Setter = React.Dispatch<React.SetStateAction<ToastItem[]>>;
let _setter: Setter | null = null;
let _counter = 0;

export function toast(msg: string, type: ToastType = 'info') {
  if (!_setter) return;
  const id = ++_counter;
  _setter((prev) => [...prev, { id, msg, type }]);
  setTimeout(() => _setter?.((prev) => prev.filter((t) => t.id !== id)), 3500);
}

const TONE: Record<ToastType, { border: string; color: string; bg: string; icon: string }> = {
  success: { border: 'rgba(34, 200, 122, 0.45)',  color: '#22C87A', bg: 'rgba(34, 200, 122, 0.10)', icon: '✓' },
  error:   { border: 'rgba(239, 68, 68, 0.45)',   color: '#FCA5A5', bg: 'rgba(239, 68, 68, 0.10)',  icon: '✕' },
  info:    { border: 'rgba(212, 168, 67, 0.45)',  color: '#D4A843', bg: 'rgba(212, 168, 67, 0.10)', icon: 'ℹ' },
};

export default function Toast() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => { _setter = setItems; return () => { _setter = null; }; }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 20,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 9000,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        pointerEvents: 'none',
        fontFamily: 'Cairo, sans-serif',
        direction: 'rtl',
      }}
    >
      {items.map((t) => {
        const tone = TONE[t.type];
        return (
          <div
            key={t.id}
            className="anim-toast"
            style={{
              background: 'var(--surface)',
              backgroundImage: `linear-gradient(${tone.bg}, ${tone.bg})`,
              border: `1.5px solid ${tone.border}`,
              borderRadius: 14,
              padding: '12px 20px',
              fontSize: 14,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              boxShadow: '0 12px 32px rgba(0, 0, 0, 0.35)',
              color: tone.color,
              pointerEvents: 'auto',
              minWidth: 280,
              maxWidth: 480,
            }}
          >
            <span
              style={{
                width: 22,
                height: 22,
                borderRadius: '50%',
                background: tone.color,
                color: 'var(--surface)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 900,
                fontSize: 12,
                flexShrink: 0,
              }}
            >
              {tone.icon}
            </span>
            <span style={{ flex: 1 }}>{t.msg}</span>
          </div>
        );
      })}
    </div>
  );
}
