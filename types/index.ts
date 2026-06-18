export interface Subject {
  sem: 1 | 2;
  name: string;
  code: string;
  score: number;
  exam: number;
  total: number;
  result: 'ناجح' | 'راسب' | 'دور ثاني' | string;
  notes: string;
}

export interface Student {
  code: string;
  name: string;
  dept: string;
  stage: string;
  branch: string;
  study: string;
  email: string;
  sent: boolean;
  lastSentAt?: number;       // epoch ms of the last successful send
  lastSendError?: string;    // last error message (if the last attempt failed)
  blocked?: boolean;
  batch?: string;
  verdict?: string;
  subjects: Subject[];
}

export type StudyType   = 'صباحي' | 'مسائي';
export type RoundType   = 'الأول' | 'الثاني' | 'الثالث';
export type CourseType  = 'فصلي' | 'الأول' | 'الثاني' | 'الكل';
export type SystemType  = 'دراسة أولية' | 'دراسات عليا';
export type DownloadType = 'نعم' | 'لا';

export interface UploadFilters {
  batchName: string;
  branch:    string;
  dept:      string;
  study:     StudyType;
  round:     RoundType;
  stage:     string;
  course:    CourseType;
  system:    SystemType;
  download:  DownloadType;
}

export interface StudentDB {
  [code: string]: Student;
}

export type AdminPage = 'dashboard' | 'upload' | 'students' | 'send' | 'branches' | 'users' | 'announcements';
export type SendMode = 'email' | 'code';

export interface AdminUser {
  id: string;
  username: string;
  password?: string;
  name: string;
  role: 'super' | 'branch';
  branch?: string;
  mustChangePassword?: boolean;
}

export interface Announcement {
  id: string;
  title: string;
  content: string;
  isActive: boolean;
  type: 'info' | 'warning' | 'success' | 'error';
  createdAt: number;
}
