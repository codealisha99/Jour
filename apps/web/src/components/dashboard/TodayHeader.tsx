import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { addDays } from '@jour/shared';
import { formatHeaderDateParts, getTimeGreeting } from '../../services/dashboard.js';

interface TodayHeaderProps {
  date: string;
  today: string;
  onChangeDate: (nextDate: string) => void;
  onNewEntry: () => void;
}

export function TodayHeader({ date, today, onChangeDate, onNewEntry }: TodayHeaderProps) {
  const { dayNumber, monthWeekday } = formatHeaderDateParts(date);
  const greeting = getTimeGreeting();
  const isToday = date === today;

  return (
    <section
      aria-label="Daily header"
      className="rounded-3xl border border-[#242424] bg-[#111111] p-5 sm:p-7"
    >
      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4 sm:gap-6">
          <div className="flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#FFF3D9] text-[#080808] sm:h-24 sm:w-24">
            <span className="font-tile text-4xl font-bold leading-none tracking-tight sm:text-5xl">
              {dayNumber}
            </span>
          </div>

          <div>
            <p className="font-tile text-xs font-bold uppercase tracking-[0.18em] text-[#FFC928]">
              {monthWeekday}
            </p>
            <h2 className="mt-1 font-editorial text-3xl leading-tight text-[#FFF3D9] sm:text-4xl">
              {greeting}
            </h2>
            <p className="mt-0.5 text-sm text-[#A39E93]">
              What&rsquo;s on your mind today?
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center rounded-full border border-[#262626] bg-[#080808]">
            <button
              type="button"
              aria-label="Previous day"
              onClick={() => onChangeDate(addDays(date, -1))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-l-full text-[#A39E93] hover:bg-[#1E1E1E] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              disabled={isToday}
              onClick={() => onChangeDate(today)}
              className="px-3 py-1.5 font-tile text-[11px] font-bold uppercase tracking-wider text-[#FFF3D9] disabled:text-[#FFC928] cursor-pointer disabled:cursor-default"
            >
              {isToday ? 'Today' : date}
            </button>
            <button
              type="button"
              aria-label="Next day"
              onClick={() => onChangeDate(addDays(date, 1))}
              className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-r-full text-[#A39E93] hover:bg-[#1E1E1E] hover:text-[#FFF3D9] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={onNewEntry}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#FFC928] px-5 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>New Entry</span>
          </button>
        </div>
      </div>
    </section>
  );
}
