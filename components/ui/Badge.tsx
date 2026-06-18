interface BadgeProps {
  verdict: string;
  size?: 'sm' | 'md';
}

const config: Record<string, { bg: string; color: string; border: string; icon: string }> = {
  'ناجح':    { bg: 'var(--pass-g)',  color: 'var(--pass)',  border: 'rgba(34,200,122,0.25)', icon: '✓' },
  'راسب':    { bg: 'var(--fail-g)',  color: '#FCA5A5',      border: 'rgba(239,68,68,0.2)',   icon: '✗' },
  'دور ثاني':{ bg: 'var(--warn-g)',  color: 'var(--warn)',  border: 'rgba(245,158,11,0.2)',  icon: '!' },
};

export default function Badge({ verdict, size = 'sm' }: BadgeProps) {
  const c = config[verdict] ?? config['دور ثاني'];
  const pad = size === 'md' ? 'px-4 py-1.5 text-sm' : 'px-2.5 py-1 text-[11px]';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-lg font-bold ${pad}`}
      style={{ background: c.bg, color: c.color, border: `1px solid ${c.border}` }}
    >
      {c.icon} {verdict}
    </span>
  );
}
