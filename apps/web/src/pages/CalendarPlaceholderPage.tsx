import { Link } from 'react-router-dom';
import { Calendar as CalendarIcon, Settings } from 'lucide-react';
import { getTodayLocalDateString } from '@jour/shared';
import { useSession } from '../lib/auth-client.js';

export function CalendarPlaceholderPage() {
  const { data: session } = useSession();
  const today = getTodayLocalDateString();

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-[#E7E0D6] bg-white p-8">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.18em] text-[#78716C]">
          <CalendarIcon className="h-4 w-4" />
          <span>Authenticated Shell &middot; {today}</span>
        </div>
        <h1 className="mt-3 font-editorial text-4xl text-[#1C1917]">
          Welcome to JOUR, {session?.user?.name ?? 'Writer'}.
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#57534E]">
          Your account and session are active. In Milestone 2, this view becomes your
          interactive 12-month &amp; monthly editorial calendar connected to Cloudflare D1.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            to="/settings"
            className="inline-flex items-center gap-2 rounded-full border border-[#D6CFC4] bg-[#FAF7F2] px-4 py-2 text-sm font-medium text-[#1C1917] hover:bg-[#EFE9DF]"
          >
            <Settings className="h-4 w-4" />
            <span>Manage account settings</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
