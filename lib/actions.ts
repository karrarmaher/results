'use server';

import prisma from './db';
import { Student, AdminUser, Announcement } from '@/types';
import { hashPasswordClient, looksHashed } from '@/lib/auth-hash';
import { hashPassword } from '@/lib/security';
import { createSession, clearSession, getSession, requireAdmin } from '@/lib/session';
import { getEvaluation, getOverallEvaluation, getAvg, Evaluation } from '@/lib/data';
import { MailConfig, DEFAULT_MAIL_CONFIG } from '@/lib/mail-config';
import { AppSettings, mergeSettings } from '@/lib/app-settings';

// ---------------------------------------------------------------------------
// Mappers
// ---------------------------------------------------------------------------

function mapFullStudent(s: any): Student {
  return {
    code: s.code,
    name: s.name,
    dept: s.dept,
    stage: s.stage,
    branch: s.branch,
    email: s.email,
    sent: s.sent,
    lastSentAt: s.lastSentAt ? Number(s.lastSentAt) : undefined,
    lastSendError: s.lastSendError || undefined,
    blocked: s.blocked,
    batch: s.batch || undefined,
    verdict: s.verdict || undefined,
    study: s.study || 'صباحي',
    subjects: s.subjects.map((sub: any) => ({
      sem: sub.sem as 1 | 2,
      name: sub.name,
      code: sub.code,
      score: sub.score,
      exam: sub.exam,
      total: sub.total,
      result: sub.result,
      notes: sub.notes || '',
    })),
  };
}

// ===========================================================================
// PUBLIC actions — safe to call from the public site (no auth required).
// They expose ONLY what a student is allowed to see about their OWN result.
// ===========================================================================

export interface PublicSubject {
  sem: 1 | 2;
  name: string;
  result: string;
  notes: string;
  /** Server-computed grade band (e.g. "جيد جداً"). The raw numeric grade is
   *  NEVER sent to the browser — students must not be able to see/extract it. */
  evaluation: Evaluation;
}

export interface PublicResult {
  code: string;
  name: string;
  dept: string;
  stage: string;
  branch: string;
  study: string;
  verdict?: string;
  blocked: boolean;
  /** Overall grade band, computed on the server from the (never-sent) average. */
  overallEvaluation: Evaluation;
  subjects: PublicSubject[];
}

function normalizeCode(raw: string): string {
  const arabicDigits: Record<string, string> = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
  return (raw || '')
    .trim()
    .replace(/\s+/g, '')
    .replace(/[٠-٩]/g, (d) => arabicDigits[d] || d)
    .toUpperCase();
}

/**
 * Look up a SINGLE student's result by code. This is the ONLY way the public
 * site reaches student data — it never returns other students, emails, send
 * status, or any administrative fields. A blocked student is reported as such
 * without leaking grades.
 */
export async function getStudentResultAction(rawCode: string): Promise<PublicResult | null> {
  const code = normalizeCode(rawCode);
  if (!code || code.length > 40) return null;

  // Exact match first; fall back to case-insensitive lookup.
  let student = await prisma.student.findUnique({ where: { code }, include: { subjects: true } });
  if (!student) {
    const all = await prisma.student.findMany({ select: { code: true } });
    const hit = all.find((s: any) => s.code.toUpperCase() === code);
    if (hit) student = await prisma.student.findUnique({ where: { code: hit.code }, include: { subjects: true } });
  }
  if (!student) return null;

  const s: any = student;
  if (s.blocked) {
    return {
      code: s.code,
      name: s.name,
      dept: s.dept,
      stage: s.stage,
      branch: s.branch,
      study: s.study || 'صباحي',
      blocked: true,
      overallEvaluation: getOverallEvaluation(0),
      subjects: [],
    };
  }

  // Compute the average ONLY on the server to derive the grade bands. The raw
  // numbers (score/exam/total/average) are intentionally dropped here so they
  // never reach the client — the student sees التقدير (good/very good/…) only.
  const avg = getAvg(s.subjects.map((sub: any) => ({ total: sub.total })));

  return {
    code: s.code,
    name: s.name,
    dept: s.dept,
    stage: s.stage,
    branch: s.branch,
    study: s.study || 'صباحي',
    verdict: s.verdict || undefined,
    blocked: false,
    overallEvaluation: getOverallEvaluation(avg),
    subjects: s.subjects.map((sub: any) => ({
      sem: sub.sem as 1 | 2,
      name: sub.name,
      result: sub.result,
      notes: sub.notes || '',
      evaluation: getEvaluation(sub.total, sub.result),
    })),
  };
}

