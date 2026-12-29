import { mergeEventsById } from '../domain/backup';
import {
  computeFastingSummary,
  computePrayerSummary,
  getLocalDayKey
} from '../domain/ledger';
import {
  createDefaultSettings,
  createId,
  getExcuseMissedPrayers,
  type AppSettings,
  type BackupEnvelope,
  type FastingEvent,
  type PrayerEvent,
  type PrayerKey
} from '../domain/types';
import { getDb } from './db';

export interface LoadedData {
  prayerEvents: PrayerEvent[];
  fastingEvents: FastingEvent[];
  settings: AppSettings;
}

export async function loadAllData(): Promise<LoadedData> {
  const db = await getDb();
  const [prayerEvents, fastingEvents, storedSettings] = await Promise.all([
    db.getAll('prayerEvents'),
    db.getAll('fastingEvents'),
    db.get('settings', 'app')
  ]);

  const settings: AppSettings = storedSettings
    ? { ...createDefaultSettings(), ...storedSettings, id: 'app' }
    : createDefaultSettings();

  prayerEvents.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  fastingEvents.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  return { prayerEvents, fastingEvents, settings };
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  const db = await getDb();
  await db.put('settings', { ...settings, id: 'app' });
}

export async function addPrayerEvent(event: PrayerEvent): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['prayerEvents', 'settings'], 'readwrite');
  await tx.objectStore('prayerEvents').put(event);
  const existing = (await tx.objectStore('settings').get('app')) ?? createDefaultSettings();
  await tx.objectStore('settings').put({
    ...existing,
    id: 'app',
    eventsSinceBackup: (existing.eventsSinceBackup ?? 0) + 1
  });
  await tx.done;
}

export async function deletePrayerEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('prayerEvents', id);
}

export async function addFastingEvent(event: FastingEvent): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(['fastingEvents', 'settings'], 'readwrite');
  await tx.objectStore('fastingEvents').put(event);
  const existing = (await tx.objectStore('settings').get('app')) ?? createDefaultSettings();
  await tx.objectStore('settings').put({
    ...existing,
    id: 'app',
    eventsSinceBackup: (existing.eventsSinceBackup ?? 0) + 1
  });
  await tx.done;
}

export async function deleteFastingEvent(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('fastingEvents', id);
}

export async function adjustPrayerCounts(
  targetRemainingByPrayer: Partial<Record<PrayerKey, number>>,
  includeWitr: boolean
): Promise<PrayerEvent | null> {
  const data = await loadAllData();
  const todayKey = getLocalDayKey();
  const summary = computePrayerSummary(data.prayerEvents, includeWitr, todayKey);
  const counts: Partial<Record<PrayerKey, number>> = {};
  let hasDiff = false;

  for (const key of summary.activeKeys) {
    const rawTarget = targetRemainingByPrayer[key] ?? summary.remainingByPrayer[key];
    const safeTarget = Math.max(0, Math.round(rawTarget));
    const diff = safeTarget - summary.remainingByPrayer[key];
    if (diff !== 0) {
      counts[key] = diff;
      hasDiff = true;
    }
  }

  if (!hasDiff) return null;

  const ev: PrayerEvent = {
    id: createId('padj'),
    kind: 'adjust',
    occurredAt: new Date().toISOString(),
    dayKey: todayKey,
    counts,
    note: 'تعديل رصيد الصلوات'
  };
  await addPrayerEvent(ev);
  return ev;
}

export async function adjustFastingBalance(
  targetRemainingDays: number
): Promise<FastingEvent | null> {
  const data = await loadAllData();
  const summary = computeFastingSummary(data.fastingEvents);
  const safeTarget = Math.max(0, Math.round(targetRemainingDays));
  const diff = safeTarget - summary.remainingDays;
  if (diff === 0) return null;

  const ev: FastingEvent = {
    id: createId('fadj'),
    kind: 'adjust',
    occurredAt: new Date().toISOString(),
    dayKey: getLocalDayKey(),
    days: diff,
    note: `تعديل الصيام إلى ${safeTarget} يوم`
  };
  await addFastingEvent(ev);
  return ev;
}

