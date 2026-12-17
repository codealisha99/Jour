import { useEffect, useRef, useState } from 'react';
import {
  Bold,
  Code,
  Eye,
  Heading2,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Pencil,
  Trash2,
} from 'lucide-react';
import type { DayNoteDto } from '@jour/shared';

interface RichNoteEditorProps {
  note: DayNoteDto;
  onSave: (noteId: string, content: string) => Promise<void>;
  onDelete: (noteId: string) => Promise<void>;
}

function renderSimpleMarkdown(md: string) {
  const lines = md.split('\n');
  return lines.map((line, i) => {
    if (line.startsWith('### ')) {
      return (
        <h4 key={i} className="mt-2 font-semibold text-base text-[#1C1917]">
          {line.slice(4)}
        </h4>
      );
    }
    if (line.startsWith('## ')) {
      return (
        <h3 key={i} className="mt-3 font-editorial text-2xl text-[#1C1917]">
          {line.slice(3)}
        </h3>
      );
    }
    if (line.startsWith('# ')) {
      return (
        <h2 key={i} className="mt-3 font-editorial text-3xl text-[#1C1917]">
          {line.slice(2)}
        </h2>
      );
    }
    if (line.startsWith('- ') || line.startsWith('* ')) {
      return (
        <li key={i} className="ml-5 list-disc text-sm leading-relaxed text-[#292524]">
          {formatInline(line.slice(2))}
        </li>
      );
    }
    if (/^\d+\.\s/.test(line)) {
      return (
        <li key={i} className="ml-5 list-decimal text-sm leading-relaxed text-[#292524]">
          {formatInline(line.replace(/^\d+\.\s/, ''))}
        </li>
      );
    }
    if (line.trim() === '') {
      return <div key={i} className="h-2" />;
    }
    return (
      <p key={i} className="text-sm leading-relaxed text-[#292524]">
        {formatInline(line)}
      </p>
    );
  });
}

function formatInline(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-[#EFE9DF] px-1.5 py-0.5 font-mono text-xs text-[#1C1917]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    const linkMatch = /^\[([^\]]+)\]\((https?:\/\/[^)]+)\)$/.exec(part);
    if (linkMatch) {
      return (
        <a
          key={idx}
          href={linkMatch[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-4 text-[#2563EB] hover:opacity-80"
        >
          {linkMatch[1]}
        </a>
      );
    }
    return part;
  });
}

export function RichNoteEditor({ note, onSave, onDelete }: RichNoteEditorProps) {
  const [content, setContent] = useState(note.content);
  const [preview, setPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastSavedRef = useRef(note.content);
  const latestContentRef = useRef(note.content);

  useEffect(() => {
    latestContentRef.current = content;
  }, [content]);

  useEffect(() => {
    lastSavedRef.current = note.content;
    latestContentRef.current = note.content;
  }, [note.id, note.content]);

  useEffect(() => {
    if (content === lastSavedRef.current) return;
    const timer = setTimeout(async () => {
      setSaving(true);
      try {
        await onSave(note.id, content);
        lastSavedRef.current = content;
      } finally {
        setSaving(false);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [content, note.id, onSave]);

  // Flush unsaved edits on unmount or blur
  useEffect(() => {
    const id = note.id;
    return () => {
      if (latestContentRef.current !== lastSavedRef.current) {
        void onSave(id, latestContentRef.current);
        lastSavedRef.current = latestContentRef.current;
      }
    };
  }, [note.id, onSave]);

  function applyWrap(prefix: string, suffix: string = prefix) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || 'text';
    const next = content.slice(0, start) + prefix + selected + suffix + content.slice(end);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + prefix.length, start + prefix.length + selected.length);
    });
  }

  function applyLinePrefix(prefix: string) {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const lineStart = content.lastIndexOf('\n', start - 1) + 1;
    const next = content.slice(0, lineStart) + prefix + content.slice(lineStart);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
    });
  }

  return (
    <div className="rounded-2xl border border-[#080808]/12 bg-white/75 p-3 sm:p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-[#080808]/10 pb-2">
        <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Markdown formatting">
          <button
            type="button"
            title="Heading"
            aria-label="Insert heading"
            onClick={() => applyLinePrefix('## ')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <Heading2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Bold"
            aria-label="Bold text"
            onClick={() => applyWrap('**')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <Bold className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Italic"
            aria-label="Italic text"
            onClick={() => applyWrap('*')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <Italic className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Bullet list"
            aria-label="Insert bullet list"
            onClick={() => applyLinePrefix('- ')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <List className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Numbered list"
            aria-label="Insert numbered list"
            onClick={() => applyLinePrefix('1. ')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Link"
            aria-label="Insert link"
            onClick={() => applyWrap('[', '](https://example.com)')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <LinkIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Inline code"
            aria-label="Inline code"
            onClick={() => applyWrap('`')}
            className="rounded-lg p-1.5 text-[#44403C] hover:bg-[#080808]/10 hover:text-[#080808] cursor-pointer"
          >
            <Code className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            aria-live="polite"
            className="font-tile text-[10px] font-bold uppercase tracking-wider text-[#57534E]"
          >
            {saving ? 'Saving…' : 'Saved'}
          </span>
          <button
            type="button"
            aria-pressed={preview}
            onClick={() => setPreview((p) => !p)}
            className="inline-flex items-center gap-1 rounded-full border border-[#080808]/20 bg-[#FFF3D9] px-2.5 py-1 font-tile text-[10px] font-bold uppercase tracking-wider text-[#080808] hover:bg-[#FFC928] cursor-pointer"
          >
            {preview ? <Pencil className="h-3 w-3" aria-hidden="true" /> : <Eye className="h-3 w-3" aria-hidden="true" />}
            <span>{preview ? 'Edit' : 'Preview'}</span>
          </button>
          <button
            type="button"
            aria-label="Delete note"
            onClick={() => onDelete(note.id)}
            className="rounded-lg p-1.5 text-[#57534E] hover:bg-[#F52D45]/15 hover:text-[#F52D45] cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {preview ? (
        <div className="min-h-[84px] max-w-[68ch] space-y-1 py-1 text-[#080808]">
          {content.trim() ? (
            renderSimpleMarkdown(content)
          ) : (
            <p className="text-sm italic text-[#78716C]">Empty note</p>
          )}
        </div>
      ) : (
        <textarea
          ref={textareaRef}
          rows={4}
          aria-label="Note content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder="Write your thoughts, notes, or snippets…"
          className="w-full max-w-[68ch] resize-y bg-transparent text-sm leading-relaxed text-[#080808] placeholder:text-[#78716C] outline-none"
        />
      )}
    </div>
  );
}
