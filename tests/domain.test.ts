import { describe, expect, it } from 'vitest';
import { createBackupEnvelope, mergeEventsById, parseBackupJson } from '../src/domain/backup';
import { getHijriInfo, weeksUntilNextRamadan } from '../src/domain/hijri';
import {
  buildInitialPrayerCounts,
  computeFastingSummary,
  computePrayerSummary,
  estimatePrayerDays,
  getExcuseProgress,
  getLocalDayKey
} from '../src/domain/ledger';
import {
  createDefaultSettings,
  getExcuseMissedPrayers,
  type FastingEvent,
  type PrayerEvent
} from '../src/domain/types';

describe('estimatePrayerDays', () => {
  it('returns raw days when period is under 1 month or deduction is off', () => {
    expect(estimatePrayerDays(0.23, 7, true, 6)).toBe(7);
    expect(estimatePrayerDays(2, 60, false, 6)).toBe(60);
  });

  it('deducts monthly excuse days cleanly for month, 2 months, and 1 year', () => {
    expect(estimatePrayerDays(1, 30, true, 6)).toBe(24);
    expect(estimatePrayerDays(2, 60, true, 6)).toBe(48);
    expect(estimatePrayerDays(12, 365, true, 6)).toBe(293);
  });

  it('never returns negative values', () => {
    expect(estimatePrayerDays(0, 0, true, 6)).toBe(0);
    expect(estimatePrayerDays(2, 5, true, 6)).toBe(1);
  });
});

describe('computePrayerSummary', () => {
  const today = '2026-12-29';

  it('tracks initial owed, individual prayers, full days, and undo cleanly', () => {
    const events: PrayerEvent[] = [
      {
        id: 'init',
        kind: 'initial',
        occurredAt: '2026-12-01T10:00:00Z',
        dayKey: '2026-12-01',
        counts: buildInitialPrayerCounts(10, false)
      },
      {
        id: 'd1',
        kind: 'done',
        occurredAt: '2026-12-29T06:00:00Z',
        dayKey: today,
        counts: { fajr: 1 }
      },
      {
        id: 'd2',
        kind: 'done',
        occurredAt: '2026-12-29T12:00:00Z',
        dayKey: today,
        counts: { fajr: 1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1 },
        isFullDay: true
      }
    ];

    const s = computePrayerSummary(events, false, today);
    expect(s.totalOwedPrayers).toBe(50);
    expect(s.totalCompletedPrayers).toBe(6);
    expect(s.totalRemainingPrayers).toBe(44);
    expect(s.todayCountsByPrayer.fajr).toBe(2);
    expect(s.todayDistinctDone).toBe(5);
    expect(s.completedDays).toBe(1);
    expect(s.remainingDays).toBe(9);
  });

  it('respects Witr toggle and floors remaining balance at zero', () => {
    const events: PrayerEvent[] = [
      {
        id: 'init',
        kind: 'initial',
        occurredAt: '2026-12-01T10:00:00Z',
        dayKey: '2026-12-01',
        counts: { fajr: 1, dhuhr: 1, asr: 1, maghrib: 1, isha: 1, witr: 1 }
      },
      {
        id: 'done',
        kind: 'done',
        occurredAt: '2026-12-29T10:00:00Z',
        dayKey: today,
        counts: { fajr: 3 }
      }
    ];

    const five = computePrayerSummary(events, false, today);
    const six = computePrayerSummary(events, true, today);
    expect(five.activeKeys.length).toBe(5);
    expect(six.activeKeys.length).toBe(6);
    expect(five.remainingByPrayer.fajr).toBe(0);
    expect(six.remainingByPrayer.witr).toBe(1);
  });
});

