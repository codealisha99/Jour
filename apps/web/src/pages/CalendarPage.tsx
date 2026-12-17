import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Grid3X3, Calendar as CalendarIcon } from 'lucide-react';
import {
  getTodayLocalDateString,
  MONTH_THEMES,
  parseDateString,
  type CalendarDaySummary,
  type CalendarMonthResponse,
  type CalendarYearResponse,
} from '@jour/shared';
import { apiRequest } from '../services/api.js';
import { useCalendarTransition, useEditorialReveal } from '../lib/motion.js';
import { MonthGrid } from '../components/calendar/MonthGrid.js';
import { YearOverviewGrid } from '../components/calendar/YearOverviewGrid.js';

type ViewMode = 'month' | 'year';

export function CalendarPage() {
  const today = useMemo(() => getTodayLocalDateString(), []);
  const todayParts = useMemo(() => parseDateString(today), [today]);

  const [year, setYear] = useState<number>(todayParts.year);
  const [month, setMonth] = useState<number>(todayParts.month);
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [navDirection, setNavDirection] = useState<-1 | 0 | 1>(0);
  const [days, setDays] = useState<CalendarDaySummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);

  useEditorialReveal(pageRef, []);
  useCalendarTransition(gridContainerRef, [year, month, viewMode, loading], navDirection);

  useEffect(() => {
    let active = true;
    const endpoint =
      viewMode === 'month' ? `/api/calendar/${year}/${month}` : `/api/calendar/${year}`;

    Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoading(true);
        setError(null);
        return apiRequest<CalendarMonthResponse | CalendarYearResponse>(endpoint);
      })
      .then((res) => {
        if (!active || !res) return;
        setDays(res.days);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load calendar');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [year, month, viewMode]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, CalendarDaySummary>();
    for (const d of days) {
      map.set(d.date, d);
    }
    return map;
  }, [days]);

  const currentTheme = MONTH_THEMES[month - 1]!;
  const totalMediaCount = useMemo(
    () => days.reduce((sum, d) => sum + (d.mediaCount ?? 0), 0),
    [days]
  );

  const handlePrev = useCallback(() => {
    setNavDirection(-1);
    if (viewMode === 'year') {
      setYear((y) => y - 1);
      return;
    }
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth((m) => m - 1);
    }
  }, [viewMode, month]);

  const handleNext = useCallback(() => {
    setNavDirection(1);
    if (viewMode === 'year') {
      setYear((y) => y + 1);
      return;
    }
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth((m) => m + 1);
    }
  }, [viewMode, month]);

  const handleToday = useCallback(() => {
    setNavDirection(0);
    setYear(todayParts.year);
    setMonth(todayParts.month);
    setViewMode('month');
  }, [todayParts.year, todayParts.month]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault();
        handleToday();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext, handleToday]);

  return (
    <div ref={pageRef} className="space-y-6">
      <div
        data-motion="reveal"
        className="flex flex-col gap-4 border-b border-[#1A1A1A] pb-5 sm:flex-row sm:items-end sm:justify-between"
      >
        <div>
          <div className="flex items-center gap-2.5">
            <span className="rounded-full border border-[#262626] bg-[#141414] px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-widest text-[#FFC928]">
              {viewMode === 'month'
                ? `${String(month).padStart(2, '0')} / ${currentTheme.shortName}`
                : `YEAR / ${year}`}
            </span>
            <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#A39E93]">
              Personal Archive &middot; {days.length} {days.length === 1 ? 'story' : 'stories'}
              {totalMediaCount > 0 ? ` · ${totalMediaCount} media` : ''}
            </span>
          </div>
          <h1 className="mt-2 font-editorial text-5xl sm:text-7xl leading-none tracking-tight text-[#FFF3D9]">
            {viewMode === 'month' ? `${currentTheme.name} ${year}` : `${year} Overview`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Calendar view mode"
            className="inline-flex rounded-full border border-[#262626] bg-[#141414] p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'month'}
              onClick={() => {
                setNavDirection(0);
                setViewMode('month');
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-[#FFF3D9] text-[#080808]'
                  : 'text-[#A39E93] hover:text-[#FFF3D9]'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Month</span>
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'year'}
              onClick={() => {
                setNavDirection(0);
                setViewMode('year');
              }}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                viewMode === 'year'
                  ? 'bg-[#FFF3D9] text-[#080808]'
                  : 'text-[#A39E93] hover:text-[#FFF3D9]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Year</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToday}
            className="min-h-[40px] rounded-full bg-[#FFC928] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Today
          </button>

          <div className="inline-flex items-center rounded-full border border-[#262626] bg-[#141414]">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={viewMode === 'month' ? 'Previous month' : 'Previous year'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-l-full p-2 text-[#A39E93] hover:bg-[#222222] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <span className="px-2.5 font-tile text-xs font-bold text-[#FFF3D9] tabular-nums">
              {year}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label={viewMode === 'month' ? 'Next month' : 'Next year'}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-r-full p-2 text-[#A39E93] hover:bg-[#222222] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#F52D45] px-4 py-3 text-sm font-medium text-[#080808]"
        >
          {error}
        </div>
      )}

      <div ref={gridContainerRef}>
        {loading ? (
          <div className="rounded-3xl border border-[#222222] bg-[#141414] p-12 text-center font-tile text-xs font-bold uppercase tracking-widest text-[#A39E93]">
            Loading calendar…
          </div>
        ) : viewMode === 'month' ? (
          <div data-motion="calendar-grid">
            <MonthGrid
              year={year}
              month={month}
              today={today}
              entriesByDate={entriesByDate}
            />
          </div>
        ) : (
          <div data-motion="calendar-grid">
            <YearOverviewGrid
              year={year}
              today={today}
              entriesByDate={entriesByDate}
              onSelectMonth={(selectedMonth) => {
                setNavDirection(0);
                setMonth(selectedMonth);
                setViewMode('month');
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}
