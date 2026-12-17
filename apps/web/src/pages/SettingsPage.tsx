import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { HardDrive, Link2, Trash2 } from 'lucide-react';
import type { ShareDto, StorageUsageDto, UserProfile } from '@jour/shared';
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
  const [storageUsage, setStorageUsage] = useState<StorageUsageDto | null>(null);
  const [shareMonth, setShareMonth] = useState('2026-12');
  const [status, setStatus] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiRequest<UserProfile>('/api/account'),
      apiRequest<ShareDto[]>('/api/shares'),
      apiRequest<StorageUsageDto>('/api/media/usage').catch(() => null),
    ])
      .then(([data, shareList, usage]) => {
        if (!active) return;
        setProfile(data);
        setName(data.name ?? '');
        setUsername(data.username ?? '');
        setBio(data.bio ?? '');
        setIsPublicProfile(Boolean(data.isPublicProfile));
        setShares(shareList);
        setStorageUsage(usage);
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
    return (
      <div className="font-tile text-xs font-bold uppercase tracking-widest text-[#A39E93]">
        Loading account settings…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <p className="font-tile text-[11px] font-bold uppercase tracking-[0.22em] text-[#A39E93]">
          Account &amp; Privacy
        </p>
        <h1 className="mt-1 font-editorial text-4xl sm:text-5xl text-[#FFF3D9]">
          Account Settings
        </h1>
      </div>

      {status && (
        <div
          role="status"
          className={`rounded-2xl px-4 py-3 text-sm font-medium text-[#080808] ${
            status.type === 'success' ? 'bg-[#2DD4BF]' : 'bg-[#F52D45]'
          }`}
        >
          {status.text}
        </div>
      )}

      <form
        onSubmit={handleSave}
        className="space-y-5 rounded-3xl bg-[#FFF3D9] p-6 sm:p-8 text-[#080808]"
      >
        <div>
          <label htmlFor="acc-email" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
            Email
          </label>
          <input
            id="acc-email"
            type="email"
            disabled
            value={profile?.email ?? ''}
            className="mt-1.5 w-full rounded-xl border border-[#080808]/15 bg-[#080808]/5 px-3.5 py-2.5 text-sm text-[#44403C]"
          />
        </div>

        <div>
          <label htmlFor="acc-name" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
            Display Name
          </label>
          <input
            id="acc-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none focus:border-[#080808] focus:bg-white"
          />
        </div>

        <div>
          <label htmlFor="acc-username" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
            Public Handle (optional)
          </label>
          <input
            id="acc-username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="alisha"
            className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none focus:border-[#080808] focus:bg-white"
          />
          <p className="mt-1 text-xs text-[#44403C]">
            3–30 lowercase letters, numbers, hyphens, or underscores.
          </p>
        </div>

        <div>
          <label htmlFor="acc-bio" className="block font-tile text-xs font-bold uppercase tracking-wider text-[#080808]">
            Bio
          </label>
          <textarea
            id="acc-bio"
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="A short note about your archive…"
            className="mt-1.5 w-full rounded-xl border border-[#080808]/20 bg-white/80 px-3.5 py-2.5 text-sm text-[#080808] outline-none focus:border-[#080808] focus:bg-white"
          />
        </div>

        <label className="flex items-center gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={isPublicProfile}
            onChange={(e) => setIsPublicProfile(e.target.checked)}
            className="h-4 w-4 rounded border-[#080808]/30 accent-[#080808]"
          />
          <span className="text-sm font-medium text-[#080808]">
            Allow public profile page (only explicitly shared days appear)
          </span>
        </label>

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded-full bg-[#080808] px-6 py-2.5 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9] transition-opacity hover:opacity-90 disabled:opacity-50 cursor-pointer"
          >
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </form>

      {/* Active Sharing Management */}
      <section className="space-y-4 rounded-3xl border border-[#222222] bg-[#141414] p-6 sm:p-8">
        <div>
          <h2 className="font-editorial text-3xl text-[#FFF3D9]">Public Sharing</h2>
          <p className="mt-1 text-xs text-[#A39E93]">
            Create or revoke share links. Only sections and attachments marked Public are visible.
          </p>
          {profile?.isPublicProfile && profile.username && (
            <p className="mt-2 text-xs text-[#2DD4BF]">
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
            aria-label="Month to share"
            value={shareMonth}
            onChange={(e) => setShareMonth(e.target.value)}
            className="rounded-xl border border-[#2A2A2A] bg-[#080808] px-3 py-1.5 text-xs text-[#FFF3D9]"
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
            className="rounded-full border border-[#2A2A2A] bg-[#080808] px-4 py-1.5 font-tile text-xs font-bold uppercase text-[#FFF3D9] hover:border-[#FFF3D9] cursor-pointer"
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
            className="rounded-full bg-[#477FEA] px-4 py-1.5 font-tile text-xs font-bold uppercase text-[#080808] hover:opacity-90 cursor-pointer"
          >
            Create public archive link
          </button>
        </div>

        {shares.length === 0 ? (
          <p className="text-xs text-[#A39E93]">No share links created yet.</p>
        ) : (
          <div className="space-y-2">
            {shares.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#262626] bg-[#080808] px-3.5 py-2.5 text-xs"
              >
                <div className="flex items-center gap-2">
                  <Link2 className="h-3.5 w-3.5 text-[#FFC928]" />
                  <span className="font-tile font-bold uppercase text-[#FFF3D9]">{s.shareType}</span>
                  <span className="text-[#A39E93]">
                    {s.date ?? s.yearMonth ?? 'Full public archive'}
                  </span>
                  <a
                    href={`/s/${s.publicToken}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline text-[#477FEA]"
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
                    className={`rounded-full px-2.5 py-0.5 font-tile text-[10px] font-bold uppercase cursor-pointer ${
                      s.isActive
                        ? 'bg-[#2DD4BF] text-[#080808]'
                        : 'bg-[#222222] text-[#A39E93]'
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
                    className="rounded-lg p-1 text-[#A39E93] hover:text-[#F52D45] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Storage Usage */}
      {storageUsage && (
        <section className="space-y-4 rounded-3xl border border-[#222222] bg-[#121212] p-6 sm:p-8">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <HardDrive className="h-5 w-5 text-[#2DD4BF]" />
              <h2 className="font-editorial text-3xl text-[#FFF3D9]">R2 Storage Budget</h2>
            </div>
            <span className="rounded-full border border-[#262626] bg-[#080808] px-3 py-1 font-tile text-[11px] font-bold uppercase tracking-wider text-[#A39E93]">
              {storageUsage.environment}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
            <div className="rounded-2xl border border-[#222222] bg-[#080808] p-3.5">
              <p className="font-tile text-[10px] font-bold uppercase tracking-wider text-[#A39E93]">
                Storage Used
              </p>
              <p className="mt-1 font-tile text-base font-bold text-[#FFF3D9]">
                {(storageUsage.usedBytes / 1_000_000_000).toFixed(2)} GB /{' '}
                {(storageUsage.limitBytes / 1_000_000_000).toFixed(2)} GB
              </p>
            </div>
            <div className="rounded-2xl border border-[#222222] bg-[#080808] p-3.5">
              <p className="font-tile text-[10px] font-bold uppercase tracking-wider text-[#A39E93]">
                Available
              </p>
              <p className="mt-1 font-tile text-base font-bold text-[#2DD4BF]">
                {(storageUsage.availableBytes / 1_000_000_000).toFixed(2)} GB
              </p>
            </div>
            <div className="rounded-2xl border border-[#222222] bg-[#080808] p-3.5">
              <p className="font-tile text-[10px] font-bold uppercase tracking-wider text-[#A39E93]">
                Usage ({storageUsage.fileCount} files)
              </p>
              <p className="mt-1 font-tile text-base font-bold text-[#FFC928]">
                {storageUsage.percentUsed}%
              </p>
            </div>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#222222]">
            <div
              className="h-full rounded-full bg-[#2DD4BF] transition-all"
              style={{ width: `${Math.min(100, Math.max(0, storageUsage.percentUsed))}%` }}
            />
          </div>
        </section>
      )}

      {/* Danger Zone: Account Deletion */}
      <section className="space-y-3 rounded-3xl border border-[#F52D45]/40 bg-[#F52D45]/10 p-6 sm:p-8">
        <h2 className="font-editorial text-3xl text-[#F52D45]">Delete Account</h2>
        <p className="text-xs leading-relaxed text-[#FFF3D9]/80">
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
          className="rounded-full bg-[#F52D45] px-5 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] hover:opacity-90 cursor-pointer"
        >
          Delete my account
        </button>
      </section>
    </div>
  );
}
