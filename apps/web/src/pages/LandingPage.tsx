import { useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, BookOpen, Camera, Heart, Sparkles } from 'lucide-react';
import { useSession } from '../lib/auth-client.js';
import { useEditorialReveal } from '../lib/motion.js';
import { JourLogoMark } from '../components/ui/JourLogoMark.js';

interface ShowcaseTile {
  num: string;
  bg: string;
  title?: string;
  category?: string;
  excerpt?: string;
  icon?: 'learning' | 'memories' | 'media';
  empty?: boolean;
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const SHOWCASE_TILES: ShowcaseTile[] = [
  { num: '', bg: '#080808', empty: true },
  { num: '', bg: '#080808', empty: true },
  { num: '01', bg: '#FFF3D9' },
  { num: '02', bg: '#FFF3D9' },
  {
    num: '03',
    bg: '#477FEA',
    title: 'STUDY NOTES',
    category: 'Learning',
    excerpt: 'Studied PostgreSQL indexing, Drizzle schemas, and zero-downtime migrations.',
    icon: 'learning',
  },
  { num: '04', bg: '#FFF3D9' },
  { num: '05', bg: '#FFF3D9' },
  { num: '06', bg: '#FFF3D9' },
  { num: '07', bg: '#FFF3D9' },
  { num: '08', bg: '#FFF3D9' },
  {
    num: '09',
    bg: '#F52D45',
    title: 'DINNER PARTY',
    category: 'Memories',
    excerpt: 'Cooked roasted tomato soup for friends; stayed up talking until midnight.',
    icon: 'memories',
  },
  {
    num: '10',
    bg: '#FFE58F',
    title: 'FIRST FROST',
    category: 'Photos & Videos',
    excerpt: 'Morning walk through the park—attached 4 film photographs and a voice memo.',
    icon: 'media',
  },
  { num: '11', bg: '#FFF3D9' },
  {
    num: '12',
    bg: '#FFC928',
    title: 'SHIPPED V1',
    category: 'Work & Projects',
    excerpt: 'Deployed the new editorial calendar grid and verified all integration tests.',
  },
];

export function LandingPage() {
  const { data: session, isPending } = useSession();
  const [selectedNum, setSelectedNum] = useState<string>('03');
  const landingRef = useRef<HTMLDivElement | null>(null);

  useEditorialReveal(landingRef, [isPending]);

  if (!isPending && session?.user) {
    return <Navigate to="/calendar" replace />;
  }

  const activeTile =
    SHOWCASE_TILES.find((t) => t.num === selectedNum && t.title) ?? SHOWCASE_TILES[4]!;

  return (
    <div ref={landingRef} className="min-h-screen bg-[#080808] text-[#FFF3D9]">
      <header className="border-b border-[#1A1A1A]">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <JourLogoMark size={30} />
            <span className="font-tile text-2xl font-bold tracking-tight text-[#FFF3D9]">
              JOUR
            </span>
            <span className="hidden sm:inline border-l border-[#262626] pl-3 font-editorial italic text-base text-[#A39E93]">
              Personal Life Archive
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/dashboard"
              className="rounded-full bg-[#FFC928] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-transform hover:-translate-y-0.5"
            >
              Open Dashboard
            </Link>
            <Link
              to="/login"
              className="rounded-full border border-[#2A2A2A] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9]"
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
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-20 pt-10 sm:px-6 sm:pt-14">
        {/* Editorial Split Hero */}
        <section className="grid items-start gap-10 lg:grid-cols-12 lg:gap-12">
          <div data-motion="reveal" className="lg:col-span-6 lg:pt-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#262626] bg-[#121212] px-3.5 py-1.5">
              <span className="h-2 w-2 rounded-full bg-[#FFC928]" aria-hidden="true" />
              <span className="font-tile text-[10px] font-bold uppercase tracking-[0.22em] text-[#FFF3D9]">
                Calendar &middot; Journal &middot; Archive
              </span>
            </div>

            <h1 className="mt-6 font-editorial text-6xl leading-[0.94] tracking-tight text-[#FFF3D9] sm:text-7xl xl:text-8xl">
              Every day,
              <br />
              <span className="italic text-[#FFE58F]">a story.</span>
            </h1>

            <p className="mt-6 max-w-xl text-base leading-relaxed text-[#A39E93] sm:text-lg">
              Every date is a compartment of your life. Document what you study, build,
              photograph, and remember—one day at a time—inside a quiet editorial calendar
              made to revisit years from now.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link
                to="/register"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#FFC928] px-6 py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-transform hover:-translate-y-0.5"
              >
                <span>Start your archive</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                to="/login"
                className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#2A2A2A] bg-[#141414] px-6 py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9]"
              >
                <span>Sign in</span>
              </Link>
            </div>

            <div className="mt-10 grid grid-cols-3 gap-4 border-t border-[#1E1E1E] pt-6">
              <div>
                <p className="font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]">
                  365 Pages
                </p>
                <p className="mt-1 text-xs text-[#A39E93]">One dedicated folio per date</p>
              </div>
              <div>
                <p className="font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]">
                  Markdown + Media
                </p>
                <p className="mt-1 text-xs text-[#A39E93]">Notes, photos, audio &amp; docs</p>
              </div>
              <div>
                <p className="font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]">
                  Private First
                </p>
                <p className="mt-1 text-xs text-[#A39E93]">Granular revocable sharing</p>
              </div>
            </div>
          </div>

          {/* Framed Interactive Calendar Specimen */}
          <div
            data-motion="reveal"
            className="lg:col-span-6 rounded-3xl border border-[#222222] bg-[#101010] p-4 sm:p-6 shadow-2xl"
          >
            <div className="mb-4 flex items-baseline justify-between border-b border-[#1E1E1E] pb-3">
              <div className="flex items-baseline gap-2.5">
                <span className="font-tile text-xl font-bold tracking-tight text-[#FFF3D9]">
                  DEC
                </span>
                <span className="font-editorial italic text-lg text-[#A39E93]">
                  December Specimen
                </span>
              </div>
              <span className="font-tile text-[10px] font-bold uppercase tracking-[0.18em] text-[#A39E93]">
                Tap colored tiles
              </span>
            </div>

            <div className="mb-2 grid grid-cols-7 gap-2 text-center">
              {WEEKDAYS.map((wd, idx) => (
                <span
                  key={idx}
                  className="font-tile text-[10px] font-bold tracking-[0.18em] text-[#A39E93]"
                >
                  {wd}
                </span>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-2">
              {SHOWCASE_TILES.map((tile, idx) =>
                tile.empty ? (
                  <div key={idx} className="min-h-[60px] sm:min-h-[82px]" />
                ) : (
                  <button
                    key={idx}
                    type="button"
                    disabled={!tile.title}
                    aria-pressed={tile.title ? selectedNum === tile.num : undefined}
                    aria-label={
                      tile.title
                        ? `Preview day ${tile.num}: ${tile.title}`
                        : `Day ${tile.num}`
                    }
                    onClick={() => tile.title && setSelectedNum(tile.num)}
                    style={{ backgroundColor: tile.bg }}
                    className={`flex min-h-[60px] sm:min-h-[82px] flex-col justify-between rounded-xl p-2 text-left text-[#080808] transition-transform duration-150 ${
                      tile.title ? 'cursor-pointer hover:-translate-y-0.5' : 'cursor-default'
                    } ${
                      selectedNum === tile.num
                        ? 'ring-2 ring-[#FFF3D9] ring-offset-2 ring-offset-[#101010]'
                        : ''
                    }`}
                  >
                    <div className="flex items-start justify-between w-full">
                      <span className="font-tile text-sm sm:text-base font-bold leading-none">
                        {tile.num}
                      </span>
                      {tile.icon === 'learning' && (
                        <BookOpen className="hidden sm:block h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {tile.icon === 'memories' && (
                        <Heart className="hidden sm:block h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {tile.icon === 'media' && (
                        <Camera className="hidden sm:block h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </div>
                    {tile.title && (
                      <span className="hidden sm:block font-tile text-[9px] font-bold uppercase leading-tight tracking-tight">
                        {tile.title}
                      </span>
                    )}
                  </button>
                )
              )}
            </div>

            {/* Integrated Compartment Inspector */}
            <div className="mt-4 rounded-2xl border border-[#242424] bg-[#080808] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="rounded-full px-2.5 py-0.5 font-tile text-[10px] font-bold uppercase tracking-wider text-[#080808]"
                    style={{ backgroundColor: activeTile.bg }}
                  >
                    DEC {activeTile.num} &middot; {activeTile.category}
                  </span>
                  <span className="font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]">
                    {activeTile.title}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#A39E93]">{activeTile.excerpt}</p>
              </div>
              <Link
                to="/register"
                className="shrink-0 rounded-full bg-[#FFF3D9] px-4 py-2 text-center font-tile text-[10px] font-bold uppercase tracking-wider text-[#080808] hover:bg-[#FFE9BE]"
              >
                Open yours
              </Link>
            </div>
          </div>
        </section>

        {/* Numbered Editorial Pillars */}
        <section className="mt-20 grid gap-6 border-t border-[#1E1E1E] pt-12 md:grid-cols-3">
          <div className="space-y-2.5">
            <span className="font-mono text-xs font-medium text-[#F52D45]">01 / ARCHIVE</span>
            <h2 className="font-editorial text-3xl text-[#FFF3D9]">Dedicated daily pages</h2>
            <p className="text-sm leading-relaxed text-[#A39E93]">
              Select any calendar tile to open its private container for study notes, project
              logs, memories, and reflections.
            </p>
          </div>
          <div className="space-y-2.5">
            <span className="font-mono text-xs font-medium text-[#477FEA]">02 / MEDIA</span>
            <h2 className="font-editorial text-3xl text-[#FFF3D9]">Photography &amp; voice</h2>
            <p className="text-sm leading-relaxed text-[#A39E93]">
              Attach photographs, videos, voice recordings, and documents directly to the dates
              they belong to—stored in Cloudflare R2.
            </p>
          </div>
          <div className="space-y-2.5">
            <span className="font-mono text-xs font-medium text-[#FFC928]">03 / PRIVACY</span>
            <h2 className="font-editorial text-3xl text-[#FFF3D9]">Private by default</h2>
            <p className="text-sm leading-relaxed text-[#A39E93]">
              Keep every memory private, or publish selected days, sections, and photos with
              revocable links.
            </p>
          </div>
        </section>

        <footer className="mt-20 flex flex-wrap items-center justify-between gap-3 border-t border-[#1E1E1E] pt-8 text-xs text-[#A39E93]">
          <span className="inline-flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#FFC928]" aria-hidden="true" />
            JOUR &mdash; Every day, a story.
          </span>
          <span>Cloudflare Workers, Neon PostgreSQL &amp; R2</span>
        </footer>
      </main>
    </div>
  );
}
