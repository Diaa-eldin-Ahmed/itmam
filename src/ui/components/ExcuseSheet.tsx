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
    firstDayMissedPrayers: PrayerKey[];
  }) => void;
}

const PRAYER_OPTIONS: readonly PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export function ExcuseSheet({ onClose, onSave }: ExcuseSheetProps) {
  const hijri = getHijriInfo();
  const [totalDays, setTotalDays] = useState(5);
  const [isRamadan, setIsRamadan] = useState(hijri.isRamadan);
  const [selectedPrayers, setSelectedPrayers] = useState<PrayerKey[]>([]);

  const togglePrayer = (key: PrayerKey) => {
    setSelectedPrayers((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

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

      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          <span style={{ fontSize: '13.5px', fontWeight: 600 }}>
            الصلوات التي لم تُصلَّ قبل البداية (اختياري)
          </span>
          <span style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
            حدّدي صلاة أو أكثر إن دخل وقتها قبل العذر ولم تُصلِّها
          </span>
        </div>
        <div class="prayer-pick-grid">
          <button
            type="button"
            class={`prayer-pick-chip ${selectedPrayers.length === 0 ? 'active' : ''}`}
            onClick={() => setSelectedPrayers([])}
          >
            <span>لا يوجد</span>
            {selectedPrayers.length === 0 && <Check size={14} strokeWidth={2.5} />}
          </button>
          {PRAYER_OPTIONS.map((opt) => {
            const active = selectedPrayers.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                class={`prayer-pick-chip ${active ? 'active' : ''}`}
                aria-pressed={active}
                onClick={() => togglePrayer(opt)}
              >
                <span>{PRAYER_LABELS[opt]}</span>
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
            firstDayMissedPrayers: selectedPrayers
          })
        }
      >
        حفظ
      </button>
    </BottomSheet>
  );
}
