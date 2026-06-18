'use client';

import { useState, useRef } from 'react';
import Link from 'next/link';
import * as XLSX from 'xlsx';
import { useStore, BatchSummary } from '@/lib/store';
import { Student, Subject, UploadFilters } from '@/types';
import { toast } from '@/components/ui/Toast';
import { useSettings } from '@/lib/settings';
import BatchEditModal from '@/components/admin/BatchEditModal';
import StudentEditModal from '@/components/admin/StudentEditModal';
import BatchSendModal from '@/components/admin/BatchSendModal';
import { getVerdict } from '@/lib/data';
import { isMailConfigured } from '@/lib/mail-config';
import { buildResultEmailHtml, buildResultEmailText } from '@/lib/mail-template';


const DEFAULT_FILTERS: UploadFilters = {
  batchName: '',
  branch:   '',
  dept:     '',
  study:    'صباحي',
  round:    'الأول',
  stage:    '',
  course:   'فصلي',
  system:   'دراسة أولية',
  download: 'لا',
};

// Only Name + Email + (optional) Code are confirmed by the user;
// everything else is parsed automatically as subject columns.
const MAPPABLE_FIELDS = [
  { key: 'name',   label: 'اسم الطالب الرباعي', required: true },
  { key: 'email',  label: 'البريد الإلكتروني',  required: false },
  { key: 'result', label: 'النتيجة (عام)',      required: false },
  { key: 'code',   label: 'الكود الجامعي (اختياري)', required: false },
] as const;

// Stable styles + components defined OUTSIDE UploadPage so React doesn't
// remount the inputs on every render (which would steal focus mid-typing).
const FIELD_STYLE = {
  background: 'var(--card2)',
  border: '1.5px solid var(--border2)',
  color: 'var(--tp)',
  fontFamily: 'Cairo, sans-serif',
} as const;

function FilterField({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold mb-1.5 flex items-center gap-1" style={{ color: 'var(--ts)' }}>
        <span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>
        {label}{required && <span style={{ color: '#FCA5A5' }}> *</span>}
      </div>
      {children}
    </div>
  );
}

function autoMatch(col: string, key: string): boolean {
  const map: Record<string, string[]> = {
    name:    ['اسم الطالب', 'الاسم الرباعي', 'الرباعي', 'اسم', 'name', 'student'],
    code:    ['الكود', 'كود الطالب', 'رقم الطالب', 'code', 'id'],
    branch:  ['فرع', 'branch'],
    email:   ['email', 'e-mail', 'البريد', 'إيميل', 'بريد'],
    result:  ['النتيجة', 'نتيجة', 'القرار', 'قرار', 'verdict', 'result'],
  };
  const c = col.toLowerCase().trim();
  return (map[key] || []).some((k) => c.includes(k.toLowerCase()));
}

// Subject column suffixes — used to parse "<Subject> - أساس/سيطر" etc.
const SCORE_SUFFIXES  = ['أساس/سيطر', 'أساس', 'سيطر', 'الدرجة', 'درجة', 'score', 'mark'];
const RESULT_SUFFIXES = ['النتيجة', 'نتيجة', 'القرار', 'قرار', 'result'];
const NOTES_SUFFIXES  = ['الملاحظات', 'ملاحظات', 'ملاحظة', 'notes', 'note'];

// Headers we never treat as subjects (these come from the batch settings)
const NON_SUBJECT_HEADERS = [
  'الفرع', 'فرع', 'branch',
  'القسم', 'قسم', 'القسم العلمي', 'department', 'dept',
  'المرحلة', 'مرحلة', 'stage', 'level',
  'الدراسة', 'دراسة', 'study',
  'الدور', 'دور', 'round',
  'الكورس', 'كورس', 'course',
  'النظام', 'نظام', 'system',
];

function parseSubjectHeader(header: string, lastSubject?: string): { subject: string; field: 'score' | 'result' | 'notes' } | null {
  const h = header.trim();
  if (!h) return null;
  const sepMatch = h.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (sepMatch) {
    const [, name, suffix] = sepMatch;
    const s = suffix.trim().toLowerCase();
    if (RESULT_SUFFIXES.some((x) => s.includes(x.toLowerCase()))) return { subject: name.trim(), field: 'result' };
    if (NOTES_SUFFIXES.some((x)  => s.includes(x.toLowerCase()))) return { subject: name.trim(), field: 'notes'  };
    if (SCORE_SUFFIXES.some((x)  => s.includes(x.toLowerCase()))) return { subject: name.trim(), field: 'score'  };
  }

  const hLower = h.toLowerCase();
  
  // If the header itself is just "النتيجة", "الملاحظات", etc. attach to lastSubject if available
  if (lastSubject) {
    if (RESULT_SUFFIXES.some((x) => hLower === x.toLowerCase() || hLower.includes(x.toLowerCase()))) return { subject: lastSubject, field: 'result' };
    if (NOTES_SUFFIXES.some((x)  => hLower === x.toLowerCase() || hLower.includes(x.toLowerCase()))) return { subject: lastSubject, field: 'notes'  };
    if (SCORE_SUFFIXES.some((x)  => hLower === x.toLowerCase() || hLower.includes(x.toLowerCase()))) return { subject: lastSubject, field: 'score'  };
  }

  // Skip well-known batch-level headers (branch, department, etc.)
  if (NON_SUBJECT_HEADERS.some((nh) => hLower === nh.toLowerCase())) return null;

  // Header without suffix → treat the whole header as subject name, column holds score
  return { subject: h, field: 'score' };
}

