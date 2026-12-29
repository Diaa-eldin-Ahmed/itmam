import { useState } from 'preact/hooks';
import { Minus, Plus } from 'lucide-preact';
import type { FocusMode } from '../../domain/types';
import { BottomSheet } from './BottomSheet';

interface BalanceSheetProps {
  focusMode: FocusMode;
  currentPrayerDays: number;
  currentFastingDays: number;
  onClose: () => void;
  onSave: (prayerDays: number, fastingDays: number) => void;
}

export function BalanceSheet({
  focusMode,
  currentPrayerDays,
  currentFastingDays,
  onClose,
  onSave
}: BalanceSheetProps) {
  const [prayerDays, setPrayerDays] = useState(currentPrayerDays);
  const [fastingDays, setFastingDays] = useState(currentFastingDays);

  return (
    <BottomSheet title="تعديل الرصيد" onClose={onClose}>
      {focusMode !== 'fasts' && (
        <div
          class="settings-row"
          style={{
            borderBottom: focusMode === 'both' ? '1px solid var(--border)' : 'none',
            paddingBottom: focusMode === 'both' ? '16px' : '0'
          }}
        >
          <div>
            <div style={{ fontSize: '15px', fontWeight: 600 }}>أيام الصلاة المتبقية</div>
            <div style={{ fontSize: '12px', color: 'var(--muted)' }}>يمكنكِ الزيادة أو التعديل في أي وقت</div>
          </div>
          <div class="stepper">
            <button
              type="button"
              class="step-btn"
              onClick={() => setPrayerDays((v) => Math.max(0, v - 1))}
              aria-label="إنقاص يوم صلاة"
            >
              <Minus size={15} strokeWidth={2.2} />
            </button>
            <input
              type="number"
              min={0}
              max={9999}
              class="time-input tabular"
              style={{ width: '68px', textAlign: 'center', fontWeight: 700 }}
              value={prayerDays}
              onInput={(e) => {
                const n = Number((e.currentTarget as HTMLInputElement).value);
                if (!Number.isNaN(n) && n >= 0) setPrayerDays(Math.min(9999, Math.round(n)));
              }}
              aria-label="أيام الصلاة المتبقية"
            />
            <button
              type="button"
              class="step-btn"
              onClick={() => setPrayerDays((v) => Math.min(9999, v + 1))}
              aria-label="زيادة يوم صلاة"
            >
              <Plus size={15} strokeWidth={2.2} />
            </button>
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

      <button type="button" class="cta-primary" onClick={() => onSave(prayerDays, fastingDays)}>
        حفظ التعديل
      </button>
    </BottomSheet>
  );
}
