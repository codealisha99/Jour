import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, Camera, Heart, Sparkles } from 'lucide-react';
import { useSession } from '../lib/auth-client.js';

const SHOWCASE_TILES: Array<{
  num: string;
  bg: string;
  title?: string;
  icon?: 'learning' | 'memories' | 'media';
  empty?: boolean;
}> = [
  { num: '', bg: '#080808', empty: true },
  { num: '', bg: '#080808', empty: true },
  { num: '01', bg: '#FFF3D9' },
  { num: '02', bg: '#FFF3D9' },
  { num: '03', bg: '#477FEA', title: 'STUDY NOTES', icon: 'learning' },
  { num: '04', bg: '#FFF3D9' },
  { num: '05', bg: '#FFF3D9' },
  { num: '06', bg: '#FFF3D9' },
  { num: '07', bg: '#FFF3D9' },
  { num: '08', bg: '#FFF3D9' },
  { num: '09', bg: '#F52D45', title: 'DINNER PARTY', icon: 'memories' },
  { num: '10', bg: '#FFE58F', title: 'FIRST FROST', icon: 'media' },
  { num: '11', bg: '#FFF3D9' },
  { num: '12', bg: '#FFC928', title: 'SHIPPED V1' },
];

export function LandingPage() {
  const { data: session, isPending } = useSession();

  if (!isPending && session?.user) {
    return <Navigate to="/calendar" replace />;
  }

  return (
    <div className="min-h-screen bg-[#080808] text-[#FFF3D9]">
      <header className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-baseline gap-3">
          <span className="font-tile text-2xl font-bold tracking-tight text-[#FFF3D9]">
            JOUR
          </span>
          <span className="hidden sm:inline font-editorial italic text-sm text-[#A39E93]">
            Personal Archive
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/login"
            className="rounded-full border border-[#262626] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9]"
          >
            Log in
          </Link>
          <Link
            to="/register"
            className="rounded-full bg-[#FFF3D9] px-5 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-transform hover:-translate-y-0.5"
          >
            Sign up
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        <section className="max-w-3xl">
          <p className="mb-4 font-tile text-xs font-bold uppercase tracking-[0.22em] text-[#FFC928]">
            Calendar &middot; Journal &middot; Life Archive
          </p>
          <h1 className="font-editorial text-6xl leading-[0.98] tracking-tight text-[#FFF3D9] sm:text-8xl">
            Every day, a story.
          </h1>
          <p className="mt-6 text-base leading-relaxed text-[#A39E93] sm:text-xl">
            Every date is a compartment of your life. Document what you study, build,
            photograph, and remember—one day at a time—inside a bold editorial calendar
            built to last for years.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 rounded-full bg-[#FFC928] px-6 py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-transform hover:-translate-y-0.5"
            >
              <span>Start your archive</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#141414] px-6 py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9]"
            >
              <span>Sign in to your calendar</span>
            </Link>
          </div>
        </section>

        {/* Poster-Grid Calendar Preview */}
        <section className="mt-16">
          <div className="mb-4 flex items-center justify-between">
            <span className="font-tile text-[11px] font-bold uppercase tracking-[0.2em] text-[#A39E93]">
              Black Canvas &middot; Cream Tiles &middot; Living Stories
            </span>
            <span className="font-editorial italic text-sm text-[#A39E93]">
              December Preview
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 sm:gap-3.5">
            {SHOWCASE_TILES.map((tile, idx) =>
              tile.empty ? (
                <div key={idx} className="min-h-[64px] sm:min-h-[112px]" />
              ) : (
                <div
                  key={idx}
                  style={{ backgroundColor: tile.bg }}
                  className="flex min-h-[64px] sm:min-h-[112px] flex-col justify-between rounded-xl sm:rounded-2xl p-2 sm:p-3.5 text-[#080808]"
                >
                  <div className="flex items-start justify-between">
                    <span className="font-tile text-sm sm:text-2xl font-bold leading-none">
                      {tile.num}
                    </span>
                    {tile.icon === 'learning' && <BookOpen className="hidden sm:block h-4 w-4" />}
                    {tile.icon === 'memories' && <Heart className="hidden sm:block h-4 w-4" />}
                    {tile.icon === 'media' && <Camera className="hidden sm:block h-4 w-4" />}
                  </div>
                  {tile.title && (
                    <span className="hidden sm:block font-tile text-[11px] font-bold uppercase leading-tight tracking-tight">
                      {tile.title}
                    </span>
                  )}
                </div>
              )
            )}
          </div>
        </section>

        {/* Feature Cards */}
        <section className="mt-16 grid gap-4 md:grid-cols-3">
          <div className="rounded-3xl bg-[#FFF3D9] p-6 text-[#080808]">
            <CalendarDays className="h-5 w-5 text-[#F52D45]" />
            <h2 className="mt-4 font-editorial text-3xl">Dedicated daily pages</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#44403C]">
              Select any tile to open its private container for learning notes, project
              logs, memories, and reflections.
            </p>
          </div>
          <div className="rounded-3xl bg-[#477FEA] p-6 text-[#080808]">
            <Camera className="h-5 w-5 text-[#080808]" />
            <h2 className="mt-4 font-editorial text-3xl">Media as a first-class memory</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#080808]/80">
              Attach photographs, videos, voice recordings, and documents directly to the
              days they belong to.
            </p>
          </div>
          <div className="rounded-3xl bg-[#FFC928] p-6 text-[#080808]">
            <BookOpen className="h-5 w-5 text-[#080808]" />
            <h2 className="mt-4 font-editorial text-3xl">Private by default</h2>
            <p className="mt-2 text-sm leading-relaxed text-[#080808]/80">
              Keep everything private, or publish selected days, sections, and photos with
              revocable links.
            </p>
          </div>
        </section>

        <footer className="mt-20 flex items-center justify-between border-t border-[#1E1E1E] pt-8 text-xs text-[#6E6A61]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#FFC928]" />
            JOUR &mdash; Every day, a story.
          </span>
          <span>Cloudflare Workers, D1 &amp; R2</span>
        </footer>
      </main>
    </div>
  );
}
