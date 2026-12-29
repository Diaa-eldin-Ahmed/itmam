import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { History, Settings, Sunrise } from 'lucide-preact';
import { createBackupEnvelope, parseBackupJson } from './domain/backup';
import {
  computeFastingSummary,
  computePrayerSummary,
  getActivePrayers,
  getLocalDayKey
} from './domain/ledger';
import {
  PRAYER_LABELS,
  createDefaultSettings,
  createId,
  type AppSettings,
  type BackupEnvelope,
  type FastingEvent,
  type FocusMode,
  type PrayerEvent,
  type PrayerKey,
  type ThemeMode
} from './domain/types';
import {
  checkReminderPermission,
  isNativeRemindersSupported,
  requestReminderPermission,
  sendTestReminder,
  syncScheduledReminders
} from './native/reminders';
import { syncSystemBars } from './native/systemBars';
import { requestPersistentStorage } from './storage/db';
import {
  addFastingEvent,
  addPrayerEvent,
  adjustFastingBalance,
  adjustPrayerCounts,
  completeExcusePeriod,
  deleteFastingEvent,
  deletePrayerEvent,
  importBackup,
  initializeBalances,
  loadAllData,
  markBackupCompleted,
  saveSettings
} from './storage/repository';
import { BalanceSheet } from './ui/components/BalanceSheet';
import { BottomSheet } from './ui/components/BottomSheet';
import { BrandEmblem } from './ui/components/BrandEmblem';
import { ExcuseSheet } from './ui/components/ExcuseSheet';
import { HistoryView } from './ui/views/HistoryView';
import { OnboardingView } from './ui/views/OnboardingView';
import { SettingsView } from './ui/views/SettingsView';
import { TodayView } from './ui/views/TodayView';

type Tab = 'today' | 'history' | 'settings';

interface ToastState {
  message: string;
  onUndo?: () => void;
}

