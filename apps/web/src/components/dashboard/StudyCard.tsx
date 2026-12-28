import { useMemo, useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp, Paperclip, Plus } from 'lucide-react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import {
  appendDashboardNote,
  formatStudyNoteMarkdown,
  parseStudyNote,
} from '../../services/dashboard.js';
import { MediaUploader } from '../media/MediaUploader.js';

interface StudyCardProps {
  date: string;
  day: DayDetailDto | null;
  onDayUpdated: (day: DayDetailDto) => void;
  onMediaAdded: (media: DayMediaDto) => void;
}

export function StudyCard({ date, day, onDayUpdated, onMediaAdded }: StudyCardProps) {
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('');
  const [duration, setDuration] = useState('');
  const [notes, setNotes] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const learningSection = useMemo(
    () => day?.sections.find((s) => s.sectionType === 'learning') ?? null,
    [day?.sections],
  );

  const studyEntries = useMemo(
    () => (learningSection?.notes ?? []).map(parseStudyNote),
    [learningSection?.notes],
  );

  async function handleSave() {
    if (!topic.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const markdown = formatStudyNoteMarkdown({
        topic,
        subject,
        duration,
        notes,
      });
      const result = await appendDashboardNote({
        date,
        day,
        sectionType: 'learning',
        defaultSectionTitle: 'Learning',
        content: markdown,
      });
      onDayUpdated(result.day);
      setTopic('');
      setSubject('');
      setDuration('');
      setNotes('');
      setExpanded(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save study session.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="study-heading"
      className="flex flex-col justify-between gap-4 rounded-3xl border border-[#222222] bg-[#111111] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#477FEA]">
            Knowledge Log
          </span>
          <h2 id="study-heading" className="mt-1 font-editorial text-2xl text-[#FFF3D9]">
            Study
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717] text-[#477FEA]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <label htmlFor="study-topic-input" className="sr-only">
            What did you study today?
          </label>
          <input
            id="study-topic-input"
            type="text"
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="What did you study today?"
            className="w-full rounded-2xl border border-[#242424] bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#477FEA] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            aria-label={expanded ? 'Hide study details' : 'Expand study details'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl border border-[#262626] bg-[#161616] text-[#A39E93] transition hover:text-[#FFF3D9]"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>

        {expanded && (
          <div className="space-y-2.5 rounded-2xl border border-[#222222] bg-[#0B0B0B] p-3">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Subject (e.g. Systems)"
                aria-label="Study subject"
                className="rounded-xl border border-[#262626] bg-[#121212] px-3 py-2 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#477FEA] focus:outline-none"
              />
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                placeholder="Duration (e.g. 45m)"
                aria-label="Study duration"
                className="rounded-xl border border-[#262626] bg-[#121212] px-3 py-2 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#477FEA] focus:outline-none"
              />
            </div>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Key takeaways or concepts..."
              aria-label="Study notes"
              className="w-full resize-none rounded-xl border border-[#262626] bg-[#121212] px-3 py-2 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#477FEA] focus:outline-none"
            />
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          <MediaUploader
            date={date}
            sectionId={learningSection?.id ?? null}
            accept="application/pdf,text/plain,.docx,image/jpeg,image/png,image/webp"
            onUploaded={onMediaAdded}
            onError={setError}
          >
            {({ openPicker, uploading }) => (
              <button
                type="button"
                onClick={openPicker}
                disabled={uploading}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#272727] bg-[#161616] px-3 py-1.5 font-tile text-[10px] font-bold uppercase tracking-[0.14em] text-[#D8D1C5] transition hover:border-[#477FEA] hover:text-[#FFF3D9] disabled:opacity-50"
              >
                <Paperclip className="h-3.5 w-3.5 text-[#477FEA]" aria-hidden="true" />
                {uploading ? 'Uploading...' : 'Attach Doc'}
              </button>
            )}
          </MediaUploader>

          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving || !topic.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#477FEA] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#FFF3D9] transition hover:bg-[#5c90f2] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Log Study'}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
          {error}
        </p>
      )}

      {studyEntries.length > 0 && (
        <div className="space-y-2 border-t border-[#1E1E1E] pt-3">
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Logged Today ({studyEntries.length})
          </span>
          <ul className="space-y-1.5">
            {studyEntries.slice(0, 3).map((entry) => (
              <li
                key={entry.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#1E1E1E] bg-[#0B0B0B] px-3 py-2 text-xs"
              >
                <span className="truncate font-medium text-[#FFF3D9]">{entry.topic}</span>
                {(entry.subject || entry.duration) && (
                  <span className="shrink-0 font-mono text-[10px] text-[#477FEA]">
                    {[entry.subject, entry.duration].filter(Boolean).join(' · ')}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
