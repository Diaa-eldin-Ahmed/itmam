import { useState } from 'preact/hooks';
import { ArrowRight, Check, Minus, Plus } from 'lucide-preact';
import { estimatePrayerDays } from '../../domain/ledger';
import type { FocusMode } from '../../domain/types';
import { BrandEmblem } from '../components/BrandEmblem';

interface OnboardingViewProps {
  step: 1 | 2;
  focusMode: FocusMode;
  onStepChange: (step: 1 | 2) => void;
  onFocusModeChange: (mode: FocusMode) => void;
  onComplete: (payload: { focusMode: FocusMode; prayerDays: number; fastingDays: number }) => void;
}

const DURATION_PRESETS = [
  { id: 'week', label: 'أسبوع', months: 0.23, raw: 7 },
  { id: 'month', label: 'شهر', months: 1, raw: 30 },
  { id: 'two', label: 'شهرين', months: 2, raw: 60 },
  { id: 'year', label: 'سنة', months: 12, raw: 365 },
  { id: 'custom', label: 'رقم آخر', months: 0, raw: 45 }
] as const;

type DurationId = (typeof DURATION_PRESETS)[number]['id'];

const FOCUS_OPTIONS: { id: FocusMode; label: string }[] = [
  { id: 'both', label: 'الصلوات والصيام معًا' },
  { id: 'prayers', label: 'الصلوات فقط' },
  { id: 'fasts', label: 'الصيام فقط' }
];

export function OnboardingView({
  step,
  focusMode,
  onStepChange,
  onFocusModeChange,
  onComplete
}: OnboardingViewProps) {
  const [durId, setDurId] = useState<DurationId>('two');
  const [customDays, setCustomDays] = useState(45);
  const [deductExcuse, setDeductExcuse] = useState(true);
  const [ramadanDays, setRamadanDays] = useState(7);
  const [showCustomRamadan, setShowCustomRamadan] = useState(false);

  const selectedPreset = DURATION_PRESETS.find((d) => d.id === durId) ?? DURATION_PRESETS[2];
  const prayerDays =
    durId === 'custom'
      ? Math.max(0, customDays)
      : estimatePrayerDays(selectedPreset.months, selectedPreset.raw, deductExcuse, 6);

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
    <main class="screen-body screen-body--no-nav" style={{ gap: '22px' }}>
      <div class="top-bar">
        <button type="button" class="icon-btn" style={{ color: 'var(--text)' }} onClick={() => onStepChange(1)} aria-label="رجوع">
          <ArrowRight size={19} strokeWidth={2} />
        </button>
        <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--muted)' }}>الخطوة 2 من 2</span>
        <button
          type="button"
          style={{ fontSize: '13px', fontWeight: 600, color: 'var(--muted)', minHeight: '44px', paddingInline: '6px' }}
          onClick={() => onComplete({ focusMode, prayerDays: 0, fastingDays: 0 })}
        >
          تخطّي
        </button>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <h1 class="page-title">ابدئي بأرقامكِ</h1>
        <p class="page-subtitle">اختيار سريع ويمكنكِ تعديله في أي وقت</p>
      </div>

      {focusMode !== 'fasts' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '15.5px', fontWeight: 700 }}>الصلوات الفائتة</h2>

          <div class="dur-row">
            {DURATION_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                class={`dur-pill ${p.id === 'custom' ? 'wide' : ''} ${durId === p.id ? 'active' : ''}`}
                onClick={() => setDurId(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>

          {durId === 'custom' ? (
            <div class="settings-row" style={{ paddingBlock: '4px' }}>
              <span style={{ fontSize: '14px', fontWeight: 500 }}>عدد الأيام</span>
              <div class="stepper">
                <button
                  type="button"
                  class="step-btn"
                  onClick={() => setCustomDays((v) => Math.max(0, v - 5))}
                  aria-label="إنقاص 5 أيام"
                >
                  <Minus size={15} strokeWidth={2.2} />
                </button>
                <input
                  type="number"
                  min={0}
                  max={9999}
                  value={customDays}
                  class="time-input tabular"
                  style={{ width: '68px', textAlign: 'center', fontWeight: 700 }}
                  onInput={(e) => {
                    const val = Number((e.currentTarget as HTMLInputElement).value);
                    if (!Number.isNaN(val) && val >= 0) setCustomDays(Math.min(9999, Math.round(val)));
                  }}
                  aria-label="عدد أيام الصلاة"
                />
                <button
                  type="button"
                  class="step-btn"
                  onClick={() => setCustomDays((v) => Math.min(9999, v + 5))}
                  aria-label="زيادة 5 أيام"
                >
                  <Plus size={15} strokeWidth={2.2} />
                </button>
              </div>
            </div>
          ) : (
            <div class="settings-row" style={{ paddingBlock: '2px' }}>
              <div>
                <div style={{ fontSize: '13.5px', fontWeight: 600 }}>خصم أيام العذر الشهري</div>
                <div style={{ fontSize: '12px', color: 'var(--muted)' }}>6 أيام في كل شهر</div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={deductExcuse}
                aria-label="خصم أيام العذر الشهري"
                class={`switch ${deductExcuse ? 'on' : ''}`}
                onClick={() => setDeductExcuse((v) => !v)}
              />
            </div>
          )}

          <div
            style={{
              background: 'var(--tint)',
              borderRadius: '16px',
              padding: '13px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between'
            }}
          >
            <span style={{ fontSize: '13px', color: 'var(--muted)' }}>الرصيد المبدئي</span>
            <strong class="tabular" style={{ fontSize: '16px', color: 'var(--primary)' }}>
              {prayerDays} يوم صلاة
            </strong>
          </div>
        </section>
      )}

      {focusMode === 'both' && <div class="divider" />}

      {focusMode !== 'prayers' && (
        <section style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <h2 style={{ fontSize: '15.5px', fontWeight: 700 }}>أيام صيام رمضان</h2>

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

          {showCustomRamadan ? (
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
          ) : (
            <span style={{ fontSize: '12.5px', color: 'var(--muted)' }}>أيام متبقية من رمضان الأخير</span>
          )}
        </section>
      )}

      <div style={{ marginTop: 'auto', paddingTop: '10px' }}>
        <button
          type="button"
          class="cta-primary"
          onClick={() => onComplete({ focusMode, prayerDays, fastingDays: ramadanDays })}
        >
          ابدئي الآن
        </button>
      </div>
    </main>
  );
}
