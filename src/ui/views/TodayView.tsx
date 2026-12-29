import { Bell, Check, Moon, Plus, Sun } from 'lucide-preact';
import { weeksUntilNextRamadan } from '../../domain/hijri';
import { getExcuseProgress, type FastingSummary, type PrayerSummary } from '../../domain/ledger';
import { PRAYER_LABELS, type ActiveExcusePeriod, type FocusMode, type PrayerKey } from '../../domain/types';
import { BrandEmblem } from '../components/BrandEmblem';

interface TodayViewProps {
  isDark: boolean;
  focusMode: FocusMode;
  homeMode: 'prayers' | 'fasts';
  todayKey: string;
  prayerSummary: PrayerSummary;
  fastingSummary: FastingSummary;
  activeExcuse: ActiveExcusePeriod | null;
  showNotifBanner: boolean;
  onToggleTheme: () => void;
  onHomeModeChange: (mode: 'prayers' | 'fasts') => void;
  onLogPrayer: (key: PrayerKey) => void;
  onLogFullDay: () => void;
  onLogFastDay: () => void;
  onOpenExcuseSheet: () => void;
  onOpenBalanceSheet: () => void;
  onAdjustExcuseDays: (delta: number) => void;
  onFinishExcuse: () => void;
  onEnableNotifications: () => void;
  onDismissNotifBanner: () => void;
}

const ARC_FULL = 392;
const ARC_CIRCUMFERENCE = 503;

function formatWeeksArabic(weeks: number): string {
  if (weeks === 1) return 'أسبوع';
  if (weeks === 2) return 'أسبوعين';
  if (weeks >= 3 && weeks <= 10) return `${weeks} أسابيع`;
  return `${weeks} أسبوعًا`;
}

function formatPrayersArabic(count: number): string {
  if (count === 0) return 'لا توجد صلوات فائتة';
  if (count === 1) return 'صلاة فائتة واحدة';
  if (count === 2) return 'صلاتين فائتتين';
  if (count >= 3 && count <= 10) return `${count} صلوات فائتة`;
  return `${count} صلاة فائتة`;
}

