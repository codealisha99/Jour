import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FileText, Globe } from 'lucide-react';
import type { PublicShareViewDto } from '@jour/shared';
import { apiRequest } from '../services/api.js';

export function PublicSharePage({ mode }: { mode: 'token' | 'username' }) {
  const { token, username } = useParams<{ token?: string; username?: string }>();
  const [data, setData] = useState<PublicShareViewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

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
      ? `/api/public/${encodeURIComponent(token)}/media`
      : mode === 'username' && username
        ? `/api/public/u/${encodeURIComponent(username)}/media`
        : null;

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1C1917]">
      <header className="border-b border-[#E7E0D6] bg-[#FAF7F2]">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="font-editorial text-2xl tracking-tight">
            JOUR
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-[#57534E] ring-1 ring-[#E7E0D6]">
            <Globe className="h-3.5 w-3.5" />
            <span>Public Archive</span>
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-8">
        {loading ? (
          <div className="rounded-3xl border border-[#E7E0D6] bg-white p-10 text-center text-sm text-[#78716C]">
            Loading shared story…
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl border border-[#E7E0D6] bg-white p-10 text-center">
            <h1 className="font-editorial text-3xl">Archive unavailable</h1>
            <p className="mt-2 text-sm text-[#57534E]">
              {error ?? 'This link may have expired or been revoked.'}
            </p>
          </div>
        ) : (
          <>
            <div className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 shadow-xs">
              <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#78716C]">
                {data.shareType === 'month' && data.yearMonth
                  ? `Shared Month · ${data.yearMonth}`
                  : data.shareType === 'day'
                    ? 'Shared Day'
                    : 'Public Journal'}
              </p>
              <h1 className="mt-2 font-editorial text-4xl sm:text-5xl text-[#1C1917]">
                {data.ownerName}&rsquo;s Story
              </h1>
              {data.ownerBio && (
                <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{data.ownerBio}</p>
              )}
            </div>

            {data.days.length === 0 ? (
              <div className="rounded-3xl border border-[#E7E0D6] bg-white p-10 text-center text-sm text-[#78716C]">
                No public entries have been published yet.
              </div>
            ) : (
              <div className="space-y-6">
                {data.days.map((day) => (
                  <article
                    key={day.date}
                    className="rounded-3xl border border-[#E7E0D6] bg-white p-6 sm:p-8 space-y-5 shadow-xs"
                  >
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-widest text-[#78716C]">
                        {day.date}
                      </p>
                      <h2 className="mt-1 font-editorial text-3xl text-[#1C1917]">
                        {day.title || day.date}
                      </h2>
                      {day.summary && (
                        <p className="mt-2 text-sm leading-relaxed text-[#57534E]">{day.summary}</p>
                      )}
                    </div>

                    {day.sections.map((sec) => (
                      <div key={sec.id} className="border-t border-[#EFE9DF] pt-4 space-y-2">
                        <h3 className="font-editorial text-2xl text-[#1C1917]">{sec.title}</h3>
                        {sec.notes.map((n) => (
                          <p
                            key={n.id}
                            className="whitespace-pre-wrap text-sm leading-relaxed text-[#292524]"
                          >
                            {n.content}
                          </p>
                        ))}
                      </div>
                    ))}

                    {day.media.length > 0 && mediaBaseUrl && (
                      <div className="grid grid-cols-1 gap-4 border-t border-[#EFE9DF] pt-4 sm:grid-cols-2">
                        {day.media.map((m) => {
                          const src = `${mediaBaseUrl}/${m.id}`;
                          return (
                            <div
                              key={m.id}
                              className="overflow-hidden rounded-2xl border border-[#E7E0D6] bg-[#FAF7F2]"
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
                                  className="flex items-center gap-2 p-4 text-sm underline"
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
