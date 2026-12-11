import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Calendar, LogOut, Search, Settings } from 'lucide-react';
import { signOut, useSession } from '../lib/auth-client.js';

export function AppShell() {
  const { data: session } = useSession();
  const navigate = useNavigate();

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1C1917]">
      <header className="sticky top-0 z-30 border-b border-[#E7E0D6] bg-[#FAF7F2]/90 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to="/calendar"
              className="flex items-baseline gap-2.5 group"
            >
              <span className="font-editorial text-2xl tracking-tight text-[#1C1917]">
                JOUR
              </span>
              <span className="hidden sm:inline text-xs tracking-wide text-[#78716C]">
                Every day, a story.
              </span>
            </Link>

            <nav className="flex items-center gap-1 sm:gap-2">
              <NavLink
                to="/calendar"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'text-[#57534E] hover:bg-[#EFE9DF]'
                  }`
                }
              >
                <Calendar className="h-4 w-4" />
                <span>Calendar</span>
              </NavLink>

              <NavLink
                to="/search"
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-[#1C1917] text-[#FAF7F2]'
                      : 'text-[#57534E] hover:bg-[#EFE9DF]'
                  }`
                }
              >
                <Search className="h-4 w-4" />
                <span className="hidden sm:inline">Archive</span>
              </NavLink>
            </nav>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {session?.user && (
              <span className="hidden md:inline text-sm text-[#57534E]">
                {session.user.name}
              </span>
            )}
            <NavLink
              to="/settings"
              aria-label="Account settings"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#1C1917] text-[#FAF7F2]'
                    : 'text-[#57534E] hover:bg-[#EFE9DF]'
                }`
              }
            >
              <Settings className="h-4 w-4" />
              <span className="hidden sm:inline">Settings</span>
            </NavLink>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E7E0D6] bg-white px-3 py-1.5 text-sm font-medium text-[#57534E] transition-colors hover:bg-[#EFE9DF] hover:text-[#1C1917] cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
