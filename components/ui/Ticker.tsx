'use client';

import { useStore } from '@/lib/store';

const DEFAULT_ITEMS = [
  'يمكن الاستعلام عن نتائج الفصل الدراسي الثاني للعام 2023-2024',
  'في حال وجود أي إشكالية يرجى مراجعة شعبة الامتحانات',
  'تبدأ إجراءات الطعن خلال أسبوعين من تاريخ الإعلان',
  'للتواصل: مبنى الإدارة – قسم شؤون الطلبة',
];

export default function Ticker() {
  const { announcements } = useStore();
  
  // Use active announcements if any, otherwise use defaults
  const activeAnn = announcements?.filter(a => a.isActive).map(a => a.content);
  const items = (activeAnn && activeAnn.length > 0) ? activeAnn : DEFAULT_ITEMS;
  
  const isSingle = items.length === 1;
  // Double for infinite scroll effect only if multiple items
  const displayItems = isSingle ? items : [...items, ...items];

  return (
    <div
      className="overflow-hidden h-9 flex"
      style={{ background: 'var(--surface)', borderBottom: '2px solid var(--gold-dark)' }}
    >
      <div
        className="flex-shrink-0 flex items-center gap-1 px-4 text-[11px] font-black"
        style={{
          background: 'linear-gradient(135deg,var(--gold-dark),var(--gold))',
          color: '#0B0F19',
          letterSpacing: '.5px',
          zIndex: 10
        }}
      >
        📢 إعلانات
      </div>
      <div className="flex-1 overflow-hidden flex items-center ticker-wrap">
        <div className={`${isSingle ? 'anim-ticker-single' : 'anim-ticker'} inline-flex whitespace-nowrap`}>
          {displayItems.map((item, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-2 px-7 text-[12px]"
              style={{ color: 'var(--ts)' }}
            >
              <span
                className="w-1 h-1 rounded-full flex-shrink-0"
                style={{ background: 'var(--gold)', opacity: 0.7 }}
              />
              {item}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}


