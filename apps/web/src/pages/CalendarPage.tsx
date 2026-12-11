import { useEffect, useMemo, useState } from 'react';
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
import { MonthGrid } from '../components/calendar/MonthGrid.js';
import { YearOverviewGrid } from '../components/calendar/YearOverviewGrid.js';

type ViewMode = 'month' | 'year';

export function CalendarPage() {
  const today = useMemo(() => getTodayLocalDateString(), []);
  const todayParts = useMemo(() => parseDateString(today), [today]);

  const [year, setYear] = useState<number>(todayParts.year);
  const [month, setMonth] = useState<number>(todayParts.month);
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [days, setDays] = useState<CalendarDaySummary[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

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

  function handlePrev() {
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
  }

  function handleNext() {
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
  }

  function handleToday() {
    setYear(todayParts.year);
    setMonth(todayParts.month);
    setViewMode('month');
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-tile text-[11px] font-bold uppercase tracking-[0.22em] text-[#A39E93]">
            Personal Archive
          </p>
          <h1 className="mt-1 font-editorial text-4xl sm:text-6xl tracking-tight text-[#FFF3D9]">
            {viewMode === 'month' ? `${currentTheme.name} ${year}` : `${year} Overview`}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full border border-[#262626] bg-[#141414] p-1">
            <button
              type="button"
              onClick={() => setViewMode('month')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                viewMode === 'month'
                  ? 'bg-[#FFF3D9] text-[#080808]'
                  : 'text-[#A39E93] hover:text-[#FFF3D9]'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              <span>Month</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('year')}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                viewMode === 'year'
                  ? 'bg-[#FFF3D9] text-[#080808]'
                  : 'text-[#A39E93] hover:text-[#FFF3D9]'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>Year</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToday}
            className="rounded-full bg-[#FFC928] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-opacity hover:opacity-90 cursor-pointer"
          >
            Today
          </button>

          <div className="inline-flex items-center rounded-full border border-[#262626] bg-[#141414]">
            <button
              type="button"
              onClick={handlePrev}
              aria-label={viewMode === 'month' ? 'Previous month' : 'Previous year'}
              className="rounded-l-full p-2 text-[#A39E93] hover:bg-[#222222] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2.5 font-tile text-xs font-bold text-[#FFF3D9] tabular-nums">
              {year}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label={viewMode === 'month' ? 'Next month' : 'Next year'}
              className="rounded-r-full p-2 text-[#A39E93] hover:bg-[#222222] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" />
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

      {loading ? (
        <div className="rounded-3xl border border-[#222222] bg-[#141414] p-12 text-center font-tile text-xs font-bold uppercase tracking-widest text-[#A39E93]">
          Loading calendar…
        </div>
      ) : viewMode === 'month' ? (
        <MonthGrid
          year={year}
          month={month}
          today={today}
          entriesByDate={entriesByDate}
        />
      ) : (
        <YearOverviewGrid
          year={year}
          today={today}
          entriesByDate={entriesByDate}
          onSelectMonth={(selectedMonth) => {
            setMonth(selectedMonth);
            setViewMode('month');
          }}
        />
      )}
    </div>
  );
}