export function TodayView({
  isDark,
  focusMode,
  homeMode,
  todayKey,
  prayerSummary,
  fastingSummary,
  activeExcuse,
  showNotifBanner,
  onToggleTheme,
  onHomeModeChange,
  onLogPrayer,
  onLogFullDay,
  onLogFastDay,
  onOpenExcuseSheet,
  onOpenBalanceSheet,
  onAdjustExcuseDays,
  onFinishExcuse,
  onEnableNotifications,
  onDismissNotifBanner
}: TodayViewProps) {
  const effectiveMode = focusMode === 'both' ? homeMode : focusMode;
  const activeKeys = prayerSummary.activeKeys;
  const owedPrayersList = activeKeys.filter((key) => prayerSummary.remainingByPrayer[key] > 0);
  const remTotal = prayerSummary.totalRemainingPrayers;
  const owedTotal = prayerSummary.totalOwedPrayers;
  const doneTotal = prayerSummary.totalCompletedPrayers;

  const arcRatio = owedTotal > 0 ? Math.min(1, doneTotal / owedTotal) : 0;
  const arcFill = Math.round(arcRatio * ARC_FULL);

  const fastPct =
    fastingSummary.owedDays > 0
      ? Math.min(100, Math.round((fastingSummary.completedDays / fastingSummary.owedDays) * 100))
      : fastingSummary.remainingDays === 0
        ? 100
        : 0;
  const ramadanInfo = weeksUntilNextRamadan();

  const excuseProg = activeExcuse ? getExcuseProgress(activeExcuse, todayKey) : null;

  return (
    <main class="screen-body" style={{ gap: '20px' }}>
      <header class="top-bar">
        <div class="brand-group">
          <BrandEmblem size={32} />
          <span class="brand-name">إتمام</span>
        </div>
        <button
          type="button"
          class="icon-btn"
          style={{ color: isDark ? 'var(--gold)' : 'var(--primary)' }}
          onClick={onToggleTheme}
          aria-label={isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن'}
        >
          {isDark ? <Sun size={19} strokeWidth={1.8} /> : <Moon size={19} strokeWidth={1.8} />}
        </button>
      </header>

      {showNotifBanner && (
        <div class="inline-banner" style={{ gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
              <span style={{ color: 'var(--primary)', display: 'flex' }}>
                <Bell size={18} strokeWidth={1.8} />
              </span>
              <span style={{ fontSize: '13px', fontWeight: 600 }}>تفعيل التذكيرات الهادئة؟</span>
            </div>
            <button
              type="button"
              style={{ fontSize: '12px', color: 'var(--muted)', paddingInline: '6px', minHeight: '36px' }}
              onClick={onDismissNotifBanner}
            >
              لاحقًا
            </button>
          </div>
          <button
            type="button"
            class="excuse-btn excuse-btn--done"
            style={{ width: '100%' }}
            onClick={onEnableNotifications}
          >
            تفعيل بدون إظهار أي أرقام
          </button>
        </div>
      )}

      {focusMode === 'both' && (
        <div class="seg" role="tablist" aria-label="اختر نوع القضاء">
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'prayers'}
            class={`seg-item ${effectiveMode === 'prayers' ? 'active' : ''}`}
            onClick={() => onHomeModeChange('prayers')}
          >
            الصلوات
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={effectiveMode === 'fasts'}
            class={`seg-item ${effectiveMode === 'fasts' ? 'active' : ''}`}
            onClick={() => onHomeModeChange('fasts')}
          >
            الصيام
          </button>
        </div>
      )}

      {activeExcuse && excuseProg && (
        <section class="inline-banner" aria-label="فترة أيام العذر النشطة">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
            <span class="tabular" style={{ fontSize: '13.5px', fontWeight: 700 }}>
              أيام العذر • اليوم {excuseProg.currentDay} من {activeExcuse.totalDays}
            </span>
            <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--primary)' }}>
              {activeExcuse.isRamadan ? 'رمضان' : 'أيام عادية'}
            </span>
          </div>
          <div class="excuse-actions">
            <button type="button" class="excuse-btn" onClick={() => onAdjustExcuseDays(-1)}>
              − يوم
            </button>
            <button type="button" class="excuse-btn" onClick={() => onAdjustExcuseDays(1)}>
              + يوم
            </button>
            <button type="button" class="excuse-btn excuse-btn--done" onClick={onFinishExcuse}>
              <span>انتهت</span>
              <Check size={14} strokeWidth={2.5} />
            </button>
          </div>
        </section>
      )}

      {effectiveMode === 'prayers' ? (
        <>
          <section class="hero-surface" aria-label="ملخص الصلوات الفائتة">
            <div class="arc-wrap">
              <svg width="186" height="186" viewBox="0 0 196 196" aria-hidden="true">
                <defs>
                  <linearGradient id="itmamArcGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stop-color="var(--arc-start)" />
                    <stop offset="100%" stop-color="var(--arc-end)" />
                  </linearGradient>
                </defs>
                <circle
                  cx="98"
                  cy="98"
                  r="80"
                  fill="none"
                  stroke="var(--track)"
                  stroke-width="11"
                  stroke-linecap="round"
                  stroke-dasharray={`${ARC_FULL} ${ARC_CIRCUMFERENCE}`}
                  transform="rotate(128 98 98)"
                />
                <circle
                  class="arc-progress"
                  cx="98"
                  cy="98"
                  r="80"
                  fill="none"
                  stroke="url(#itmamArcGrad)"
                  stroke-width="11"
                  stroke-linecap="round"
                  stroke-dasharray={`${arcFill} ${ARC_CIRCUMFERENCE}`}
                  transform="rotate(128 98 98)"
                />
              </svg>
              <div class="arc-center">
                <span class="arc-num tabular">{remTotal}</span>
                <span class="arc-label">
                  {remTotal === 0 ? 'فائتة متبقية' : 'صلاة فائتة متبقية'}
                </span>
              </div>
            </div>

            <p class="hero-summary">
              {remTotal === 0 && owedTotal > 0 ? (
                <span>أتممتِ الصلوات الفائتة بحمد الله</span>
              ) : remTotal === 0 ? (
                <span>لا توجد صلوات فائتة مسجّلة</span>
              ) : (
                <>
                  أتممتِ <strong class="tabular">{doneTotal}</strong> من{' '}
                  <strong class="tabular">{formatPrayersArabic(owedTotal)}</strong>
                </>
              )}
            </p>
          </section>

          <section class="prayer-stack" aria-label="الصلوات الفائتة المطلوب قضاؤها">
            {owedPrayersList.length > 0 ? (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: owedPrayersList.length === 1 ? '1fr' : 'repeat(2, 1fr)',
                    gap: '10px'
                  }}
                >
                  {owedPrayersList.map((key) => {
                    const rem = prayerSummary.remainingByPrayer[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        class="prayer-pill"
                        style={{ minHeight: '52px', justifyContent: 'space-between', paddingInline: '16px' }}
                        onClick={() => onLogPrayer(key)}
                      >
                        <span style={{ fontWeight: 700 }}>{PRAYER_LABELS[key]}</span>
                        <span class="prayer-plus tabular" style={{ fontSize: '12.5px' }}>
                          {rem === 1 ? 'أتممتُها ✓' : `متبقي ${rem}`}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {activeKeys.every((k) => prayerSummary.remainingByPrayer[k] > 0) && (
                  <button type="button" class="cta-soft" onClick={onLogFullDay}>
                    <span dir="ltr" class="tabular">
                      +1
                    </span>
                    <span>إتمام صلاة واحدة من كل نوع ({activeKeys.length})</span>
                  </button>
                )}
              </>
            ) : (
              <div
                style={{
                  textAlign: 'center',
                  paddingBlock: '12px',
                  fontSize: '13.5px',
                  color: 'var(--muted)',
                  lineHeight: 1.6
                }}
              >
                عندما تأتيكِ أيام العذر قبل أن تصلّي صلاةً دخل وقتها،
                <br />
                سجّليها لتصلكِ تذكيرات هادئة بقضائها فقط.
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
                paddingTop: '6px',
                flexWrap: 'wrap'
              }}
            >
              <button
                type="button"
                class="ghost-pill"
                style={{ color: 'var(--muted)' }}
                onClick={onOpenBalanceSheet}
              >
                <Plus size={15} strokeWidth={2.1} />
                <span>تعديل أو إضافة صلاة فائتة</span>
              </button>
              {!activeExcuse && (
                <button type="button" class="ghost-pill" onClick={onOpenExcuseSheet}>
                  <Plus size={15} strokeWidth={2.1} />
                  <span>تسجيل أيام العذر</span>
                </button>
              )}
            </div>
          </section>
        </>
      ) : (
        <>
          <section class="fast-focus" aria-label="ملخص قضاء الصيام">
            <div class="fast-big-num tabular">{fastingSummary.remainingDays}</div>
            <div class="fast-caption">
              {fastingSummary.remainingDays === 0
                ? 'أتممتِ أيام الصيام بحمد الله'
                : 'أيام متبقية من صيام رمضان'}
            </div>
            <div style={{ width: '100%', maxWidth: '300px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div class="progress-track">
                <div
                  class={`progress-fill ${fastingSummary.remainingDays === 0 && fastingSummary.owedDays > 0 ? 'complete' : ''}`}
                  style={{ width: `${fastPct}%` }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontSize: '12.5px',
                  color: 'var(--muted)'
                }}
              >
                <span class="tabular">
                  أتممتِ {fastingSummary.completedDays} من {fastingSummary.owedDays} أيام
                </span>
                <span>
                  {ramadanInfo.isRamadan
                    ? 'رمضان مبارك'
                    : ramadanInfo.weeks > 0
                      ? `رمضان بعد ${formatWeeksArabic(ramadanInfo.weeks)}`
                      : ''}
                </span>
              </div>
            </div>
          </section>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', paddingBottom: '6px' }}>
            <button type="button" class="cta-primary" onClick={onLogFastDay}>
              <span dir="ltr" class="tabular">
                +1
              </span>
              <span>صمتُ يومًا اليوم</span>
            </button>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '18px' }}>
              <button
                type="button"
                style={{ fontSize: '13px', fontWeight: 600, color: 'var(--muted)', minHeight: '44px' }}
                onClick={onOpenBalanceSheet}
              >
                تعديل عدد الأيام
              </button>
              {!activeExcuse && (
                <button
                  type="button"
                  style={{ fontSize: '13px', fontWeight: 600, color: 'var(--primary)', minHeight: '44px' }}
                  onClick={onOpenExcuseSheet}
                >
                  + أيام العذر
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </main>
  );
}
