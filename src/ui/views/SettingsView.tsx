import { useRef } from 'preact/hooks';
import type { AppSettings, FocusMode, ThemeMode } from '../../domain/types';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onTestReminder: () => void;
  onExportBackup: () => void;
  onImportFileSelected: (file: File) => void;
}

const WEEKDAYS: { id: number; label: string }[] = [
  { id: 0, label: 'الأحد' },
  { id: 1, label: 'الإثنين' },
  { id: 2, label: 'الثلاثاء' },
  { id: 3, label: 'الأربعاء' },
  { id: 4, label: 'الخميس' },
  { id: 5, label: 'الجمعة' },
  { id: 6, label: 'السبت' }
];

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: 'dark', label: 'داكن' },
  { id: 'light', label: 'فاتح' },
  { id: 'system', label: 'تلقائي' }
];

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'both', label: 'الصلوات والصيام' },
  { id: 'prayers', label: 'الصلوات فقط' },
  { id: 'fasts', label: 'الصيام فقط' }
];

function shouldShowBackupNudge(settings: AppSettings): boolean {
  if (settings.eventsSinceBackup >= 50) return true;
  if (!settings.lastBackupAt) return settings.eventsSinceBackup >= 20;
  const ageDays = (Date.now() - new Date(settings.lastBackupAt).getTime()) / 86_400_000;
  return ageDays >= 30 && settings.eventsSinceBackup > 0;
}

