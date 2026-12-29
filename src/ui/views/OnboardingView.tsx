import { useState } from 'preact/hooks';
import { ArrowRight, Check, Minus, Plus } from 'lucide-preact';
import { getActivePrayers } from '../../domain/ledger';
import { PRAYER_LABELS, type FocusMode, type PrayerKey } from '../../domain/types';
import { BrandEmblem } from '../components/BrandEmblem';

interface OnboardingViewProps {
  step: 1 | 2;
  focusMode: FocusMode;
  includeWitr: boolean;
  onStepChange: (step: 1 | 2) => void;
  onFocusModeChange: (mode: FocusMode) => void;
  onComplete: (payload: {
    focusMode: FocusMode;
    prayerCounts: Partial<Record<PrayerKey, number>>;
    fastingDays: number;
  }) => void;
}

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'both', label: 'الصلوات والصيام معًا' },
  { id: 'prayers', label: 'الصلوات فقط' },
  { id: 'fasts', label: 'الصيام فقط' }
];

function formatPrayerTotalArabic(count: number): string {
  if (count === 0) return 'لا توجد صلوات محددة';
  if (count === 1) return 'صلاة واحدة';
  if (count === 2) return 'صلاتان';
  if (count >= 3 && count <= 10) return `${count} صلوات`;
  return `${count} صلاة`;
}

