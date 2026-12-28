import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, LogOut, Search, Settings, User } from 'lucide-react';
import { signOut, useSession } from '../../lib/auth-client.js';
import { JourLogoMark } from '../ui/JourLogoMark.js';

export function DashboardNavbar() {
  const { data: session } = useSession();
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuOpen(false);
    }
    document.addEventListener('mousedown', onDocClick);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  async function handleLogout() {
    setMenuOpen(false);
    await signOut();
    navigate('/login', { replace: true });
  }

  const userName = session?.user?.name || 'Archive User';
  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'J';

  return (
    <header className="sticky top-0 z-30 border-b border-[#1A1A1A] bg-[#080808]/95 backdrop-blur-sm">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            to="/dashboard"
            className="flex items-center gap-2.5 rounded-full py-1 pr-1"
          >
            <JourLogoMark size={28} />
            <span className="font-tile text-xl font-bold tracking-tight text-[#FFF3D9]">
              JOUR
            </span>
          </Link>
          <span
            aria-hidden="true"
            className="hidden sm:inline-block h-4 w-px bg-[#262626]"
          />
          <span className="hidden sm:inline font-editorial italic text-sm text-[#A39E93]">
            Personal Life Archive
          </span>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          <Link
            to="/search"
            aria-label="Search archive"
            className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-full border border-[#242424] bg-[#141414] text-[#A39E93] transition-colors hover:border-[#FFF3D9] hover:text-[#FFF3D9]"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </Link>

          <Link
            to="/calendar"
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#242424] bg-[#141414] px-3.5 py-1.5 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFF3D9]"
          >
            <Calendar className="h-3.5 w-3.5 text-[#FFC928]" aria-hidden="true" />
            <span className="hidden sm:inline">View Calendar</span>
            <span className="sm:hidden">Calendar</span>
          </Link>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-label="User profile menu"
              onClick={() => setMenuOpen((o) => !o)}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#242424] bg-[#141414] pl-1.5 pr-3 py-1 text-xs font-medium text-[#FFF3D9] transition-colors hover:border-[#FFF3D9] cursor-pointer"
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#FFF3D9] font-tile text-[10px] font-bold text-[#080808]">
                {initials}
              </span>
              <span className="hidden md:inline max-w-[110px] truncate">{userName}</span>
            </button>

            {menuOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-52 rounded-2xl border border-[#262626] bg-[#141414] p-1.5 shadow-xl"
              >
                <div className="border-b border-[#222222] px-3 py-2">
                  <p className="truncate font-tile text-xs font-bold text-[#FFF3D9]">
                    {userName}
                  </p>
                  {session?.user?.email && (
                    <p className="truncate text-[11px] text-[#A39E93]">
                      {session.user.email}
                    </p>
                  )}
                </div>

                <Link
                  role="menuitem"
                  to="/settings"
                  onClick={() => setMenuOpen(false)}
                  className="mt-1 flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#FFF3D9] hover:bg-[#1E1E1E]"
                >
                  <Settings className="h-3.5 w-3.5 text-[#A39E93]" aria-hidden="true" />
                  <span>Account &amp; Settings</span>
                </Link>
                <Link
                  role="menuitem"
                  to="/calendar"
                  onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs text-[#FFF3D9] hover:bg-[#1E1E1E]"
                >
                  <User className="h-3.5 w-3.5 text-[#A39E93]" aria-hidden="true" />
                  <span>Calendar Overview</span>
                </Link>
                <button
                  role="menuitem"
                  type="button"
                  onClick={() => void handleLogout()}
                  className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs text-[#F52D45] hover:bg-[#F52D45]/10 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Log out</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
