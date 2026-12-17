import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText, Globe } from 'lucide-react';
import type { PublicShareViewDto } from '@jour/shared';
import { apiRequest, buildApiUrl } from '../services/api.js';
import { useEditorialReveal } from '../lib/motion.js';
import { CATEGORY_VISUALS } from '../styles/category-theme.js';
import { JourLogoMark } from '../components/ui/JourLogoMark.js';

export function PublicSharePage({ mode }: { mode: 'token' | 'username' }) {
  const { token, username } = useParams<{ token?: string; username?: string }>();
  const [data, setData] = useState<PublicShareViewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const pageRef = useRef<HTMLDivElement | null>(null);

  useEditorialReveal(pageRef, [loading]);

  useEffect(() => {
    let active = true;
    const endpoint =
      mode === 'token' ? `/api/public/${token}` : `/api/public/u/${username}`;

    Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoading(true);
        setError(null);
        return apiRequest<PublicShareViewDto>(endpoint);
      })
      .then((res) => {
        if (active && res) setData(res);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : 'This shared archive is unavailable.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [mode, token, username]);

  const mediaBaseUrl =
    mode === 'token' && token
      ? buildApiUrl(`/api/public/${encodeURIComponent(token)}/media`)
      : mode === 'username' && username
        ? buildApiUrl(`/api/public/u/${encodeURIComponent(username)}/media`)
        : null;

  return (
    <div className="min-h-screen bg-[#080808] text-[#FFF3D9]">
      <header className="border-b border-[#1E1E1E] bg-[#080808]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 font-tile text-xl font-bold tracking-tight text-[#FFF3D9]">
            <JourLogoMark size={28} />
            <span>JOUR</span>
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-3 py-1 font-tile text-[11px] font-bold uppercase tracking-wider text-[#FFF3D9]">
            <Globe className="h-3.5 w-3.5 text-[#2DD4BF]" />
            <span>Public Archive</span>
          </span>
        </div>
      </header>

      <main ref={pageRef} className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
        {loading ? (
          <div className="rounded-3xl border border-[#222222] bg-[#141414] p-10 text-center font-tile text-xs font-bold uppercase tracking-widest text-[#A39E93]">
            Loading shared story…
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl bg-[#FFF3D9] p-10 text-center text-[#080808]">
            <h1 className="font-editorial text-4xl">Archive unavailable</h1>
            <p className="mt-2 text-sm text-[#44403C]">
              {error ?? 'This link may have expired or been revoked.'}
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-3xl bg-[#FFF3D9] p-6 sm:p-8 text-[#080808] shadow-lg">
              <p className="font-tile text-xs font-bold uppercase tracking-[0.18em] text-[#44403C]">
                {data.shareType === 'month' && data.yearMonth
                  ? `Shared Month · ${data.yearMonth}`
                  : data.shareType === 'day'
                    ? 'Shared Day'
                    : 'Public Journal'}
              </p>
              <h1 className="mt-2 font-editorial text-4xl sm:text-6xl text-[#080808]">
                {data.ownerName}&rsquo;s Story
              </h1>
              {data.ownerBio && (
                <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{data.ownerBio}</p>
              )}
            </div>

            {data.days.length === 0 ? (
              <div className="rounded-3xl border border-[#222222] bg-[#141414] p-10 text-center text-sm text-[#A39E93]">
                No public entries have been published yet.
              </div>
            ) : (
              <div className="space-y-6">
                {data.days.map((day) => (
                  <article
                    key={day.date}
                    className="rounded-3xl bg-[#FFF3D9] p-6 sm:p-8 space-y-5 text-[#080808]"
                  >
                    <div>
                      <p className="font-tile text-xs font-bold uppercase tracking-widest text-[#44403C]">
                        {day.date}
                      </p>
                      <h2 className="mt-1 font-editorial text-3xl sm:text-4xl text-[#080808]">
                        {day.title || day.date}
                      </h2>
                      {day.summary && (
                        <p className="mt-2 text-sm leading-relaxed text-[#44403C]">{day.summary}</p>
                      )}
                    </div>

                    {day.sections.map((sec) => {
                      const visual = CATEGORY_VISUALS[sec.sectionType] ?? CATEGORY_VISUALS.custom;
                      return (
                        <div
                          key={sec.id}
                          className="border-t border-[#080808]/12 pt-4 space-y-2"
                        >
                          <h3 className="inline-flex items-center gap-2 font-tile text-base font-bold uppercase tracking-tight text-[#080808]">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{ backgroundColor: visual.bg }}
                            />
                            <span>{sec.title}</span>
                          </h3>
                          {sec.notes.map((n) => (
                            <p
                              key={n.id}
                              className="whitespace-pre-wrap text-sm leading-relaxed text-[#080808]/85"
                            >
                              {n.content}
                            </p>
                          ))}
                        </div>
                      );
                    })}

                    {day.media.length > 0 && mediaBaseUrl && (
                      <div className="grid grid-cols-1 gap-4 border-t border-[#080808]/12 pt-4 sm:grid-cols-2">
                        {day.media.map((m) => {
                          const src = `${mediaBaseUrl}/${m.id}`;
                          return (
                            <div
                              key={m.id}
                              className="overflow-hidden rounded-2xl border border-[#080808]/12 bg-white"
                            >
                              {m.mediaType === 'image' && (
                                <img
                                  src={src}
                                  alt={m.originalFilename}
                                  className="h-52 w-full object-cover"
                                />
                              )}
                              {m.mediaType === 'video' && (
                                <video src={src} controls className="h-52 w-full bg-black" />
                              )}
                              {m.mediaType === 'audio' && (
                                <div className="p-3">
                                  <audio src={src} controls className="w-full" />
                                </div>
                              )}
                              {m.mediaType === 'document' && (
                                <a
                                  href={src}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="flex items-center gap-2 p-4 text-sm text-[#080808] underline"
                                >
                                  <FileText className="h-4 w-4" />
                                  <span>{m.originalFilename}</span>
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
