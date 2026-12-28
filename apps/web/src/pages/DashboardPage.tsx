import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import type {
  CalendarYearResponse,
  DayDetailDto,
  DayMediaDto,
} from '@jour/shared';
import { BentoGrid } from '../components/dashboard/BentoGrid.js';
import { DashboardNavbar } from '../components/dashboard/DashboardNavbar.js';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar.js';
import { EntryModal } from '../components/dashboard/EntryModal.js';
import { InsightsModal } from '../components/dashboard/InsightsModal.js';
import { TodayHeader } from '../components/dashboard/TodayHeader.js';
import { apiRequest } from '../services/api.js';
import { computeJournalStats } from '../services/dashboard.js';

function getTodayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function DashboardPage() {
  const { date: paramDate } = useParams<{ date?: string }>();
  const navigate = useNavigate();

  const today = useMemo(() => getTodayIsoDate(), []);
  const activeDate = useMemo(() => {
    if (paramDate && /^\d{4}-\d{2}-\d{2}$/.test(paramDate)) {
      return paramDate;
    }
    return today;
  }, [paramDate, today]);

  const activeYear = useMemo(() => Number(activeDate.slice(0, 4)), [activeDate]);

  const [day, setDay] = useState<DayDetailDto | null>(null);
  const [yearData, setYearData] = useState<CalendarYearResponse | null>(null);
  const [loadingDay, setLoadingDay] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [insightsModalOpen, setInsightsModalOpen] = useState(false);

  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiRequest<DayDetailDto>(`/api/days/${activeDate}`),
      apiRequest<CalendarYearResponse>(`/api/calendar/${activeYear}`),
    ])
      .then(([dayRes, yearRes]) => {
        if (cancelled) return;
        setDay(dayRes);
        setYearData(yearRes);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'Unable to load dashboard.';
        // When login is bypassed, don't block the UI with an auth error banner.
        if (!msg.toLowerCase().includes('authentication') && !msg.toLowerCase().includes('unauthorized')) {
          setError(msg);
        }
      })
      .finally(() => {
        if (cancelled) return;
        setLoadingDay(false);
        setLoadingStats(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeDate, activeYear, reloadTick]);

  const stats = useMemo(
    () => computeJournalStats(yearData?.days ?? [], activeDate),
    [yearData?.days, activeDate],
  );

  function handleDayUpdated(updated: DayDetailDto) {
    setDay(updated);
  }

  function handleMediaAdded(media: DayMediaDto) {
    setDay((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        media: [media, ...prev.media.filter((item) => item.id !== media.id)],
      };
    });
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#FFF3D9]">
      <DashboardNavbar />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[290px_minmax(0,1fr)] lg:gap-10">
          <DashboardSidebar
            date={activeDate}
            stats={stats}
            statsLoading={loadingStats}
            onViewInsights={() => setInsightsModalOpen(true)}
          />

          <div className="space-y-6">
            <TodayHeader
              date={activeDate}
              today={today}
              onChangeDate={(nextDate) =>
                navigate(nextDate === today ? '/dashboard' : `/dashboard/${nextDate}`)
              }
              onNewEntry={() => setEntryModalOpen(true)}
            />

            {error && (
              <div
                role="alert"
                className="flex items-center justify-between gap-4 rounded-2xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-4 py-3 text-sm text-[#ffb3bc]"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoadingDay(true);
                    setLoadingStats(true);
                    setError(null);
                    setReloadTick((t) => t + 1);
                  }}
                  className="rounded-full bg-[#FFF3D9] px-3 py-1 font-tile text-[11px] font-bold uppercase tracking-wider text-[#080808]"
                >
                  Retry
                </button>
              </div>
            )}

            {loadingDay && !day ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className={`h-56 animate-pulse rounded-3xl border border-[#1E1E1E] bg-[#111111] ${
                      idx === 0 ? 'md:col-span-2' : ''
                    }`}
                  />
                ))}
              </div>
            ) : (
              <BentoGrid
                date={activeDate}
                day={day}
                onDayUpdated={handleDayUpdated}
                onMediaAdded={handleMediaAdded}
              />
            )}
          </div>
        </div>
      </main>

      <EntryModal
        open={entryModalOpen}
        date={activeDate}
        day={day}
        onClose={() => setEntryModalOpen(false)}
        onDayUpdated={handleDayUpdated}
      />

      <InsightsModal
        open={insightsModalOpen}
        stats={stats}
        onClose={() => setInsightsModalOpen(false)}
      />
    </div>
  );
}
