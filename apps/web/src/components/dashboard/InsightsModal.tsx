import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, Flame, Sparkles, X } from 'lucide-react';
import { animateOverlayIn } from '../../lib/motion.js';
import type { JournalStats } from '../../services/dashboard.js';

interface InsightsModalProps {
  open: boolean;
  stats: JournalStats;
  onClose: () => void;
}

export function InsightsModal({ open, stats, onClose }: InsightsModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    animateOverlayIn(panelRef.current);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const monthPct = stats.monthlyActivityPercent;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="insights-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="w-full max-w-md rounded-3xl border border-[#2A2A2A] bg-[#111111] p-6 text-[#FFF3D9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F1F1F] pb-4">
          <div>
            <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFC928]">
              Archive Overview
            </span>
            <h2 id="insights-modal-title" className="mt-1 font-editorial text-3xl text-[#FFF3D9]">
              Journal Insights
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close insights"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2A2A2A] text-[#A39E93] hover:text-[#FFF3D9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-[#242424] bg-[#0B0B0B] p-3">
              <CalendarDays className="h-4 w-4 text-[#477FEA]" aria-hidden="true" />
              <p className="mt-2 font-tile text-2xl font-bold text-[#FFF3D9] tabular-nums">
                {stats.totalDaysLogged}
              </p>
              <p className="text-[11px] text-[#A39E93]">Days logged</p>
            </div>
            <div className="rounded-2xl border border-[#242424] bg-[#0B0B0B] p-3">
              <Sparkles className="h-4 w-4 text-[#FFC928]" aria-hidden="true" />
              <p className="mt-2 font-tile text-2xl font-bold text-[#FFF3D9] tabular-nums">
                {stats.activeDaysThisMonth}
              </p>
              <p className="text-[11px] text-[#A39E93]">This month</p>
            </div>
            <div className="rounded-2xl border border-[#242424] bg-[#0B0B0B] p-3">
              <Flame className="h-4 w-4 text-[#F52D45]" aria-hidden="true" />
              <p className="mt-2 font-tile text-2xl font-bold text-[#FFF3D9] tabular-nums">
                {stats.currentStreak}d
              </p>
              <p className="text-[11px] text-[#A39E93]">Streak</p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#242424] bg-[#0B0B0B] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#A39E93]">Monthly cadence</span>
              <span className="font-mono text-[#FFC928]">{monthPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#1E1E1E]">
              <div
                className="h-full rounded-full bg-[#FFC928] transition-all duration-300"
                style={{ width: `${monthPct}%` }}
              />
            </div>
            <p className="text-xs text-[#7D786E]">
              {stats.activeDaysThisMonth} of {stats.daysInMonth} days captured this month.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Link
              to="/calendar"
              onClick={onClose}
              className="rounded-full bg-[#FFF3D9] px-5 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] hover:bg-[#FFE58F]"
            >
              Open Calendar
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
