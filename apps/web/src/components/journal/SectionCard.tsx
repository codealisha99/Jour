import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Briefcase,
  Camera,
  Feather,
  Globe,
  Heart,
  Layers,
  Lock,
  Plus,
  Trash2,
} from 'lucide-react';
import type { DaySectionDto, SectionType } from '@jour/shared';
import { RichNoteEditor } from './RichNoteEditor.js';

const SECTION_ICONS: Record<SectionType, React.ComponentType<{ className?: string }>> = {
  learning: BookOpen,
  work: Briefcase,
  memories: Heart,
  media: Camera,
  journal: Feather,
  custom: Layers,
};

interface SectionCardProps {
  section: DaySectionDto;
  isFirst: boolean;
  isLast: boolean;
  onRenameSection: (sectionId: string, title: string) => Promise<void>;
  onToggleSectionPublic: (sectionId: string, isPublic: boolean) => Promise<void>;
  onMoveSection: (sectionId: string, direction: 'up' | 'down') => Promise<void>;
  onDeleteSection: (sectionId: string) => Promise<void>;
  onAddNote: (sectionId: string) => Promise<void>;
  onSaveNote: (noteId: string, content: string) => Promise<void>;
  onDeleteNote: (noteId: string) => Promise<void>;
}

export function SectionCard({
  section,
  isFirst,
  isLast,
  onRenameSection,
  onToggleSectionPublic,
  onMoveSection,
  onDeleteSection,
  onAddNote,
  onSaveNote,
  onDeleteNote,
}: SectionCardProps) {
  const Icon = SECTION_ICONS[section.sectionType] ?? Layers;
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(section.title);

  async function commitTitle() {
    setEditingTitle(false);
    const trimmed = titleDraft.trim();
    if (trimmed && trimmed !== section.title) {
      await onRenameSection(section.id, trimmed);
    } else {
      setTitleDraft(section.title);
    }
  }

  return (
    <section className="rounded-3xl border border-[#E7E0D6] bg-white p-5 sm:p-6 shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b border-[#EFE9DF] pb-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FAF7F2] text-[#44403C]">
            <Icon className="h-4 w-4" />
          </span>
          {editingTitle ? (
            <input
              type="text"
              autoFocus
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle();
              }}
              className="rounded-lg border border-[#D6CFC4] bg-[#FAF7F2] px-2.5 py-1 font-editorial text-2xl outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="text-left font-editorial text-2xl text-[#1C1917] hover:underline underline-offset-4 cursor-pointer"
            >
              {section.title}
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            title={section.isPublic ? 'Publicly visible when day is shared' : 'Private section'}
            onClick={() => onToggleSectionPublic(section.id, !section.isPublic)}
            className={`mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
              section.isPublic
                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                : 'bg-[#FAF7F2] text-[#78716C] ring-1 ring-[#E7E0D6]'
            }`}
          >
            {section.isPublic ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
            <span>{section.isPublic ? 'Public' : 'Private'}</span>
          </button>
          <button
            type="button"
            disabled={isFirst}
            aria-label="Move section up"
            onClick={() => onMoveSection(section.id, 'up')}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EFE9DF] disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={isLast}
            aria-label="Move section down"
            onClick={() => onMoveSection(section.id, 'down')}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-[#EFE9DF] disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Delete section"
            onClick={() => onDeleteSection(section.id)}
            className="rounded-lg p-1.5 text-[#78716C] hover:bg-red-50 hover:text-red-700 cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-4 space-y-3">
        {section.notes.map((note) => (
          <RichNoteEditor
            key={note.id}
            note={note}
            onSave={onSaveNote}
            onDelete={onDeleteNote}
          />
        ))}

        <button
          type="button"
          onClick={() => onAddNote(section.id)}
          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#D6CFC4] px-4 py-2 text-xs font-medium text-[#57534E] transition-colors hover:border-[#1C1917] hover:text-[#1C1917] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add note</span>
        </button>
      </div>
    </section>
  );
}