/** Active announcements for the public ticker (content only, no admin metadata). */
export async function getPublicAnnouncementsAction(): Promise<Announcement[]> {
  const rows = await prisma.announcement.findMany({ where: { isActive: true }, orderBy: { createdAt: 'desc' } });
  return rows.map((a: any) => ({
    id: a.id,
    title: a.title,
    content: a.content,
    isActive: a.isActive,
    type: a.type,
    createdAt: Number(a.createdAt),
  }));
}

/** Just the registered-student count for the homepage stat (not sensitive). */
export async function getPublicStudentCountAction(): Promise<number> {
  return prisma.student.count();
}

// ---- App settings (shared, server-stored) ---------------------------------
// Non-sensitive display/config data (college name, academic year, branch and
// department lists, …). Read is PUBLIC because public pages render some of it
// (e.g. the academic year on the result page). Writes are super-admin only.

const APP_SETTINGS_KEY = 'app_settings';

export async function getAppSettingsAction(): Promise<AppSettings> {
  const row = await prisma.setting.findUnique({ where: { key: APP_SETTINGS_KEY } });
  if (!row) return mergeSettings(null);
  try {
    return mergeSettings(JSON.parse(row.value) as Partial<AppSettings>);
  } catch {
    return mergeSettings(null);
  }
}

export async function saveAppSettingsAction(settings: AppSettings): Promise<void> {
  await requireAdmin({ super: true });
  const value = JSON.stringify(settings);
  await prisma.setting.upsert({
    where: { key: APP_SETTINGS_KEY },
    update: { value },
    create: { key: APP_SETTINGS_KEY, value },
  });
}

// ===========================================================================
// AUTH actions
// ===========================================================================

/**
 * Validate credentials ON THE SERVER and, on success, issue an httpOnly session
 * cookie. Returns the sanitized admin (never the password hash).
 */
export async function loginAction(username: string, password: string): Promise<AdminUser | null> {
  const u = (username || '').trim();
  if (!u || !password) return null;

  const admin = await prisma.adminUser.findUnique({ where: { username: u } });
  if (!admin || !admin.password) return null;

  let ok = false;
  if (looksHashed(admin.password)) {
    ok = hashPassword(password) === admin.password;
  } else {
    // Legacy plaintext — accept once, then upgrade to a hash.
    ok = admin.password === password;
    if (ok) {
      await prisma.adminUser.update({ where: { id: admin.id }, data: { password: hashPassword(password) } }).catch(() => {});
    }
  }
  if (!ok) return null;

  await createSession({ id: admin.id, role: admin.role as 'super' | 'branch', branch: admin.branch });

  return {
    id: admin.id,
    username: admin.username,
    name: admin.name,
    role: admin.role as 'super' | 'branch',
    branch: admin.branch || undefined,
    mustChangePassword: admin.mustChangePassword,
  };
}

export async function logoutAction(): Promise<void> {
  await clearSession();
}

/**
 * Change the CURRENT session user's own password and clear the
 * "must change password" flag. Works for any admin (including branch admins),
 * since it only ever touches the caller's own row.
 */
export async function changeOwnPasswordAction(newPlain: string): Promise<boolean> {
  const session = await requireAdmin();
  if (typeof newPlain !== 'string' || newPlain.length < 8) return false;
  await prisma.adminUser.update({
    where: { id: session.id },
    data: { password: hashPassword(newPlain), mustChangePassword: false },
  });
  return true;
}

/** Restore the current admin from the session cookie (used on page refresh). */
export async function getSessionAction(): Promise<AdminUser | null> {
  const session = await getSession();
  if (!session) return null;
  const admin = await prisma.adminUser.findUnique({ where: { id: session.id } });
  if (!admin) return null;
  return {
    id: admin.id,
    username: admin.username,
    name: admin.name,
    role: admin.role as 'super' | 'branch',
    branch: admin.branch || undefined,
    mustChangePassword: admin.mustChangePassword,
  };
}

