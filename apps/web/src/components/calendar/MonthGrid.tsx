import { Link } from 'react-router-dom';
import {
  buildMonthGrid,
  MONTH_THEMES,
  type CalendarDaySummary,
  type SectionType,
} from '@jour/shared';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SECTION_DOT_COLORS: Record<SectionType, string> = {
  learning: '#2563EB',
  work: '#0D9488',
  memories: '#F26B6B',
  media: '#8B5CF6',
  journal: '#D97706',
  custom: '#57534E',
};

interface MonthGridProps {
  year: number;
  month: number;
  today: string;
  entriesByDate: Map<string, CalendarDaySummary>;
}

export function MonthGrid({ year, month, today, entriesByDate }: MonthGridProps) {
  const theme = MONTH_THEMES[month - 1]!;
  const cells = buildMonthGrid(year, month);

  return (
    <div
      className="overflow-hidden rounded-3xl border border-[#E7E0D6] bg-white shadow-xs"
      style={{ borderTopColor: theme.accent, borderTopWidth: '4px' }}
    >
      <div
        className="flex items-baseline justify-between border-b border-[#E7E0D6] px-5 py-4 sm:px-7"
        style={{ backgroundColor: theme.surface }}
      >
        <div className="flex items-baseline gap-3">
          <span
            className="font-editorial text-3xl sm:text-4xl tracking-tight"
            style={{ color: theme.accent }}
          >
            {theme.shortName}
          </span>
          <span className="text-sm font-medium" style={{ color: theme.ink }}>
            {theme.name} {year}
          </span>
        </div>
        <span className="text-xs font-medium uppercase tracking-widest opacity-75" style={{ color: theme.ink }}>
          {entriesByDate.size} {entriesByDate.size === 1 ? 'story' : 'stories'}
        </span>
      </div>

      <div className="grid grid-cols-7 border-b border-[#E7E0D6] bg-[#FAF7F2]/60">
        {WEEKDAYS.map((day) => (
          <div
            key={day}
            className="py-2.5 text-center text-[11px] font-semibold uppercase tracking-wider text-[#78716C]"
          >
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 divide-x divide-y divide-[#EFE9DF]">
        {cells.map((cell, idx) => {
          if (!cell.date || cell.dayOfMonth === null) {
            return <div key={`empty-${idx}`} className="min-h-[76px] sm:min-h-[116px] bg-[#FAF7F2]/40" />;
          }

          const entry = entriesByDate.get(cell.date);
          const isToday = cell.date === today;

          return (
            <Link
              key={cell.date}
              to={`/day/${cell.date}`}
              className="group relative flex min-h-[76px] sm:min-h-[116px] flex-col justify-between p-2 sm:p-3 transition-colors hover:bg-[#FAF7F2]"
            >
              <div className="flex items-center justify-between gap-1">
                <span
                  className={`inline-flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full text-xs sm:text-sm font-medium transition-colors ${
                    isToday
                      ? 'text-white font-semibold'
                      : 'text-[#1C1917] group-hover:bg-[#EFE9DF]'
                  }`}
                  style={isToday ? { backgroundColor: theme.accent } : undefined}
                >
                  {cell.dayOfMonth}
                </span>

                {entry && entry.sectionTypes.length > 0 && (
                  <div className="hidden sm:flex items-center gap-1">
                    {entry.sectionTypes.slice(0, 4).map((sec) => (
                      <span
                        key={sec}
                        title={sec}
                        className="h-1.5 w-1.5 rounded-full"
                        style={{ backgroundColor: SECTION_DOT_COLORS[sec] ?? '#57534E' }}
                      />
                    ))}
                  </div>
                )}
              </div>

              {entry ? (
                <div className="mt-1 space-y-1">
                  <p className="line-clamp-2 text-[11px] sm:text-xs font-medium leading-snug text-[#1C1917]">
                    {entry.title || 'Untitled day'}
                  </p>
                  <div className="flex sm:hidden items-center gap-1">
                    <span
                      className="h-1.5 w-1.5 rounded-full"
                      style={{ backgroundColor: theme.accent }}
                    />
                  </div>
                </div>
              ) : (
                <span className="hidden sm:inline text-[11px] text-transparent group-hover:text-[#A8A29E] transition-colors">
                  Write…
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
