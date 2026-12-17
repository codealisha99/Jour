import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Lock,
  Plus,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  addDays,
  isValidDateString,
  parseDateString,
  type DayDetailDto,
  type DayNoteDto,
  type DaySectionDto,
  type ShareDto,
} from '@jour/shared';
import { apiRequest } from '../services/api.js';
import { useEditorialReveal, useSectionListMotion } from '../lib/motion.js';
import { SectionCard } from '../components/journal/SectionCard.js';
import { MediaGallery } from '../components/media/MediaGallery.js';

export function DayPage() {
  const { date = '' } = useParams<{ date: string }>();
  const navigate = useNavigate();

  const valid = isValidDateString(date);
  const [day, setDay] = useState<DayDetailDto | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingMeta, setSavingMeta] = useState(false);
  const [newSectionTitle, setNewSectionTitle] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCopied, setShareCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pageRef = useRef<HTMLDivElement | null>(null);
  const sectionsRef = useRef<HTMLDivElement | null>(null);
  const lastSavedMetaRef = useRef({ title: '', summary: '' });
  const latestMetaRef = useRef({ title: '', summary: '' });

  useEditorialReveal(pageRef, [date]);
  useSectionListMotion(sectionsRef, [date, day?.sections.length ?? 0]);

  useEffect(() => {
    latestMetaRef.current = { title, summary };
  }, [title, summary]);

  useEffect(() => {
    let active = true;
    if (!valid) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    Promise.resolve()
      .then(() => {
        if (!active) return;
        setLoading(true);
        setError(null);
        return apiRequest<DayDetailDto | null>(`/api/days/${date}`);
      })
      .then((data) => {
        if (!active || data === undefined) return;
        setDay(data);
        const t = data?.title ?? '';
        const s = data?.summary ?? '';
        setTitle(t);
        setSummary(s);
        lastSavedMetaRef.current = { title: t, summary: s };
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load day');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [date, valid]);

  useEffect(() => {
    if (!valid || loading) return;
    if (
      title === lastSavedMetaRef.current.title &&
      summary === lastSavedMetaRef.current.summary
    ) {
      return;
    }

    const timer = setTimeout(async () => {
      setSavingMeta(true);
      try {
        const updated = await apiRequest<DayDetailDto>(`/api/days/${date}`, {
          method: 'PATCH',
          body: JSON.stringify({ title, summary }),
        });
        setDay(updated);
        lastSavedMetaRef.current = { title: updated.title, summary: updated.summary };
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to autosave');
      } finally {
        setSavingMeta(false);
      }
    }, 600);

    return () => clearTimeout(timer);
  }, [title, summary, date, valid, loading]);

  // Flush pending title/summary edits on unmount/navigation
  useEffect(() => {
    if (!valid) return;
    const targetDate = date;
    return () => {
      const latest = latestMetaRef.current;
      const saved = lastSavedMetaRef.current;
      if (latest.title !== saved.title || latest.summary !== saved.summary) {
        void apiRequest(`/api/days/${targetDate}`, {
          method: 'PATCH',
          body: JSON.stringify(latest),
        }).catch(() => {});
        lastSavedMetaRef.current = { ...latest };
      }
    };
  }, [date, valid]);

  async function handleStartStory() {
    setError(null);
    try {
      const created = await apiRequest<DayDetailDto>('/api/days', {
        method: 'POST',
        body: JSON.stringify({ date, title, summary, initializeDefaults: true }),
      });
      setDay(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize day');
    }
  }

  async function handleAddTag(e: FormEvent) {
    e.preventDefault();
    const trimmed = newTagName.trim().toLowerCase();
    if (!trimmed) return;
    const tag = await apiRequest<{ id: string; name: string; color: string }>(
      `/api/days/${date}/tags`,
      {
        method: 'POST',
        body: JSON.stringify({ name: trimmed }),
      }
    );
    setNewTagName('');
    setDay((prev) => {
      if (!prev) return prev;
      if (prev.tags.some((t) => t.id === tag.id)) return prev;
      return { ...prev, tags: [...prev.tags, tag] };
    });
  }

  async function handleRemoveTag(tagId: string) {
    await apiRequest(`/api/days/${date}/tags/${tagId}`, { method: 'DELETE' });
    setDay((prev) =>
      prev ? { ...prev, tags: prev.tags.filter((t) => t.id !== tagId) } : prev
    );
  }

  async function handleShareDay() {
    setError(null);
    try {
      const share = await apiRequest<ShareDto>('/api/shares', {
        method: 'POST',
        body: JSON.stringify({ shareType: 'day', date }),
      });
      const url = `${window.location.origin}/s/${share.publicToken}`;
      setShareUrl(url);
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url).catch(() => {});
        setShareCopied(true);
        setTimeout(() => setShareCopied(false), 2500);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create share link');
    }
  }

  async function handleDeleteDay() {
    if (!day) return;
    if (!window.confirm(`Delete all journal entries for ${date}?`)) return;
    await apiRequest(`/api/days/${date}`, { method: 'DELETE' });
    navigate('/calendar');
  }

  async function handleAddCustomSection(e: FormEvent) {
    e.preventDefault();
    const trimmed = newSectionTitle.trim();
    if (!trimmed) return;
    const created = await apiRequest<DaySectionDto>(`/api/days/${date}/sections`, {
      method: 'POST',
      body: JSON.stringify({ sectionType: 'custom', title: trimmed }),
    });
    setNewSectionTitle('');
    setDay((prev) =>
      prev
        ? { ...prev, sections: [...prev.sections, created] }
        : {
            id: created.dayId,
            date,
            title,
            summary,
            sections: [created],
            media: [],
            tags: [],
            createdAt: created.createdAt,
            updatedAt: created.updatedAt,
          }
    );
  }

  const handleRenameSection = useCallback(async (sectionId: string, nextTitle: string) => {
    const updated = await apiRequest<DaySectionDto>(`/api/sections/${sectionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: nextTitle }),
    });
    setDay((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) => (s.id === sectionId ? updated : s)),
          }
        : prev
    );
  }, []);

  const handleToggleSectionPublic = useCallback(async (sectionId: string, isPublic: boolean) => {
    const updated = await apiRequest<DaySectionDto>(`/api/sections/${sectionId}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublic }),
    });
    setDay((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) => (s.id === sectionId ? updated : s)),
          }
        : prev
    );
  }, []);

  const handleMoveSection = useCallback(
    async (sectionId: string, direction: 'up' | 'down') => {
      if (!day) return;
      const idx = day.sections.findIndex((s) => s.id === sectionId);
      const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
      if (idx < 0 || targetIdx < 0 || targetIdx >= day.sections.length) return;

      const reordered = [...day.sections];
      const [moved] = reordered.splice(idx, 1);
      reordered.splice(targetIdx, 0, moved!);

      const withOrder = reordered.map((s, order) => ({ ...s, sortOrder: order }));
      setDay({ ...day, sections: withOrder });

      await Promise.all(
        withOrder.map((s) =>
          apiRequest(`/api/sections/${s.id}`, {
            method: 'PATCH',
            body: JSON.stringify({ sortOrder: s.sortOrder }),
          })
        )
      );
    },
    [day]
  );

  const handleDeleteSection = useCallback(async (sectionId: string) => {
    await apiRequest(`/api/sections/${sectionId}`, { method: 'DELETE' });
    setDay((prev) =>
      prev
        ? { ...prev, sections: prev.sections.filter((s) => s.id !== sectionId) }
        : prev
    );
  }, []);

  const handleAddNote = useCallback(async (sectionId: string) => {
    const created = await apiRequest<DayNoteDto>(`/api/sections/${sectionId}/notes`, {
      method: 'POST',
      body: JSON.stringify({ content: '', contentFormat: 'markdown' }),
    });
    setDay((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) =>
              s.id === sectionId ? { ...s, notes: [...s.notes, created] } : s
            ),
          }
        : prev
    );
  }, []);

  const handleSaveNote = useCallback(async (noteId: string, content: string) => {
    const updated = await apiRequest<DayNoteDto>(`/api/notes/${noteId}`, {
      method: 'PATCH',
      body: JSON.stringify({ content }),
    });
    setDay((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) =>
              s.id === updated.sectionId
                ? { ...s, notes: s.notes.map((n) => (n.id === noteId ? updated : n)) }
                : s
            ),
          }
        : prev
    );
  }, []);

  const handleDeleteNote = useCallback(async (noteId: string) => {
    await apiRequest(`/api/notes/${noteId}`, { method: 'DELETE' });
    setDay((prev) =>
      prev
        ? {
            ...prev,
            sections: prev.sections.map((s) => ({
              ...s,
              notes: s.notes.filter((n) => n.id !== noteId),
            })),
          }
        : prev
    );
  }, []);

  if (!valid) {
    return (
      <div className="mx-auto max-w-2xl rounded-3xl bg-[#FFF3D9] p-8 text-[#080808]">
        <p className="font-tile text-[11px] font-bold uppercase tracking-[0.2em] text-[#44403C]">
          Invalid Route
        </p>
        <h1 className="mt-2 font-editorial text-4xl">Invalid date</h1>
        <p className="mt-2 text-sm text-[#44403C]">
          &ldquo;{date}&rdquo; is not a valid YYYY-MM-DD calendar date.
        </p>
        <Link
          to="/calendar"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#080808] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to calendar</span>
        </Link>
      </div>
    );
  }

  const { year, month, day: dayNum } = parseDateString(date);
  const zeroPaddedDay = String(dayNum).padStart(2, '0');
  const prevDate = addDays(date, -1);
  const nextDate = addDays(date, 1);

  const weekdayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, dayNum)));

  const fullDateLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, dayNum)));

  return (
    <div ref={pageRef} className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/calendar"
          className="inline-flex items-center gap-2 font-tile text-xs font-bold uppercase tracking-wider text-[#A39E93] hover:text-[#FFF3D9]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Calendar</span>
        </Link>

        <div className="flex items-center gap-2">
          <Link
            to={`/day/${prevDate}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#141414] px-3.5 py-1.5 font-tile text-xs font-bold text-[#FFF3D9] hover:border-[#FFF3D9]"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            <span>{prevDate}</span>
          </Link>
          <Link
            to={`/day/${nextDate}`}
            className="inline-flex items-center gap-1 rounded-full border border-[#262626] bg-[#141414] px-3.5 py-1.5 font-tile text-xs font-bold text-[#FFF3D9] hover:border-[#FFF3D9]"
          >
            <span>{nextDate}</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl bg-[#F52D45] px-4 py-3 text-sm font-medium text-[#080808]"
        >
          {error}
        </div>
      )}

      {/* Editorial Day Header Tile */}
      <div data-motion="reveal" className="rounded-3xl bg-[#FFF3D9] p-6 sm:p-8 text-[#080808] shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-[#080808] px-3.5 py-1 font-tile text-xs font-bold uppercase tracking-wider text-[#FFF3D9]">
              {weekdayLabel}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-[#44403C]">
              <Lock className="h-3 w-3" aria-hidden="true" />
              Private by default
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-[#44403C]">
            <span
              aria-live="polite"
              className="rounded-full bg-[#080808]/8 px-2.5 py-1 font-tile text-[11px] font-bold uppercase tracking-wider"
            >
              {savingMeta ? 'Saving…' : day ? 'Saved' : 'Empty day'}
            </span>
            <button
              type="button"
              onClick={() => void handleShareDay()}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#477FEA] px-3.5 py-1 font-tile text-[11px] font-bold uppercase tracking-wider text-[#080808] hover:opacity-90 cursor-pointer"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share day</span>
            </button>
            {day && (
              <button
                type="button"
                onClick={handleDeleteDay}
                aria-label="Delete day"
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-tile text-[11px] font-bold uppercase text-[#B91C1C] hover:bg-[#F52D45]/15 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-b border-[#080808]/10 pb-5">
          <span className="font-tile text-6xl sm:text-7xl font-bold leading-none tracking-tight text-[#080808]">
            {zeroPaddedDay}
          </span>
          <div className="border-l border-[#080808]/15 pl-4">
            <h1 className="font-editorial text-3xl sm:text-5xl leading-none tracking-tight text-[#080808]">
              {fullDateLabel}
            </h1>
            <p className="mt-1.5 font-mono text-[11px] uppercase tracking-widest text-[#44403C]">
              Folio {date}
            </p>
          </div>
        </div>

        <div className="mt-5 space-y-3">
          <input
            type="text"
            aria-label="Day title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Give this day a title…"
            className="w-full bg-transparent font-editorial text-2xl sm:text-3xl text-[#080808] placeholder:text-[#78716C] outline-none"
          />
          <textarea
            rows={2}
            aria-label="Day summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="A brief introduction or summary of the day…"
            className="w-full max-w-[68ch] resize-none bg-transparent text-sm leading-relaxed text-[#44403C] placeholder:text-[#78716C] outline-none"
          />
        </div>

        {shareUrl && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#2DD4BF]/25 px-4 py-3 text-xs text-[#080808]">
            <span>
              Public link ready (only sections &amp; media marked <strong>Public</strong> are visible):{' '}
              <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                {shareUrl}
              </a>
            </span>
            {shareCopied && (
              <span className="rounded-full bg-[#080808] px-2.5 py-0.5 font-tile text-[10px] font-bold uppercase tracking-wider text-[#2DD4BF]">
                Copied
              </span>
            )}
          </div>
        )}

        {day && (
          <p className="mt-4 text-[11px] text-[#57534E]">
            Last updated {new Date(day.updatedAt).toLocaleString()}
          </p>
        )}

        {/* Tags */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#080808]/12 pt-4">
          {day?.tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#080808] px-3 py-1 font-tile text-[11px] font-bold text-[#FFF3D9]"
            >
              <span>#{tag.name}</span>
              <button
                type="button"
                aria-label={`Remove tag ${tag.name}`}
                onClick={() => void handleRemoveTag(tag.id)}
                className="text-[#A39E93] hover:text-[#F52D45] cursor-pointer"
              >
                &times;
              </button>
            </span>
          ))}
          <form onSubmit={handleAddTag} className="inline-flex items-center gap-1.5">
            <input
              type="text"
              value={newTagName}
              onChange={(e) => setNewTagName(e.target.value)}
              placeholder="+ Add tag"
              className="w-28 rounded-full border border-dashed border-[#080808]/30 bg-transparent px-3 py-1 text-xs text-[#080808] placeholder:text-[#78716C] outline-none focus:border-[#080808]"
            />
          </form>
        </div>
      </div>

      {loading ? (
        <div className="rounded-3xl border border-[#222222] bg-[#141414] p-10 text-center font-tile text-xs font-bold uppercase tracking-widest text-[#A39E93]">
          Loading day…
        </div>
      ) : !day || day.sections.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#333333] bg-[#141414] p-8 text-center">
          <Sparkles className="mx-auto h-6 w-6 text-[#FFC928]" />
          <h2 className="mt-3 font-editorial text-3xl text-[#FFF3D9]">
            This date is a blank page.
          </h2>
          <p className="mt-1 text-sm text-[#A39E93]">
            Initialize the default journal sections (Learning, Work &amp; Projects, Memories,
            Media, Personal Journal) or add your own.
          </p>
          <button
            type="button"
            onClick={handleStartStory}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#FFC928] px-5 py-2.5 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] hover:opacity-90 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Start today&rsquo;s story</span>
          </button>
        </div>
      ) : (
        <>
          {day.sections.length > 1 && (
            <nav
              aria-label="Jump to section"
              className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#1E1E1E] bg-[#101010] px-3 py-2"
            >
              <span className="mr-1 font-mono text-[10px] uppercase tracking-widest text-[#A39E93]">
                Sections
              </span>
              {day.sections.map((section) => (
                <a
                  key={section.id}
                  href={`#section-${section.id}`}
                  className="rounded-full border border-[#262626] bg-[#141414] px-3 py-1 font-tile text-[10px] font-bold uppercase tracking-wider text-[#FFF3D9] transition-colors hover:border-[#FFC928] hover:text-[#FFC928]"
                >
                  {section.title}
                </a>
              ))}
            </nav>
          )}
          <div ref={sectionsRef} className="space-y-5">
            {day.sections.map((section, idx) => (
              <div key={section.id} id={`section-${section.id}`} data-motion="section-card">
                <SectionCard
                  section={section}
                  isFirst={idx === 0}
                  isLast={idx === day.sections.length - 1}
                  onRenameSection={handleRenameSection}
                  onToggleSectionPublic={handleToggleSectionPublic}
                  onMoveSection={handleMoveSection}
                  onDeleteSection={handleDeleteSection}
                  onAddNote={handleAddNote}
                  onSaveNote={handleSaveNote}
                  onDeleteNote={handleDeleteNote}
                />
              </div>
            ))}
          </div>
        </>
      )}

      {/* Media Gallery */}
      <MediaGallery
        date={date}
        items={day?.media ?? []}
        onUploaded={(item) =>
          setDay((prev) =>
            prev
              ? { ...prev, media: [...prev.media, item] }
              : {
                  id: item.dayId,
                  date,
                  title,
                  summary,
                  sections: [],
                  media: [item],
                  tags: [],
                  createdAt: item.createdAt,
                  updatedAt: item.createdAt,
                }
          )
        }
        onTogglePublic={(mediaId, isPublic) =>
          setDay((prev) =>
            prev
              ? {
                  ...prev,
                  media: prev.media.map((m) => (m.id === mediaId ? { ...m, isPublic } : m)),
                }
              : prev
          )
        }
        onDeleted={(mediaId) =>
          setDay((prev) =>
            prev
              ? { ...prev, media: prev.media.filter((m) => m.id !== mediaId) }
              : prev
          )
        }
      />

      {/* Add Custom Section */}
      <form
        onSubmit={handleAddCustomSection}
        className="flex flex-col gap-2 sm:flex-row sm:items-center rounded-2xl border border-[#222222] bg-[#141414] p-4"
      >
        <input
          type="text"
          value={newSectionTitle}
          onChange={(e) => setNewSectionTitle(e.target.value)}
          placeholder="Add a custom section (e.g. Reading List, Sketches, Workout)…"
          className="flex-1 rounded-xl border border-[#2A2A2A] bg-[#080808] px-3.5 py-2 text-sm text-[#FFF3D9] placeholder:text-[#6E6A61] outline-none focus:border-[#FFF3D9]"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#FFF3D9] px-5 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] hover:opacity-90 cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add section</span>
        </button>
      </form>
    </div>
  );
}
