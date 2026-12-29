export interface HijriInfo {
  day: number;
  month: number;
  year: number;
  monthName: string;
  isRamadan: boolean;
  formattedShort: string;
}

const HIJRI_MONTHS_AR: readonly string[] = [
  'محرم',
  'صفر',
  'ربيع الأول',
  'ربيع الآخر',
  'جمادى الأولى',
  'جمادى الآخرة',
  'رجب',
  'شعبان',
  'رمضان',
  'شوال',
  'ذو القعدة',
  'ذو الحجة'
] as const;

export function getHijriInfo(now: Date = new Date()): HijriInfo {
  let day = 1;
  let month = 1;
  let year = 1448;

  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    }).formatToParts(now);

    const d = Number(parts.find((p) => p.type === 'day')?.value);
    const m = Number(parts.find((p) => p.type === 'month')?.value);
    const y = Number(parts.find((p) => p.type === 'year')?.value);

    if (!Number.isNaN(d) && d >= 1 && d <= 30) day = d;
    if (!Number.isNaN(m) && m >= 1 && m <= 12) month = m;
    if (!Number.isNaN(y) && y >= 1300) year = y;
  } catch {
    // Fallback if runtime lacks islamic-umalqura
  }

  const monthName = HIJRI_MONTHS_AR[month - 1] ?? '';
  return {
    day,
    month,
    year,
    monthName,
    isRamadan: month === 9,
    formattedShort: `${day} ${monthName} ${year}`
  };
}

export function weeksUntilNextRamadan(now: Date = new Date()): {
  weeks: number;
  days: number;
  isRamadan: boolean;
  nextRamadanYear: number;
} {
  const current = getHijriInfo(now);
  if (current.isRamadan) {
    return {
      weeks: 0,
      days: 0,
      isRamadan: true,
      nextRamadanYear: current.year
    };
  }

  // Probe forward up to 360 days using Intl umalqura calendar (zero external deps)
  const baseMs = now.getTime();
  for (let d = 1; d <= 360; d += 1) {
    const candidate = new Date(baseMs + d * 86_400_000);
    const info = getHijriInfo(candidate);
    if (info.month === 9) {
      return {
        weeks: Math.max(1, Math.round(d / 7)),
        days: d,
        isRamadan: false,
        nextRamadanYear: info.year
      };
    }
  }

  return {
    weeks: 0,
    days: 0,
    isRamadan: false,
    nextRamadanYear: current.year + 1
  };
}

export function formatTimeArabic(iso: string): string {
  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function formatDayGroupLabel(dayKey: string, todayKey: string): string {
  if (dayKey === todayKey) return 'اليوم';
  const today = new Date(`${todayKey}T12:00:00`);
  const yesterday = new Date(today.getTime() - 86_400_000);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(yesterday.getDate()).padStart(2, '0')}`;
  if (dayKey === yKey) return 'أمس';

  try {
    return new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
      weekday: 'long',
      day: 'numeric',
      month: 'long'
    }).format(new Date(`${dayKey}T12:00:00`));
  } catch {
    return dayKey;
  }
}