// ===========================================================================
// ADMIN actions — every one of these requires a valid admin session.
// Branch admins are scoped to their own branch; admin/announcement management
// requires the super role.
// ===========================================================================

/** Full dataset for the admin dashboard. Branch admins receive only their
 *  branch's students. Admin password hashes are NEVER returned to the client. */
export async function fetchAdminData() {
  const session = await requireAdmin();

  const studentWhere = session.role === 'branch' && session.branch ? { branch: session.branch } : {};
  const students = await prisma.student.findMany({ where: studentWhere, include: { subjects: true } });
  const announcements = await prisma.announcement.findMany({ orderBy: { createdAt: 'desc' } });
  // Only super admins manage other users; branch admins don't need the list.
  const admins = session.role === 'super' ? await prisma.adminUser.findMany() : [];

  const db: Record<string, Student> = {};
  students.forEach((s: any) => { db[s.code] = mapFullStudent(s); });

  return {
    db,
    admins: admins.map((a: any) => ({
      id: a.id,
      username: a.username,
      // NOTE: password hash intentionally omitted.
      name: a.name,
      role: a.role as 'super' | 'branch',
      branch: a.branch || undefined,
    })) as AdminUser[],
    announcements: announcements.map((a: any) => ({
      id: a.id,
      title: a.title,
      content: a.content,
      isActive: a.isActive,
      type: a.type,
      createdAt: Number(a.createdAt),
    })) as Announcement[],
  };
}

// ---- Mail (SMTP) configuration --------------------------------------------
// Stored once in the database by the super admin and shared across all browsers.

const MAIL_CONFIG_KEY = 'mail_config';

/** Read the saved SMTP config. Any logged-in admin may read it (branch admins
 *  need it to send result emails). Returns defaults if nothing is saved yet. */
export async function getMailConfigAction(): Promise<MailConfig> {
  await requireAdmin();
  const row = await prisma.setting.findUnique({ where: { key: MAIL_CONFIG_KEY } });
  if (!row) return DEFAULT_MAIL_CONFIG;
  try {
    return { ...DEFAULT_MAIL_CONFIG, ...(JSON.parse(row.value) as Partial<MailConfig>) };
  } catch {
    return DEFAULT_MAIL_CONFIG;
  }
}

/** Save the SMTP config. Only the super admin may set/edit it. */
export async function saveMailConfigAction(cfg: MailConfig): Promise<void> {
  await requireAdmin({ super: true });
  const value = JSON.stringify(cfg);
  await prisma.setting.upsert({
    where: { key: MAIL_CONFIG_KEY },
    update: { value },
    create: { key: MAIL_CONFIG_KEY, value },
  });
}

// ---- Admin user management (super only) -----------------------------------

export async function upsertAdminAction(admin: AdminUser) {
  const session = await requireAdmin({ super: true });
  let password = admin.password;
  if (password && !looksHashed(password)) password = await hashPasswordClient(password);

  // Force a password change on next login whenever the super admin sets a
  // password for SOMEONE ELSE (a new account or a reset). A super admin
  // changing their OWN password is a deliberate choice, so it clears the flag.
  const isPasswordChange = !!password;
  const forceChange = isPasswordChange && admin.id !== session.id;

  await prisma.adminUser.upsert({
    where: { id: admin.id },
    update: {
      username: admin.username,
      ...(password ? { password, mustChangePassword: forceChange } : {}),
      name: admin.name,
      role: admin.role,
      branch: admin.branch,
    },
    create: {
      id: admin.id,
      username: admin.username,
      password,
      name: admin.name,
      role: admin.role,
      branch: admin.branch,
      mustChangePassword: forceChange,
    },
  });
}

export async function deleteAdminAction(id: string) {
  await requireAdmin({ super: true });
  await prisma.adminUser.delete({ where: { id } }).catch(() => {});
}

// ---- Announcements (super only) -------------------------------------------

