import { useEffect, useState, type FormEvent } from 'react';
import type { UserProfile } from '@jour/shared';
import { apiRequest, ApiClientError } from '../services/api.js';

export function SettingsPage() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [isPublicProfile, setIsPublicProfile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<UserProfile>('/api/account')
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setName(data.name ?? '');
        setUsername(data.username ?? '');
        setBio(data.bio ?? '');
        setIsPublicProfile(Boolean(data.isPublicProfile));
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
    </div>
  );
}
