import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers } from 'lucide-react';
import type { DayDetailDto } from '@jour/shared';
import { computeDailySummaryCounts } from '../../services/dashboard.js';

interface DailySummaryCardProps {
  date: string;
  day: DayDetailDto | null;
}

export function DailySummaryCard({ date, day }: DailySummaryCardProps) {
  const counts = computeDailySummaryCounts(day);

  const metrics = [
    { label: 'Notes', value: counts.notes, accent: 'text-[#FFC928]' },
    { label: 'Voice Notes', value: counts.voiceNotes, accent: 'text-[#F52D45]' },
    { label: 'Study Sessions', value: counts.studySessions, accent: 'text-[#477FEA]' },
    { label: 'Memories', value: counts.memories, accent: 'text-[#FB923C]' },
  ];

  return (
    <section
      aria-labelledby="daily-summary-heading"
      className="flex flex-col justify-between gap-4 rounded-3xl border border-[#222222] bg-[#FFF3D9] p-5 text-[#080808]"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#6A6254]">
            Daily Ledger
          </span>
          <h2 id="daily-summary-heading" className="mt-1 font-editorial text-2xl text-[#080808]">
            Today&apos;s Summary
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#E5D7B8] bg-[#FFECC2] text-[#080808]">
          <Layers className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5">
        {metrics.map((metric) => (
          <div
            key={metric.label}
            className="rounded-2xl border border-[#E7D8B7] bg-[#FFF8E8] px-3 py-2.5"
          >
            <p className="font-tile text-[10px] font-bold uppercase tracking-[0.14em] text-[#6A6254]">
              {metric.label}
            </p>
            <p className="mt-1 font-tile text-2xl font-bold text-[#080808] tabular-nums">
              {metric.value}
            </p>
          </div>
        ))}
      </div>

      <Link
        to={`/day/${date}`}
        className="inline-flex items-center justify-between rounded-full bg-[#080808] px-4 py-2.5 font-tile text-[11px] font-bold uppercase tracking-[0.16em] text-[#FFF3D9] transition hover:bg-[#1E1E1E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#477FEA]"
      >
        <span>View Details</span>
        <ArrowUpRight className="h-4 w-4 text-[#FFC928]" aria-hidden="true" />
      </Link>
    </section>
  );
}
