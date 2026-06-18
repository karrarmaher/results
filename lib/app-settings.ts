// Pure types + defaults for the global app settings. No 'use client'/'use server'
// directive so this can be imported from BOTH the client provider (settings.tsx)
// and server actions (actions.ts).

export const DEFAULT_BRANCHES = [
  'بغداد', 'الديوانية', 'النجف', 'بابل',
  'ميسان', 'واسط', 'ديالى', 'البصرة',
  'ذي قار', 'الأنبار', 'كركوك',
];

export const DEFAULT_DEPARTMENTS = [
  'هندسة الحاسوب',
  'إدارة الأعمال',
  'القانون',
  'طب الأسنان',
  'الصيدلة',
  'علوم الحاسوب',
  'المحاسبة',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'تقنيات التحليلات المرضية',
];

export const DEFAULT_STAGES = ['الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة'];

export function defaultAcademicYear(): string {
  const now = new Date();
  const yr = now.getFullYear();
  // Iraqi academic year typically starts in Oct; before then use the previous span
  const start = now.getMonth() >= 8 ? yr : yr - 1;
  return `${start} – ${start + 1}`;
}

export interface AppSettings {
  branches:     string[];
  departments:  string[];
  stages:       string[];
  academicYear: string;
  collegeName:  string;
  systemName:   string;
  systemUrl:    string;
}

export const DEFAULT_SETTINGS: AppSettings = {
  branches:     DEFAULT_BRANCHES,
  departments:  DEFAULT_DEPARTMENTS,
  stages:       DEFAULT_STAGES,
  academicYear: defaultAcademicYear(),
  collegeName:  'كلية الإمام الكاظم (عليه السلام)',
  systemName:   'نظام النتائج الإلكتروني',
  systemUrl:    'https://results.iku.edu.iq',
};

/** Merge a (possibly partial / persisted) settings object onto the defaults,
 *  guarding against empty arrays so we never end up with no branches/depts. */
export function mergeSettings(parsed: Partial<AppSettings> | null | undefined): AppSettings {
  if (!parsed) return DEFAULT_SETTINGS;
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    branches:    Array.isArray(parsed.branches)    && parsed.branches.length    ? parsed.branches    : DEFAULT_SETTINGS.branches,
    departments: Array.isArray(parsed.departments) && parsed.departments.length ? parsed.departments : DEFAULT_SETTINGS.departments,
    stages:      Array.isArray(parsed.stages)      && parsed.stages.length      ? parsed.stages      : DEFAULT_SETTINGS.stages,
  };
}
