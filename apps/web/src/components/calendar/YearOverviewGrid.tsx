import { Link } from 'react-router-dom';
import { buildMonthGrid, MONTH_THEMES, type CalendarDaySummary } from '@jour/shared';
import { pickDayCategoryVisual } from '../../styles/category-theme.js';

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
        const monthPrefix = `${year}-${String(theme.month).padStart(2, '0')}-`;
        const monthStoryCount = Array.from(entriesByDate.keys()).filter((d) =>
          d.startsWith(monthPrefix)
        ).length;

        return (
          <div
            key={theme.month}
            className="flex flex-col rounded-2xl border border-[#222222] bg-[#141414] p-4 transition-transform hover:-translate-y-0.5 hover:border-[#3A3A3A]"
          >
            <button
              type="button"
              onClick={() => onSelectMonth(theme.month)}
              className="mb-3 flex items-baseline justify-between text-left cursor-pointer group"
            >
              <span className="font-tile text-2xl font-bold tracking-tight text-[#FFF3D9] group-hover:text-[#FFC928] transition-colors">
                {theme.shortName}
              </span>
              <span className="flex items-center gap-2">
                {monthStoryCount > 0 && (
                  <span className="rounded-full bg-[#242424] px-2 py-0.5 font-mono text-[10px] font-medium text-[#FFC928]">
                    {monthStoryCount}
                  </span>
                )}
                <span className="font-editorial italic text-base text-[#A39E93]">
                  {theme.name}
                </span>
              </span>
            </button>

            <div className="grid grid-cols-7 gap-1 text-center">
              {MINI_WEEKDAYS.map((wd, i) => (
                <span key={i} className="font-tile text-[10px] font-bold text-[#A39E93]">
                  {wd}
                </span>
              ))}

              {cells.map((cell, idx) => {
                if (!cell.date || cell.dayOfMonth === null) {
                  return <span key={`empty-${idx}`} className="h-6" />;
                }
                const entry = entriesByDate.get(cell.date);
                const isToday = cell.date === today;
                const visual = entry
                  ? pickDayCategoryVisual(entry.sectionTypes, entry.mediaCount)
                  : null;

                return (
                  <Link
                    key={cell.date}
                    to={`/day/${cell.date}`}
                    title={entry?.title || cell.date}
                    style={{
                      backgroundColor: visual ? visual.bg : '#FFF3D9',
                    }}
                    className={`flex h-6 items-center justify-center rounded-md font-tile text-[10px] font-bold text-[#080808] transition-transform hover:scale-105 ${
                      isToday ? 'ring-2 ring-[#FFC928] ring-offset-1 ring-offset-[#141414]' : ''
                    }`}
                  >
                    {String(cell.dayOfMonth).padStart(2, '0')}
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
