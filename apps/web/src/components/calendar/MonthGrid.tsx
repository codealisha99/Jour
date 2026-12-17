import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, Briefcase, Camera, Feather, Heart, Layers, Plus } from 'lucide-react';
import {
  buildMonthGrid,
  MONTH_THEMES,
  type CalendarDaySummary,
  type SectionType,
} from '@jour/shared';
import { CATEGORY_VISUALS, pickDayCategoryVisual } from '../../styles/category-theme.js';

const WEEKDAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

const CATEGORY_ICONS: Record<SectionType, React.ComponentType<{ className?: string }>> = {
  learning: BookOpen,
  work: Briefcase,
  memories: Heart,
  media: Camera,
  journal: Feather,
  custom: Layers,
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
  const [activeCategory, setActiveCategory] = useState<SectionType | null>(null);

  const matchingCount = activeCategory
    ? Array.from(entriesByDate.values()).filter((e) => e.sectionTypes.includes(activeCategory)).length
    : entriesByDate.size;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 pb-1">
        <div className="flex items-baseline gap-3">
          <span className="font-tile text-xl sm:text-2xl font-bold tracking-tight text-[#FFF3D9]">
            {theme.shortName}
          </span>
          <span className="font-editorial italic text-lg text-[#A39E93]">
            {theme.name} {year}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
            {(['learning', 'work', 'memories', 'journal'] as SectionType[]).map((cat) => {
              const selected = activeCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setActiveCategory((prev) => (prev === cat ? null : cat))}
                  className={`inline-flex min-h-[32px] items-center gap-1.5 rounded-full px-2.5 py-1 font-tile text-[10px] font-bold uppercase tracking-wider transition-all cursor-pointer ${
                    selected
                      ? 'bg-[#FFF3D9] text-[#080808]'
                      : 'border border-[#242424] bg-[#141414] text-[#A39E93] hover:text-[#FFF3D9]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CATEGORY_VISUALS[cat].bg }}
                  />
                  <span>{CATEGORY_VISUALS[cat].label}</span>
                </button>
              );
            })}
          </div>
          <span className="hidden sm:inline-flex rounded-full border border-[#262626] bg-[#141414] px-3 py-1 font-mono text-[10px] font-medium text-[#A39E93]">
            &larr; / &rarr; &middot; T
          </span>
        </div>
      </div>

      {activeCategory && matchingCount === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#262626] bg-[#141414] px-4 py-2.5 text-xs text-[#A39E93]">
          <span>
            No {CATEGORY_VISUALS[activeCategory].label.toLowerCase()} entries recorded in {theme.name}.
          </span>
          <button
            type="button"
            onClick={() => setActiveCategory(null)}
            className="rounded-full bg-[#FFF3D9] px-3 py-1 font-tile text-[10px] font-bold uppercase tracking-wider text-[#080808] cursor-pointer"
          >
            Show all days
          </button>
        </div>
      )}

      {/* Architectural Calendar Plate */}
      <div className="rounded-3xl border border-[#1E1E1E] bg-[#0C0C0C] p-2.5 sm:p-5 space-y-2 sm:space-y-3">
        {/* Weekday header */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-1 text-center font-tile text-[10px] sm:text-xs font-bold tracking-[0.18em] text-[#A39E93]"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Discrete rounded tiles floating on #0C0C0C */}
        <div className="grid grid-cols-7 gap-1.5 sm:gap-3">
        {cells.map((cell, idx) => {
          if (!cell.date || cell.dayOfMonth === null) {
            return <div key={`empty-${idx}`} className="min-h-[68px] sm:min-h-[126px]" />;
          }

          const entry = entriesByDate.get(cell.date);
          const isToday = cell.date === today;
          const dayNum = String(cell.dayOfMonth).padStart(2, '0');
          const visual = entry ? pickDayCategoryVisual(entry.sectionTypes, entry.mediaCount) : null;
          const primaryType = entry?.sectionTypes[0];
          const Icon = primaryType ? CATEGORY_ICONS[primaryType] : null;

          const tileBg = visual ? visual.bg : '#FFF3D9';
          const dimmed =
            activeCategory !== null &&
            (!entry || !entry.sectionTypes.includes(activeCategory));

          return (
            <Link
              key={cell.date}
              data-motion="calendar-tile"
              to={`/day/${cell.date}`}
              aria-label={
                entry
                  ? `${cell.date}: ${entry.title || 'Recorded Day'}${entry.mediaCount > 0 ? `, ${entry.mediaCount} media` : ''}`
                  : `Write journal for ${cell.date}`
              }
              style={{ backgroundColor: tileBg }}
              className={`group relative flex min-h-[68px] sm:min-h-[126px] flex-col justify-between rounded-xl sm:rounded-2xl p-2 sm:p-3.5 text-[#080808] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928] ${
                isToday ? 'ring-2 sm:ring-3 ring-[#FFC928] ring-offset-2 ring-offset-[#080808]' : ''
              } ${dimmed ? 'opacity-25' : ''}`}
            >
              <div className="flex items-start justify-between gap-1">
                <span className="font-tile text-base sm:text-2xl font-bold leading-none tracking-tight text-[#080808]">
                  {dayNum}
                </span>

                {isToday ? (
                  <span className="rounded-full bg-[#080808] px-1.5 sm:px-2 py-0.5 font-tile text-[8px] sm:text-[10px] font-bold uppercase tracking-wider text-[#FFC928]">
                    Today
                  </span>
                ) : entry && (entry.mediaCount > 0 || Icon) ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#080808]/12 px-1.5 sm:px-2 py-0.5 text-[9px] sm:text-[10px] font-bold text-[#080808]">
                    {entry.mediaCount > 0 ? (
                      <>
                        <Camera className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                        <span>{entry.mediaCount}</span>
                      </>
                    ) : Icon ? (
                      <Icon className="h-2.5 w-2.5 sm:h-3 sm:w-3" aria-hidden="true" />
                    ) : null}
                  </span>
                ) : (
                  <Plus className="hidden sm:block h-3.5 w-3.5 text-[#080808]/0 transition-colors group-hover:text-[#080808]/50" aria-hidden="true" />
                )}
              </div>

              {entry ? (
                <div className="mt-1.5 space-y-1">
                  <p className="hidden sm:block line-clamp-2 font-tile text-xs font-bold uppercase leading-tight tracking-tight text-[#080808]">
                    {entry.title || 'Recorded Day'}
                  </p>
                  {entry.sectionTypes.length > 1 && (
                    <div className="flex items-center gap-1">
                      {entry.sectionTypes.slice(0, 4).map((sec) => (
                        <span
                          key={sec}
                          title={CATEGORY_VISUALS[sec]?.label ?? sec}
                          className="h-1.5 w-1.5 rounded-full bg-[#080808]/50"
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <span className="hidden sm:inline font-tile text-[10px] font-bold uppercase tracking-wider text-[#080808]/0 transition-colors group-hover:text-[#080808]/45">
                  Write
                </span>
              )}
            </Link>
          );
        })}
        </div>
      </div>
    </div>
  );
}
