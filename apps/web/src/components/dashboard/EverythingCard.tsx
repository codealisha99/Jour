import { useMemo, useState, type DragEvent } from 'react';
import { FileText, Image as ImageIcon, Link2, Plus, Sparkles } from 'lucide-react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import { appendDashboardNote } from '../../services/dashboard.js';
import { uploadMediaFile } from '../../services/media-upload.js';
import { MediaUploader } from '../media/MediaUploader.js';

interface EverythingCardProps {
  date: string;
  day: DayDetailDto | null;
  onDayUpdated: (day: DayDetailDto) => void;
  onMediaAdded: (media: DayMediaDto) => void;
}

export function EverythingCard({
  date,
  day,
  onDayUpdated,
  onMediaAdded,
}: EverythingCardProps) {
  const [content, setContent] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [saving, setSaving] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [droppingFile, setDroppingFile] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const journalSection = useMemo(
    () => day?.sections.find((s) => s.sectionType === 'journal') ?? null,
    [day?.sections],
  );

  const recentNotes = useMemo(
    () => (journalSection?.notes ?? []).slice(0, 3),
    [journalSection?.notes],
  );

  async function handleSaveNote() {
    const trimmed = content.trim();
    if (!trimmed) return;
    setSaving(true);
    setError(null);
    setStatusMessage(null);
    try {
      const result = await appendDashboardNote({
        date,
        day,
        sectionType: 'journal',
        defaultSectionTitle: 'Journal and Thoughts',
        content: trimmed,
      });
      onDayUpdated(result.day);
      setContent('');
      setStatusMessage('Saved to Journal & Thoughts.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save note.');
    } finally {
      setSaving(false);
    }
  }

  function handleInsertLink() {
    const raw = linkUrl.trim();
    if (!raw) return;
    const normalized = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const label = linkLabel.trim() || raw;
    const markdownLink = `[${label}](${normalized})`;
    setContent((prev) => (prev.trim() ? `${prev.trimEnd()}\n${markdownLink}` : markdownLink));
    setLinkUrl('');
    setLinkLabel('');
    setShowLinkInput(false);
  }

  async function handleDrop(event: DragEvent<HTMLElement>) {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    if (files.length === 0) return;

    setDroppingFile(true);
    setError(null);
    setStatusMessage(null);
    try {
      for (const file of files) {
        const uploaded = await uploadMediaFile({
          date,
          file,
          sectionId: journalSection?.id ?? null,
        });
        onMediaAdded(uploaded);
      }
      setStatusMessage(`Uploaded ${files.length} file${files.length > 1 ? 's' : ''}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to upload dropped file.');
    } finally {
      setDroppingFile(false);
    }
  }

  return (
    <section
      aria-labelledby="everything-heading"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => void handleDrop(e)}
      className={`md:col-span-2 flex flex-col justify-between gap-4 rounded-3xl border p-5 transition-colors ${
        isDragging
          ? 'border-[#FFC928] bg-[#16140D]'
          : 'border-[#222222] bg-[#111111]'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFC928]">
            Universal Capture
          </span>
          <h2 id="everything-heading" className="mt-1 font-editorial text-3xl text-[#FFF3D9]">
            Everything
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717] text-[#FFC928]">
          <Sparkles className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="space-y-3">
        <label htmlFor="everything-capture-input" className="sr-only">
          Write, paste or drop anything here
        </label>
        <textarea
          id="everything-capture-input"
          rows={4}
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write, paste or drop anything here..."
          className="w-full resize-none rounded-2xl border border-[#242424] bg-[#0B0B0B] px-4 py-3 text-sm text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#FFC928] focus:outline-none"
        />

        {showLinkInput && (
          <div className="grid gap-2 rounded-2xl border border-[#262626] bg-[#0B0B0B] p-3 sm:grid-cols-[1fr_1fr_auto]">
            <input
              type="url"
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://..."
              aria-label="Link URL"
              className="rounded-xl border border-[#2A2A2A] bg-[#121212] px-3 py-1.5 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#FFC928] focus:outline-none"
            />
            <input
              type="text"
              value={linkLabel}
              onChange={(e) => setLinkLabel(e.target.value)}
              placeholder="Label (optional)"
              aria-label="Link label"
              className="rounded-xl border border-[#2A2A2A] bg-[#121212] px-3 py-1.5 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#FFC928] focus:outline-none"
            />
            <button
              type="button"
              onClick={handleInsertLink}
              className="rounded-xl bg-[#FFC928] px-3 py-1.5 font-tile text-[11px] font-bold uppercase tracking-[0.12em] text-[#080808] hover:bg-[#FFE58F]"
            >
              Insert
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <MediaUploader
              date={date}
              sectionId={journalSection?.id ?? null}
              accept="image/jpeg,image/png,image/webp"
              onUploaded={(item) => {
                onMediaAdded(item);
                setStatusMessage(`Uploaded ${item.originalFilename}.`);
              }}
              onError={setError}
            >
              {({ openPicker, uploading }) => (
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={uploading || droppingFile}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#272727] bg-[#161616] px-3 py-1.5 font-tile text-[10px] font-bold uppercase tracking-[0.14em] text-[#D8D1C5] transition hover:border-[#477FEA] hover:text-[#FFF3D9] disabled:opacity-50"
                >
                  <ImageIcon className="h-3.5 w-3.5 text-[#477FEA]" aria-hidden="true" />
                  Add Image
                </button>
              )}
            </MediaUploader>

            <button
              type="button"
              onClick={() => setShowLinkInput((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#272727] bg-[#161616] px-3 py-1.5 font-tile text-[10px] font-bold uppercase tracking-[0.14em] text-[#D8D1C5] transition hover:border-[#FFC928] hover:text-[#FFF3D9]"
            >
              <Link2 className="h-3.5 w-3.5 text-[#FFC928]" aria-hidden="true" />
              Add Link
            </button>

            <MediaUploader
              date={date}
              sectionId={journalSection?.id ?? null}
              accept="application/pdf,text/plain,.docx,video/mp4,video/webm,audio/mpeg,audio/mp4,audio/webm,audio/wav"
              onUploaded={(item) => {
                onMediaAdded(item);
                setStatusMessage(`Attached ${item.originalFilename}.`);
              }}
              onError={setError}
            >
              {({ openPicker, uploading }) => (
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={uploading || droppingFile}
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#272727] bg-[#161616] px-3 py-1.5 font-tile text-[10px] font-bold uppercase tracking-[0.14em] text-[#D8D1C5] transition hover:border-[#2DD4BF] hover:text-[#FFF3D9] disabled:opacity-50"
                >
                  <FileText className="h-3.5 w-3.5 text-[#2DD4BF]" aria-hidden="true" />
                  Add File
                </button>
              )}
            </MediaUploader>
          </div>

          <button
            type="button"
            onClick={() => void handleSaveNote()}
            disabled={saving || !content.trim()}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF3D9] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] transition hover:bg-[#FFE58F] disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FFC928]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save Note'}
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
          {error}
        </p>
      )}
      {statusMessage && !error && (
        <p className="text-xs text-[#FFE58F]">{statusMessage}</p>
      )}

      {recentNotes.length > 0 && (
        <div className="space-y-2 border-t border-[#1E1E1E] pt-3">
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Recent Thoughts ({journalSection?.notes.length ?? 0})
          </span>
          <ul className="space-y-1.5">
            {recentNotes.map((note) => (
              <li
                key={note.id}
                className="truncate rounded-xl border border-[#1E1E1E] bg-[#0B0B0B] px-3 py-2 text-xs text-[#D8D1C5]"
              >
                {note.content}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
