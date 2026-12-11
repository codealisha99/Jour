import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { isValidDateString, parseDateString } from '@jour/shared';

export function DayStubPage() {
  const { date = '' } = useParams<{ date: string }>();

  if (!isValidDateString(date)) {
    return (
      <div className="rounded-2xl border border-[#E7E0D6] bg-white p-8">
        <h1 className="font-editorial text-3xl">Invalid date</h1>
        <p className="mt-2 text-sm text-[#57534E]">
          The requested date &ldquo;{date}&rdquo; is not a valid calendar date.
        </p>
        <Link
          to="/calendar"
          className="mt-4 inline-flex items-center gap-2 text-sm font-medium text-[#1C1917] underline underline-offset-4"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to calendar
        </Link>
      </div>
    );
  }

  const { year, month, day } = parseDateString(date);
  const formatted = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));

  return (
    <div className="space-y-6">
      <Link
        to="/calendar"
        className="inline-flex items-center gap-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to calendar</span>
      </Link>

      <div className="rounded-3xl border border-[#E7E0D6] bg-white p-8">
        <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#78716C]">{date}</p>
        <h1 className="mt-2 font-editorial text-4xl text-[#1C1917]">{formatted}</h1>
        <p className="mt-3 text-sm text-[#57534E]">
          Daily journal sections, rich-text notes, and autosave will be wired here in Milestone 3.
        </p>
      </div>
    </div>
  );
}