export async function initializeBalances(
  prayerCounts: Partial<Record<PrayerKey, number>>,
  fastingDays: number,
  settings: AppSettings
): Promise<void> {
  const db = await getDb();
  const nowIso = new Date().toISOString();
  const dayKey = getLocalDayKey();
  const tx = db.transaction(['prayerEvents', 'fastingEvents', 'settings'], 'readwrite');

  const cleanedCounts: Partial<Record<PrayerKey, number>> = {};
  let hasPrayers = false;
  for (const [k, v] of Object.entries(prayerCounts) as [PrayerKey, number | undefined][]) {
    const safe = Math.max(0, Math.round(v ?? 0));
    if (safe > 0) {
      cleanedCounts[k] = safe;
      hasPrayers = true;
    }
  }

  if (settings.focusMode !== 'fasts' && hasPrayers) {
    const ev: PrayerEvent = {
      id: createId('pinit'),
      kind: 'initial',
      occurredAt: nowIso,
      dayKey,
      counts: cleanedCounts,
      note: 'الرصيد المبدئي للصلوات'
    };
    await tx.objectStore('prayerEvents').put(ev);
  }

  if (settings.focusMode !== 'prayers' && fastingDays > 0) {
    const ev: FastingEvent = {
      id: createId('finit'),
      kind: 'initial',
      occurredAt: nowIso,
      dayKey,
      days: Math.round(fastingDays),
      note: 'الرصيد المبدئي لصيام رمضان'
    };
    await tx.objectStore('fastingEvents').put(ev);
  }

  await tx.objectStore('settings').put({ ...settings, id: 'app', onboardingDone: true });
  await tx.done;
}

export async function completeExcusePeriod(settings: AppSettings): Promise<{
  createdFastingId: string | null;
  createdPrayerId: string | null;
}> {
  const period = settings.activeExcuse;
  if (!period) return { createdFastingId: null, createdPrayerId: null };

  const db = await getDb();
  const nowIso = new Date().toISOString();
  const dayKey = getLocalDayKey();
  let createdFastingId: string | null = null;
  let createdPrayerId: string | null = null;

  const tx = db.transaction(['prayerEvents', 'fastingEvents', 'settings'], 'readwrite');

  if (period.isRamadan && period.totalDays > 0) {
    const ev: FastingEvent = {
      id: createId('fexc'),
      kind: 'missed',
      occurredAt: nowIso,
      dayKey,
      days: period.totalDays,
      note: 'أيام عذر في رمضان'
    };
    await tx.objectStore('fastingEvents').put(ev);
    createdFastingId = ev.id;
  }

  const missedPrayers = getExcuseMissedPrayers(period);
  if (missedPrayers.length > 0) {
    const counts: Partial<Record<PrayerKey, number>> = {};
    for (const key of missedPrayers) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
    const ev: PrayerEvent = {
      id: createId('pexc'),
      kind: 'missed',
      occurredAt: nowIso,
      dayKey,
      counts,
      note: missedPrayers.length === 1 ? 'صلاة قبل بداية العذر' : 'صلوات قبل بداية العذر'
    };
    await tx.objectStore('prayerEvents').put(ev);
    createdPrayerId = ev.id;
  }

  await tx.objectStore('settings').put({
    ...settings,
    id: 'app',
    activeExcuse: null,
    eventsSinceBackup: (settings.eventsSinceBackup ?? 0) + (createdFastingId ? 1 : 0) + (createdPrayerId ? 1 : 0)
  });

  await tx.done;
  return { createdFastingId, createdPrayerId };
}

export async function markBackupCompleted(): Promise<string> {
  const nowIso = new Date().toISOString();
  const db = await getDb();
  const existing = (await db.get('settings', 'app')) ?? createDefaultSettings();
  await db.put('settings', {
    ...existing,
    id: 'app',
    lastBackupAt: nowIso,
    eventsSinceBackup: 0
  });
  return nowIso;
}

export async function importBackup(
  envelope: BackupEnvelope,
  mode: 'replace' | 'merge'
): Promise<void> {
  const db = await getDb();
  const existing = await loadAllData();

  const nextPrayers =
    mode === 'replace'
      ? envelope.prayerEvents
      : mergeEventsById(existing.prayerEvents, envelope.prayerEvents);

  const nextFasts =
    mode === 'replace'
      ? envelope.fastingEvents
      : mergeEventsById(existing.fastingEvents, envelope.fastingEvents);

  const nextSettings: AppSettings =
    mode === 'replace'
      ? { ...createDefaultSettings(), ...envelope.settings, id: 'app', onboardingDone: true }
      : { ...existing.settings, id: 'app', onboardingDone: true };

  const tx = db.transaction(['prayerEvents', 'fastingEvents', 'settings'], 'readwrite');
  await tx.objectStore('prayerEvents').clear();
  await tx.objectStore('fastingEvents').clear();

  for (const ev of nextPrayers) {
    await tx.objectStore('prayerEvents').put(ev);
  }
  for (const ev of nextFasts) {
    await tx.objectStore('fastingEvents').put(ev);
  }
  await tx.objectStore('settings').put(nextSettings);
  await tx.done;
}
