'use client';

import { useEffect } from 'react';

interface Props {
  name: string;
  passed: number;
  total: number;
  hasFail?: boolean;
  onDismiss: () => void;
}

function spawnConfetti() {
  const colors = ['#D4A843', '#22C87A', '#E8C85A', '#3B82F6', '#F59E0B', '#fff'];
  for (let i = 0; i < 90; i++) {
    setTimeout(() => {
      const el = document.createElement('div');
      el.className = 'confetti-piece';
      const size = 6 + Math.random() * 8;
      el.style.cssText = `
        left:${Math.random() * 100}vw;
        background:${colors[Math.floor(Math.random() * colors.length)]};
        width:${size}px; height:${size}px;
        border-radius:${Math.random() > 0.5 ? '50%' : '2px'};
        --drift:${(Math.random() - 0.5) * 200}px;
        animation-duration:${2.5 + Math.random() * 2.5}s;
        animation-delay:${Math.random() * 0.5}s;
        opacity:${0.6 + Math.random() * 0.4};
      `;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 5500);
    }, i * 30);
  }
}

export default function Celebration({ name, passed, total, hasFail, onDismiss }: Props) {
  useEffect(() => {
    if (!hasFail) spawnConfetti();
  }, [hasFail]);

  if (hasFail) {
    const quotes = [
      "النجاح ليس النهاية، والفشل ليس قاتلاً: إنها الشجاعة لمواصلة الطريق التي تهم.",
      "لا تقاس الإرادة بالنجاح المستمر، بل بالقدرة على النهوض بعد كل كبوة.",
      "كل تعثر هو فرصة جديدة للبدء من جديد بذكاء أكبر.",
      "الطريق إلى النجاح مليء بالتحديات، وهذه المحطة مجرد خطوة للتعلم.",
      "لا تستسلم، البدايات الجديدة دائماً ما تأتي بعد أصعب اللحظات.",
      "سقوطك ليس فشلاً، الفشل الحقيقي هو أن ترفض النهوض مرة أخرى.",
      "العثرة لا تعني نهاية المطاف، بل هي درس يجعلك أقوى للمرحلة القادمة.",
      "النجاح العظيم يبنى غالباً على أنقاض أخطاء وتعثرات سابقة، استمر والمستقبل لك.",
      "لا تنظر إلى الخلف إلا لتتعلم، فالنجاح الحقيقي يحتاج لمثابرة لا تعرف اليأس.",
      "الجهد الذي تبذله اليوم بعد التعثر، هو القوة التي ستبني بها إنجازات الغد.",
      "من لا يخطئ لا يتعلم، اجعل من هذه النتيجة حافزاً لتكون أفضل وأقوى."
    ];
    // Use a hash of the name to keep the quote consistent for the same student
    const qIndex = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % quotes.length;
    const quote = quotes[qIndex];

    return (
      <div className="fixed inset-0 z-[9999] flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}>
        <div className="relative text-center max-w-lg w-full mx-4 overflow-hidden anim-fadeIn" style={{ background: 'linear-gradient(135deg,#1A0F0D,#0A0A0A)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: '28px', padding: '52px 48px', boxShadow: '0 40px 80px rgba(0,0,0,0.6)' }}>
          <div className="text-6xl mb-4 relative z-10">💪</div>
          <h2 className="text-3xl font-black mb-2 relative z-10" style={{ color: '#FCA5A5' }}>لا تستسلم!</h2>
          <p className="text-xl font-bold mb-4 relative z-10" style={{ color: '#fff' }}>{name}</p>
          
          <div className="text-sm leading-8 relative z-10 px-5 py-6 rounded-2xl mb-7" style={{ background: 'rgba(239,68,68,0.05)', border: '1px solid rgba(239,68,68,0.1)', color: 'var(--ts)', fontStyle: 'italic' }}>
            "{quote}"
          </div>

          <button onClick={onDismiss} className="relative z-10 px-9 py-3 rounded-xl text-sm font-black transition-all" style={{ background: 'var(--card2)', color: 'var(--tp)', border: '1px solid var(--border2)', fontFamily: 'Cairo, sans-serif' }}>
            عرض النتيجة التفصيلية ←
          </button>
        </div>
      </div>
    );
  }

  const ratio = total > 0 ? passed / total : 0;
  const emoji = ratio >= 1 ? '🏆' : ratio >= 0.75 ? '🌟' : '🎉';

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center"
      style={{ background: 'rgba(0,0,0,0.85)', backdropFilter: 'blur(8px)' }}
    >
      <div
        className="relative text-center max-w-lg w-full mx-4 overflow-hidden anim-fadeIn"
        style={{
          background: 'linear-gradient(135deg,#0D1820,#0A1A0F)',
          border: '1px solid rgba(212,168,67,0.4)',
          borderRadius: '28px',
          padding: '52px 48px',
          boxShadow: '0 40px 80px rgba(0,0,0,0.6)',
        }}
      >
        {/* Glow */}
        <div
          className="absolute"
          style={{
            top: '-60px', left: '50%', transform: 'translateX(-50%)',
            width: 200, height: 200,
            background: 'rgba(212,168,67,0.12)',
            borderRadius: '50%', filter: 'blur(40px)', pointerEvents: 'none',
          }}
        />

        <div className="anim-bounce text-8xl mb-4 relative z-10">{emoji}</div>

        <h2
          className="text-4xl font-black mb-2 relative z-10 gold-text"
        >
          مبروك النجاح! 🏆
        </h2>

        <p className="text-xl font-bold mb-1 relative z-10" style={{ color: '#fff' }}>{name}</p>
        <p className="text-sm mb-7 relative z-10" style={{ color: 'rgba(255,255,255,0.5)', lineHeight: 1.8 }}>
          كلية الإمام الكاظم (عليه السلام) تهنئك بهذا الإنجاز
        </p>

        {total > 0 && (
          <>
            <div
              className="inline-flex items-baseline gap-2 mb-7 relative z-10"
              style={{
                background: 'rgba(212,168,67,0.1)',
                border: '1px solid rgba(212,168,67,0.3)',
                borderRadius: 16,
                padding: '12px 32px',
              }}
            >
              <span className="text-5xl font-black" style={{ color: 'var(--gold)', lineHeight: 1 }}>{passed}</span>
              <span className="text-sm" style={{ color: 'var(--tm)' }}>/ {total} مادة ناجحة</span>
            </div>
            <br />
          </>
        )}
        <button
          onClick={onDismiss}
          className="relative z-10 gold-btn px-9 py-3 rounded-xl text-sm font-black"
          style={{ fontFamily: 'Cairo, sans-serif' }}
        >
          عرض النتيجة التفصيلية ←
        </button>

        {(() => {
          const successQuotes = [
            "وَقُلِ اعْمَلُوا فَسَيَرَى اللَّهُ عَمَلَكُمْ",
            "لكل مجتهد نصيب، ومثابرتك أثمرت نجاحاً تستحقه.",
            "النجاح هو ثمرة الجهد والمثابرة، مبارك لك هذا التفوق.",
            "طريق الألف ميل يبدأ بخطوة، وقد قطعت شوطاً رائعاً نحو القمة.",
            "العلم يرفع بيوتاً لا عماد لها، واصل مسيرتك المشرقة."
          ];
          const qIndex = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0) % successQuotes.length;
          const quote = successQuotes[qIndex];
          return (
            <p className="mt-5 text-xs relative z-10 px-4" style={{ color: 'rgba(255,255,255,0.4)', fontStyle: 'italic', lineHeight: 1.6 }}>
              "{quote}"
            </p>
          );
        })()}
      </div>
    </div>
  );
}
