import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppSettings } from '../domain/types';

interface ReminderItemPayload {
  hour: number;
  minute: number;
  weekday: number; // -1 daily, 0=Sun..6=Sat
  title: string;
  body: string;
}

interface ItmamRemindersPlugin {
  checkPermission(): Promise<{ granted: boolean }>;
  requestPermission(): Promise<{ granted: boolean }>;
  scheduleAll(options: { items: ReminderItemPayload[] }): Promise<{ scheduled: number }>;
  sendTest(): Promise<void>;
}

const ItmamReminders = registerPlugin<ItmamRemindersPlugin>('ItmamReminders');

function parseHourMinute(hhmm: string | undefined): { hour: number; minute: number } | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const parts = hhmm.split(':');
  const hour = Number(parts[0]);
  const minute = Number(parts[1]);
  if (Number.isNaN(hour) || Number.isNaN(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
    return null;
  }
  return { hour, minute };
}

export function isNativeRemindersSupported(): boolean {
  return Capacitor.isNativePlatform();
}

export async function checkReminderPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return true;
  try {
    const res = await ItmamReminders.checkPermission();
    return res.granted;
  } catch {
    return false;
  }
}

export async function requestReminderPermission(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await ItmamReminders.requestPermission();
    return res.granted;
  } catch {
    return false;
  }
}

export async function syncScheduledReminders(
  settings: AppSettings,
  remainingMissedPrayers: number
): Promise<number> {
  if (!Capacitor.isNativePlatform()) return 0;

  const items: ReminderItemPayload[] = [];

  // Strictly discreet lock-screen wording — zero counts or sensitive labels.
  // Only schedule prayer reminder when there are actually missed prayers remaining.
  if (
    settings.reminderDailyEnabled &&
    settings.focusMode !== 'fasts' &&
    remainingMissedPrayers > 0
  ) {
    const hm = parseHourMinute(settings.reminderDailyTime) ?? { hour: 20, minute: 30 };
    items.push({
      hour: hm.hour,
      minute: hm.minute,
      weekday: -1,
      title: 'إتمام • تذكير لطيف',
      body: 'تذكير بقضاء ما تبقّى عليكِ في سكينة.'
    });
  }

  if (settings.reminderFastEnabled && settings.focusMode !== 'prayers') {
    const hm = parseHourMinute(settings.reminderFastTime) ?? { hour: 20, minute: 0 };
    for (const weekday of settings.reminderFastWeekdays) {
      if (weekday < 0 || weekday > 6) continue;
      items.push({
        hour: hm.hour,
        minute: hm.minute,
        weekday,
        title: 'إتمام • تذكير لطيف',
        body: 'غدًا يوم مناسب لنيّة طيبة — إن تيسّر لكِ.'
      });
    }
  }

  try {
    const res = await ItmamReminders.scheduleAll({ items });
    return res.scheduled;
  } catch {
    return 0;
  }
}

export async function sendTestReminder(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const granted = await requestReminderPermission();
    if (!granted) return false;
    await ItmamReminders.sendTest();
    return true;
  } catch {
    return false;
  }
}
