import { APP_DEFAULT_SETTINGS, type AppSettings } from '../config/appDefaults';
import { createDefaultProgress } from './data';
import type { FeedbackReport, MatchRecord, SaveProgress } from './types';

const PROGRESS_KEY = 'cartoon_wars_progress_v1';
const SETTINGS_KEY = 'cartoon_wars_settings_v1';
const FEEDBACK_KEY = 'cartoon_wars_feedback_v1';
const MATCH_HISTORY_KEY = 'cartoon_wars_match_history_v1';
export const MAX_SAVED_MATCHES = 60;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage failures in sandboxed or private browsing frames
  }
}

export function loadProgress(): SaveProgress {
  const defaults = createDefaultProgress();
  const raw = safeGet(PROGRESS_KEY);
  if (!raw) return defaults;
  try {
    const parsed = JSON.parse(raw) as Partial<SaveProgress>;
    return {
      ...defaults,
      ...parsed,
      // Secret vault must only unlock on live Wave 100 completion, never inferred from legacy bestEndlessWave
      secretUnlocked: parsed.secretUnlocked === true,
      secretTabSeen: parsed.secretTabSeen === true,
      unitLevels: {
        ...defaults.unitLevels,
        ...parsed.unitLevels,
      },
      stats: {
        ...defaults.stats,
        ...parsed.stats,
      },
      unlockedUnits: Array.isArray(parsed.unlockedUnits) && parsed.unlockedUnits.length > 0
        ? parsed.unlockedUnits
        : defaults.unlockedUnits,
      unlockedArrows: Array.isArray(parsed.unlockedArrows) && parsed.unlockedArrows.length > 0
        ? parsed.unlockedArrows
        : defaults.unlockedArrows,
      unlockedPowers: Array.isArray(parsed.unlockedPowers) && parsed.unlockedPowers.length > 0
        ? parsed.unlockedPowers
        : defaults.unlockedPowers,
      unlockedThemes: Array.isArray(parsed.unlockedThemes) && parsed.unlockedThemes.length > 0
        ? parsed.unlockedThemes
        : defaults.unlockedThemes,
    };
  } catch {
    return defaults;
  }
}

export function saveProgress(progress: SaveProgress): void {
  safeSet(PROGRESS_KEY, JSON.stringify(progress));
}

export function resetProgress(): SaveProgress {
  const fresh = createDefaultProgress();
  saveProgress(fresh);
  return fresh;
}

export function loadSettings(): AppSettings {
  const raw = safeGet(SETTINGS_KEY);
  if (!raw) return { ...APP_DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...APP_DEFAULT_SETTINGS,
      ...parsed,
    };
  } catch {
    return { ...APP_DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: AppSettings): void {
  safeSet(SETTINGS_KEY, JSON.stringify(settings));
}

export function loadFeedbackReports(): FeedbackReport[] {
  const raw = safeGet(FEEDBACK_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as FeedbackReport[]) : [];
  } catch {
    return [];
  }
}

export function saveFeedbackReports(reports: FeedbackReport[]): void {
  safeSet(FEEDBACK_KEY, JSON.stringify(reports));
}

export function loadMatchHistory(): MatchRecord[] {
  const raw = safeGet(MATCH_HISTORY_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as MatchRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveMatchHistory(records: MatchRecord[]): void {
  const trimmed = records.slice(0, MAX_SAVED_MATCHES);
  safeSet(MATCH_HISTORY_KEY, JSON.stringify(trimmed));
}

export function appendMatchRecord(record: MatchRecord, existing?: MatchRecord[]): MatchRecord[] {
  const list = existing ?? loadMatchHistory();
  const next = [record, ...list].slice(0, MAX_SAVED_MATCHES);
  saveMatchHistory(next);
  return next;
}

export function clearMatchHistory(): MatchRecord[] {
  saveMatchHistory([]);
  return [];
}

export function getMatchHistoryByteSize(records: MatchRecord[]): number {
  try {
    return new TextEncoder().encode(JSON.stringify(records)).length;
  } catch {
    return JSON.stringify(records).length;
  }
}

export function encodeSaveBackup(progress: SaveProgress): string {
  const json = JSON.stringify({ v: 1, progress });
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

export function decodeSaveBackup(code: string): SaveProgress | null {
  try {
    const trimmed = code.trim();
    if (!trimmed) return null;
    const binary = atob(trimmed);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as { v?: number; progress?: Partial<SaveProgress> };
    if (!parsed || typeof parsed !== 'object' || !parsed.progress) return null;
    const defaults = createDefaultProgress();
    return {
      ...defaults,
      ...parsed.progress,
      secretUnlocked: parsed.progress.secretUnlocked === true,
      secretTabSeen: parsed.progress.secretTabSeen === true,
      unitLevels: {
        ...defaults.unitLevels,
        ...parsed.progress.unitLevels,
      },
      stats: {
        ...defaults.stats,
        ...parsed.progress.stats,
      },
    };
  } catch {
    return null;
  }
}
