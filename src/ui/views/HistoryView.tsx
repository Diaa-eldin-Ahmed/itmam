import { formatDayGroupLabel, formatTimeArabic } from '../../domain/hijri';
import { PRAYER_LABELS, type FastingEvent, type PrayerEvent, type PrayerKey } from '../../domain/types';

interface HistoryViewProps {
  todayKey: string;
  prayerEvents: PrayerEvent[];
  fastingEvents: FastingEvent[];
  onUndoPrayer: (id: string) => void;
  onUndoFasting: (id: string) => void;
  onOpenBalanceSheet: () => void;
}

interface UnifiedRow {
  id: string;
  kind: 'prayer' | 'fast';
  occurredAt: string;
  dayKey: string;
  title: string;
  badge: string;
  badgeColor: string;
  timeText: string;
}

function describePrayerEvent(ev: PrayerEvent): { title: string; badge: string } {
  const entries = (Object.entries(ev.counts) as [PrayerKey, number][]).filter(([, n]) => n !== 0);
  const total = entries.reduce((sum, [, n]) => sum + Math.abs(n), 0);

  if (ev.kind === 'initial') {
    if (entries.length === 1 && entries[0]) {
      return { title: `رصيد مبدئي (${PRAYER_LABELS[entries[0][0]]})`, badge: `${Math.abs(entries[0][1])}` };
    }
    return { title: 'الرصيد المبدئي للصلوات', badge: `${total} صلاة` };
  }
  if (ev.kind === 'adjust') {
    return { title: ev.note ?? 'تعديل رصيد الصلوات', badge: 'تعديل' };
  }
  if (ev.kind === 'missed') {
    if (entries.length > 0) {
      const names = entries.map(([key]) => PRAYER_LABELS[key]).join('، ');
      return {
        title: entries.length === 1 ? `صلاة قبل بداية العذر (${names})` : `صلوات قبل بداية العذر (${names})`,
        badge: `+${total}`
      };
    }
    return { title: ev.note ?? 'صلوات مضافة', badge: `+${total}` };
  }
  if (ev.isFullDay) {
    return { title: 'يوم صلاة كامل', badge: `+${total}` };
  }
  if (entries.length === 1 && entries[0]) {
    const [key, val] = entries[0];
    return { title: `صلاة ${PRAYER_LABELS[key]}`, badge: `+${val}` };
  }
  return { title: 'تسجيل صلوات', badge: `+${total}` };
}

function describeFastingEvent(ev: FastingEvent): { title: string; badge: string } {
  const absDays = Math.abs(ev.days);
  if (ev.kind === 'initial') {
    return { title: 'الرصيد المبدئي للصيام', badge: `${absDays} يوم` };
  }
  if (ev.kind === 'adjust') {
    return {
      title: ev.note ?? 'تعديل رصيد الصيام',
      badge: ev.days > 0 ? `+${ev.days}` : `${ev.days}`
    };
  }
  if (ev.kind === 'missed') {
    return { title: ev.note ?? 'أيام صيام مضافة', badge: `+${absDays}` };
  }
  return { title: 'يوم صيام', badge: `+${absDays}` };
}

export function HistoryView({
  todayKey,
  prayerEvents,
  fastingEvents,
  onUndoPrayer,
  onUndoFasting,
  onOpenBalanceSheet
}: HistoryViewProps) {
  const rows: UnifiedRow[] = [
    ...prayerEvents.map((ev) => {
      const desc = describePrayerEvent(ev);
      return {
        id: ev.id,
        kind: 'prayer' as const,
        occurredAt: ev.occurredAt,
        dayKey: ev.dayKey,
        title: desc.title,
        badge: desc.badge,
        badgeColor: 'var(--primary)',
        timeText: formatTimeArabic(ev.occurredAt)
      };
    }),
    ...fastingEvents.map((ev) => {
      const desc = describeFastingEvent(ev);
      return {
        id: ev.id,
        kind: 'fast' as const,
        occurredAt: ev.occurredAt,
        dayKey: ev.dayKey,
        title: desc.title,
        badge: desc.badge,
        badgeColor: 'var(--gold)',
        timeText: formatTimeArabic(ev.occurredAt)
      };
    })
  ].sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));

  const groups = new Map<string, UnifiedRow[]>();
  for (const row of rows) {
    const list = groups.get(row.dayKey);
    if (list) list.push(row);
    else groups.set(row.dayKey, [row]);
  }

  return (
    <main class="screen-body" style={{ gap: '22px' }}>
      <header class="top-bar">
        <h1 class="page-title">السجل</h1>
        <button type="button" class="outline-pill" onClick={onOpenBalanceSheet}>
          تعديل الرصيد
        </button>
      </header>

      {rows.length === 0 ? (
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '8px',
            textAlign: 'center',
            paddingBlock: '48px'
          }}
        >
          <p style={{ fontSize: '15px', fontWeight: 600 }}>لا توجد سجلات بعد</p>
          <p style={{ fontSize: '13px', color: 'var(--muted)' }}>
            كل صلاة أو يوم صيام تسجّلينه سيظهر هنا مع إمكانية التراجع
          </p>
        </div>
      ) : (
        Array.from(groups.entries()).map(([dayKey, items]) => (
          <section key={dayKey} class="log-group">
            <h2 class="log-group-title">{formatDayGroupLabel(dayKey, todayKey)}</h2>
            {items.map((item) => (
              <div key={item.id} class="log-row">
                <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', minWidth: 0 }}>
                  <div style={{ fontSize: '15px', fontWeight: 600 }}>
                    {item.title}{' '}
                    <span
                      dir={/^[+-]\d+$/.test(item.badge) ? 'ltr' : undefined}
                      class="tabular"
                      style={{ fontSize: '13.5px', color: item.badgeColor }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  <span class="tabular" style={{ fontSize: '12px', color: 'var(--muted)' }}>
                    {item.timeText}
                  </span>
                </div>
                <button
                  type="button"
                  class="undo-chip"
                  onClick={() => (item.kind === 'prayer' ? onUndoPrayer(item.id) : onUndoFasting(item.id))}
                >
                  تراجع
                </button>
              </div>
            ))}
          </section>
        ))
      )}

      <p style={{ marginTop: 'auto', textAlign: 'center', fontSize: '12.5px', color: 'var(--muted)' }}>
        كل سجلاتكِ محفوظة محليًا على جهازكِ فقط
      </p>
    </main>
  );
}
