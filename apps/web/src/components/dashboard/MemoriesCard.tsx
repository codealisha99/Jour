import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { Camera, ImagePlus, Upload, X } from 'lucide-react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import { buildApiUrl } from '../../services/api.js';
import { appendDashboardNote } from '../../services/dashboard.js';
import { uploadMediaFile } from '../../services/media-upload.js';
import { ImageCollage } from '../media/ImageCollage.js';

interface MemoriesCardProps {
  date: string;
  day: DayDetailDto | null;
  onDayUpdated: (day: DayDetailDto) => void;
  onMediaAdded: (media: DayMediaDto) => void;
}

interface PendingPhoto {
  id: string;
  file: File;
  previewUrl: string;
}

export function MemoriesCard({
  date,
  day,
  onDayUpdated,
  onMediaAdded,
}: MemoriesCardProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [pending, setPending] = useState<PendingPhoto[]>([]);
  const [caption, setCaption] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lightboxMedia, setLightboxMedia] = useState<DayMediaDto | null>(null);

  const memoriesSection = useMemo(
    () => day?.sections.find((s) => s.sectionType === 'memories') ?? null,
    [day?.sections],
  );

  const savedImages = useMemo(
    () => (day?.media ?? []).filter((m) => m.mediaType === 'image'),
    [day?.media],
  );

  useEffect(() => {
    return () => {
      pending.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [pending]);

  function queueFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList).filter((f) => f.type.startsWith('image/'));
    if (files.length === 0) {
      setError('Select JPEG, PNG, or WebP images.');
      return;
    }
    setError(null);
    const additions: PendingPhoto[] = files.map((file) => ({
      id: `${file.name}-${file.size}-${Math.random().toString(36).slice(2)}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setPending((prev) => [...prev, ...additions]);
  }

  function removePending(id: string) {
    setPending((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setIsDragging(false);
    if (event.dataTransfer.files.length > 0) {
      queueFiles(event.dataTransfer.files);
    }
  }

  async function handleSave() {
    if (pending.length === 0 && !caption.trim()) return;
    setUploading(true);
    setError(null);

    try {
      for (const item of pending) {
        const uploaded = await uploadMediaFile({
          date,
          file: item.file,
          sectionId: memoriesSection?.id ?? null,
        });
        onMediaAdded(uploaded);
        URL.revokeObjectURL(item.previewUrl);
      }
      setPending([]);

      if (caption.trim()) {
        const result = await appendDashboardNote({
          date,
          day,
          sectionType: 'memories',
          defaultSectionTitle: 'Memories and Photos',
          content: caption.trim(),
        });
        onDayUpdated(result.day);
        setCaption('');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save memory.');
    } finally {
      setUploading(false);
    }
  }

  return (
    <section
      aria-labelledby="memories-heading"
      className="flex flex-col justify-between gap-4 rounded-3xl border border-[#222222] bg-[#111111] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#FB923C]">
            Visual Archive
          </span>
          <h2 id="memories-heading" className="mt-1 font-editorial text-2xl text-[#FFF3D9]">
            Memories
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717] text-[#FB923C]">
          <Camera className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      {/* Multi-image dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`rounded-2xl border border-dashed p-4 text-center transition-colors ${
          isDragging
            ? 'border-[#FB923C] bg-[#19140E]'
            : 'border-[#2D2D2D] bg-[#0B0B0B]'
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) queueFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="inline-flex flex-col items-center gap-1.5 text-xs text-[#A39E93] hover:text-[#FFF3D9]"
        >
          <ImagePlus className="h-5 w-5 text-[#FB923C]" aria-hidden="true" />
          <span>Drop photos here or click to select</span>
        </button>
      </div>

      {pending.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {pending.map((item) => (
            <div key={item.id} className="relative aspect-square overflow-hidden rounded-xl border border-[#2A2A2A]">
              <img
                src={item.previewUrl}
                alt={item.file.name}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => removePending(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-[#080808]/85 text-[#FFF3D9] hover:bg-[#F52D45]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {(pending.length > 0 || caption.length > 0) && (
        <div className="space-y-2">
          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            placeholder="Add an optional caption..."
            aria-label="Memory caption"
            className="w-full rounded-xl border border-[#262626] bg-[#0B0B0B] px-3 py-2 text-xs text-[#FFF3D9] placeholder:text-[#68635A] focus:border-[#FB923C] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={uploading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#FB923C] px-4 py-2 font-tile text-[11px] font-bold uppercase tracking-[0.14em] text-[#080808] transition hover:bg-[#fda861] disabled:opacity-50"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            {uploading ? 'Saving Memories...' : `Save ${pending.length || ''} ${pending.length === 1 ? 'Memory' : 'Memories'}`}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
          {error}
        </p>
      )}

      {savedImages.length > 0 && (
        <div className="space-y-2 border-t border-[#1E1E1E] pt-3">
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Today&apos;s Gallery ({savedImages.length})
          </span>
          <ImageCollage images={savedImages} maxVisible={4} onSelect={setLightboxMedia} />
        </div>
      )}

      {lightboxMedia && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lightboxMedia.originalFilename}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
          onClick={() => setLightboxMedia(null)}
        >
          <div
            className="relative max-h-[85vh] max-w-3xl overflow-hidden rounded-3xl border border-[#2A2A2A] bg-[#111111] p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxMedia(null)}
              aria-label="Close preview"
              className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-[#FFF3D9] hover:bg-[#F52D45]"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={buildApiUrl(`/api/media/${lightboxMedia.id}/file`)}
              alt={lightboxMedia.originalFilename}
              className="max-h-[75vh] w-auto rounded-2xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
}
