'use client';

import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { Student, StudentDB, AdminUser, Announcement } from '@/types';
import { MailConfig, DEFAULT_MAIL_CONFIG } from '@/lib/mail-config';
import { hashPasswordClient, looksHashed } from '@/lib/auth-hash';
import {
  fetchAdminData,
  getSessionAction,
  loginAction,
  logoutAction,
  getPublicAnnouncementsAction,
  getMailConfigAction,
  saveMailConfigAction,
  changeOwnPasswordAction,
  upsertAdminAction,
  deleteAdminAction,
  upsertAnnouncementAction,
  deleteAnnouncementAction,
  upsertStudentsAction,
  updateStudentAction,
  deleteStudentAction,
  deleteBatchAction,
  renameBatchAction,
  updateBatchMetaAction
} from '@/lib/actions';

export interface BatchSummary {
  name: string;
  branch: string;
  dept: string;
  stage: string;
  study: string;
  count: number;
  sentCount: number;
  blockedCount: number;
}

interface StoreState {
  db: StudentDB;
  sentCount: number;
  admins: AdminUser[];
  currentUser: AdminUser | null;
  announcements: Announcement[];
  mailConfig: MailConfig;
  saveMailConfig: (cfg: MailConfig) => Promise<boolean>;
  loading: boolean;
  login: (username: string, pass: string) => Promise<boolean>;
  logout: () => void;
  changeOwnPassword: (newPlain: string) => Promise<boolean>;
  addAdmin: (admin: AdminUser) => Promise<void>;
  updateAdmin: (id: string, patch: Partial<Omit<AdminUser, 'id' | 'password'>>) => void;
  changePassword: (id: string, newPlain: string) => Promise<boolean>;
  removeAdmin: (id: string) => void;
  addAnnouncement: (ann: Announcement) => void;
  updateAnnouncement: (id: string, patch: Partial<Announcement>) => void;
  deleteAnnouncement: (id: string) => void;
  addStudents: (students: Student[]) => void;
  appendToBatch: (batchName: string, students: Student[]) => void;
  markSent: (code: string) => void;
  deleteStudent: (code: string) => void;
  toggleBlocked: (code: string, value?: boolean) => void;
  updateStudent: (code: string, patch: Partial<Student>) => void;
  deleteBatch: (batchName: string) => void;
  renameBatch: (oldName: string, newName: string) => void;
  updateBatchMeta: (batchName: string, patch: Partial<Pick<Student, 'branch' | 'dept' | 'stage' | 'batch' | 'study'>>) => void;
  getStudentList: () => Student[];
  getBatches: () => BatchSummary[];
}

