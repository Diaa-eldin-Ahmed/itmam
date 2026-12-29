import {
  ALL_PRAYERS,
  createDefaultSettings,
  type AppSettings,
  type BackupEnvelope,
  type FastingEvent,
  type FocusMode,
  type PrayerEvent,
  type PrayerEventKind,
  type PrayerKey,
  type ThemeMode
} from './types';

export function createBackupEnvelope(data: {
  prayerEvents: PrayerEvent[];
  fastingEvents: FastingEvent[];
  settings: AppSettings;
}): BackupEnvelope {
  return {
    app: 'itmam',
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    prayerEvents: data.prayerEvents,
    fastingEvents: data.fastingEvents,
    settings: data.settings
  };
}

const VALID_PRAYER_KINDS: readonly PrayerEventKind[] = ['initial', 'done', 'missed', 'adjust'];
const VALID_FOCUS: readonly FocusMode[] = ['both', 'prayers', 'fasts'];
const VALID_THEMES: readonly ThemeMode[] = ['light', 'dark', 'system'];

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isValidPrayerEvent(v: unknown): v is PrayerEvent {
  if (!isRecord(v)) return false;
  if (typeof v.id !== 'string' || typeof v.occurredAt !== 'string' || typeof v.dayKey !== 'string') return false;
  if (!VALID_PRAYER_KINDS.includes(v.kind as PrayerEventKind)) return false;
  if (!isRecord(v.counts)) return false;
  for (const [k, val] of Object.entries(v.counts)) {
    if (!ALL_PRAYERS.includes(k as PrayerKey)) return false;
    if (typeof val !== 'number' || !Number.isFinite(val)) return false;
  }
  return true;
}

function isValidFastingEvent(v: unknown): v is FastingEvent {
  if (!isRecord(v)) return false;
  if (typeof v.id !== 'string' || typeof v.occurredAt !== 'string' || typeof v.dayKey !== 'string') return false;
  if (!VALID_PRAYER_KINDS.includes(v.kind as PrayerEventKind)) return false;
  if (typeof v.days !== 'number' || !Number.isFinite(v.days)) return false;
  return true;
}

export function parseBackupJson(raw: string):
  | { ok: true; data: BackupEnvelope }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'الملف غير صالح أو تالف.' };
  }

  if (!isRecord(parsed) || parsed.app !== 'itmam' || parsed.schemaVersion !== 1) {
    return { ok: false, error: 'هذا الملف ليس نسخة احتياطية خاصة بتطبيق إتمام.' };
  }

  if (!Array.isArray(parsed.prayerEvents) || !Array.isArray(parsed.fastingEvents)) {
    return { ok: false, error: 'بنية النسخة الاحتياطية غير مكتملة.' };
  }

  const prayerEvents = parsed.prayerEvents.filter(isValidPrayerEvent);
  const fastingEvents = parsed.fastingEvents.filter(isValidFastingEvent);

  const defaults = createDefaultSettings();
  const s = isRecord(parsed.settings) ? parsed.settings : {};

  const settings: AppSettings = {
    id: 'app',
    focusMode: VALID_FOCUS.includes(s.focusMode as FocusMode) ? (s.focusMode as FocusMode) : defaults.focusMode,
    includeWitr: typeof s.includeWitr === 'boolean' ? s.includeWitr : defaults.includeWitr,
    theme: VALID_THEMES.includes(s.theme as ThemeMode) ? (s.theme as ThemeMode) : defaults.theme,
    onboardingDone: typeof s.onboardingDone === 'boolean' ? s.onboardingDone : true,
    reminderDailyEnabled:
      typeof s.reminderDailyEnabled === 'boolean' ? s.reminderDailyEnabled : defaults.reminderDailyEnabled,
    reminderDailyTime:
      typeof s.reminderDailyTime === 'string' && /^\d{1,2}:\d{2}$/.test(s.reminderDailyTime)
        ? s.reminderDailyTime
        : defaults.reminderDailyTime,
    reminderFastEnabled:
      typeof s.reminderFastEnabled === 'boolean' ? s.reminderFastEnabled : defaults.reminderFastEnabled,
    reminderFastTime:
      typeof s.reminderFastTime === 'string' && /^\d{1,2}:\d{2}$/.test(s.reminderFastTime)
        ? s.reminderFastTime
        : defaults.reminderFastTime,
    reminderFastWeekdays: Array.isArray(s.reminderFastWeekdays)
      ? s.reminderFastWeekdays.filter((d): d is number => typeof d === 'number' && d >= 0 && d <= 6)
      : defaults.reminderFastWeekdays,
    activeExcuse: null,
    lastBackupAt: typeof s.lastBackupAt === 'string' ? s.lastBackupAt : null,
    eventsSinceBackup: 0
  };

  return {
    ok: true,
    data: {
      app: 'itmam',
      schemaVersion: 1,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
      prayerEvents,
      fastingEvents,
      settings
    }
  };
}

export function mergeEventsById<T extends { id: string }>(
  existing: readonly T[],
  incoming: readonly T[]
): T[] {
  const map = new Map<string, T>();
  for (const item of existing) map.set(item.id, item);
  for (const item of incoming) {
    if (!map.has(item.id)) map.set(item.id, item);
  }
  return Array.from(map.values());
}
