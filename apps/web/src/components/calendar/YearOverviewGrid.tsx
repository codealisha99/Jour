import { Link } from 'react-router-dom';
import { buildMonthGrid, MONTH_THEMES, type CalendarDaySummary } from '@jour/shared';

const MINI_WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

interface YearOverviewGridProps {
  year: number;
  today: string;
  entriesByDate: Map<string, CalendarDaySummary>;
  onSelectMonth: (month: number) => void;
}

export function YearOverviewGrid({
  year,
  today,
  entriesByDate,
  onSelectMonth,
}: YearOverviewGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {MONTH_THEMES.map((theme) => {
        const cells = buildMonthGrid(year, theme.month);

        return (
          <div
            key={theme.month}
            className="flex flex-col rounded-2xl border border-[#E7E0D6] bg-white p-4 shadow-xs transition-transform hover:-translate-y-0.5"
            style={{ backgroundColor: theme.surface }}
          >
            <button
              type="button"
              onClick={() => onSelectMonth(theme.month)}
              className="mb-3 flex items-baseline justify-between text-left cursor-pointer group"
            >
              <span
                className="font-editorial text-3xl tracking-tight group-hover:underline underline-offset-4"
                style={{ color: theme.accent }}
              >
                {theme.shortName}
              </span>
              <span className="text-xs font-medium" style={{ color: theme.ink }}>
                {theme.name}
              </span>
            </button>

            <div className="grid grid-cols-7 gap-1 text-center">
              {MINI_WEEKDAYS.map((wd, i) => (
                <span
                  key={i}
                  className="text-[10px] font-semibold opacity-55"
                  style={{ color: theme.ink }}
                >
                  {wd}
                </span>
              ))}

              {cells.map((cell, idx) => {
                if (!cell.date || cell.dayOfMonth === null) {
                  return <span key={`empty-${idx}`} className="h-6" />;
                }
                const hasEntry = entriesByDate.has(cell.date);
                const isToday = cell.date === today;

                return (
                  <Link
                    key={cell.date}
                    to={`/day/${cell.date}`}
                    title={cell.date}
                    className={`flex h-6 items-center justify-center rounded-full text-[11px] font-medium transition-colors ${
                      isToday
                        ? 'text-white font-semibold'
                        : hasEntry
                          ? 'bg-white/90 text-[#1C1917] ring-1'
                          : 'text-[#44403C] hover:bg-white/70'
                    }`}
                    style={
                      isToday
                        ? { backgroundColor: theme.accent }
                        : hasEntry
                          ? { borderColor: theme.accent, boxShadow: `inset 0 0 0 1px ${theme.accent}` }
                          : undefined
                    }
                  >
                    {cell.dayOfMonth}
                  </Link>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
}
