'use client';

import { createContext, useContext, useState, useCallback, useEffect, useRef, ReactNode } from 'react';
import {
  AppSettings,
  DEFAULT_SETTINGS,
  mergeSettings,
} from '@/lib/app-settings';
import { getAppSettingsAction, saveAppSettingsAction } from '@/lib/actions';

// Re-export the pure defaults/types so existing `@/lib/settings` imports keep working.
export {
  DEFAULT_BRANCHES,
  DEFAULT_DEPARTMENTS,
  DEFAULT_STAGES,
  DEFAULT_SETTINGS,
  defaultAcademicYear,
} from '@/lib/app-settings';
export type { AppSettings } from '@/lib/app-settings';

interface SettingsState {
  settings: AppSettings;
  updateSettings: (patch: Partial<AppSettings>) => void;
  setBranches:    (next: string[]) => void;
  setDepartments: (next: string[]) => void;
  setStages:      (next: string[]) => void;
  resetDefaults:  () => void;
}

const SettingsContext = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  // Always points at the current settings so mutators can compute the next value
  // without a stale closure (and without nesting setState calls).
  const latestRef = useRef<AppSettings>(DEFAULT_SETTINGS);
  latestRef.current = settings;

  // Load the shared settings from the database (NOT localStorage) so every
  // browser sees the same values.
  useEffect(() => {
    getAppSettingsAction()
      .then((s) => setSettings(mergeSettings(s)))
      .catch(() => setSettings(DEFAULT_SETTINGS));
  }, []);

  // Apply a change locally and persist it to the server in one step. Persistence
  // is authorized for the super admin only (enforced server-side); other roles
  // never invoke these mutators (the settings UI is super-only).
  const applyAndPersist = useCallback((next: AppSettings) => {
    setSettings(next);
    saveAppSettingsAction(next).catch((e) => console.error('Failed to save settings', e));
  }, []);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => applyAndPersist({ ...latestRef.current, ...patch }), [applyAndPersist]);
  const setBranches    = useCallback((next: string[]) => applyAndPersist({ ...latestRef.current, branches: next }), [applyAndPersist]);
  const setDepartments = useCallback((next: string[]) => applyAndPersist({ ...latestRef.current, departments: next }), [applyAndPersist]);
  const setStages      = useCallback((next: string[]) => applyAndPersist({ ...latestRef.current, stages: next }), [applyAndPersist]);
  const resetDefaults  = useCallback(() => applyAndPersist(DEFAULT_SETTINGS), [applyAndPersist]);

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, setBranches, setDepartments, setStages, resetDefaults }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
}
