import { StudentDB } from '@/types';

export const SEED_DB: StudentDB = {
  'IKC-2024-001': {
    code: 'IKC-2024-001',
    name: 'علي حسين الموسوي',
    dept: 'هندسة الحاسوب',
    stage: 'الثالثة',
    branch: 'بغداد',
    study: 'صباحي',
    email: 'ali@example.com',
    sent: false,
    subjects: [
      { sem: 1, name: 'هياكل البيانات', code: 'CS301', score: 18, exam: 52, total: 70, result: 'ناجح', notes: '' },
      { sem: 1, name: 'أنظمة التشغيل', code: 'CS302', score: 22, exam: 60, total: 82, result: 'ناجح', notes: 'مميز' },
      { sem: 1, name: 'قواعد البيانات', code: 'CS303', score: 19, exam: 55, total: 74, result: 'ناجح', notes: '' },
      { sem: 2, name: 'شبكات الحاسوب', code: 'CS304', score: 20, exam: 48, total: 68, result: 'ناجح', notes: '' },
      { sem: 2, name: 'الذكاء الاصطناعي', code: 'CS305', score: 24, exam: 65, total: 89, result: 'ناجح', notes: 'ممتاز' },
      { sem: 2, name: 'الرياضيات المتقطعة', code: 'CS306', score: 17, exam: 40, total: 57, result: 'ناجح', notes: '' },
    ],
  },
  'IKC-2024-002': {
    code: 'IKC-2024-002',
    name: 'زينب كريم العبيدي',
    dept: 'إدارة الأعمال',
    stage: 'الثانية',
    branch: 'الديوانية',
    study: 'مسائي',
    email: 'zainab@example.com',
    sent: false,
    subjects: [
      { sem: 1, name: 'مبادئ المحاسبة', code: 'BA201', score: 25, exam: 68, total: 93, result: 'ناجح', notes: 'ممتاز' },
      { sem: 1, name: 'اقتصاد جزئي', code: 'BA202', score: 21, exam: 55, total: 76, result: 'ناجح', notes: '' },
      { sem: 2, name: 'إدارة عامة', code: 'BA203', score: 23, exam: 61, total: 84, result: 'ناجح', notes: '' },
      { sem: 2, name: 'قانون تجاري', code: 'BA204', score: 18, exam: 47, total: 65, result: 'ناجح', notes: '' },
      { sem: 2, name: 'إحصاء تطبيقي', code: 'BA205', score: 15, exam: 28, total: 43, result: 'راسب', notes: 'دور ثاني' },
    ],
  },
  'IKC-2024-003': {
    code: 'IKC-2024-003',
    name: 'محمد جواد الشمري',
    dept: 'القانون',
    stage: 'الأولى',
    branch: 'النجف',
    study: 'صباحي',
    email: 'm.jawad@example.com',
    sent: true,
    subjects: [
      { sem: 1, name: 'القانون المدني', code: 'LW101', score: 20, exam: 58, total: 78, result: 'ناجح', notes: '' },
      { sem: 1, name: 'القانون الدستوري', code: 'LW102', score: 22, exam: 60, total: 82, result: 'ناجح', notes: '' },
      { sem: 2, name: 'مدخل علم القانون', code: 'LW103', score: 24, exam: 63, total: 87, result: 'ناجح', notes: 'مميز' },
      { sem: 2, name: 'حقوق الإنسان', code: 'LW104', score: 23, exam: 59, total: 82, result: 'ناجح', notes: '' },
      { sem: 2, name: 'اللغة العربية', code: 'LW105', score: 20, exam: 54, total: 74, result: 'ناجح', notes: '' },
    ],
  },
  'IKC-2024-004': {
    code: 'IKC-2024-004',
    name: 'رنا أحمد الجبوري',
    dept: 'طب الأسنان',
    stage: 'الرابعة',
    branch: 'بابل',
    study: 'مسائي',
    email: 'rana@example.com',
    sent: false,
    subjects: [
      { sem: 1, name: 'طب الفم والأسنان', code: 'DN401', score: 22, exam: 62, total: 84, result: 'ناجح', notes: '' },
      { sem: 1, name: 'جراحة الفم', code: 'DN402', score: 20, exam: 40, total: 60, result: 'ناجح', notes: '' },
      { sem: 1, name: 'تشريح السن', code: 'DN403', score: 18, exam: 30, total: 48, result: 'راسب', notes: 'دور ثاني' },
      { sem: 2, name: 'علم الأمراض الفمية', code: 'DN404', score: 24, exam: 66, total: 90, result: 'ناجح', notes: 'ممتاز' },
      { sem: 2, name: 'الأشعة التشخيصية', code: 'DN405', score: 25, exam: 69, total: 94, result: 'ناجح', notes: '' },
      { sem: 2, name: 'تركيبات الأسنان', code: 'DN406', score: 21, exam: 55, total: 76, result: 'ناجح', notes: '' },
    ],
  },
};

export const BRANCHES = [
  'بغداد', 'الديوانية', 'النجف', 'بابل',
  'ميسان', 'واسط', 'ديالى', 'البصرة',
  'ذي قار', 'الأنبار', 'كركوك',
];

export function getVerdict(student: { verdict?: string; subjects: { result: string }[] }) {
  if (student.verdict) return student.verdict;
  if (student.subjects.length === 0) return 'غير محدد';
  if (student.subjects.every((s) => s.result === 'ناجح')) return 'ناجح';
  if (student.subjects.some((s) => s.result === 'راسب')) return 'راسب';
  return 'دور ثاني';
}

export function getAvg(subjects: { total: number }[]) {
  if (!subjects.length) return 0;
  return Math.round(subjects.reduce((a, b) => a + b.total, 0) / subjects.length);
}

export interface Evaluation {
  label: string;
  letter: string;
  tone: 'excellent' | 'verygood' | 'good' | 'medium' | 'pass' | 'fail';
}

export function getEvaluation(score: number, result?: string): Evaluation {
  if (result === 'راسب' || score < 50) return { label: 'ضعيف',       letter: 'F', tone: 'fail' };
  if (score >= 90)                     return { label: 'ممتاز',      letter: 'A', tone: 'excellent' };
  if (score >= 80)                     return { label: 'جيد جداً',   letter: 'B', tone: 'verygood' };
  if (score >= 70)                     return { label: 'جيد',        letter: 'C', tone: 'good' };
  if (score >= 60)                     return { label: 'متوسط',      letter: 'D', tone: 'medium' };
  return { label: 'مقبول', letter: 'E', tone: 'pass' };
}

export function getOverallEvaluation(avg: number): Evaluation {
  return getEvaluation(avg);
}