export async function upsertAnnouncementAction(ann: Announcement) {
  await requireAdmin({ super: true });
  await prisma.announcement.upsert({
    where: { id: ann.id },
    update: { title: ann.title, content: ann.content, isActive: ann.isActive, type: ann.type, createdAt: BigInt(ann.createdAt) },
    create: { id: ann.id, title: ann.title, content: ann.content, isActive: ann.isActive, type: ann.type, createdAt: BigInt(ann.createdAt) },
  });
}

export async function deleteAnnouncementAction(id: string) {
  await requireAdmin({ super: true });
  await prisma.announcement.delete({ where: { id } }).catch(() => {});
}

// ---- Students -------------------------------------------------------------

/** Enforce that a branch admin only ever touches their own branch's data. */
function assertBranchAllowed(session: { role: string; branch?: string | null }, branch: string | undefined) {
  if (session.role === 'branch' && session.branch && branch !== session.branch) {
    throw new Error('غير مصرح: لا يمكنك تعديل بيانات فرع آخر');
  }
}

export async function upsertStudentsAction(students: Student[]) {
  const session = await requireAdmin();
  if (session.role === 'branch') {
    for (const s of students) assertBranchAllowed(session, s.branch);
  }

  await prisma.$transaction(
    students.map((s) =>
      prisma.student.upsert({
        where: { code: s.code },
        update: {
          name: s.name, dept: s.dept, stage: s.stage, branch: s.branch, email: s.email,
          sent: s.sent, blocked: s.blocked, batch: s.batch, verdict: s.verdict, study: s.study,
          subjects: {
            deleteMany: {},
            create: s.subjects.map((sub: any) => ({
              sem: sub.sem, name: sub.name, code: sub.code, score: sub.score, exam: sub.exam, total: sub.total, result: sub.result, notes: sub.notes,
            })),
          },
        },
        create: {
          code: s.code, name: s.name, dept: s.dept, stage: s.stage, branch: s.branch, email: s.email,
          sent: s.sent, blocked: s.blocked, batch: s.batch, verdict: s.verdict, study: s.study,
          subjects: {
            create: s.subjects.map((sub: any) => ({
              sem: sub.sem, name: sub.name, code: sub.code, score: sub.score, exam: sub.exam, total: sub.total, result: sub.result, notes: sub.notes,
            })),
          },
        },
      })
    )
  );
}

export async function updateStudentAction(code: string, patch: Partial<Student>) {
  const session = await requireAdmin();
  if (session.role === 'branch') {
    const existing = await prisma.student.findUnique({ where: { code }, select: { branch: true } });
    if (!existing) return;
    assertBranchAllowed(session, existing.branch);
  }
  const { subjects, ...restPatch } = patch;
  await prisma.student.update({
    where: { code },
    data: { ...restPatch, lastSentAt: restPatch.lastSentAt ? BigInt(restPatch.lastSentAt) : undefined },
  }).catch(() => {});
}

export async function deleteStudentAction(code: string) {
  const session = await requireAdmin();
  if (session.role === 'branch') {
    const existing = await prisma.student.findUnique({ where: { code }, select: { branch: true } });
    if (!existing) return;
    assertBranchAllowed(session, existing.branch);
  }
  await prisma.student.delete({ where: { code } }).catch(() => {});
}

export async function deleteBatchAction(batchName: string) {
  const session = await requireAdmin();
  const where: any = { batch: batchName };
  if (session.role === 'branch' && session.branch) where.branch = session.branch;
  await prisma.student.deleteMany({ where }).catch(() => {});
}

export async function renameBatchAction(oldName: string, newName: string) {
  const session = await requireAdmin();
  const where: any = { batch: oldName };
  if (session.role === 'branch' && session.branch) where.branch = session.branch;
  await prisma.student.updateMany({ where, data: { batch: newName } }).catch(() => {});
}

export async function updateBatchMetaAction(batchName: string, patch: any) {
  const session = await requireAdmin();
  const where: any = { batch: batchName };
  if (session.role === 'branch' && session.branch) {
    where.branch = session.branch;
    // A branch admin must not be able to move a batch to a different branch.
    if (patch && patch.branch && patch.branch !== session.branch) {
      throw new Error('غير مصرح: لا يمكنك نقل المجموعة إلى فرع آخر');
    }
  }
  await prisma.student.updateMany({ where, data: patch }).catch(() => {});
}
