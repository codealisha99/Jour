import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signIn } from '../lib/auth-client.js';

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
    <div className="min-h-screen flex flex-col justify-center bg-[#FAF7F2] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E7E0D6] bg-white p-8 shadow-xs">
        <Link to="/" className="font-editorial text-3xl tracking-tight text-[#1C1917]">
          JOUR
        </Link>
        <h1 className="mt-4 font-editorial text-3xl text-[#1C1917]">Welcome back</h1>
        <p className="mt-1 text-sm text-[#78716C]">
          Sign in to continue your daily archive.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-sm font-medium text-[#44403C]">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#1C1917] focus:bg-white"
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-sm font-medium text-[#44403C]">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#1C1917] focus:bg-white"
              placeholder="••••••••"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#1C1917] py-2.5 text-sm font-medium text-[#FAF7F2] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E7E0D6]" />
          <span className="text-xs uppercase tracking-wider text-[#78716C]">or</span>
          <div className="h-px flex-1 bg-[#E7E0D6]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          className="w-full rounded-full border border-[#D6CFC4] bg-white py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF] cursor-pointer"
        >
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-[#78716C]">
          New to JOUR?{' '}
          <Link to="/register" className="font-medium text-[#1C1917] underline underline-offset-4">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
