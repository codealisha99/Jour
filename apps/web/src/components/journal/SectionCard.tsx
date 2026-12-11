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
import { CATEGORY_VISUALS } from '../../styles/category-theme.js';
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
  const visual = CATEGORY_VISUALS[section.sectionType] ?? CATEGORY_VISUALS.custom;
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
    <section
      className="rounded-3xl bg-[#FFF3D9] p-5 sm:p-6 text-[#080808] shadow-md"
      style={{ borderLeft: `6px solid ${visual.bg}` }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#080808]/12 pb-3">
        <div className="flex items-center gap-2.5">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full text-[#080808]"
            style={{ backgroundColor: visual.bg }}
          >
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
              className="rounded-lg border border-[#080808]/25 bg-white px-2.5 py-1 font-tile text-lg font-bold uppercase tracking-tight outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditingTitle(true)}
              className="text-left font-tile text-lg sm:text-xl font-bold uppercase tracking-tight text-[#080808] hover:underline underline-offset-4 cursor-pointer"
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
            className={`mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-tile text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              section.isPublic
                ? 'bg-[#2DD4BF] text-[#080808]'
                : 'bg-[#080808]/10 text-[#080808]/70 hover:bg-[#080808]/15'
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
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 disabled:opacity-30 cursor-pointer"
          >
            <ArrowUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            disabled={isLast}
            aria-label="Move section down"
            onClick={() => onMoveSection(section.id, 'down')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 disabled:opacity-30 cursor-pointer"
          >
            <ArrowDown className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label="Delete section"
            onClick={() => onDeleteSection(section.id)}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#F52D45]/15 hover:text-[#F52D45] cursor-pointer"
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
          className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#080808]/30 px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] transition-colors hover:border-[#080808] hover:bg-[#080808] hover:text-[#FFF3D9] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add note</span>
        </button>
      </div>
    </section>
  );
}
