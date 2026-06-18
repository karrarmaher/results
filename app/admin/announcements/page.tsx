'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { toast } from '@/components/ui/Toast';
import { Announcement } from '@/types';

export default function AnnouncementsPage() {
  const { announcements, addAnnouncement, updateAnnouncement, deleteAnnouncement, currentUser } = useStore();
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState<Partial<Announcement>>({ type: 'info', isActive: true });

  if (currentUser?.role !== 'super') {
    return <div className="p-6">غير مصرح لك بدخول هذه الصفحة</div>;
  }

  function handleSave() {
    if (!form.title || !form.content) {
      toast('يرجى كتابة العنوان والنص', 'error');
      return;
    }

    addAnnouncement({
      id: Math.random().toString(36).slice(2),
      title: form.title,
      content: form.content,
      type: (form.type as any) || 'info',
      isActive: form.isActive ?? true,
      createdAt: Date.now(),
    });
    setShowAdd(false);
    setForm({ type: 'info', isActive: true });
    toast('تمت إضافة الإعلان بنجاح', 'success');
  }

  return (
    <div className="p-6 anim-fadeIn">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>لوحة الإعلانات</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>إدارة الإعلانات التي تظهر للطلاب في الصفحة الرئيسية</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="px-5 py-2 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>
          + إعلان جديد
        </button>
      </div>

      {showAdd && (
        <div className="mb-6 p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>إضافة إعلان جديد</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div className="md:col-span-2">
              <label className="block text-xs mb-1" style={{ color: 'var(--tm)' }}>عنوان الإعلان</label>
              <input value={form.title || ''} onChange={e => setForm({...form, title: e.target.value})} className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)' }} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs mb-1" style={{ color: 'var(--tm)' }}>نص الإعلان</label>
              <textarea value={form.content || ''} onChange={e => setForm({...form, content: e.target.value})} rows={3} className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)', resize: 'vertical' }} />
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--tm)' }}>نوع الإعلان (لون التنبيه)</label>
              <select value={form.type} onChange={e => setForm({...form, type: e.target.value as any})} className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)' }}>
                <option value="info">أزرق (معلومة)</option>
                <option value="success">أخضر (نجاح/إيجابي)</option>
                <option value="warning">أصفر (تحذير/تنبيه)</option>
                <option value="error">أحمر (عاجل/مهم)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs mb-1" style={{ color: 'var(--tm)' }}>الحالة</label>
              <select value={form.isActive ? 'active' : 'inactive'} onChange={e => setForm({...form, isActive: e.target.value === 'active'})} className="w-full px-3 py-2 rounded-lg outline-none text-sm" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--tp)' }}>
                <option value="active">مفعل (يظهر للطلاب)</option>
                <option value="inactive">معطل (مخفي)</option>
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} className="px-5 py-2 rounded-lg text-xs font-bold gold-btn">حفظ الإعلان</button>
            <button onClick={() => setShowAdd(false)} className="px-5 py-2 rounded-lg text-xs font-bold" style={{ background: 'var(--hover)', color: 'var(--ts)', border: '1px solid var(--border2)' }}>إلغاء</button>
          </div>
        </div>
      )}

      <div className="grid gap-4">
        {announcements.length === 0 ? (
          <div className="text-center py-12" style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '1rem' }}>
            <div className="text-4xl mb-3 opacity-50">📢</div>
            <div className="text-sm font-bold" style={{ color: 'var(--ts)' }}>لا توجد إعلانات حالياً</div>
          </div>
        ) : (
          announcements.map((ann) => {
            const colors = {
              info: { bg: 'var(--info-g)', text: 'var(--info)', border: 'rgba(59,130,246,0.2)' },
              success: { bg: 'var(--pass-g)', text: 'var(--pass)', border: 'rgba(34,200,122,0.2)' },
              warning: { bg: 'var(--warn-g)', text: 'var(--warn)', border: 'rgba(245,158,11,0.2)' },
              error: { bg: 'var(--fail-g)', text: '#FCA5A5', border: 'rgba(239,68,68,0.2)' }
            };
            const c = colors[ann.type] || colors.info;

            return (
              <div key={ann.id} className="p-5 rounded-2xl flex flex-col md:flex-row gap-4 items-start md:items-center justify-between" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-3 h-3 rounded-full" style={{ background: c.text, boxShadow: `0 0 10px ${c.text}` }} />
                    <h3 className="text-sm font-bold" style={{ color: 'var(--tp)' }}>{ann.title}</h3>
                    {!ann.isActive && <span className="text-[10px] px-2 py-0.5 rounded-md" style={{ background: 'var(--card2)', color: 'var(--tm)' }}>معطل</span>}
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--ts)' }}>{ann.content}</p>
                  <div className="text-[10px] mt-2" style={{ color: 'var(--tm)' }}>{new Date(ann.createdAt).toLocaleString('ar-IQ')}</div>
                </div>
                <div className="flex gap-2 flex-shrink-0">
                  <button 
                    onClick={() => updateAnnouncement(ann.id, { isActive: !ann.isActive })}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                    style={{ background: ann.isActive ? 'var(--card2)' : 'var(--pass-g)', color: ann.isActive ? 'var(--ts)' : 'var(--pass)', border: '1px solid var(--border2)' }}
                  >
                    {ann.isActive ? 'تعطيل' : 'تفعيل'}
                  </button>
                  <button 
                    onClick={() => { if(confirm('هل أنت متأكد من حذف الإعلان؟')) deleteAnnouncement(ann.id); }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                    style={{ background: 'var(--fail-g)', color: '#FCA5A5', border: '1px solid rgba(239,68,68,0.2)' }}
                  >
                    حذف
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