describe('computeFastingSummary & getExcuseProgress', () => {
  it('computes owed, done, and remaining fasting days', () => {
    const events: FastingEvent[] = [
      { id: '1', kind: 'initial', occurredAt: '2026-12-01T00:00:00Z', dayKey: '2026-12-01', days: 7 },
      { id: '2', kind: 'missed', occurredAt: '2026-12-10T00:00:00Z', dayKey: '2026-12-10', days: 5 },
      { id: '3', kind: 'done', occurredAt: '2026-12-15T00:00:00Z', dayKey: '2026-12-15', days: 2 },
      { id: '4', kind: 'adjust', occurredAt: '2026-12-20T00:00:00Z', dayKey: '2026-12-20', days: -1 }
    ];
    expect(computeFastingSummary(events)).toEqual({
      owedDays: 11,
      completedDays: 2,
      remainingDays: 9
    });
  });

  it('tracks active excuse period day accurately and detects last day', () => {
    const period = {
      id: 'ex1',
      startDayKey: '2026-12-25',
      totalDays: 5,
      isRamadan: true,
      firstDayMissedPrayer: 'dhuhr' as const,
      createdAt: '2026-12-25T08:00:00Z'
    };
    expect(getExcuseProgress(period, '2026-12-25')).toEqual({ currentDay: 1, isLastOrPast: false });
    expect(getExcuseProgress(period, '2026-12-29')).toEqual({ currentDay: 5, isLastOrPast: true });
    expect(getExcuseProgress(period, '2026-12-31')).toEqual({ currentDay: 5, isLastOrPast: true });
  });

  it('normalizes multi-prayer and legacy single-prayer excuse periods', () => {
    expect(
      getExcuseMissedPrayers({
        id: 'ex2',
        startDayKey: '2026-12-25',
        totalDays: 5,
        isRamadan: false,
        firstDayMissedPrayers: ['dhuhr', 'asr'],
        createdAt: '2026-12-25T08:00:00Z'
      })
    ).toEqual(['dhuhr', 'asr']);

    expect(
      getExcuseMissedPrayers({
        id: 'ex3',
        startDayKey: '2026-12-25',
        totalDays: 5,
        isRamadan: false,
        firstDayMissedPrayer: 'maghrib',
        createdAt: '2026-12-25T08:00:00Z'
      })
    ).toEqual(['maghrib']);
  });
});

describe('hijri helpers & local day key', () => {
  it('formats local day keys without UTC shifting', () => {
    const key = getLocalDayKey(new Date(2026, 11, 29, 0, 5));
    expect(key).toBe('2026-12-29');
  });

  it('computes hijri date and non-negative weeks until Ramadan', () => {
    const info = getHijriInfo(new Date('2026-12-29T12:00:00Z'));
    expect(info.year).toBeGreaterThanOrEqual(1447);
    expect(info.month).toBeGreaterThanOrEqual(1);
    expect(info.month).toBeLessThanOrEqual(12);

    const countdown = weeksUntilNextRamadan(new Date('2026-12-29T12:00:00Z'));
    expect(countdown.weeks).toBeGreaterThanOrEqual(0);
    expect(countdown.weeks).toBeLessThanOrEqual(52);
  });
});

describe('backup validation and merge', () => {
  it('round-trips valid backup JSON and rejects invalid payloads', () => {
    const settings = createDefaultSettings();
    const env = createBackupEnvelope({
      prayerEvents: [
        { id: 'p1', kind: 'done', occurredAt: '2026-12-29T10:00:00Z', dayKey: '2026-12-29', counts: { fajr: 1 } }
      ],
      fastingEvents: [
        { id: 'f1', kind: 'initial', occurredAt: '2026-12-29T10:00:00Z', dayKey: '2026-12-29', days: 7 }
      ],
      settings
    });

    const parsed = parseBackupJson(JSON.stringify(env));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.prayerEvents).toHaveLength(1);
      expect(parsed.data.fastingEvents).toHaveLength(1);
    }

    expect(parseBackupJson('{bad').ok).toBe(false);
    expect(parseBackupJson(JSON.stringify({ app: 'other', schemaVersion: 1 })).ok).toBe(false);
  });

  it('deduplicates merged events by id', () => {
    const merged = mergeEventsById(
      [{ id: 'a', val: 1 }, { id: 'b', val: 2 }],
      [{ id: 'b', val: 99 }, { id: 'c', val: 3 }]
    );
    expect(merged).toEqual([
      { id: 'a', val: 1 },
      { id: 'b', val: 2 },
      { id: 'c', val: 3 }
    ]);
  });
});