export function OnboardingView({
  step,
  focusMode,
  includeWitr,
  onStepChange,
  onFocusModeChange,
  onComplete
}: OnboardingViewProps) {
  const activePrayers = getActivePrayers(includeWitr);
  const [prayerCounts, setPrayerCounts] = useState<Partial<Record<PrayerKey, number>>>({});
  const [ramadanDays, setRamadanDays] = useState(0);
  const [showCustomRamadan, setShowCustomRamadan] = useState(false);

  const totalPrayers = activePrayers.reduce((sum, key) => sum + (prayerCounts[key] ?? 0), 0);

  const adjustPrayer = (key: PrayerKey, delta: number) => {
    setPrayerCounts((prev) => {
      const nextVal = Math.max(0, Math.min(999, (prev[key] ?? 0) + delta));
      return { ...prev, [key]: nextVal };
    });
  };

  if (step === 1) {
    return (
      <main class="screen-body screen-body--no-nav" style={{ gap: '24px' }}>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            textAlign: 'center',
            paddingTop: '40px',
            paddingBottom: '12px',
            gap: '8px'
          }}
        >
          <BrandEmblem size={58} />
          <h1 style={{ fontSize: '28px', fontWeight: 700, color: 'var(--primary)', letterSpacing: '-0.02em' }}>
            إتمام
          </h1>
          <p class="page-subtitle" style={{ maxWidth: '280px' }}>
            رفيقتكِ الهادئة لقضاء الصلوات والصيام
          </p>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <h2 style={{ fontSize: '15px', fontWeight: 700 }}>ما الذي تودّين متابعته؟</h2>
          {FOCUS_OPTIONS.map((opt) => {
            const active = focusMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                class={`choice-card ${active ? 'active' : ''}`}
                onClick={() => onFocusModeChange(opt.id)}
              >
                <span>{opt.label}</span>
                {active && (
                  <span style={{ color: 'var(--primary)', display: 'flex' }}>
                    <Check size={18} strokeWidth={2.5} />
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 'auto', paddingTop: '12px' }}>
          <button type="button" class="cta-primary" onClick={() => onStepChange(2)}>
            التالي
          </button>
        </div>
      </main>
    );
  }

  return (
    <main class="screen-body screen-body--no-nav" style={{ gap: '18px' }}>
      <div class="top-bar">
        <button type="button" class="icon-btn" style={{ color: 'var(--text)' }} onClick={() => onStepChange(1)} aria-label="رجوع">
          <ArrowRight size={19} strokeWidth={2} />
        </button>
        <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--muted)' }}>الخطوة 2 من 2</span>
        <button
          type="button"
          style={{ fontSize: '13px', fontWeight: 600, color: 'var(--muted)', minHeight: '44px', paddingInline: '6px' }}
          onClick={() => onComplete({ focusMode, prayerCounts: {}, fastingDays: 0 })}
        >
          تخطّي
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
        <h1 class="page-title">ابدئي بأرقامكِ</h1>
        <p class="page-subtitle">حدّدي فقط ما عليكِ قضاؤه — ويمكنكِ تعديله في أي وقت</p>
      </div>

      {focusMode !== 'fasts' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <h2 style={{ fontSize: '15.5px', fontWeight: 700 }}>الصلوات الفائتة</h2>
            <p style={{ fontSize: '12px', color: 'var(--muted)' }}>
              اختاري الصلوات التي ستصلّينها فقط (أيام العذر لا تُقضى صلواتها)
            </p>
          </div>

          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: '18px',
              paddingInline: '14px',
              background: 'var(--surface)'
            }}
          >
            {activePrayers.map((key, idx) => {
              const count = prayerCounts[key] ?? 0;
              const isLast = idx === activePrayers.length - 1;
              return (
                <div
                  key={key}
                  class="settings-row"
                  style={{
                    minHeight: '50px',
                    paddingBlock: '7px',
                    borderBottom: isLast ? 'none' : '1px solid var(--border)'
                  }}
                >
                  <span style={{ fontSize: '14.5px', fontWeight: count > 0 ? 700 : 500, color: count > 0 ? 'var(--text)' : 'var(--muted)' }}>
                    {PRAYER_LABELS[key]}
                  </span>
                  <div class="stepper">
                    <button
                      type="button"
                      class="step-btn"
                      disabled={count === 0}
                      style={{ opacity: count === 0 ? 0.45 : 1 }}
                      onClick={() => adjustPrayer(key, -1)}
                      aria-label={`إنقاص ${PRAYER_LABELS[key]}`}
                    >
                      <Minus size={14} strokeWidth={2.2} />
                    </button>
                    <span
                      class="tabular"
                      style={{
                        minWidth: '28px',
                        textAlign: 'center',
                        fontSize: '14.5px',
                        fontWeight: 700,
                        color: count > 0 ? 'var(--primary)' : 'var(--muted)'
                      }}
                    >
                      {count}
                    </span>
                    <button
                      type="button"
                      class="step-btn"
                      onClick={() => adjustPrayer(key, 1)}
                      aria-label={`زيادة ${PRAYER_LABELS[key]}`}
                    >
                      <Plus size={14} strokeWidth={2.2} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div
            style={{
              background: 'var(--tint)',
              borderRadius: '14px',
              padding: '10px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span style={{ fontSize: '12.5px', color: 'var(--muted)' }}>إجمالي الصلوات</span>
            <strong class="tabular" style={{ fontSize: '14.5px', color: 'var(--primary)' }}>
              {formatPrayerTotalArabic(totalPrayers)}
            </strong>
          </div>
        </section>
      )}

      {focusMode === 'both' && <div class="divider" />}

      {focusMode !== 'prayers' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <h2 style={{ fontSize: '15.5px', fontWeight: 700 }}>أيام الصيام الفائتة</h2>
            <p style={{ fontSize: '12px', color: 'var(--muted)' }}>حدّدي أيام الصيام التي ستقضينها فقط</p>
          </div>

          <div class="ramadan-grid">
            {[0, 5, 6, 7, 8].map((n) => (
              <button
                key={n}
                type="button"
                class={`ramadan-chip tabular ${!showCustomRamadan && ramadanDays === n ? 'active' : ''}`}
                onClick={() => {
                  setShowCustomRamadan(false);
                  setRamadanDays(n);
                }}
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              class={`ramadan-chip ${showCustomRamadan ? 'active' : ''}`}
              onClick={() => setShowCustomRamadan((v) => !v)}
              aria-label="رقم آخر لأيام الصيام"
            >
              <Plus size={17} strokeWidth={2.2} />
            </button>
          </div>

          {showCustomRamadan && (
            <div class="settings-row">
              <span style={{ fontSize: '13.5px', color: 'var(--muted)' }}>عدد أيام الصيام</span>
              <div class="stepper">
                <button
                  type="button"
                  class="step-btn"
                  onClick={() => setRamadanDays((v) => Math.max(0, v - 1))}
                  aria-label="إنقاص يوم"
                >
                  <Minus size={15} strokeWidth={2.2} />
                </button>
                <span class="tabular" style={{ minWidth: '30px', textAlign: 'center', fontWeight: 700 }}>
                  {ramadanDays}
                </span>
                <button
                  type="button"
                  class="step-btn"
                  onClick={() => setRamadanDays((v) => Math.min(365, v + 1))}
                  aria-label="زيادة يوم"
                >
                  <Plus size={15} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      <div style={{ marginTop: 'auto', paddingTop: '8px' }}>
        <button
          type="button"
          class="cta-primary"
          onClick={() => onComplete({ focusMode, prayerCounts, fastingDays: ramadanDays })}
        >
          ابدئي الآن
        </button>
      </div>
    </main>
  );
}
