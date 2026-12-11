import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { signIn, signUp } from '../lib/auth-client.js';
import { JourLogoMark } from '../components/ui/JourLogoMark.js';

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
    <div className="min-h-screen flex flex-col justify-center bg-[#080808] px-4 py-12">
      <div className="mx-auto w-full max-w-md rounded-3xl bg-[#FFF3D9] p-8 text-[#080808] shadow-xl">
        <Link to="/" className="inline-flex items-center gap-2.5 font-tile text-2xl font-bold tracking-tight text-[#080808]">
          <JourLogoMark size={30} />
          <span>JOUR</span>
        </Link>
        <h1 className="mt-4 font-editorial text-4xl text-[#080808]">Begin your archive</h1>
        <p className="mt-1 text-sm text-[#44403C]">
          Create your personal calendar and life journal.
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
            <label htmlFor="reg-name" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
              Name
            </label>
            <input
              id="reg-name"
              type="text"
              required
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none transition-colors focus:border-[#080808] focus:bg-white"
              placeholder="Alisha"
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
              Email
            </label>
            <input
              id="reg-email"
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
            <label htmlFor="reg-password" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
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
              className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none transition-colors focus:border-[#080808] focus:bg-white"
              placeholder="At least 8 characters"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-full bg-[#080808] py-3 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <div className="my-5 flex items-center gap-3">
          <div className="h-px flex-1 bg-[#080808]/15" />
          <span className="font-tile text-[11px] font-bold uppercase tracking-wider text-[#57534E]">or</span>
          <div className="h-px flex-1 bg-[#080808]/15" />
        </div>

        <button
          type="button"
          onClick={handleGoogleSignUp}
          className="w-full rounded-full border border-[#080808]/25 bg-white/70 py-2.5 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-colors hover:bg-white cursor-pointer"
        >
          Continue with Google
        </button>

        <p className="mt-6 text-center text-sm text-[#44403C]">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-[#080808] underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
