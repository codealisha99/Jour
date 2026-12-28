import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  DEFAULT_JOURNAL_SECTIONS,
  type DayDetailDto,
  type SectionType,
} from '@jour/shared';
import { animateOverlayIn } from '../../lib/motion.js';
import { appendDashboardNote } from '../../services/dashboard.js';

interface EntryModalProps {
  open: boolean;
  date: string;
  day: DayDetailDto | null;
  onClose: () => void;
  onDayUpdated: (day: DayDetailDto) => void;
}

export function EntryModal({
  open,
  date,
  day,
  onClose,
  onDayUpdated,
}: EntryModalProps) {
  const panelRef = useRef<HTMLDivElement | null>(null);
  const [sectionType, setSectionType] = useState<SectionType>('journal');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    animateOverlayIn(panelRef.current);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedMeta =
    DEFAULT_JOURNAL_SECTIONS.find((s) => s.sectionType === sectionType) ??
    { sectionType: 'journal' as SectionType, title: 'Journal and Thoughts' };

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const result = await appendDashboardNote({
        date,
        day,
        sectionType: selectedMeta.sectionType,
        defaultSectionTitle: selectedMeta.title,
        content: content.trim(),
      });
      onDayUpdated(result.day);
      setContent('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create entry.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="new-entry-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        className="w-full max-w-lg rounded-3xl border border-[#2A2A2A] bg-[#111111] p-6 text-[#FFF3D9] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#1F1F1F] pb-4">
          <div>
            <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFC928]">
              {date}
            </span>
            <h2 id="new-entry-modal-title" className="mt-1 font-editorial text-3xl text-[#FFF3D9]">
              New Journal Entry
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[#2A2A2A] text-[#A39E93] hover:text-[#FFF3D9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-5 space-y-4">
          <div className="space-y-2">
            <label
              htmlFor="entry-section-select"
              className="block font-tile text-[10px] font-bold uppercase tracking-[0.18em] text-[#A39E93]"
            >
              Compartment Section
            </label>
            <select
              id="entry-section-select"
              value={sectionType}
              onChange={(e) => setSectionType(e.target.value as SectionType)}
              className="w-full rounded-2xl border border-[#262626] bg-[#0B0B0B] px-3.5 py-2.5 text-sm text-[#FFF3D9] focus:border-[#FFC928] focus:outline-none"
            >
              {DEFAULT_JOURNAL_SECTIONS.map((sec) => (
                <option key={sec.sectionType} value={sec.sectionType}>
                  {sec.title}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="entry-content-textarea"
              className="block font-tile text-[10px] font-bold uppercase tracking-[0.18em] text-[#A39E93]"
            >
              Entry
            </label>
            <textarea
              id="entry-content-textarea"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="Write what happened, what you learned, or what you want to remember..."
              className="w-full resize-none rounded-2xl border border-[#262626] bg-[#0B0B0B] px-4 py-3 text-sm text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#FFC928] focus:outline-none"
              autoFocus
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#2A2A2A] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#A39E93] hover:text-[#FFF3D9]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !content.trim()}
              className="rounded-full bg-[#FFC928] px-5 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] hover:bg-[#FFE58F] disabled:opacity-40"
            >
              {saving ? 'Saving...' : 'Save Entry'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
