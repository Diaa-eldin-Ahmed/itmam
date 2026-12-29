import { useState } from 'preact/hooks';
import { Minus, Plus } from 'lucide-preact';
import { getActivePrayers } from '../../domain/ledger';
import { PRAYER_LABELS, type FocusMode, type PrayerKey } from '../../domain/types';
import { BottomSheet } from './BottomSheet';

interface BalanceSheetProps {
  focusMode: FocusMode;
  includeWitr: boolean;
  currentPrayerCounts: Record<PrayerKey, number>;
  currentFastingDays: number;
  onClose: () => void;
  onSave: (prayerCounts: Partial<Record<PrayerKey, number>>, fastingDays: number) => void;
}

export function BalanceSheet({
  focusMode,
  includeWitr,
  currentPrayerCounts,
  currentFastingDays,
  onClose,
  onSave
}: BalanceSheetProps) {
  const activePrayers = getActivePrayers(includeWitr);
  const [prayerCounts, setPrayerCounts] = useState<Record<PrayerKey, number>>({ ...currentPrayerCounts });
  const [fastingDays, setFastingDays] = useState(currentFastingDays);

  const adjustPrayer = (key: PrayerKey, delta: number) => {
    setPrayerCounts((prev) => ({
      ...prev,
      [key]: Math.max(0, Math.min(999, (prev[key] ?? 0) + delta))
    }));
  };

  return (
    <BottomSheet title="تعديل الرصيد" onClose={onClose}>
      {focusMode !== 'fasts' && (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
            borderBottom: focusMode === 'both' ? '1px solid var(--border)' : 'none',
            paddingBottom: focusMode === 'both' ? '14px' : '0'
          }}
        >
          <div>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>الصلوات المتبقية</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>عدّلي عدد كل صلاة عليكِ قضاؤها</div>
          </div>
          <div
            style={{
              border: '1px solid var(--border)',
              borderRadius: '16px',
              paddingInline: '12px',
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
                    minHeight: '48px',
                    paddingBlock: '6px',
                    borderBottom: isLast ? 'none' : '1px solid var(--border)'
                  }}
                >
                  <span style={{ fontSize: '14px', fontWeight: count > 0 ? 700 : 500 }}>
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
        </div>
      )}

      {focusMode !== 'prayers' && (
        <div class="settings-row">
          <div>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>أيام الصيام المتبقية</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>رمضان أو أي أيام فائتة</div>
          </div>
          <div class="stepper">
            <button
              type="button"
              class="step-btn"
              onClick={() => setFastingDays((v) => Math.max(0, v - 1))}
              aria-label="إنقاص يوم صيام"
            >
              <Minus size={15} strokeWidth={2.2} />
            </button>
            <input
              type="number"
              min={0}
              max={999}
              class="time-input tabular"
              style={{ width: '68px', textAlign: 'center', fontWeight: 700 }}
              value={fastingDays}
              onInput={(e) => {
                const n = Number((e.currentTarget as HTMLInputElement).value);
                if (!Number.isNaN(n) && n >= 0) setFastingDays(Math.min(999, Math.round(n)));
              }}
              aria-label="أيام الصيام المتبقية"
            />
            <button
              type="button"
              class="step-btn"
              onClick={() => setFastingDays((v) => Math.min(999, v + 1))}
              aria-label="زيادة يوم صيام"
            >
              <Plus size={15} strokeWidth={2.2} />
            </button>
          </div>
        </div>
      )}

      <button type="button" class="cta-primary" onClick={() => onSave(prayerCounts, fastingDays)}>
        حفظ التعديل
      </button>
    </BottomSheet>
  );
}
