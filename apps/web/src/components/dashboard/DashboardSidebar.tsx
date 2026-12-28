import { BarChart3, Flame, CalendarDays } from 'lucide-react';
import { formatSidebarDatePill, type JournalStats } from '../../services/dashboard.js';

interface DashboardSidebarProps {
  date: string;
  stats: JournalStats;
  statsLoading?: boolean;
  onViewInsights: () => void;
}

export function DashboardSidebar({
  date,
  stats,
  statsLoading = false,
  onViewInsights,
}: DashboardSidebarProps) {
  const datePill = formatSidebarDatePill(date);

  return (
    <aside
      aria-label="Journal overview"
      className="flex flex-col justify-between gap-6 lg:sticky lg:top-24 lg:self-start"
    >
      <div className="space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#121212] px-3.5 py-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#FFC928]" aria-hidden="true" />
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFF3D9]">
            {datePill}
          </span>
        </div>

        <h1 className="font-editorial text-5xl leading-[0.94] tracking-tight text-[#FFF3D9] sm:text-6xl">
          Every day,
          <br />
          <span className="italic text-[#FFE58F]">a story.</span>
        </h1>

        <p className="max-w-xs text-sm leading-relaxed text-[#A39E93]">
          Capture your thoughts, build memories and revisit your moments.
        </p>
      </div>

      {/* Journal Statistics Card */}
      <div className="rounded-3xl border border-[#222222] bg-[#111111] p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[#1E1E1E] pb-3">
          <span className="font-tile text-[11px] font-bold uppercase tracking-[0.18em] text-[#A39E93]">
            Journal Statistics
          </span>
          <CalendarDays className="h-4 w-4 text-[#FFC928]" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-3 gap-2 lg:grid-cols-1 lg:gap-3">
          <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
            <span className="text-xs text-[#A39E93]">Total days logged</span>
            <span className="font-tile text-xl font-bold text-[#FFF3D9] tabular-nums">
              {statsLoading ? '—' : stats.totalDaysLogged}
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
            <span className="text-xs text-[#A39E93]">Monthly activity</span>
            <span className="font-tile text-xl font-bold text-[#477FEA] tabular-nums">
              {statsLoading ? '—' : `${stats.monthlyActivityPercent}%`}
            </span>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-baseline lg:justify-between">
            <span className="inline-flex items-center gap-1 text-xs text-[#A39E93]">
              <Flame className="h-3.5 w-3.5 text-[#FFC928]" aria-hidden="true" />
              <span>Current streak</span>
            </span>
            <span className="font-tile text-xl font-bold text-[#FFC928] tabular-nums">
              {statsLoading
                ? '—'
                : `${stats.currentStreak} ${stats.currentStreak === 1 ? 'day' : 'days'}`}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onViewInsights}
          className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#181818] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9] cursor-pointer"
        >
          <BarChart3 className="h-3.5 w-3.5 text-[#FFC928]" aria-hidden="true" />
          <span>View Insights</span>
        </button>
      </div>
    </aside>
  );
}
