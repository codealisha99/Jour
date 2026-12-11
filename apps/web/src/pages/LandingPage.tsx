import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, Camera, Sparkles } from 'lucide-react';
import { MONTH_THEMES } from '@jour/shared';
import { useSession } from '../lib/auth-client.js';

export function LandingPage() {
  const { data: session, isPending } = useSession();

  if (!isPending && session?.user) {
    return <Navigate to="/calendar" replace />;
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-baseline gap-3">
          <span className="font-editorial text-3xl tracking-tight">JOUR</span>
          <span className="hidden sm:inline text-xs uppercase tracking-widest text-[#78716C]">
            Personal Archive
          </span>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="rounded-full px-4 py-2 text-sm font-medium text-[#44403C] transition-colors hover:bg-[#EFE9DF]"
          >
            Log in
          </Link>
          <Link
            to="/register"
            className="rounded-full bg-[#1C1917] px-5 py-2 text-sm font-medium text-[#FAF7F2] transition-opacity hover:opacity-90"
          >
            Sign up
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-16">
        <section className="max-w-3xl">
          <p className="mb-4 text-xs font-medium uppercase tracking-[0.2em] text-[#78716C]">
            Calendar &middot; Journal &middot; Life Archive
          </p>
          <h1 className="font-editorial text-5xl leading-[1.05] tracking-tight sm:text-7xl">
            Every day, a story.
          </h1>
          <p className="mt-6 text-lg leading-relaxed text-[#57534E] sm:text-xl">
            Every date is a compartment of your life. Document what you study, build,
            photograph, and remember—one day at a time—inside an editorial calendar
            built to last for years.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#1C1917] px-6 py-3 text-sm font-medium text-[#FAF7F2] transition-transform hover:-translate-y-0.5"
            >
              <span>Start your archive</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border border-[#D6CFC4] bg-white px-6 py-3 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF]"
            >
              <span>Sign in to your calendar</span>
            </Link>
          </div>
        </section>

        {/* 12-Month Editorial Calendar Preview */}
        <section className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-[0.18em] text-[#78716C]">
              Twelve Months, Twelve Identities
            </span>
            <span className="text-xs text-[#78716C]">2026 Overview</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {MONTH_THEMES.map((m) => (
              <div
                key={m.month}
                className="rounded-2xl border border-[#E7E0D6] p-4 transition-transform hover:-translate-y-0.5"
                style={{ backgroundColor: m.surface }}
              >
                <div className="flex items-baseline justify-between">
                  <span
                    className="font-editorial text-2xl tracking-tight"
                    style={{ color: m.accent }}
                  >
                    {m.shortName}
                  </span>
                  <span className="text-xs font-medium opacity-70" style={{ color: m.ink }}>
                    {m.name}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-7 gap-1 opacity-60">
                  {Array.from({ length: 28 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="h-2 rounded-xs"
                      style={{
                        backgroundColor: idx === 10 || idx === 17 ? m.accent : '#E7E0D6',
                      }}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Daily Journal Preview */}
        <section className="mt-16 grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-6">
            <CalendarDays className="h-5 w-5 text-[#B91C1C]" />
            <h2 className="mt-4 font-editorial text-2xl">Dedicated daily pages</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Select any date to open its private container for learning notes, project
              logs, memories, and reflections.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-6">
            <Camera className="h-5 w-5 text-[#0D9488]" />
            <h2 className="mt-4 font-editorial text-2xl">Media as a first-class memory</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Attach photographs, videos, voice recordings, and documents directly to the
              days they belong to.
            </p>
          </div>
          <div className="rounded-2xl border border-[#E7E0D6] bg-white p-6">
            <BookOpen className="h-5 w-5 text-[#2563EB]" />
            <h2 className="mt-4 font-editorial text-2xl">Private by default, shareable by choice</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#57534E]">
              Keep everything private, or publish selected days, sections, and photos with
              revocable links.
            </p>
          </div>
        </section>

        <footer className="mt-20 flex items-center justify-between border-t border-[#E7E0D6] pt-8 text-xs text-[#78716C]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5" />
            JOUR &mdash; Every day, a story.
          </span>
          <span>Built on Cloudflare Workers, D1 &amp; R2</span>
        </footer>
      </main>
    </div>
  );
}