const StoreContext = createContext<StoreState | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [db, setDb] = useState<StudentDB>({});
  const [sentCount, setSentCount] = useState(0);
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [currentUser, setCurrentUser] = useState<AdminUser | null>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [mailConfig, setMailConfig] = useState<MailConfig>(DEFAULT_MAIL_CONFIG);
  const [loading, setLoading] = useState(true);

  // Load the full admin dataset (only succeeds for an authenticated admin).
  const loadAdminData = useCallback(async () => {
    const [data, mail] = await Promise.all([
      fetchAdminData(),
      getMailConfigAction().catch(() => DEFAULT_MAIL_CONFIG),
    ]);
    setAdmins(data.admins);
    setDb(data.db);
    setAnnouncements(data.announcements);
    setMailConfig(mail);
    let sent = 0;
    Object.values(data.db).forEach((s) => { if (s.sent) sent++; });
    setSentCount(sent);
  }, []);

  // Persist SMTP config to the database (super admin only — enforced server-side).
  const saveMailConfig = useCallback(async (cfg: MailConfig) => {
    try {
      await saveMailConfigAction(cfg);
      setMailConfig(cfg);
      return true;
    } catch (e) {
      console.error('Failed to save mail config', e);
      return false;
    }
  }, []);

  // Initial load. The public site only ever pulls active announcements (for the
  // ticker). The full database is NOT shipped to the browser — it is fetched
  // only after a verified admin session is restored from the httpOnly cookie.
  useEffect(() => {
    (async () => {
      try {
        const [publicAnns, sessionUser] = await Promise.all([
          getPublicAnnouncementsAction().catch(() => [] as Announcement[]),
          getSessionAction().catch(() => null),
        ]);
        setAnnouncements(publicAnns);
        if (sessionUser) {
          setCurrentUser(sessionUser);
          await loadAdminData().catch((e) => console.error('Failed to load admin data', e));
        }
      } catch (err) {
        console.error('Initial load failed', err);
      } finally {
        setLoading(false);
      }
    })();
  }, [loadAdminData]);

  const login = useCallback(async (username: string, pass: string) => {
    // Credentials are verified on the SERVER, which issues the session cookie.
    const user = await loginAction(username, pass);
    if (!user) return false;
    setCurrentUser(user);
    await loadAdminData().catch((e) => console.error('Failed to load admin data', e));
    return true;
  }, [loadAdminData]);

  // Change the logged-in user's own password (clears the forced-change flag).
  const changeOwnPassword = useCallback(async (newPlain: string) => {
    if (!newPlain || newPlain.length < 8) return false;
    const ok = await changeOwnPasswordAction(newPlain).catch(() => false);
    if (ok) setCurrentUser((cur) => (cur ? { ...cur, mustChangePassword: false } : cur));
    return ok;
  }, []);

  const logout = useCallback(() => {
    logoutAction().catch(() => {});
    setCurrentUser(null);
    setDb({});
    setAdmins([]);
    setSentCount(0);
    setMailConfig(DEFAULT_MAIL_CONFIG);
  }, []);

  const addAdmin = useCallback(async (admin: AdminUser) => {
    const password = admin.password
      ? (looksHashed(admin.password) ? admin.password : await hashPasswordClient(admin.password))
      : undefined;
    const newAdmin = { ...admin, password };
    setAdmins((prev) => [...prev.filter((a) => a.id !== admin.id), newAdmin]);
    upsertAdminAction(newAdmin);
  }, []);

  const changePassword = useCallback(async (id: string, newPlain: string) => {
    if (!newPlain || newPlain.length < 6) return false;
    const hashed = await hashPasswordClient(newPlain);
    setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, password: hashed } : a)));
    
    const user = admins.find(a => a.id === id);
    if (user) upsertAdminAction({ ...user, password: hashed });
    return true;
  }, [admins]);

  const updateAdmin = useCallback(
    (id: string, patch: Partial<Omit<AdminUser, 'id' | 'password'>>) => {
      setAdmins((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
      setCurrentUser((cur) => (cur && cur.id === id ? { ...cur, ...patch } : cur));
      
      const user = admins.find(a => a.id === id);
      if (user) upsertAdminAction({ ...user, ...patch });
    },
    [admins]
  );

  const removeAdmin = useCallback((id: string) => {
    setAdmins((prev) => prev.filter((a) => a.id !== id));
    deleteAdminAction(id);
  }, []);

  const addAnnouncement = useCallback((ann: Announcement) => {
    setAnnouncements(prev => [ann, ...prev]);
    upsertAnnouncementAction(ann);
  }, []);

  const updateAnnouncement = useCallback((id: string, patch: Partial<Announcement>) => {
    setAnnouncements(prev => prev.map(a => a.id === id ? { ...a, ...patch } : a));
    const item = announcements.find(a => a.id === id);
    if (item) upsertAnnouncementAction({ ...item, ...patch });
  }, [announcements]);

  const deleteAnnouncement = useCallback((id: string) => {
    setAnnouncements(prev => prev.filter(a => a.id !== id));
    deleteAnnouncementAction(id);
  }, []);

  const addStudents = useCallback((students: Student[]) => {
    const toUpsert: Student[] = [];
    setDb((prev) => {
      const next = { ...prev };
      students.forEach((s) => {
        if (next[s.code]) {
          next[s.code] = { ...next[s.code], subjects: [...next[s.code].subjects, ...s.subjects] };
        } else {
          next[s.code] = s;
        }
        toUpsert.push(next[s.code]);
      });
      return next;
    });
    upsertStudentsAction(toUpsert);
  }, []);

  const appendToBatch = useCallback((batchName: string, incoming: Student[]) => {
    const toUpsert: Student[] = [];
    setDb((prev) => {
      const next = { ...prev };
      const norm = (s: string) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
      const byName: Record<string, Student> = {};
      Object.values(prev).forEach((s) => {
        if ((s.batch || '') === batchName) byName[norm(s.name)] = s;
      });
      incoming.forEach((s) => {
        const key = norm(s.name);
        const existing = byName[key];
        if (existing) {
          next[existing.code] = {
            ...existing,
            email: existing.email || s.email,
            subjects: [...existing.subjects, ...s.subjects],
          };
          toUpsert.push(next[existing.code]);
        } else {
          next[s.code] = { ...s, batch: batchName };
          toUpsert.push(next[s.code]);
        }
      });
      return next;
    });
    upsertStudentsAction(toUpsert);
  }, []);

  const markSent = useCallback((code: string) => {
    setDb((prev) => ({ ...prev, [code]: { ...prev[code], sent: true } }));
    setSentCount((c) => c + 1);
    updateStudentAction(code, { sent: true });
  }, []);

  const deleteStudent = useCallback((code: string) => {
    setDb((prev) => {
      const next = { ...prev };
      delete next[code];
      return next;
    });
    deleteStudentAction(code);
  }, []);

  const toggleBlocked = useCallback((code: string, value?: boolean) => {
    setDb((prev) => {
      if (!prev[code]) return prev;
      const newVal = typeof value === 'boolean' ? value : !prev[code].blocked;
      const next = { ...prev, [code]: { ...prev[code], blocked: newVal } };
      updateStudentAction(code, { blocked: newVal });
      return next;
    });
  }, []);

  const updateStudent = useCallback((code: string, patch: Partial<Student>) => {
    setDb((prev) => {
      if (!prev[code]) return prev;
      const next = { ...prev, [code]: { ...prev[code], ...patch } };
      updateStudentAction(code, patch);
      return next;
    });
  }, []);

  const deleteBatch = useCallback((batchName: string) => {
    setDb((prev) => {
      const next: StudentDB = {};
      Object.values(prev).forEach((s) => {
        if ((s.batch || '') !== batchName) next[s.code] = s;
      });
      return next;
    });
    deleteBatchAction(batchName);
  }, []);

  const renameBatch = useCallback((oldName: string, newName: string) => {
    if (!newName.trim() || oldName === newName) return;
    setDb((prev) => {
      const next: StudentDB = { ...prev };
      Object.values(prev).forEach((s) => {
        if ((s.batch || '') === oldName) next[s.code] = { ...s, batch: newName };
      });
      return next;
    });
    renameBatchAction(oldName, newName);
  }, []);

  const updateBatchMeta = useCallback((batchName: string, patch: Partial<Pick<Student, 'branch' | 'dept' | 'stage' | 'batch' | 'study'>>) => {
    setDb((prev) => {
      const next: StudentDB = { ...prev };
      Object.values(prev).forEach((s) => {
        if ((s.batch || '') === batchName) next[s.code] = { ...s, ...patch };
      });
      return next;
    });
    updateBatchMetaAction(batchName, patch);
  }, []);

  const getStudentList = useCallback(() => {
    const list = Object.values(db);
    if (currentUser?.role === 'branch' && currentUser.branch) {
      return list.filter(s => s.branch === currentUser.branch);
    }
    return list;
  }, [db, currentUser]);

  const getBatches = useCallback((): BatchSummary[] => {
    const map: Record<string, BatchSummary> = {};
    const list = Object.values(db);
    list.forEach((s) => {
      if (currentUser?.role === 'branch' && currentUser.branch && s.branch !== currentUser.branch) {
        return;
      }
      const name = s.batch || '— بدون مجموعة —';
      if (!map[name]) {
        map[name] = { name, branch: s.branch, dept: s.dept, stage: s.stage, study: s.study || 'صباحي', count: 0, sentCount: 0, blockedCount: 0 };
      }
      map[name].count++;
      if (s.sent) map[name].sentCount++;
      if (s.blocked) map[name].blockedCount++;
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [db, currentUser]);

  return (
    <StoreContext.Provider
      value={{
        db,
        sentCount,
        admins,
        currentUser,
        announcements,
        mailConfig,
        saveMailConfig,
        loading,
        login,
        logout,
        changeOwnPassword,
        addAdmin,
        updateAdmin,
        changePassword,
        removeAdmin,
        addAnnouncement,
        updateAnnouncement,
        deleteAnnouncement,
        addStudents,
        appendToBatch,
        markSent,
        deleteStudent,
        toggleBlocked,
        updateStudent,
        deleteBatch,
        renameBatch,
        updateBatchMeta,
        getStudentList,
        getBatches,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
