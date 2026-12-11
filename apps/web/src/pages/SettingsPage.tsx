import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Link2, Trash2 } from 'lucide-react';
import type { ShareDto, UserProfile } from '@jour/shared';
import { apiRequest, ApiClientError } from '../services/api.js';
import { signOut } from '../lib/auth-client.js';

export function SettingsPage() {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [isPublicProfile, setIsPublicProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [shares, setShares] = useState<ShareDto[]>([]);
  const [shareMonth, setShareMonth] = useState('2026-12');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<UserProfile>('/api/account'),
      apiRequest<ShareDto[]>('/api/shares'),
    ])
      .then(([data, shareList]) => {
        if (!active) return;
        setProfile(data);
        setName(data.name ?? '');
        setUsername(data.username ?? '');
        setBio(data.bio ?? '');
        setIsPublicProfile(Boolean(data.isPublicProfile));
        setShares(shareList);
      })
      .catch((err) => {
        if (!active) return;
        setStatus({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to load account',
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setStatus(null);
    setSaving(true);
    try {
      const updated = await apiRequest<UserProfile>('/api/account', {
        method: 'PATCH',
        body: JSON.stringify({
          name: name.trim(),
          username: username.trim() ? username.trim().toLowerCase() : null,
          bio: bio.trim() ? bio.trim() : null,
          isPublicProfile,
        }),
      });
      setProfile(updated);
      setStatus({ type: 'success', text: 'Account settings saved.' });
    } catch (err) {
      setStatus({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Could not save settings',
      });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="text-sm text-[#78716C]">Loading account settings…</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-editorial text-4xl text-[#1C1917]">Account Settings</h1>
        <p className="mt-1 text-sm text-[#78716C]">
          Manage your profile, public handle, and privacy defaults.
        </p>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-sm ${
            status.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {status.text}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-2xl border border-[#E7E0D6] bg-white p-6 sm:p-8"
      >
        <div>
          <label className="block text-sm font-medium text-[#44403C]">Email</label>
          <input
            type="email"
            disabled
            value={profile?.email ?? ''}
            className="mt-1.5 w-full rounded-xl border border-[#E7E0D6] bg-[#F5F1EA] px-3.5 py-2.5 text-sm text-[#78716C]"
          />
        </div>

        <div>
          <label htmlFor="acc-name" className="block text-sm font-medium text-[#44403C]">
            Display Name
          </label>
          <input
            id="acc-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="acc-username" className="block text-sm font-medium text-[#44403C]">
            Public Handle (optional)
          </label>
          <input
            id="acc-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="alisha"
            className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917] focus:bg-white"
          />
          <p className="mt-1 text-xs text-[#78716C]">
            3–30 lowercase letters, numbers, hyphens, or underscores.
          </p>
        </div>

        <div>
          <label htmlFor="acc-bio" className="block text-sm font-medium text-[#44403C]">
            Bio
          </label>
          <textarea
            id="acc-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short note about your archive…"
            className="mt-1.5 w-full rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3.5 py-2.5 text-sm outline-none focus:border-[#1C1917] focus:bg-white"
          />
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublicProfile}
            onChange={(e) => setIsPublicProfile(e.target.checked)}
            className="h-4 w-4 rounded border-[#D6CFC4] accent-[#1C1917]"
          />
          <span className="text-sm text-[#44403C]">
            Allow public profile page (only explicitly shared days appear)
          </span>
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#1C1917] px-6 py-2.5 text-sm font-medium text-[#FAF7F2] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      {/* Active Sharing Management */}
      <section className="space-y-4 rounded-2xl border border-[#E7E0D6] bg-white p-6 sm:p-8">
        <div>
          <h2 className="font-editorial text-3xl text-[#1C1917]">Public Sharing</h2>
          <p className="mt-1 text-xs text-[#78716C]">
            Create or revoke share links. Only sections and attachments marked Public are visible.
          </p>
          {profile?.isPublicProfile && profile.username && (
            <p className="mt-2 text-xs text-emerald-800">
              Public profile URL:{' '}
              <a
                href={`/u/${profile.username}`}
                target="_blank"
                rel="noopener noreferrer"
                className="underline"
              >
                {window.location.origin}/u/{profile.username}
              </a>
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="month"
            value={shareMonth}
            onChange={(e) => setShareMonth(e.target.value)}
            className="rounded-xl border border-[#D6CFC4] bg-[#FAF7F2] px-3 py-1.5 text-xs"
          />
          <button
            type="button"
            onClick={async () => {
              const created = await apiRequest<ShareDto>('/api/shares', {
                method: 'POST',
                body: JSON.stringify({ shareType: 'month', yearMonth: shareMonth }),
              });
              setShares((prev) => [created, ...prev]);
            }}
            className="rounded-full border border-[#D6CFC4] bg-[#FAF7F2] px-4 py-1.5 text-xs font-medium hover:bg-[#EFE9DF] cursor-pointer"
          >
            Share month
          </button>
          <button
            type="button"
            onClick={async () => {
              const created = await apiRequest<ShareDto>('/api/shares', {
                method: 'POST',
                body: JSON.stringify({ shareType: 'profile' }),
              });
              setShares((prev) => [created, ...prev]);
            }}
            className="rounded-full bg-[#1C1917] px-4 py-1.5 text-xs font-medium text-[#FAF7F2] hover:opacity-90 cursor-pointer"
          >
            Create public archive link
          </button>
        </div>

        {shares.length === 0 ? (
          <p className="text-xs text-[#A8A29E]">No share links created yet.</p>
        ) : (
          <div className="space-y-2">
            {shares.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7E0D6] bg-[#FAF7F2]/60 px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Link2 className="h-3.5 w-3.5 text-[#78716C]" />
                  <span className="font-medium uppercase">{s.shareType}</span>
                  <span className="text-[#57534E]">
                    {s.date ?? s.yearMonth ?? 'Full public archive'}
                  </span>
                  <a
                    href={`/s/${s.publicToken}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-[#2563EB]"
                  >
                    Open
                  </a>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      const updated = await apiRequest<ShareDto>(`/api/shares/${s.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ isActive: !s.isActive }),
                      });
                      setShares((prev) => prev.map((x) => (x.id === s.id ? updated : x)));
                    }}
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium cursor-pointer ${
                      s.isActive
                        ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                        : 'bg-white text-[#78716C] ring-1 ring-[#D6CFC4]'
                    }`}
                  >
                    {s.isActive ? 'Active (Revoke)' : 'Revoked (Restore)'}
                  </button>
                  <button
                    type="button"
                    aria-label="Delete share"
                    onClick={async () => {
                      await apiRequest(`/api/shares/${s.id}`, { method: 'DELETE' });
                      setShares((prev) => prev.filter((x) => x.id !== s.id));
                    }}
                    className="rounded-lg p-1 text-[#78716C] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Danger Zone: Account Deletion */}
      <section className="space-y-3 rounded-2xl border border-red-200 bg-red-50/40 p-6 sm:p-8">
        <h2 className="font-editorial text-2xl text-red-900">Delete Account</h2>
        <p className="text-xs leading-relaxed text-red-800/80">
          Permanently delete your JOUR account, all daily journal entries, notes, tags,
          shares, and stored media files. This action cannot be undone.
        </p>
        <button
          type="button"
          onClick={async () => {
            if (!window.confirm('Permanently delete your account and all journal data?')) return;
            await apiRequest('/api/account', { method: 'DELETE' });
            await signOut().catch(() => {});
            navigate('/', { replace: true });
          }}
          className="rounded-full bg-red-700 px-5 py-2 text-xs font-medium text-white hover:bg-red-800 cursor-pointer"
        >
          Delete my account
        </button>
      </section>
    </div>
  );
}
