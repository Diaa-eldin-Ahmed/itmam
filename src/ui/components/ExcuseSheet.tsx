import { useState } from 'preact/hooks';
import { Check, Minus, Plus } from 'lucide-preact';
import { getHijriInfo } from '../../domain/hijri';
import { PRAYER_LABELS, type PrayerKey } from '../../domain/types';
import { BottomSheet } from './BottomSheet';

interface ExcuseSheetProps {
  onClose: () => void;
  onSave: (payload: {
    totalDays: number;
    isRamadan: boolean;
    firstDayMissedPrayer: PrayerKey | null;
  }) => void;
}

const FIRST_DAY_OPTIONS: readonly (PrayerKey | null)[] = [
  null,
  'fajr',
  'dhuhr',
  'asr',
  'maghrib',
  'isha'
];

export function ExcuseSheet({ onClose, onSave }: ExcuseSheetProps) {
  const hijri = getHijriInfo();
  const [totalDays, setTotalDays] = useState(5);
  const [isRamadan, setIsRamadan] = useState(hijri.isRamadan);
  const [firstPrayer, setFirstPrayer] = useState<PrayerKey | null>(null);

  return (
    <BottomSheet title="تسجيل أيام العذر" onClose={onClose}>
      <div class="settings-row" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>المدة (تبدأ اليوم)</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>قابلة للتعديل في آخر يوم</div>
        </div>
        <div class="stepper">
          <button
            type="button"
            class="step-btn"
            onClick={() => setTotalDays((v) => Math.max(1, v - 1))}
            aria-label="تقليل يوم"
          >
            <Minus size={15} strokeWidth={2.2} />
          </button>
          <span
            dir="rtl"
            class="tabular"
            style={{ minWidth: '52px', textAlign: 'center', fontSize: '14.5px', fontWeight: 700 }}
          >
            {totalDays} {totalDays === 1 ? 'يوم' : totalDays === 2 ? 'يومان' : 'أيام'}
          </span>
          <button
            type="button"
            class="step-btn"
            onClick={() => setTotalDays((v) => Math.min(15, v + 1))}
            aria-label="زيادة يوم"
          >
            <Plus size={15} strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <div class="settings-row" style={{ borderBottom: '1px solid var(--border)', paddingBottom: '14px' }}>
        <div>
          <div style={{ fontSize: '15px', fontWeight: 600 }}>هل نحن في رمضان؟</div>
          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>
            {isRamadan
              ? `تُضاف ${totalDays} أيام لصيام القضاء عند الانتهاء`
              : 'أيام عادية — بدون إضافة صيام'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={isRamadan}
          aria-label="هل نحن في رمضان"
          class={`switch ${isRamadan ? 'on' : ''}`}
          onClick={() => setIsRamadan((v) => !v)}
        />
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        <span style={{ fontSize: '13.5px', fontWeight: 600 }}>
          أول صلاة لم تُصلَّ قبل البداية (اختياري)
        </span>
        <div class="prayer-pick-grid">
          {FIRST_DAY_OPTIONS.map((opt) => {
            const active = firstPrayer === opt;
            return (
              <button
                key={opt ?? 'none'}
                type="button"
                class={`prayer-pick-chip ${active ? 'active' : ''}`}
                onClick={() => setFirstPrayer(opt)}
              >
                <span>{opt === null ? 'لا يوجد' : PRAYER_LABELS[opt]}</span>
                {active && <Check size={14} strokeWidth={2.5} />}
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        class="cta-primary"
        onClick={() =>
          onSave({
            totalDays,
            isRamadan,
            firstDayMissedPrayer: firstPrayer
          })
        }
      >
        حفظ
      </button>
    </BottomSheet>
  );
}