export default function UploadPage() {
  const { addStudents, appendToBatch, getBatches, getStudentList, deleteBatch, markSent, toggleBlocked, currentUser, mailConfig } = useStore();
  const { settings } = useSettings();
  const { branches: BRANCHES, departments: DEPARTMENTS, stages: STAGES } = settings;
  const [sendingCode, setSendingCode] = useState<string | null>(null);

  async function quickSend(s: Student, isResend: boolean) {
    if (!s.email) { toast(`لا يوجد بريد إلكتروني للطالب ${s.name}`, 'error'); return; }
    if (isResend && !confirm(`الطالب «${s.name}» تم إرساله مسبقاً.\n\nهل تريد إعادة الإرسال؟`)) return;

    const cfg = mailConfig;
    const useSmtp = isMailConfigured(cfg);
    const baseUrl = settings.systemUrl || (typeof window !== 'undefined' ? window.location.origin : '');
    const url = `${baseUrl.replace(/\/$/, '')}/student/${encodeURIComponent(s.code)}`;
    const subject = s.blocked
      ? `إشعار: نتيجتك محجوبة - ${settings.collegeName}`
      : `كود الاستعلام عن نتيجتك - ${settings.collegeName}`;
    const tplOpts = { student: s, resultUrl: url, collegeName: settings.collegeName, systemName: settings.systemName, academicYear: settings.academicYear };

    if (useSmtp) {
      setSendingCode(s.code);
      try {
        const res = await fetch('/api/mail/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            config: cfg,
            to: s.email,
            subject,
            text: buildResultEmailText(tplOpts),
            html: buildResultEmailHtml(tplOpts),
          }),
        });
        const data = await res.json();
        if (data.ok) {
          markSent(s.code);
          toast(`✅ ${isResend ? 'أُعيد إرساله' : 'أُرسل'} إلى ${s.name}`, 'success');
        } else {
          toast(`❌ فشل الإرسال: ${data.error}`, 'error');
        }
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        toast(`❌ خطأ: ${msg}`, 'error');
      } finally {
        setSendingCode(null);
      }
    } else {
      const body = encodeURIComponent(buildResultEmailText(tplOpts));
      window.open(`mailto:${s.email}?subject=${encodeURIComponent(subject)}&body=${body}`, '_blank');
      markSent(s.code);
      toast(`📨 تم تحضير إيميل ${s.name} في برنامج البريد`, 'success');
    }
  }
  const [sem, setSem] = useState<1 | 2>(1);
  // Target mode: "new" = create a new batch from filters; or an existing batch name to append to.
  const [targetBatch, setTargetBatch] = useState<string>('__new__');
  const [dragging, setDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [showMapper, setShowMapper] = useState(false);
  const [cols, setCols] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<unknown[][]>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [result, setResult] = useState<string | null>(null);
  const [fileName, setFileName] = useState('');
  const [filters, setFilters] = useState<UploadFilters>(DEFAULT_FILTERS);
  const [editingBatch, setEditingBatch] = useState<BatchSummary | null>(null);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [sendingBatch, setSendingBatch] = useState<BatchSummary | null>(null);
  const [expandedBatch, setExpandedBatch] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const batches = getBatches();
  const allStudents = getStudentList();

  function setF<K extends keyof UploadFilters>(key: K, value: UploadFilters[K]) {
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function missingFilters(): string[] {
    // When appending to an existing batch, all batch metadata is inherited — no need to fill it.
    if (targetBatch !== '__new__') return [];
    const m: string[] = [];
    if (!filters.batchName.trim()) m.push('اسم المجموعة');
    if (currentUser?.role !== 'branch' && !filters.branch) m.push('الفرع');
    if (!filters.dept)             m.push('القسم العلمي');
    if (!filters.stage)            m.push('المرحلة');
    return m;
  }

  function filtersValid(): boolean {
    const m = missingFilters();
    if (m.length > 0) {
      toast(`أكمل إعدادات الدفعة: ${m.join('، ')}`, 'error');
      return false;
    }
    return true;
  }

  function handleFile(file: File) {
    // ALWAYS read the file regardless of filter state — user can fill filters before/after.
    setFileName(file.name);
    setResult(null);
    setProgress(0);
    let p = 0;
    const iv = setInterval(() => {
      p += Math.random() * 18;
      if (p > 82) clearInterval(iv);
      setProgress(Math.min(p, 82));
    }, 100);

    const reader = new FileReader();
    reader.onload = (e) => {
      clearInterval(iv);
      setProgress(100);
      try {
        const wb = XLSX.read(e.target!.result as string, { type: 'binary' });
        const sheetName = wb.SheetNames[sem - 1] || wb.SheetNames[0];
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as unknown[][];

        // Find the header row (first row with ≥2 non-empty cells)
        let hdr: string[] = [];
        let hdrIdx = 0;
        let found = false;
        for (let i = 0; i < Math.min(5, rows.length); i++) {
          const row = rows[i] as string[];
          if (row.filter((c) => c !== '').length >= 2) { hdr = row.map(String); hdrIdx = i; found = true; break; }
        }
        if (!found) {
          setProgress(0);
          toast('لم يتم العثور على ترويسة أعمدة في الملف', 'error');
          return;
        }
        // Keep header cells aligned 1:1 with the data rows. We must NOT compact
        // away empty header cells (e.g. from merged cells or separator columns):
        // the data rows keep their full width, so dropping header cells would
        // shift every later column index and make grades read from the wrong
        // column — causing some subjects to be misread or "not recognized".
        const fullHdr = hdr.map((c) => String(c ?? '').trim());
        let lastNonEmpty = -1;
        for (let k = 0; k < fullHdr.length; k++) if (fullHdr[k] !== '') lastNonEmpty = k;
        const alignedCols = fullHdr.slice(0, lastNonEmpty + 1); // trim only trailing empties
        setCols(alignedCols);
        // Store data rows only (skip everything up to & including header)
        setRawRows(rows.slice(hdrIdx + 1));

        // Auto-detect fields (indices map directly onto the data-row columns)
        const autoMap: Record<string, string> = {};
        ['name', 'email', 'code', 'result'].forEach((k) => {
          const idx = alignedCols.findIndex((c) => c !== '' && autoMatch(c, k));
          if (idx !== -1) autoMap[k] = String(idx);
        });
        setMapping(autoMap);
        setTimeout(() => { setProgress(0); }, 400);

        const nonEmptyCount = alignedCols.filter((c) => c !== '').length;
        toast(`✅ تم قراءة الملف: ${nonEmptyCount} عمود — اضغط «إتمام الرفع» للمتابعة`, 'success');
      } catch (err) {
        setProgress(0);
        const msg = err instanceof Error ? err.message : String(err);
        toast(`خطأ في قراءة الملف: ${msg}`, 'error');
      }
    };
    reader.onerror = () => {
      clearInterval(iv);
      setProgress(0);
      toast('فشل في قراءة الملف', 'error');
    };
    reader.readAsBinaryString(file);
  }

  function applyMapping() {
    if (!mapping.name) {
      toast('يجب اختيار عمود اسم الطالب', 'error');
      return;
    }

    const nameIdx  = Number(mapping.name);
    const emailIdx = mapping.email !== undefined && mapping.email !== '' ? Number(mapping.email) : -1;
    const codeIdx  = mapping.code  !== undefined && mapping.code  !== '' ? Number(mapping.code)  : -1;
    const resultIdx= mapping.result!== undefined && mapping.result!== '' ? Number(mapping.result): -1;
    const fixedIdx = new Set([nameIdx, emailIdx, codeIdx, resultIdx].filter((i) => i >= 0));

    const subjectColumns: Record<string, { score?: number; result?: number; notes?: number }> = {};
    let lastSubject = '';
    cols.forEach((header, idx) => {
      if (fixedIdx.has(idx)) return;
      const parsed = parseSubjectHeader(header, lastSubject);
      if (!parsed) return;
      lastSubject = parsed.subject;
      if (!subjectColumns[parsed.subject]) subjectColumns[parsed.subject] = {};
      subjectColumns[parsed.subject][parsed.field] = idx;
    });

    const subjectNames = Object.keys(subjectColumns);

    // Resolve target batch + metadata
    const isAppending = targetBatch !== '__new__';
    const existingBatch = isAppending ? batches.find((b) => b.name === targetBatch) : null;
    const finalBatchName = isAppending ? (existingBatch?.name || '') : filters.batchName.trim();
    const finalBranch    = isAppending ? (existingBatch?.branch || '') : (currentUser?.role === 'branch' ? currentUser.branch || '' : filters.branch);
    const finalDept      = isAppending ? (existingBatch?.dept   || 'غير محدد') : (filters.dept || 'غير محدد');
    const finalStage     = isAppending ? (existingBatch?.stage  || '—') : (filters.stage || '—');
    const finalStudy     = isAppending ? (existingBatch?.study  || 'صباحي') : (filters.study || 'صباحي');

    // For "الكل" (cumulative final) use sem=1 implicitly — the student page will hide the tabs
    // when the batch course is "الكل".
    const effectiveSem: 1 | 2 = filters.course === 'الكل' ? 1 : sem;

    const existingCodes = new Set(allStudents.map((s) => s.code));
    const generatedCodesInBatch = new Set<string>();
    const generateUniqueCode = () => {
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      while (true) {
        let rand = '';
        for (let idx = 0; idx < 10; idx++) {
          rand += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        const candidate = `IKC-${rand}`;
        if (!existingCodes.has(candidate) && !generatedCodesInBatch.has(candidate)) {
          generatedCodesInBatch.add(candidate);
          return candidate;
        }
      }
    };

    const newStudents: Student[] = [];
    for (let i = 0; i < rawRows.length; i++) {
      const row = rawRows[i] as string[];
      const name = String(row[nameIdx] || '').trim();
      if (!name) continue;

      const email = emailIdx >= 0 ? String(row[emailIdx] || '').trim() : '';
      const explicitCode = codeIdx >= 0 ? String(row[codeIdx] || '').trim() : '';
      const code = explicitCode ? explicitCode.toUpperCase() : generateUniqueCode();

      const subjects: Subject[] = subjectNames.map((subjectName) => {
        const cols = subjectColumns[subjectName];
        const rawScore = cols.score !== undefined ? row[cols.score] : '';
        const score = Number(rawScore) || 0;
        let result: string;
        if (cols.result !== undefined) {
          result = String(row[cols.result] || '').trim() || (score >= 50 ? 'ناجح' : 'راسب');
        } else {
          result = score > 0 ? (score >= 50 ? 'ناجح' : 'راسب') : 'غير محدد';
        }
        const notes = cols.notes !== undefined ? String(row[cols.notes] || '').trim() : '';
        return {
          sem: effectiveSem,
          name: subjectName,
          code: '',
          score,
          exam: 0,
          total: score,
          result,
          notes,
        };
      });

      const globalResult = resultIdx >= 0 ? String(row[resultIdx] || '').trim() : undefined;

      newStudents.push({
        code,
        name,
        dept:    finalDept,
        stage:   finalStage,
        branch:  finalBranch,
        study:   finalStudy,
        email,
        sent:    false,
        blocked: false,
        batch:   finalBatchName,
        verdict: globalResult,
        subjects,
      });
    }

    if (isAppending) {
      appendToBatch(finalBatchName, newStudents);
    } else {
      addStudents(newStudents);
    }
    setShowMapper(false);
    const totalSubs = newStudents.reduce((a, s) => a + s.subjects.length, 0);
    const action = isAppending ? 'إلحاق' : 'تحميل';
    const semLabel = filters.course === 'الكل' ? '' : ` (${sem === 1 ? 'الفصل الأول' : 'الفصل الثاني'})`;
    const subsInfo = subjectNames.length > 0 ? ` و ${totalSubs} سجل (${subjectNames.length} مادة)` : '';
    setResult(`تم ${action} ${newStudents.length} طالب${subsInfo}${semLabel} ${isAppending ? 'إلى' : 'ضمن'} مجموعة "${finalBatchName}" — ${fileName}`);
    const toastSubs = subjectNames.length > 0 ? ` × ${subjectNames.length} مادة` : '';
    toast(`✅ ${action}: ${newStudents.length} طالب${toastSubs}${semLabel}`, 'success');
  }

  function exportBatchCodes(batchName: string) {
    const list = allStudents.filter((s) => (s.batch || '— بدون مجموعة —') === batchName);
    if (list.length === 0) { toast('لا يوجد طلاب في هذه المجموعة', 'error'); return; }

    // Sheet 1 — Codes summary
    const codesData: (string | number)[][] = [
      ['#', 'اسم الطالب', 'الكود الجامعي', 'البريد الإلكتروني', 'القسم', 'الفرع', 'المرحلة', 'القرار', 'الحالة'],
      ...list.map((s, i) => [
        i + 1,
        s.name,
        s.code,
        s.email || '',
        s.dept || '',
        s.branch || '',
        s.stage || '',
        getVerdict(s),
        s.blocked ? 'محجوبة — راجع القسم العلمي' : (s.sent ? 'أُرسلت' : 'لم تُرسل'),
      ]),
    ];

    // Sheet 2 — Detailed grades (one row per student × subject)
    const detailHeader = ['الطالب', 'الكود', 'المادة', 'الفصل', 'الدرجة', 'النتيجة', 'ملاحظات'];
    const detailData: (string | number)[][] = [detailHeader];
    list.forEach((s) => {
      s.subjects.forEach((sub) => {
        detailData.push([s.name, s.code, sub.name, sub.sem === 1 ? 'الأول' : 'الثاني', sub.total, sub.result, sub.notes || '']);
      });
    });

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(codesData),  'الأكواد');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(detailData), 'التفاصيل');

    const safeName = batchName.replace(/[\\/:*?"<>|]+/g, '_');
    XLSX.writeFile(wb, `ikc-codes-${safeName}.xlsx`);
    toast(`⬇️ تم تنزيل أكواد المجموعة (${list.length} طالب)`, 'success');
  }

  function dlTemplate() {
    const wb = XLSX.utils.book_new();
    const subs = ['الأخلاقيات المهنية', 'أساليب البحث العلمي', 'القانون التجاري', 'مبادئ الاقتصاد'];
    [1, 2].forEach((s) => {
      // Column-per-subject layout: name + subjects (score column each) + email.
      // Optionally a "<Subject> - النتيجة" column for explicit pass/fail.
      const hdr = ['اسم الطالب الرباعي'];
      subs.forEach((sub) => hdr.push(`${sub} - أساس/سيطر`));
      hdr.push('البريد الإلكتروني');
      const data = [hdr,
        ['علي حسين الموسوي',  75, 82, 60, 55, 'ali@example.com'],
        ['زينب كريم العبيدي', 50, 45, 70, 80, 'zainab@example.com'],
      ];
      const ws = XLSX.utils.aoa_to_sheet(data);
      XLSX.utils.book_append_sheet(wb, ws, s === 1 ? 'الفصل الأول' : 'الفصل الثاني');
    });
    XLSX.writeFile(wb, 'ikc-results-template.xlsx');
    toast('⬇️ تم تنزيل القالب', 'info');
  }

  return (
    <div className="p-6 anim-fadeIn">
      <div className="mb-6">
        <h1 className="text-xl font-black" style={{ color: 'var(--tp)' }}>رفع النتائج</h1>
        <p className="text-xs mt-1" style={{ color: 'var(--tm)' }}>اختر إعدادات الدفعة، ثم ارفع ملف الأكسل وسيقوم النظام بمطابقة الأعمدة تلقائياً</p>
      </div>

      {/* Batch filters card */}
      <div className="rounded-2xl p-6 mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center gap-2.5 text-sm font-bold mb-4" style={{ color: 'var(--tp)' }}>
          <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>⚙️</div>
          إعدادات الدفعة
        </div>

        {/* Batch name (full width, highlighted) */}
        <div className="mb-4 rounded-xl p-4" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.3)' }}>
          <FilterField label="اسم المجموعة (الدفعة)" required>
            <input
              type="text"
              value={filters.batchName}
              onChange={(e) => setF('batchName', e.target.value)}
              placeholder="مثال: نتائج الفصل الأول 2025-2026 — هندسة الحاسوب — المرحلة الثانية"
              className="w-full rounded-xl px-4 py-2.5 text-sm outline-none"
              style={{ ...FIELD_STYLE, fontWeight: 600 }}
            />
          </FilterField>
          <div className="text-[11px] mt-2" style={{ color: 'var(--tm)' }}>
            🏷️ سيظهر هذا الاسم بجانب كل سجل في قوائم الإدارة، وسيُستخدم لتمييز الدفعات بعضها عن بعض.
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <FilterField label="الفرع" required={currentUser?.role !== 'branch'}>
            {currentUser?.role === 'branch' ? (
              <div className="w-full rounded-xl px-4 py-2.5 text-xs" style={{ ...FIELD_STYLE, fontWeight: 700, opacity: 0.8 }}>
                {currentUser.branch || '—'}
                <span className="text-[10px] mr-2" style={{ color: 'var(--tm)' }}>(مخصص لفرعك)</span>
              </div>
            ) : (
              <select value={filters.branch} onChange={(e) => setF('branch', e.target.value)}
                className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
                <option value="">— اختر الفرع —</option>
                {BRANCHES.map((b) => <option key={b} value={b}>{b}</option>)}
              </select>
            )}
          </FilterField>

          <FilterField label="القسم العلمي" required>
            <select value={filters.dept} onChange={(e) => setF('dept', e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="">— اختر القسم —</option>
              {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </FilterField>

          <FilterField label="الدراسة">
            <select value={filters.study} onChange={(e) => setF('study', e.target.value as UploadFilters['study'])}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="صباحي">صباحي</option>
              <option value="مسائي">مسائي</option>
            </select>
          </FilterField>

          <FilterField label="الدور">
            <select value={filters.round} onChange={(e) => setF('round', e.target.value as UploadFilters['round'])}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="الأول">الأول</option>
              <option value="الثاني">الثاني</option>
              <option value="الثالث">الثالث</option>
            </select>
          </FilterField>

          <FilterField label="المرحلة" required>
            <select value={filters.stage} onChange={(e) => setF('stage', e.target.value)}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="">— اختر المرحلة —</option>
              {STAGES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </FilterField>

          <FilterField label="الكورس">
            <select value={filters.course} onChange={(e) => setF('course', e.target.value as UploadFilters['course'])}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="فصلي">فصلي</option>
              <option value="الأول">الكورس الأول</option>
              <option value="الثاني">الكورس الثاني</option>
              <option value="الكل">الكل</option>
            </select>
          </FilterField>

          <FilterField label="نظام الدراسة">
            <select value={filters.system} onChange={(e) => setF('system', e.target.value as UploadFilters['system'])}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="دراسة أولية">دراسة أولية</option>
              <option value="دراسات عليا">دراسات عليا</option>
            </select>
          </FilterField>

          <FilterField label="تحميل">
            <select value={filters.download} onChange={(e) => setF('download', e.target.value as UploadFilters['download'])}
              className="w-full rounded-xl px-3 py-2.5 text-xs outline-none" style={FIELD_STYLE}>
              <option value="نعم">نعم</option>
              <option value="لا">لا</option>
            </select>
          </FilterField>
        </div>

        <div className="mt-4 text-[11px] flex items-center gap-2" style={{ color: 'var(--tm)' }}>
          ℹ️ <span>الحقول المعلَّمة بـ <span style={{ color: '#FCA5A5' }}>*</span> مطلوبة قبل رفع ملف الأكسل.</span>
        </div>
      </div>

      {/* Mapper modal */}
      {showMapper && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="rounded-2xl p-8 w-full max-w-[560px] max-h-[90vh] overflow-y-auto" style={{ background: 'var(--surface)', border: '1px solid var(--border2)' }}>
            <div className="flex items-center justify-between mb-5">
              <div className="text-lg font-black flex items-center gap-2" style={{ color: 'var(--tp)' }}>🔀 تأكيد المطابقة</div>
              <button onClick={() => setShowMapper(false)} className="w-8 h-8 rounded-lg flex items-center justify-center text-lg" style={{ background: 'var(--hover)', border: 'none', color: 'var(--ts)', cursor: 'pointer' }}>✕</button>
            </div>
            <p className="text-sm mb-4" style={{ color: 'var(--tm)' }}>أكّد فقط عمودي <strong style={{ color: 'var(--gold)' }}>الاسم</strong> و<strong style={{ color: 'var(--gold)' }}>الإيميل</strong>. باقي الأعمدة تم اكتشافها تلقائياً.</p>

            {/* Required mapping: Name + Email */}
            {MAPPABLE_FIELDS.map((f) => (
              <div key={f.key} className="grid gap-3 items-center mb-3 p-3 rounded-xl" style={{ gridTemplateColumns: '1fr auto 1fr', background: 'var(--card2)', border: '1px solid var(--border)' }}>
                <div className="text-xs font-semibold text-center py-1.5 px-3 rounded-lg" style={{ background: 'var(--hover)', color: 'var(--ts)' }}>
                  {f.label}{f.required && <span style={{ color: '#FCA5A5' }}> *</span>}
                </div>
                <div style={{ color: 'var(--gold)', fontSize: 16 }}>←</div>
                <select
                  value={mapping[f.key] ?? ''}
                  onChange={(e) => setMapping((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  className="rounded-lg px-2 py-1.5 text-xs outline-none w-full"
                  style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--tp)', fontFamily: 'Cairo, sans-serif' }}
                >
                  <option value="">— اختر العمود —</option>
                  {cols.map((c, i) => (c.trim() !== '' ? <option key={i} value={String(i)}>{c}</option> : null))}
                </select>
              </div>
            ))}

            {/* Auto-detected subject columns */}
            {(() => {
              const fixed = new Set([mapping.name, mapping.email, mapping.code, mapping.result]
                .filter((v): v is string => v !== undefined && v !== '')
                .map(Number));
              const subjectsMap: Record<string, { score?: string; result?: string; notes?: string }> = {};
              let lastSubject = '';
              cols.forEach((header, idx) => {
                if (fixed.has(idx)) return;
                const parsed = parseSubjectHeader(header, lastSubject);
                if (!parsed) return;
                lastSubject = parsed.subject;
                if (!subjectsMap[parsed.subject]) subjectsMap[parsed.subject] = {};
                subjectsMap[parsed.subject][parsed.field] = header;
              });
              const subjectsList = Object.entries(subjectsMap);
              return (
                <>
                  <div className="mt-5 mb-2 text-xs font-bold flex items-center justify-between" style={{ color: 'var(--ts)' }}>
                    <span>✨ المواد المكتشَفة تلقائياً</span>
                    <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg" style={{ background: 'var(--gold-g)', color: 'var(--gold)', border: '1px solid rgba(212,168,67,0.25)' }}>
                      {subjectsList.length} مادة
                    </span>
                  </div>
                  <div className="rounded-xl p-3 max-h-48 overflow-y-auto" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
                    {subjectsList.length === 0
                      ? <div className="text-xs text-center py-2" style={{ color: 'var(--tm)' }}>— لم يتم العثور على أعمدة مواد —</div>
                      : subjectsList.map(([subject, fields]) => (
                          <div key={subject} className="flex items-center justify-between py-1.5 text-xs gap-2" style={{ borderBottom: '1px dashed var(--border)' }}>
                            <span style={{ color: 'var(--tp)', fontWeight: 700 }}>📚 {subject}</span>
                            <span className="flex gap-1 flex-shrink-0">
                              {fields.score  && <span style={{ background: 'var(--pass-g)', color: 'var(--pass)', padding: '2px 8px', borderRadius: 6, fontSize: 10 }}>درجة</span>}
                              {fields.result && <span style={{ background: 'var(--info-g)', color: 'var(--info)', padding: '2px 8px', borderRadius: 6, fontSize: 10 }}>نتيجة</span>}
                              {fields.notes  && <span style={{ background: 'var(--warn-g)', color: 'var(--warn)', padding: '2px 8px', borderRadius: 6, fontSize: 10 }}>ملاحظات</span>}
                            </span>
                          </div>
                        ))}
                  </div>
                </>
              );
            })()}
            <div className="text-[11px] mt-2 leading-5" style={{ color: 'var(--tm)' }}>
              💡 كل عمود غير الاسم/الإيميل/الكود يُعتبر مادة دراسية. ترويسة العمود مثل <code style={{ color: 'var(--gold)' }}>«المادة - أساس/سيطر»</code> أو <code style={{ color: 'var(--gold)' }}>«المادة - النتيجة»</code> تُحدِّد نوع الحقل تلقائياً.
            </div>

            <div className="flex gap-3 mt-5">
              <button onClick={applyMapping} className="flex-1 py-3 rounded-xl text-sm font-black gold-btn" style={{ fontFamily: 'Cairo, sans-serif' }}>✓  تطبيق وتحميل</button>
              <button onClick={() => setShowMapper(false)} className="flex-1 py-3 rounded-xl text-sm font-semibold" style={{ background: 'var(--hover)', border: '1px solid var(--border2)', color: 'var(--ts)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>إلغاء</button>
            </div>
          </div>
        </div>
      )}

      {/* Upload card */}
      <div className="rounded-2xl p-7 mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
          <div className="flex items-center gap-2.5 text-sm font-bold" style={{ color: 'var(--tp)' }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>📂</div>
            رفع ملف النتائج
          </div>
          {/* Semester tabs — hidden when course = الكل (cumulative file) */}
          {filters.course !== 'الكل' && (
            <div className="flex gap-2">
              {[1, 2].map((n) => (
                <button key={n} onClick={() => setSem(n as 1 | 2)}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: sem === n ? 'var(--gold)' : 'transparent', color: sem === n ? '#0B0F19' : 'var(--ts)', border: sem === n ? '1px solid var(--gold)' : '1px solid var(--border2)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
                  الفصل {n === 1 ? 'الأول' : 'الثاني'}
                </button>
              ))}
            </div>
          )}
          {filters.course === 'الكل' && (
            <span className="text-[11px] font-bold px-3 py-1.5 rounded-lg" style={{ background: 'var(--gold-g)', color: 'var(--gold)', border: '1px solid rgba(212,168,67,0.3)' }}>
              📘 ملف نهائي واحد (بدون فصول)
            </span>
          )}
        </div>

        {/* Target batch selector — choose between new batch or appending to an existing one */}
        <div className="mb-5 rounded-xl p-3" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
          <div className="text-[11px] font-bold mb-2 flex items-center gap-1" style={{ color: 'var(--ts)' }}>
            <span className="inline-block w-[3px] h-[12px] rounded-sm" style={{ background: 'var(--gold)' }}/>
            وجهة الرفع
          </div>
          <select
            value={targetBatch}
            onChange={(e) => setTargetBatch(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
            style={FIELD_STYLE}
          >
            <option value="__new__">➕ إنشاء مجموعة جديدة (من الإعدادات أعلاه)</option>
            {batches.length > 0 && <option disabled>──── أو ألحِق إلى مجموعة موجودة ────</option>}
            {batches.map((b) => (
              <option key={b.name} value={b.name}>📦 {b.name} ({b.count} طالب — {b.dept || '—'})</option>
            ))}
          </select>
          {targetBatch !== '__new__' && (
            <div className="mt-2 text-[11px]" style={{ color: 'var(--gold)' }}>
              🔗 سيتم إلحاق هذا الملف بمجموعة <strong>«{targetBatch}»</strong>. الطلاب الموجودون (مطابقة بالاسم) ستُضاف إليهم المواد الجديدة، والأسماء الجديدة ستُسجَّل كطلاب جدد ضمن المجموعة. (إعدادات الدفعة أعلاه ستُتجاهَل.)
            </div>
          )}
        </div>

        {/* Live status banner — always visible above drop zone */}
        {(() => {
          const missing = missingFilters();
          const ready = missing.length === 0;
          const hasFile = !!fileName && cols.length > 0;
          return (
            <div
              className="mb-4 rounded-xl px-4 py-3 flex items-center gap-3 text-sm"
              style={{
                background: ready ? 'var(--pass-g)' : 'var(--warn-g)',
                border: `1px solid ${ready ? 'rgba(34,200,122,0.3)' : 'rgba(245,158,11,0.3)'}`,
                color: ready ? 'var(--pass)' : 'var(--warn)',
              }}
            >
              <span style={{ fontSize: 18 }}>{ready ? '✓' : '⚠️'}</span>
              <div style={{ flex: 1, fontWeight: 600 }}>
                {ready
                  ? (hasFile ? `الملف جاهز للرفع: ${fileName}` : 'الإعدادات مكتملة — اختر ملف الإكسل بالأسفل')
                  : <>ينقصك: <span style={{ color: '#FCA5A5', fontWeight: 700 }}>{missing.join('، ')}</span></>
                }
              </div>
            </div>
          );
        })()}

        {/* Drop zone */}
        <div
          onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => { e.preventDefault(); setDragging(false); const f = e.dataTransfer.files[0]; if (f) handleFile(f); }}
          onClick={() => fileRef.current?.click()}
          className="border-2 rounded-2xl p-12 text-center cursor-pointer transition-all"
          style={{ borderColor: dragging ? 'var(--gold)' : 'var(--border2)', borderStyle: 'dashed', background: dragging ? 'var(--gold-g)' : 'transparent' }}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFile(f);
              // Reset so picking the SAME file again still triggers onChange
              e.target.value = '';
            }}
          />
          <div className="text-5xl mb-4">📊</div>
          <div className="text-sm font-bold mb-1" style={{ color: 'var(--tp)' }}>اسحب ملف الأكسل هنا أو اضغط للاختيار</div>
          <div className="text-xs mb-3" style={{ color: 'var(--tm)' }}>النظام يرتب الأعمدة تلقائياً</div>
          <div className="flex gap-2 justify-center">
            {['XLSX', 'XLS', 'CSV'].map((f) => (
              <span key={f} className="text-[10px] font-semibold px-2.5 py-1 rounded-md" style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)' }}>{f}</span>
            ))}
          </div>
        </div>

        {/* Always-visible action row */}
        <div className="mt-4 flex items-center justify-between gap-3 flex-wrap">
          <div className="text-xs flex items-center gap-2" style={{ color: 'var(--tm)' }}>
            <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: fileName ? 'var(--pass)' : 'var(--tm)' }} />
            {fileName ? <>الملف المحدد: <strong style={{ color: 'var(--tp)' }}>{fileName}</strong></> : 'لم يتم اختيار ملف بعد'}
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => fileRef.current?.click()}
              className="px-4 py-2 rounded-xl text-xs font-bold transition-all"
              style={{
                background: 'var(--card2)',
                border: '1px solid var(--border2)',
                color: 'var(--ts)',
                fontFamily: 'Cairo, sans-serif',
                cursor: 'pointer',
              }}
            >
              📂 {fileName ? 'تغيير الملف' : 'اختر ملفاً'}
            </button>
            {(() => {
              const hasFile = !!fileName && cols.length > 0;
              const filtersOK = missingFilters().length === 0;
              const ready = hasFile && filtersOK;
              return (
                <button
                  onClick={() => {
                    if (!hasFile)   { toast('اختر ملف الإكسل أولاً', 'error'); return; }
                    if (!filtersOK) { toast(`أكمل الإعدادات: ${missingFilters().join('، ')}`, 'error'); return; }
                    setShowMapper(true);
                  }}
                  className="gold-btn px-6 py-2 rounded-xl text-xs font-black"
                  style={{
                    fontFamily: 'Cairo, sans-serif',
                    opacity: ready ? 1 : 0.55,
                    cursor: 'pointer',
                  }}
                  title={
                    !hasFile   ? 'اختر ملف الإكسل أولاً'
                  : !filtersOK ? `ينقصك: ${missingFilters().join('، ')}`
                  :              'متابعة المطابقة'
                  }
                >
                  ✓  إتمام الرفع
                </button>
              );
            })()}
          </div>
        </div>

        {/* Progress */}
        {progress > 0 && (
          <div className="mt-4">
            <div className="flex justify-between text-xs mb-1.5" style={{ color: 'var(--ts)' }}>
              <span>جاري معالجة الملف...</span><span>{Math.round(progress)}%</span>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--border2)' }}>
              <div className="h-full rounded-full transition-all" style={{ width: `${progress}%`, background: 'linear-gradient(90deg,var(--gold-dark),var(--gold-light))' }} />
            </div>
          </div>
        )}

        {/* File loaded — explicit upload action */}
        {fileName && cols.length > 0 && progress === 0 && !result && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl px-5 py-3.5 text-sm" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.35)' }}>
            <div className="flex items-center gap-3 min-w-0">
              <span className="text-xl flex-shrink-0">📄</span>
              <div className="min-w-0">
                <div className="font-bold truncate" style={{ color: 'var(--tp)' }} title={fileName}>{fileName}</div>
                <div className="text-[11px]" style={{ color: 'var(--tm)' }}>تم قراءة {cols.filter((c) => c.trim() !== '').length} عمود — اضغط للمتابعة وتأكيد المطابقة</div>
              </div>
            </div>
            <button
              onClick={() => setShowMapper(true)}
              className="gold-btn px-5 py-2.5 rounded-xl text-xs font-black whitespace-nowrap flex-shrink-0"
              style={{ fontFamily: 'Cairo, sans-serif' }}
            >
              ✓  متابعة الرفع
            </button>
          </div>
        )}

        {/* Result */}
        {result && (
          <div className="mt-4 flex items-center gap-3 rounded-xl px-5 py-3.5 text-sm" style={{ background: 'var(--pass-g)', border: '1px solid rgba(34,200,122,0.3)', color: 'var(--pass)' }}>
            <span className="text-xl">✅</span>{result}
          </div>
        )}
      </div>

      {/* Uploaded batches */}
      <div className="rounded-2xl overflow-hidden mb-5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="flex items-center gap-2.5 text-sm font-bold" style={{ color: 'var(--tp)' }}>
            <div className="w-8 h-8 rounded-lg flex items-center justify-center text-sm" style={{ background: 'var(--gold-g)' }}>📦</div>
            المجموعات المرفوعة
          </div>
          <span className="text-[11px] font-bold px-3 py-1 rounded-xl" style={{ background: 'var(--gold-g)', border: '1px solid rgba(212,168,67,0.25)', color: 'var(--gold)' }}>
            {batches.length} مجموعة
          </span>
        </div>

        {batches.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-5xl mb-3 opacity-50">📦</div>
            <div className="text-sm font-bold mb-1" style={{ color: 'var(--ts)' }}>لا توجد مجموعات بعد</div>
            <div className="text-xs" style={{ color: 'var(--tm)' }}>ابدأ برفع ملف نتائج أعلاه</div>
          </div>
        ) : (
          <div>
            {batches.map((b) => {
              const expanded = expandedBatch === b.name;
              const batchStudents = expanded ? allStudents.filter((s) => (s.batch || '— بدون مجموعة —') === b.name) : [];
              return (
                <div key={b.name} style={{ borderBottom: '1px solid var(--border)' }}>
                  <div className="px-5 py-4 flex items-center justify-between gap-3 flex-wrap">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-sm font-black" style={{ color: 'var(--tp)' }}>🏷️ {b.name}</span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--gold-g)', color: 'var(--gold)' }}>
                          {b.count} طالب
                        </span>
                        {b.sentCount > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--pass-g)', color: 'var(--pass)' }}>
                            ✓ {b.sentCount} أُرسل
                          </span>
                        )}
                        {b.blockedCount > 0 && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md" style={{ background: 'var(--fail-g)', color: '#FCA5A5' }}>
                            🚫 {b.blockedCount} محجوب
                          </span>
                        )}
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--tm)' }}>
                        {b.dept || '—'} • {b.branch || '—'} • المرحلة {b.stage || '—'}
                      </div>
                    </div>

                    <div className="flex gap-2 flex-shrink-0 flex-wrap">
                      <button
                        onClick={() => setExpandedBatch(expanded ? null : b.name)}
                        className="px-3 py-2 rounded-lg text-[11px] font-bold transition-all"
                        style={{ background: expanded ? 'var(--gold)' : 'var(--card2)', color: expanded ? '#0B0F19' : 'var(--ts)', border: `1px solid ${expanded ? 'var(--gold)' : 'var(--border2)'}`, fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
                        {expanded ? '▲ إخفاء الطلاب' : '▼ عرض الطلاب'}
                      </button>
                      <button
                        onClick={() => setSendingBatch(b)}
                        className="px-3 py-2 rounded-lg text-[11px] font-bold transition-all"
                        title="إرسال النتائج بالإيميل"
                        style={{ background: 'rgba(59,130,246,0.15)', color: 'var(--info)', border: '1px solid rgba(59,130,246,0.35)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
                        📧 إرسال
                      </button>
                      <button
                        onClick={() => exportBatchCodes(b.name)}
                        className="px-3 py-2 rounded-lg text-[11px] font-bold transition-all"
                        title="تنزيل أكواد المجموعة كملف إكسل"
                        style={{ background: 'var(--pass-g)', color: 'var(--pass)', border: '1px solid rgba(34,200,122,0.35)', fontFamily: 'Cairo, sans-serif', cursor: 'pointer' }}>
                        📥 تنزيل الأكواد
                      </button>
                      <button
                        onClick={() => setEditingBatch(b)}
                        className="w-9 h-9 rounded-lg flex items-center justify-center"
                        title="تعديل المجموعة"
                        style={{ background: 'var(--card2)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer' }}>
                        ✏️
                      </button>
                      <button
                        onClick={() => {
                          if (confirm(`حذف المجموعة "${b.name}" (${b.count} طالب)؟ هذا الإجراء لا يمكن التراجع عنه.`)) {
                            deleteBatch(b.name);
                            toast(`🗑 تم حذف المجموعة وجميع طلابها (${b.count})`, 'success');
                            if (expandedBatch === b.name) setExpandedBatch(null);
                          }
                        }}
                        className="w-9 h-9 rounded-lg flex items-center justify-center"
                        title="حذف المجموعة بالكامل"
                        style={{ background: 'var(--fail-g)', border: '1px solid rgba(239,68,68,0.3)', color: '#FCA5A5', cursor: 'pointer' }}>
                        🗑
                      </button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="px-5 pb-4">
                      <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card2)', border: '1px solid var(--border)' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                          <thead>
                            <tr style={{ background: 'rgba(255,255,255,0.03)' }}>
                              {['#', 'الطالب', 'الكود', 'الإيميل', 'المواد', 'الحالة', 'إجراء'].map((h) => (
                                <th key={h} style={{ textAlign: 'right', padding: '10px 12px', fontSize: 10, fontWeight: 700, color: 'var(--tm)', borderBottom: '1px solid var(--border)' }}>{h}</th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {batchStudents.map((s, i) => (
                              <tr key={s.code} style={{ borderBottom: i < batchStudents.length - 1 ? '1px solid rgba(31,45,69,0.5)' : 'none' }}>
                                <td style={{ padding: '10px 12px', fontSize: 10, color: 'var(--tm)' }}>{i + 1}</td>
                                <td style={{ padding: '10px 12px', fontSize: 12, fontWeight: 700, color: 'var(--tp)' }}>{s.name}</td>
                                <td style={{ padding: '10px 12px', fontSize: 10, fontFamily: 'monospace', color: 'var(--tm)' }}>{s.code}</td>
                                <td style={{ padding: '10px 12px', fontSize: 10, color: 'var(--info)' }}>{s.email || '—'}</td>
                                <td style={{ padding: '10px 12px', fontSize: 11, color: 'var(--ts)', textAlign: 'center' }}>{s.subjects.length}</td>
                                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                                  {s.blocked
                                    ? <span style={{ fontSize: 10, color: '#FCA5A5', fontWeight: 700 }}>🚫 محجوب</span>
                                    : s.sent
                                    ? <span style={{ fontSize: 10, color: 'var(--pass)', fontWeight: 700 }}>✓ أُرسل</span>
                                    : <span style={{ fontSize: 10, color: 'var(--tm)' }}>—</span>}
                                </td>
                                <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                                  <div style={{ display: 'flex', gap: 4, justifyContent: 'center', flexWrap: 'wrap' }}>
                                    <Link href={`/student/${s.code}`}
                                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs no-underline"
                                      style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--ts)' }}
                                      title="عرض الصفحة">
                                      👁
                                    </Link>
                                    <button
                                      onClick={() => setEditingStudent(s)}
                                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                                      style={{ background: 'var(--card)', border: '1px solid var(--border2)', color: 'var(--ts)', cursor: 'pointer' }}
                                      title="تعديل بيانات الطالب">
                                      ✏️
                                    </button>
                                    <button
                                      onClick={() => quickSend(s, !!s.sent)}
                                      disabled={sendingCode === s.code || !s.email}
                                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                                      style={{
                                        background: s.sent ? 'rgba(59,130,246,0.15)' : 'var(--gold-g)',
                                        border: `1px solid ${s.sent ? 'rgba(59,130,246,0.35)' : 'rgba(212,168,67,0.35)'}`,
                                        color: s.sent ? 'var(--info)' : 'var(--gold)',
                                        cursor: sendingCode === s.code || !s.email ? 'not-allowed' : 'pointer',
                                        opacity: !s.email ? 0.4 : 1,
                                      }}
                                      title={!s.email ? 'لا يوجد إيميل لهذا الطالب' : (s.sent ? 'إعادة الإرسال' : 'إرسال النتيجة')}>
                                      {sendingCode === s.code ? '⏳' : (s.sent ? '🔁' : '📧')}
                                    </button>
                                    <button
                                      onClick={() => {
                                        toggleBlocked(s.code);
                                        toast(s.blocked ? `🔓 تم إلغاء حجب ${s.name}` : `🚫 تم حجب نتيجة ${s.name}`, s.blocked ? 'success' : 'info');
                                      }}
                                      className="w-7 h-7 rounded-md flex items-center justify-center text-xs"
                                      style={{
                                        background: s.blocked ? 'var(--fail-g)' : 'var(--card)',
                                        border: `1px solid ${s.blocked ? 'rgba(239,68,68,0.35)' : 'var(--border2)'}`,
                                        color: s.blocked ? '#FCA5A5' : 'var(--ts)',
                                        cursor: 'pointer',
                                      }}
                                      title={s.blocked ? 'إلغاء الحجب — جعل النتيجة متاحة' : 'حجب النتيجة — سيُعرض للطالب «محجوبة راجع القسم العلمي»'}>
                                      {s.blocked ? '🔓' : '🚫'}
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Edit & send modals */}
      {editingBatch   && <BatchEditModal   batch={editingBatch}     onClose={() => setEditingBatch(null)} onAddSemester={() => {
        setTargetBatch(editingBatch.name);
        setEditingBatch(null);
        window.scrollTo({ top: 0, behavior: 'smooth' });
        toast(`جاهز لرفع فصل آخر وإلحاقه بمجموعة "${editingBatch.name}"`, 'info');
      }} />}
      {editingStudent && <StudentEditModal student={editingStudent} onClose={() => setEditingStudent(null)} />}
      {sendingBatch   && <BatchSendModal   batch={sendingBatch}     onClose={() => setSendingBatch(null)} />}

      {/* Template card */}
      <div className="rounded-2xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex items-center justify-between px-5 py-4" style={{ borderBottom: '1px solid var(--border)' }}>
          <div className="text-sm font-bold" style={{ color: 'var(--tp)' }}>📥 قالب الأكسل الرسمي</div>
        </div>
        <div className="p-5 flex items-center justify-between gap-5">
          <div>
            <div className="text-sm font-bold mb-1.5" style={{ color: 'var(--tp)' }}>ikc-results-template.xlsx</div>
            <div className="text-xs leading-7" style={{ color: 'var(--tm)' }}>
              فصلان دراسيان • عمود لكل مادة (الدرجة في الخلية) • بيانات تجريبية<br />
              الأعمدة الثابتة: <strong>اسم الطالب الرباعي</strong> + <strong>البريد الإلكتروني</strong>. باقي الأعمدة = مواد، يمكن إضافة/حذف أي عدد منها.
            </div>
          </div>
          <button onClick={dlTemplate} className="gold-btn px-5 py-2 rounded-xl text-xs font-black whitespace-nowrap" style={{ fontFamily: 'Cairo, sans-serif', flexShrink: 0 }}>⬇️ تنزيل القالب</button>
        </div>
      </div>
    </div>
  );
}
