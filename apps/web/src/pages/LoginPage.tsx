import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signIn } from '../lib/auth-client.js';
import { JourLogoMark } from '../components/ui/JourLogoMark.js';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: { pathname?: string } } | null)?.from?.pathname || '/calendar';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const result = await signIn.email({ email, password });
      if (result.error) {
        setError(result.error.message || 'Invalid email or password');
        return;
      }
      navigate(from, { replace: true });
    } catch {
      setError('Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleLogin() {
    setError(null);
    await signIn.social({
      provider: 'google',
      callbackURL: `${window.location.origin}/calendar`,
    });
  }

  return (
    <div className="min-h-screen flex flex-col justify-center bg-[#080808] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-3xl bg-[#FFF3D9] p-8 text-[#080808] shadow-xl">
        <Link to="/" className="inline-flex items-center gap-2.5 font-tile text-2xl font-bold tracking-tight text-[#080808]">
          <JourLogoMark size={30} />
          <span>JOUR</span>
        </Link>
        <h1 className="mt-4 font-editorial text-4xl text-[#080808]">Welcome back</h1>
        <p className="mt-1 text-sm text-[#44403C]">
          Sign in to continue your daily archive.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-2xl bg-[#F52D45] px-4 py-3 text-sm font-medium text-[#080808]"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none transition-colors focus:border-[#080808] focus:bg-white"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none transition-colors focus:border-[#080808] focus:bg-white"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#080808] py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#080808]/15" />
          <span className="font-tile text-[11px] font-bold uppercase tracking-wider text-[#57534E]">or</span>
          <div className="h-px flex-1 bg-[#080808]/15" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full rounded-full border border-[#080808]/25 bg-white/70 py-2.5 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-colors hover:bg-white cursor-pointer"
        >
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-[#44403C]">
          New to JOUR?{' '}
          <Link to="/register" className="font-semibold text-[#080808] underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