function resolveIsDark(theme: ThemeMode): boolean {
  if (theme === 'dark') return true;
  if (theme === 'light') return false;
  return Boolean(
    typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

function applyTheme(theme: ThemeMode): boolean {
  const isDark = resolveIsDark(theme);
  document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  const meta = document.getElementById('meta-theme-color');
  if (meta) meta.setAttribute('content', isDark ? '#221B26' : '#FFFFFF');
  syncSystemBars(isDark);
  try {
    localStorage.setItem('itmam-theme', theme);
  } catch {
    // ignore storage errors
  }
  return isDark;
}

export function App() {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState<AppSettings>(createDefaultSettings());
  const [prayerEvents, setPrayerEvents] = useState<PrayerEvent[]>([]);
  const [fastingEvents, setFastingEvents] = useState<FastingEvent[]>([]);
  const [tab, setTab] = useState<Tab>('today');
  const [homeMode, setHomeMode] = useState<'prayers' | 'fasts'>('prayers');
  const [onboardStep, setOnboardStep] = useState<1 | 2>(1);
  const [isDark, setIsDark] = useState<boolean>(() => resolveIsDark(createDefaultSettings().theme));

  const [showExcuseSheet, setShowExcuseSheet] = useState(false);
  const [showBalanceSheet, setShowBalanceSheet] = useState(false);
  const [pendingImport, setPendingImport] = useState<BackupEnvelope | null>(null);

  const [notifGranted, setNotifGranted] = useState(true);
  const [notifBannerDismissed, setNotifBannerDismissed] = useState(false);
  const [notifPreviewVisible, setNotifPreviewVisible] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const notifTimerRef = useRef<number | null>(null);
  const lastBackPressRef = useRef<number>(0);

  const todayKey = getLocalDayKey();

  const refreshData = async () => {
    const data = await loadAllData();
    setSettings(data.settings);
    setPrayerEvents(data.prayerEvents);
    setFastingEvents(data.fastingEvents);
    setIsDark(applyTheme(data.settings.theme));
  };

  useEffect(() => {
    void (async () => {
      await requestPersistentStorage();
      await refreshData();
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (settings.theme !== 'system' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => setIsDark(applyTheme('system'));
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, [settings.theme]);

  useEffect(() => {
    if (!isNativeRemindersSupported()) return;
    const check = () => {
      void checkReminderPermission().then((ok) => setNotifGranted(ok));
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, []);

  const prayerSummary = useMemo(
    () => computePrayerSummary(prayerEvents, settings.includeWitr, todayKey),
    [prayerEvents, settings.includeWitr, todayKey]
  );

  const fastingSummary = useMemo(() => computeFastingSummary(fastingEvents), [fastingEvents]);

  useEffect(() => {
    if (loading || !settings.onboardingDone) return;
    void syncScheduledReminders(settings, prayerSummary.totalRemainingPrayers);
  }, [
    loading,
    settings.onboardingDone,
    settings.focusMode,
    settings.reminderDailyEnabled,
    settings.reminderDailyTime,
    settings.reminderFastEnabled,
    settings.reminderFastTime,
    settings.reminderFastWeekdays,
    prayerSummary.totalRemainingPrayers
  ]);

  const showToast = (message: string, onUndo?: () => void) => {
    setToast({ message, onUndo });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 4800);
  };

  const navStateRef = useRef({
    hasImport: false,
    hasExcuse: false,
    hasBalance: false,
    onboardingDone: false,
    onboardStep: 1 as 1 | 2,
    tab: 'today' as Tab
  });
  navStateRef.current = {
    hasImport: Boolean(pendingImport),
    hasExcuse: showExcuseSheet,
    hasBalance: showBalanceSheet,
    onboardingDone: settings.onboardingDone,
    onboardStep,
    tab
  };

  // Android swipe-back / hardware back LIFO stack
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let handle: { remove: () => Promise<void> } | null = null;
    void CapApp.addListener('backButton', () => {
      const s = navStateRef.current;
      if (s.hasImport) {
        setPendingImport(null);
      } else if (s.hasExcuse) {
        setShowExcuseSheet(false);
      } else if (s.hasBalance) {
        setShowBalanceSheet(false);
      } else if (!s.onboardingDone && s.onboardStep === 2) {
        setOnboardStep(1);
      } else if (s.onboardingDone && s.tab !== 'today') {
        setTab('today');
      } else {
        const now = Date.now();
        if (now - lastBackPressRef.current < 2000) {
          void CapApp.exitApp();
        } else {
          lastBackPressRef.current = now;
          showToast('اسحبي مرة أخرى للخروج');
        }
      }
    }).then((h) => {
      handle = h;
    });
    return () => {
      if (handle) void handle.remove();
    };
  }, []);

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const next: AppSettings = { ...settings, ...patch, id: 'app' };
    setSettings(next);
    if (patch.theme !== undefined) {
      setIsDark(applyTheme(patch.theme));
    }
    await saveSettings(next);
  };

  const handleCompleteOnboarding = async (payload: {
    focusMode: FocusMode;
    prayerCounts: Partial<Record<PrayerKey, number>>;
    fastingDays: number;
  }) => {
    const nextSettings: AppSettings = {
      ...settings,
      focusMode: payload.focusMode,
      onboardingDone: true
    };
    await initializeBalances(payload.prayerCounts, payload.fastingDays, nextSettings);
    if (payload.focusMode === 'fasts') setHomeMode('fasts');
    else setHomeMode('prayers');
    await refreshData();
    if (isNativeRemindersSupported()) {
      const granted = await requestReminderPermission();
      setNotifGranted(granted);
    }
  };

  const handleLogPrayer = async (key: PrayerKey) => {
    const ev: PrayerEvent = {
      id: createId('pdone'),
      kind: 'done',
      occurredAt: new Date().toISOString(),
      dayKey: getLocalDayKey(),
      counts: { [key]: 1 }
    };
    await addPrayerEvent(ev);
    await refreshData();
    showToast(`تم تسجيل ${PRAYER_LABELS[key]}`, () => {
      void deletePrayerEvent(ev.id).then(refreshData);
    });
  };

  const handleLogFullDay = async () => {
    const counts: Partial<Record<PrayerKey, number>> = {};
    for (const key of getActivePrayers(settings.includeWitr)) {
      counts[key] = 1;
    }
    const ev: PrayerEvent = {
      id: createId('pfull'),
      kind: 'done',
      occurredAt: new Date().toISOString(),
      dayKey: getLocalDayKey(),
      counts,
      isFullDay: true
    };
    await addPrayerEvent(ev);
    await refreshData();
    showToast('تم تسجيل يوم كامل', () => {
      void deletePrayerEvent(ev.id).then(refreshData);
    });
  };

  const handleLogFastDay = async () => {
    const ev: FastingEvent = {
      id: createId('fdone'),
      kind: 'done',
      occurredAt: new Date().toISOString(),
      dayKey: getLocalDayKey(),
      days: 1
    };
    await addFastingEvent(ev);
    await refreshData();
    showToast('تم تسجيل يوم صيام', () => {
      void deleteFastingEvent(ev.id).then(refreshData);
    });
  };

  const handleUndoPrayerLog = async (id: string) => {
    const target = prayerEvents.find((e) => e.id === id);
    if (!target) return;
    await deletePrayerEvent(id);
    await refreshData();
    showToast('تم التراجع عن السجل', () => {
      void addPrayerEvent(target).then(refreshData);
    });
  };

  const handleUndoFastingLog = async (id: string) => {
    const target = fastingEvents.find((e) => e.id === id);
    if (!target) return;
    await deleteFastingEvent(id);
    await refreshData();
    showToast('تم التراجع عن السجل', () => {
      void addFastingEvent(target).then(refreshData);
    });
  };

  const handleStartExcuse = async (payload: {
    totalDays: number;
    isRamadan: boolean;
    firstDayMissedPrayers: PrayerKey[];
  }) => {
    const next: AppSettings = {
      ...settings,
      activeExcuse: {
        id: createId('exc'),
        startDayKey: getLocalDayKey(),
        totalDays: payload.totalDays,
        isRamadan: payload.isRamadan,
        firstDayMissedPrayers: payload.firstDayMissedPrayers,
        createdAt: new Date().toISOString()
      }
    };
    setSettings(next);
    await saveSettings(next);
    setShowExcuseSheet(false);
    showToast('تم تسجيل أيام العذر');
  };

  const handleAdjustExcuseDays = async (delta: number) => {
    if (!settings.activeExcuse) return;
    const nextTotal = Math.max(1, Math.min(20, settings.activeExcuse.totalDays + delta));
    const next: AppSettings = {
      ...settings,
      activeExcuse: {
        ...settings.activeExcuse,
        totalDays: nextTotal
      }
    };
    setSettings(next);
    await saveSettings(next);
  };

  const handleFinishExcuse = async () => {
    const prevExcuse = settings.activeExcuse;
    if (!prevExcuse) return;
    const { createdFastingId, createdPrayerId } = await completeExcusePeriod(settings);
    await refreshData();

    const msg = prevExcuse.isRamadan
      ? `تمت إضافة ${prevExcuse.totalDays} أيام لصيام القضاء`
      : 'تم إنهاء أيام العذر';

    showToast(msg, () => {
      void (async () => {
        if (createdFastingId) await deleteFastingEvent(createdFastingId);
        if (createdPrayerId) await deletePrayerEvent(createdPrayerId);
        await saveSettings({ ...settings, activeExcuse: prevExcuse });
        await refreshData();
      })();
    });
  };

  const handleSaveBalance = async (
    targetPrayerCounts: Partial<Record<PrayerKey, number>>,
    targetFasts: number
  ) => {
    if (settings.focusMode !== 'fasts') {
      await adjustPrayerCounts(targetPrayerCounts, settings.includeWitr);
    }
    if (settings.focusMode !== 'prayers') {
      await adjustFastingBalance(targetFasts);
    }
    setShowBalanceSheet(false);
    await refreshData();
    showToast('تم تحديث الرصيد');
  };

  const handleTestReminder = async () => {
    if (isNativeRemindersSupported()) {
      const ok = await sendTestReminder();
      setNotifGranted(ok);
      if (ok) {
        showToast('تم إرسال إشعار تجريبي');
        return;
      }
    }
    // Web preview fallback — shows discreet notification banner without numbers
    setNotifPreviewVisible(true);
    if (notifTimerRef.current) window.clearTimeout(notifTimerRef.current);
    notifTimerRef.current = window.setTimeout(() => setNotifPreviewVisible(false), 3200);
  };

  const handleExportBackup = async () => {
    const envelope = createBackupEnvelope({ prayerEvents, fastingEvents, settings });
    const json = JSON.stringify(envelope, null, 2);
    const filename = `itmam-backup-${getLocalDayKey()}.json`;
    const blob = new Blob([json], { type: 'application/json' });

    let shared = false;
    try {
      const file = new File([blob], filename, { type: 'application/json' });
      if (typeof navigator !== 'undefined' && navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: 'نسخة احتياطية — إتمام',
          files: [file]
        });
        shared = true;
      }
    } catch {
      // Fall back to direct download if share cancelled/unsupported
    }

    if (!shared) {
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }

    const lastBackupAt = await markBackupCompleted();
    setSettings((prev) => ({ ...prev, lastBackupAt, eventsSinceBackup: 0 }));
    showToast('تم حفظ النسخة الاحتياطية');
  };

  const handleImportFileSelected = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseBackupJson(text);
      if (!parsed.ok) {
        showToast(parsed.error);
        return;
      }
      setPendingImport(parsed.data);
    } catch {
      showToast('تعذّر قراءة الملف.');
    }
  };

  const handleConfirmImport = async (mode: 'replace' | 'merge') => {
    if (!pendingImport) return;
    await importBackup(pendingImport, mode);
    setPendingImport(null);
    await refreshData();
    showToast(mode === 'replace' ? 'تمت استعادة النسخة' : 'تم دمج البيانات بنجاح');
  };

  if (loading) {
    return (
      <div class="app-shell" style={{ alignItems: 'center', justifyContent: 'center' }}>
        <BrandEmblem size={44} />
      </div>
    );
  }

  return (
    <div class="app-shell">
      {notifPreviewVisible && (
        <div class="notif-preview-toast" role="status">
          <BrandEmblem size={26} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <strong style={{ fontSize: '13px' }}>إتمام • تذكير لطيف</strong>
            <span style={{ fontSize: '12px', color: 'var(--muted)' }}>تذكير بقضاء ما تبقّى عليكِ في سكينة.</span>
          </div>
        </div>
      )}

      {!settings.onboardingDone ? (
        <OnboardingView
          step={onboardStep}
          focusMode={settings.focusMode}
          includeWitr={settings.includeWitr}
          onStepChange={setOnboardStep}
          onFocusModeChange={(mode) => setSettings((prev) => ({ ...prev, focusMode: mode }))}
          onComplete={(payload) => void handleCompleteOnboarding(payload)}
        />
      ) : (
        <>
          {tab === 'today' && (
            <TodayView
              isDark={isDark}
              focusMode={settings.focusMode}
              homeMode={homeMode}
              todayKey={todayKey}
              prayerSummary={prayerSummary}
              fastingSummary={fastingSummary}
              activeExcuse={settings.activeExcuse}
              showNotifBanner={isNativeRemindersSupported() && !notifGranted && !notifBannerDismissed}
              onToggleTheme={() => void handleUpdateSettings({ theme: isDark ? 'light' : 'dark' })}
              onHomeModeChange={setHomeMode}
              onLogPrayer={(k) => void handleLogPrayer(k)}
              onLogFullDay={() => void handleLogFullDay()}
              onLogFastDay={() => void handleLogFastDay()}
              onOpenExcuseSheet={() => setShowExcuseSheet(true)}
              onOpenBalanceSheet={() => setShowBalanceSheet(true)}
              onAdjustExcuseDays={(d) => void handleAdjustExcuseDays(d)}
              onFinishExcuse={() => void handleFinishExcuse()}
              onEnableNotifications={() => {
                void requestReminderPermission().then((ok) => {
                  setNotifGranted(ok);
                  if (ok) {
                    void syncScheduledReminders(settings, prayerSummary.totalRemainingPrayers);
                    showToast('تم تفعيل التذكيرات الهادئة');
                  }
                });
              }}
              onDismissNotifBanner={() => setNotifBannerDismissed(true)}
            />
          )}

          {tab === 'history' && (
            <HistoryView
              todayKey={todayKey}
              prayerEvents={prayerEvents}
              fastingEvents={fastingEvents}
              onUndoPrayer={(id) => void handleUndoPrayerLog(id)}
              onUndoFasting={(id) => void handleUndoFastingLog(id)}
              onOpenBalanceSheet={() => setShowBalanceSheet(true)}
            />
          )}

          {tab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
              onTestReminder={() => void handleTestReminder()}
              onExportBackup={() => void handleExportBackup()}
              onImportFileSelected={(f) => void handleImportFileSelected(f)}
            />
          )}

          <nav class="bottom-nav" aria-label="التنقل الرئيسي">
            <button
              type="button"
              class={`nav-item ${tab === 'today' ? 'active' : ''}`}
              onClick={() => setTab('today')}
            >
              <span class="nav-pill">
                <Sunrise size={20} strokeWidth={1.85} />
              </span>
              <span>اليوم</span>
            </button>
            <button
              type="button"
              class={`nav-item ${tab === 'history' ? 'active' : ''}`}
              onClick={() => setTab('history')}
            >
              <span class="nav-pill">
                <History size={20} strokeWidth={1.85} />
              </span>
              <span>السجل</span>
            </button>
            <button
              type="button"
              class={`nav-item ${tab === 'settings' ? 'active' : ''}`}
              onClick={() => setTab('settings')}
            >
              <span class="nav-pill">
                <Settings size={20} strokeWidth={1.85} />
              </span>
              <span>الإعدادات</span>
            </button>
          </nav>
        </>
      )}

      {toast && (
        <div class="toast-bar" role="status">
          <span>{toast.message}</span>
          {toast.onUndo && (
            <button
              type="button"
              class="toast-undo"
              onClick={() => {
                const fn = toast.onUndo;
                setToast(null);
                if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
                fn?.();
              }}
            >
              تراجع
            </button>
          )}
        </div>
      )}

      {showExcuseSheet && (
        <ExcuseSheet
          onClose={() => setShowExcuseSheet(false)}
          onSave={(payload) => void handleStartExcuse(payload)}
        />
      )}

      {showBalanceSheet && (
        <BalanceSheet
          focusMode={settings.focusMode}
          includeWitr={settings.includeWitr}
          currentPrayerCounts={prayerSummary.remainingByPrayer}
          currentFastingDays={fastingSummary.remainingDays}
          onClose={() => setShowBalanceSheet(false)}
          onSave={(p, f) => void handleSaveBalance(p, f)}
        />
      )}

      {pendingImport && (
        <BottomSheet title="استعادة نسخة احتياطية" onClose={() => setPendingImport(null)}>
          <p style={{ fontSize: '13.5px', color: 'var(--muted)', lineHeight: 1.6 }}>
            تحتوي النسخة على{' '}
            <strong class="tabular" style={{ color: 'var(--text)' }}>
              {pendingImport.prayerEvents.length}
            </strong>{' '}
            سجل صلاة و{' '}
            <strong class="tabular" style={{ color: 'var(--text)' }}>
              {pendingImport.fastingEvents.length}
            </strong>{' '}
            سجل صيام.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <button type="button" class="cta-primary" onClick={() => void handleConfirmImport('merge')}>
              دمج مع بياناتي الحالية
            </button>
            <button type="button" class="cta-soft" onClick={() => void handleConfirmImport('replace')}>
              استبدال البيانات بالكامل
            </button>
          </div>
        </BottomSheet>
      )}
    </div>
  );
}
