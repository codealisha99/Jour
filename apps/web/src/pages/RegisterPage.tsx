import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signIn, signUp } from '../lib/auth-client.js';

export function RegisterPage() {
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      const result = await signUp.email({ name, email, password });
      if (result.error) {
        setError(result.error.message || 'Could not create account');
        return;
      }
      navigate('/calendar', { replace: true });
    } catch {
      setError('Unable to register. Please try again.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignUp() {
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
        <h1 className="mt-4 font-editorial text-3xl text-[#1C1917]">Begin your archive</h1>
        <p className="mt-1 text-sm text-[#78716C]">
          Create your personal calendar and life journal.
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
            <label htmlFor="reg-name" className="block text-sm font-medium text-[#44403C]">
              Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#1C1917] focus:bg-white"
              placeholder="Alisha"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-sm font-medium text-[#44403C]">
              Email
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block text-sm font-medium text-[#44403C]">
              Password
            </label>
            <input
              id="reg-password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none transition-colors focus:border-[#1C1917] focus:bg-white"
              placeholder="At least 8 characters"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#1C1917] py-2.5 text-sm font-medium text-[#FAF7F2] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#E7E0D6]" />
          <span className="text-xs uppercase tracking-wider text-[#78716C]">or</span>
          <div className="h-px flex-1 bg-[#E7E0D6]" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignUp}
          className="w-full rounded-full border border-[#D6CFC4] bg-white py-2.5 text-sm font-medium text-[#1C1917] transition-colors hover:bg-[#EFE9DF] cursor-pointer"
        >
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-[#78716C]">
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-[#1C1917] underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
