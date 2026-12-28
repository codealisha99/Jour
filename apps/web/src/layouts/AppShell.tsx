import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Calendar, LayoutGrid, LogOut, Search, Settings } from 'lucide-react';
import { signOut, useSession } from '../lib/auth-client.js';
import { JourLogoMark } from '../components/ui/JourLogoMark.js';

export function AppShell() {
  const { data: session } = useSession();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#080808] text-[#FFF3D9]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#FFC928] focus:px-4 focus:py-2 focus:font-tile focus:text-xs focus:font-bold focus:uppercase focus:tracking-wider focus:text-[#080808]"
      >
        Skip to main content
      </a>

      <header className="sticky top-0 z-30 border-b border-[#1E1E1E] bg-[#080808]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex items-center gap-3 sm:gap-7">
            <Link
              to="/calendar"
              className="flex items-center gap-2.5 rounded-full py-1 pr-1 group"
            >
              <JourLogoMark size={28} />
              <span className="font-tile text-xl font-bold tracking-tight text-[#FFF3D9]">
                JOUR
              </span>
              <span className="hidden md:inline font-editorial italic text-sm text-[#A39E93]">
                Every day, a story.
              </span>
            </Link>

            <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
              <NavLink
                to="/dashboard"
                className={({ isActive }) =>
                  `inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-[#FFF3D9] text-[#080808]'
                      : 'text-[#A39E93] hover:bg-[#181818] hover:text-[#FFF3D9]'
                  }`
                }
              >
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Dashboard</span>
              </NavLink>

              <NavLink
                to="/calendar"
                className={({ isActive }) =>
                  `inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-[#FFF3D9] text-[#080808]'
                      : 'text-[#A39E93] hover:bg-[#181818] hover:text-[#FFF3D9]'
                  }`
                }
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Calendar</span>
              </NavLink>

              <NavLink
                to="/search"
                className={({ isActive }) =>
                  `inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors ${
                    isActive
                      ? 'bg-[#FFF3D9] text-[#080808]'
                      : 'text-[#A39E93] hover:bg-[#181818] hover:text-[#FFF3D9]'
                  }`
                }
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Archive</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {session?.user && (
              <span className="hidden lg:inline text-xs font-medium text-[#A39E93]">
                {session.user.name}
              </span>
            )}
            <NavLink
              to="/settings"
              aria-label="Account settings"
              className={({ isActive }) =>
                `inline-flex min-h-[38px] items-center gap-1.5 rounded-full px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider transition-colors ${
                  isActive
                    ? 'bg-[#FFF3D9] text-[#080808]'
                    : 'text-[#A39E93] hover:bg-[#181818] hover:text-[#FFF3D9]'
                }`
              }
            >
              <Settings className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Settings</span>
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              aria-label="Log out"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#2A2A2A] bg-[#141414] px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider text-[#A39E93] transition-colors hover:border-[#FFF3D9] hover:text-[#FFF3D9] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8 outline-none"
      >
        <Outlet />
      </main>
    </div>
  );
}
