'use client';

import { useState } from 'react';
import { useStore } from '@/lib/store';
import { useSettings } from '@/lib/settings';
import { toast } from '@/components/ui/Toast';
import { AdminUser } from '@/types';
import PasswordField from '@/components/admin/PasswordField';
import ChangePasswordModal from '@/components/admin/ChangePasswordModal';
import UserEditModal from '@/components/admin/UserEditModal';
import { passwordStrength } from '@/lib/auth-hash';

const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

export default function UsersPage() {
  const { admins, addAdmin, removeAdmin, currentUser } = useStore();
  const { settings } = useSettings();
  const [showAdd, setShowAdd]               = useState(false);
  const [editingUser, setEditingUser]       = useState<AdminUser | null>(null);
  const [pwdUser, setPwdUser]               = useState<AdminUser | null>(null);
  const [pwdRequireCurrent, setPwdRequireCurrent] = useState(false);
  const [search, setSearch]                 = useState('');
  const [form, setForm] = useState<Partial<AdminUser>>({ role: 'branch', password: '' });

  const BRANCHES = settings?.branches || [];

  if (currentUser?.role !== 'super') {
    return (
      <div className="p-6">
        <div className="rounded-2xl p-8 text-center" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="text-4xl mb-3">🔒</div>
          <div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>غير مصرَّح لك بدخول هذه الصفحة</div>
          <div className="text-xs mt-2" style={{ color: 'var(--tm)' }}>هذه الصفحة للأدمن الرئيسي فقط</div>
        </div>
      </div>
    );
  }

  async function handleSave() {
    if (!form.username || !form.password || !form.name) {
      toast('يرجى ملء الحقول المطلوبة', 'error');
      return;
    }
    if (form.password.length < 8) {
      toast('كلمة المرور يجب أن تكون 8 أحرف على الأقل', 'error');
      return;
    }
    if (form.role === 'branch' && !form.branch) {
      toast('يجب تحديد الفرع للأدمن الفرعي', 'error');
      return;
    }
    if (admins.find((a) => a.username === form.username)) {
      toast('اسم المستخدم موجود مسبقاً', 'error');
      return;
    }
    if (passwordStrength(form.password).score < 2) {
      toast('كلمة المرور ضعيفة — استخدم 🎲 لتوليد كلمة قوية', 'error');
      return;
    }

    await addAdmin({
      id: Math.random().toString(36).slice(2),
      username: form.username,
      password: form.password,
      name: form.name,
      role: form.role as 'super' | 'branch',
      branch: form.role === 'branch' ? form.branch : undefined,
    });
    setShowAdd(false);
    setForm({ role: 'branch', password: '' });
    toast(`✅ تمت إضافة المستخدم ${form.name}`, 'success');
  }

  function handleDelete(admin: AdminUser) {
    if (admin.id === currentUser?.id) {
      toast('لا يمكنك حذف حسابك', 'error');
      return;
    }
    const supers = admins.filter((a) => a.role === 'super');
    if (admin.role === 'super' && supers.length <= 1) {
      toast('لا يمكن حذف آخر أدمن رئيسي', 'error');
      return;
    }
    if (!confirm(`حذف المستخدم «${admin.name}»؟ لا يمكن التراجع.`)) return;
    removeAdmin(admin.id);
    toast(`🗑 تم حذف ${admin.name}`, 'success');
  }

  function openSelfPasswordChange() {
    if (!currentUser) return;
    setPwdRequireCurrent(true);
    setPwdUser(currentUser);
  }

  function openOtherPasswordChange(admin: AdminUser) {
    setPwdRequireCurrent(false);
    setPwdUser(admin);
  }

  const filtered = admins.filter((a) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return a.name.toLowerCase().includes(q) || a.username.toLowerCase().includes(q) || (a.branch || '').toLowerCase().includes(q);
  });

  return (
    <div className="p-6 anim-fadeIn">
      <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
        <div>
          <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>المستخدمون والصلاحيات</h1>
          <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>إدارة حسابات الأدمنية (رئيسي وفرعي)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={openSelfPasswordChange}
            className="px-4 py-2 rounded-xl text-xs font-bold"
            style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}>
            🔐 تغيير كلمة مروري
          </button>
          <button onClick={() => setShowAdd(true)}
            className="px-5 py-2 rounded-xl text-sm font-black gold-btn"
            style={{ fontFamily: 'Cairo, sans-serif' }}>
            + مستخدم جديد
          </button>
        </div>
      </div>

      {/* Add user form */}
      {showAdd && (
        <div className="mb-6 p-5 rounded-2xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>إضافة مستخدم جديد</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--ts)', fontWeight: 700 }}>الاسم الكامل *</label>
              <input value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl outline-none text-sm" style={FIELD_STYLE} />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--ts)', fontWeight: 700 }}>اسم المستخدم *</label>
              <input value={form.username || ''} onChange={(e) => setForm({ ...form, username: e.target.value })}
                dir="ltr" autoComplete="off"
                className="w-full px-3 py-2.5 rounded-xl outline-none text-sm" style={{ ...FIELD_STYLE, fontFamily: 'monospace' }} />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs mb-1.5" style={{ color: 'var(--ts)', fontWeight: 700 }}>كلمة المرور *</label>
              <PasswordField
                value={form.password || ''}
                onChange={(v) => setForm({ ...form, password: v })}
                placeholder="على الأقل 8 أحرف — اضغط 🎲 لتوليد كلمة قوية"
              />
            </div>
            <div>
              <label className="block text-xs mb-1.5" style={{ color: 'var(--ts)', fontWeight: 700 }}>الصلاحية *</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as 'super' | 'branch' })}
                className="w-full px-3 py-2.5 rounded-xl outline-none text-sm" style={FIELD_STYLE}>
                <option value="branch">أدمن فرعي (فرع محدد)</option>
                <option value="super">أدمن رئيسي (كامل الصلاحيات)</option>
              </select>
            </div>
            {form.role === 'branch' && (
              <div>
                <label className="block text-xs mb-1.5" style={{ color: 'var(--ts)', fontWeight: 700 }}>الفرع *</label>
                <select value={form.branch || ''} onChange={(e) => setForm({ ...form, branch: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl outline-none text-sm" style={FIELD_STYLE}>
                  <option value="">— اختر الفرع —</option>
                  {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
            )}
          </div>
          <div className="flex gap-2">
            <button onClick={handleSave} className="px-5 py-2.5 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>💾 حفظ المستخدم</button>
            <button onClick={() => { setShowAdd(false); setForm({ role: 'branch', password: '' }); }}
              className="px-5 py-2.5 rounded-xl text-sm font-bold"
              style={{ background: 'var(--hover)', color: 'var(--ts)', border: '1px solid var(--border2)', cursor: 'pointer', fontFamily: 'Cairo, sans-serif' }}>
              إلغاء
            </button>
          </div>
        </div>
      )}

      {/* Search bar */}
      <div className="mb-3 flex items-center gap-3">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="🔍 بحث في المستخدمين (الاسم/اسم المستخدم/الفرع)"
          className="flex-1 px-3 py-2.5 rounded-xl outline-none text-sm" style={FIELD_STYLE} />
        <span className="text-xs px-3 py-2 rounded-lg" style={{ background: 'var(--gold-g)', color: 'var(--gold)', border: '1px solid rgba(212,168,67,0.25)', fontWeight: 700 }}>
          {filtered.length} / {admins.length}
        </span>
      </div>

      {/* Users table */}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="overflow-x-auto">
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 720 }}>
            <thead>
              <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                {['الاسم', 'اسم المستخدم', 'الصلاحية', 'الفرع', 'كلمة المرور', 'الإجراءات'].map((h) => (
                  <th key={h} style={{ textAlign: 'right', padding: '12px 16px', fontSize: 11, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr><td colSpan={6} style={{ padding: 24, textAlign: 'center', fontSize: 12, color: 'var(--tm)' }}>لا توجد نتائج للبحث</td></tr>
              ) : filtered.map((admin, i) => {
                const isSelf = admin.id === currentUser?.id;
                return (
                  <tr key={admin.id} style={{ borderBottom: i < filtered.length - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                    <td style={{ padding: '13px 16px', fontSize: 13, fontWeight: 700, color: 'var(--tp)' }}>
                      {admin.name}
                      {isSelf && <span className="text-[10px] mr-2 px-1.5 py-0.5 rounded-md" style={{ background: 'var(--gold-g)', color: 'var(--gold)' }}>أنت</span>}
                    </td>
                    <td style={{ padding: '13px 16px', fontSize: 12, fontFamily: 'monospace', color: 'var(--ts)' }} dir="ltr">{admin.username}</td>
                    <td style={{ padding: '13px 16px' }}>
                      <span className="text-[11px] font-bold px-2 py-1 rounded-md"
                        style={{
                          background: admin.role === 'super' ? 'var(--pass-g)' : 'var(--info-g)',
                          color: admin.role === 'super' ? 'var(--pass)' : 'var(--info)',
                          border: `1px solid ${admin.role === 'super' ? 'rgba(34,200,122,0.3)' : 'rgba(59,130,246,0.3)'}`,
                        }}>
                        {admin.role === 'super' ? '⭐ رئيسي' : '🔹 فرعي'}
                      </span>
                    </td>
                    <td style={{ padding: '13px 16px', fontSize: 12, color: 'var(--ts)' }}>{admin.branch || '—'}</td>
                    <td style={{ padding: '13px 16px' }}>
                      <span className="text-[10px] font-mono px-2 py-1 rounded" style={{ background: 'var(--card2)', color: 'var(--tm)', border: '1px solid var(--border2)' }} title="كلمة المرور مُشفَّرة بـ SHA-256">
                        🔒 مُشفَّرة
                      </span>
                    </td>
                    <td style={{ padding: '13px 16px' }}>
                      <div style={{ display: 'flex', gap: 5 }}>
                        <button onClick={() => setEditingUser(admin)}
                          className="w-8 h-8 rounded-md flex items-center justify-center text-xs"
                          title="تعديل"
                          style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer' }}>
                          ✏️
                        </button>
                        <button onClick={() => openOtherPasswordChange(admin)}
                          className="w-8 h-8 rounded-md flex items-center justify-center text-xs"
                          title="تغيير كلمة المرور"
                          style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.35)', color: 'var(--gold)', cursor: 'pointer' }}>
                          🔐
                        </button>
                        {!isSelf && (
                          <button onClick={() => handleDelete(admin)}
                            className="w-8 h-8 rounded-md flex items-center justify-center text-xs"
                            title="حذف"
                            style={{ background: 'var(--fail-g)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', cursor: 'pointer' }}>
                            🗑
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Helper banner */}
      <div className="mt-5 rounded-xl px-5 py-3 text-[12px]" style={{ background: 'var(--info-g)', border: '1px solid rgba(59,130,246,0.25)', color: '#93C5FD' }}>
        💡 كلمات المرور مُشفَّرة بـ SHA-256 + Pepper. اضغط 🎲 لتوليد كلمة قوية تلقائياً ستُنسخ في الحافظة.
      </div>

      {/* Modals */}
      {editingUser && <UserEditModal       user={editingUser} onClose={() => setEditingUser(null)} />}
      {pwdUser     && <ChangePasswordModal user={pwdUser}     requireCurrent={pwdRequireCurrent} onClose={() => setPwdUser(null)} />}
    </div>
  );
}