export function SettingsView({
  settings,
  onUpdateSettings,
  onTestReminder,
  onExportBackup,
  onImportFileSelected
}: SettingsViewProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const showNudge = shouldShowBackupNudge(settings);

  const toggleWeekday = (id: number) => {
    const exists = settings.reminderFastWeekdays.includes(id);
    const next = exists
      ? settings.reminderFastWeekdays.filter((d) => d !== id)
      : [...settings.reminderFastWeekdays, id].sort((a, b) => a - b);
    onUpdateSettings({ reminderFastWeekdays: next });
  };

  return (
    <main class="screen-body" style={{ gap: '24px' }}>
      <h1 class="page-title">الإعدادات</h1>

      {/* Appearance & Scope */}
      <section class="settings-group">
        <h2 class="settings-heading">المظهر</h2>

        <div class="seg seg-3" role="radiogroup" aria-label="المظهر">
          {THEME_OPTIONS.map((t) => (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={settings.theme === t.id}
              class={`seg-item ${settings.theme === t.id ? 'active' : ''}`}
              style={{ height: '38px', fontSize: '13px' }}
              onClick={() => onUpdateSettings({ theme: t.id })}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div class="settings-row" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '10px' }}>
          <span style={{ fontSize: '14.5px', fontWeight: 500 }}>نطاق المتابعة</span>
          <select
            class="time-input"
            value={settings.focusMode}
            onChange={(e) =>
              onUpdateSettings({ focusMode: (e.currentTarget as HTMLSelectElement).value as FocusMode })
            }
            aria-label="نطاق المتابعة"
          >
            {FOCUS_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {settings.focusMode !== 'fasts' && (
          <div class="settings-row">
            <span style={{ fontSize: '14.5px', fontWeight: 500 }}>صلاة الوتر</span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.includeWitr}
              aria-label="إدراج صلاة الوتر"
              class={`switch ${settings.includeWitr ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ includeWitr: !settings.includeWitr })}
            />
          </div>
        )}
      </section>

      <div class="divider" />

      {/* Reminders */}
      <section class="settings-group">
        <h2 class="settings-heading">التذكيرات</h2>

        {settings.focusMode !== 'fasts' && (
          <div class="settings-row">
            <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
              <span style={{ fontSize: '14.5px', fontWeight: 500 }}>تذكير بالصلوات الفائتة</span>
              <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                يعمل فقط عند وجود صلوات فائتة متبقية
              </span>
              {settings.reminderDailyEnabled && (
                <input
                  type="time"
                  class="time-input"
                  style={{ height: '32px', width: '112px', marginTop: '4px' }}
                  value={settings.reminderDailyTime}
                  onInput={(e) =>
                    onUpdateSettings({ reminderDailyTime: (e.currentTarget as HTMLInputElement).value })
                  }
                  aria-label="وقت تذكير الصلوات الفائتة"
                />
              )}
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.reminderDailyEnabled}
              aria-label="تذكير بالصلوات الفائتة"
              class={`switch ${settings.reminderDailyEnabled ? 'on' : ''}`}
              onClick={() => onUpdateSettings({ reminderDailyEnabled: !settings.reminderDailyEnabled })}
            />
          </div>
        )}

        {settings.focusMode !== 'prayers' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div class="settings-row">
              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                <span style={{ fontSize: '14.5px', fontWeight: 500 }}>تذكير ليلة الصيام</span>
                <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                  الأحد قبل الإثنين، الأربعاء قبل الخميس
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={settings.reminderFastEnabled}
                aria-label="تذكير ليلة الصيام"
                class={`switch ${settings.reminderFastEnabled ? 'on' : ''}`}
                onClick={() => onUpdateSettings({ reminderFastEnabled: !settings.reminderFastEnabled })}
              />
            </div>

            {settings.reminderFastEnabled && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div class="weekday-row">
                  {WEEKDAYS.map((day) => {
                    const active = settings.reminderFastWeekdays.includes(day.id);
                    return (
                      <button
                        key={day.id}
                        type="button"
                        class={`day-chip ${active ? 'active' : ''}`}
                        onClick={() => toggleWeekday(day.id)}
                      >
                        {day.label}
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '12px', color: 'var(--muted)' }}>الوقت:</span>
                  <input
                    type="time"
                    class="time-input"
                    style={{ height: '32px', width: '112px' }}
                    value={settings.reminderFastTime}
                    onInput={(e) =>
                      onUpdateSettings({ reminderFastTime: (e.currentTarget as HTMLInputElement).value })
                    }
                    aria-label="وقت تذكير الصيام"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div class="settings-row" style={{ paddingTop: '2px' }}>
          <span style={{ fontSize: '12.5px', color: 'var(--muted)' }}>إشعارات هادئة بدون أرقام</span>
          <button
            type="button"
            style={{
              height: '36px',
              paddingInline: '16px',
              borderRadius: '999px',
              background: 'var(--primary-soft)',
              color: 'var(--primary-soft-fg)',
              fontSize: '12.5px',
              fontWeight: 600
            }}
            onClick={onTestReminder}
          >
            تجربة
          </button>
        </div>
      </section>

      <div class="divider" />

      {/* Backup */}
      <section class="settings-group">
        <h2 class="settings-heading">حفظ البيانات</h2>

        {showNudge && (
          <div class="inline-banner" style={{ padding: '12px 14px', fontSize: '12.5px' }}>
            احفظي نسخة احتياطية للاطمئنان على تقدّمكِ.
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
          <button
            type="button"
            style={{
              height: '46px',
              borderRadius: '14px',
              background: 'var(--primary-soft)',
              color: 'var(--primary-soft-fg)',
              fontSize: '13.5px',
              fontWeight: 600
            }}
            onClick={onExportBackup}
          >
            حفظ نسخة
          </button>
          <button
            type="button"
            style={{
              height: '46px',
              borderRadius: '14px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              fontSize: '13.5px',
              fontWeight: 500
            }}
            onClick={() => fileRef.current?.click()}
          >
            استعادة نسخة
          </button>
        </div>

        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={(e) => {
            const input = e.currentTarget as HTMLInputElement;
            const file = input.files?.[0];
            if (file) onImportFileSelected(file);
            input.value = '';
          }}
        />

        <p style={{ fontSize: '12px', color: 'var(--muted)', textAlign: 'center', lineHeight: 1.6 }}>
          بياناتكِ محفوظة على جهازكِ فقط
          <br />
          تطبيق للتنظيم والمتابعة فقط دون إصدار فتاوى
        </p>
      </section>
    </main>
  );
}
