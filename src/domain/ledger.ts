import {
  ALL_PRAYERS,
  CORE_PRAYERS,
  type ActiveExcusePeriod,
  type FastingEvent,
  type PrayerEvent,
  type PrayerKey
} from './types';

export function getActivePrayers(includeWitr: boolean): readonly PrayerKey[] {
  return includeWitr ? ALL_PRAYERS : CORE_PRAYERS;
}

export function getLocalDayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDayKeyToUtcMs(dayKey: string): number {
  const parts = dayKey.split('-').map(Number);
  const y = parts[0] ?? 1970;
  const m = (parts[1] ?? 1) - 1;
  const d = parts[2] ?? 1;
  return Date.UTC(y, m, d);
}

export function daysBetweenDayKeys(startKey: string, endKey: string): number {
  const diffMs = parseDayKeyToUtcMs(endKey) - parseDayKeyToUtcMs(startKey);
  return Math.round(diffMs / 86_400_000);
}

export function getExcuseProgress(period: ActiveExcusePeriod, todayKey: string): {
  currentDay: number;
  isLastOrPast: boolean;
} {
  const elapsed = daysBetweenDayKeys(period.startDayKey, todayKey);
  const rawDay = elapsed + 1;
  const currentDay = Math.max(1, Math.min(period.totalDays, rawDay));
  return {
    currentDay,
    isLastOrPast: rawDay >= period.totalDays
  };
}

export function estimatePrayerDays(
  months: number,
  rawDays: number,
  deductExcuse: boolean,
  excuseDaysPerMonth = 6
): number {
  if (rawDays <= 0) return 0;
  if (!deductExcuse || months < 1) return Math.round(rawDays);
  return Math.max(1, Math.round(rawDays - months * excuseDaysPerMonth));
}

export function buildInitialPrayerCounts(
  days: number,
  includeWitr: boolean
): Partial<Record<PrayerKey, number>> {
  const count = Math.max(0, Math.round(days));
  const counts: Partial<Record<PrayerKey, number>> = {};
  for (const key of getActivePrayers(includeWitr)) {
    counts[key] = count;
  }
  return counts;
}

export interface PrayerSummary {
  activeKeys: readonly PrayerKey[];
  owedByPrayer: Record<PrayerKey, number>;
  completedByPrayer: Record<PrayerKey, number>;
  remainingByPrayer: Record<PrayerKey, number>;
  todayCountsByPrayer: Record<PrayerKey, number>;
  todayDistinctDone: number;
  todayTotalLogged: number;
  totalOwedPrayers: number;
  totalCompletedPrayers: number;
  totalRemainingPrayers: number;
  completedDays: number;
  remainingDays: number;
}

function emptyPrayerMap(): Record<PrayerKey, number> {
  return {
    fajr: 0,
    dhuhr: 0,
    asr: 0,
    maghrib: 0,
    isha: 0,
    witr: 0
  };
}

export function computePrayerSummary(
  events: readonly PrayerEvent[],
  includeWitr: boolean,
  todayKey: string
): PrayerSummary {
  const activeKeys = getActivePrayers(includeWitr);
  const owedByPrayer = emptyPrayerMap();
  const completedByPrayer = emptyPrayerMap();
  const remainingByPrayer = emptyPrayerMap();
  const todayCountsByPrayer = emptyPrayerMap();

  for (const ev of events) {
    for (const key of ALL_PRAYERS) {
      const val = ev.counts[key];
      if (typeof val !== 'number' || Number.isNaN(val) || val === 0) continue;

      if (ev.kind === 'done') {
        completedByPrayer[key] += val;
        if (ev.dayKey === todayKey) {
          todayCountsByPrayer[key] += val;
        }
      } else {
        owedByPrayer[key] += val;
      }
    }
  }

  let totalOwedPrayers = 0;
  let totalCompletedPrayers = 0;
  let totalRemainingPrayers = 0;
  let todayDistinctDone = 0;
  let todayTotalLogged = 0;

  for (const key of activeKeys) {
    const owed = Math.max(0, owedByPrayer[key]);
    const done = Math.max(0, completedByPrayer[key]);
    const rem = Math.max(0, owed - done);
    owedByPrayer[key] = owed;
    completedByPrayer[key] = done;
    remainingByPrayer[key] = rem;

    totalOwedPrayers += owed;
    totalCompletedPrayers += done;
    totalRemainingPrayers += rem;

    if (todayCountsByPrayer[key] > 0) todayDistinctDone += 1;
    todayTotalLogged += todayCountsByPrayer[key];
  }

  const perDay = activeKeys.length;
  return {
    activeKeys,
    owedByPrayer,
    completedByPrayer,
    remainingByPrayer,
    todayCountsByPrayer,
    todayDistinctDone,
    todayTotalLogged,
    totalOwedPrayers,
    totalCompletedPrayers,
    totalRemainingPrayers,
    completedDays: Math.floor(totalCompletedPrayers / perDay),
    remainingDays: Math.ceil(totalRemainingPrayers / perDay)
  };
}

export interface FastingSummary {
  owedDays: number;
  completedDays: number;
  remainingDays: number;
}

export function computeFastingSummary(events: readonly FastingEvent[]): FastingSummary {
  let owed = 0;
  let completed = 0;

  for (const ev of events) {
    if (typeof ev.days !== 'number' || Number.isNaN(ev.days) || ev.days === 0) continue;
    if (ev.kind === 'done') {
      completed += ev.days;
    } else {
      owed += ev.days;
    }
  }

  const owedDays = Math.max(0, owed);
  const completedDays = Math.max(0, completed);
  return {
    owedDays,
    completedDays,
    remainingDays: Math.max(0, owedDays - completedDays)
  };
}
