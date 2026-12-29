export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha' | 'witr';

export type FocusMode = 'both' | 'prayers' | 'fasts';

export type ThemeMode = 'light' | 'dark' | 'system';

export type PrayerEventKind = 'initial' | 'done' | 'missed' | 'adjust';

export type FastingEventKind = 'initial' | 'done' | 'missed' | 'adjust';

export const CORE_PRAYERS: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
export const ALL_PRAYERS: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'witr'];

export const PRAYER_LABELS: Record<PrayerKey, string> = {
  fajr: 'الفجر',
  dhuhr: 'الظهر',
  asr: 'العصر',
  maghrib: 'المغرب',
  isha: 'العشاء',
  witr: 'الوتر'
};

export interface PrayerEvent {
  id: string;
  kind: PrayerEventKind;
  occurredAt: string;
  dayKey: string;
  counts: Partial<Record<PrayerKey, number>>;
  isFullDay?: boolean;
  note?: string;
}

export interface FastingEvent {
  id: string;
  kind: FastingEventKind;
  occurredAt: string;
  dayKey: string;
  days: number;
  note?: string;
}

export interface ActiveExcusePeriod {
  id: string;
  startDayKey: string;
  totalDays: number;
  isRamadan: boolean;
  firstDayMissedPrayers?: PrayerKey[];
  /** @deprecated Legacy single-prayer field kept for backward compatibility */
  firstDayMissedPrayer?: PrayerKey | null;
  createdAt: string;
}

export function getExcuseMissedPrayers(period: ActiveExcusePeriod): PrayerKey[] {
  if (Array.isArray(period.firstDayMissedPrayers)) {
    return period.firstDayMissedPrayers;
  }
  return period.firstDayMissedPrayer ? [period.firstDayMissedPrayer] : [];
}

export interface AppSettings {
  id: 'app';
  focusMode: FocusMode;
  includeWitr: boolean;
  theme: ThemeMode;
  onboardingDone: boolean;
  reminderDailyEnabled: boolean;
  reminderDailyTime: string;
  reminderFastEnabled: boolean;
  reminderFastTime: string;
  reminderFastWeekdays: number[]; // 0=Sun..6=Sat
  activeExcuse: ActiveExcusePeriod | null;
  lastBackupAt: string | null;
  eventsSinceBackup: number;
}

export interface BackupEnvelope {
  app: 'itmam';
  schemaVersion: 1;
  exportedAt: string;
  prayerEvents: PrayerEvent[];
  fastingEvents: FastingEvent[];
  settings: AppSettings;
}

export function createDefaultSettings(): AppSettings {
  return {
    id: 'app',
    focusMode: 'both',
    includeWitr: false,
    theme: 'light',
    onboardingDone: false,
    reminderDailyEnabled: true,
    reminderDailyTime: '20:30',
    reminderFastEnabled: true,
    reminderFastTime: '20:00',
    reminderFastWeekdays: [0, 3], // Sun & Wed nights before Mon/Thu fasts
    activeExcuse: null,
    lastBackupAt: null,
    eventsSinceBackup: 0
  };
}

export function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
