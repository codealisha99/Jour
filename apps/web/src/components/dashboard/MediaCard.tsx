import { useMemo, useState } from 'react';
import { FileText, Film, Image as ImageIcon, Music, Paperclip } from 'lucide-react';
import type { DayDetailDto, DayMediaDto } from '@jour/shared';
import { buildApiUrl } from '../../services/api.js';
import { formatMediaBytes } from '../../services/media-upload.js';
import { MediaUploader } from '../media/MediaUploader.js';

interface MediaCardProps {
  date: string;
  day: DayDetailDto | null;
  onMediaAdded: (media: DayMediaDto) => void;
}

const MEDIA_ACTIONS = [
  {
    key: 'image',
    label: 'Add Image',
    accept: 'image/jpeg,image/png,image/webp',
    icon: ImageIcon,
    accent: 'text-[#477FEA]',
  },
  {
    key: 'video',
    label: 'Add Video',
    accept: 'video/mp4,video/webm',
    icon: Film,
    accent: 'text-[#F52D45]',
  },
  {
    key: 'audio',
    label: 'Add Audio',
    accept: 'audio/mpeg,audio/mp4,audio/webm,audio/wav',
    icon: Music,
    accent: 'text-[#FFC928]',
  },
  {
    key: 'document',
    label: 'Add Document',
    accept: 'application/pdf,text/plain,.docx',
    icon: FileText,
    accent: 'text-[#2DD4BF]',
  },
] as const;

export function MediaCard({ date, day, onMediaAdded }: MediaCardProps) {
  const [error, setError] = useState<string | null>(null);
  const [lastUploaded, setLastUploaded] = useState<string | null>(null);

  const defaultSectionId = useMemo(
    () => day?.sections[0]?.id ?? null,
    [day?.sections],
  );

  const recentMedia = useMemo(() => (day?.media ?? []).slice(0, 4), [day?.media]);

  return (
    <section
      aria-labelledby="media-heading"
      className="flex flex-col justify-between gap-4 rounded-3xl border border-[#222222] bg-[#111111] p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.2em] text-[#2DD4BF]">
            Attachments
          </span>
          <h2 id="media-heading" className="mt-1 font-editorial text-2xl text-[#FFF3D9]">
            Media
          </h2>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#2A2A2A] bg-[#171717] text-[#2DD4BF]">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2">
        {MEDIA_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <MediaUploader
              key={action.key}
              date={date}
              sectionId={defaultSectionId}
              accept={action.accept}
              onUploaded={(item) => {
                setError(null);
                setLastUploaded(`Added ${item.originalFilename}`);
                onMediaAdded(item);
              }}
              onError={setError}
            >
              {({ openPicker, uploading, progress }) => (
                <button
                  type="button"
                  onClick={openPicker}
                  disabled={uploading}
                  className="flex items-center gap-2 rounded-2xl border border-[#242424] bg-[#0B0B0B] px-3 py-2.5 text-left transition hover:border-[#3A3A3A] hover:bg-[#151515] disabled:opacity-50"
                >
                  <Icon className={`h-4 w-4 shrink-0 ${action.accent}`} aria-hidden="true" />
                  <span className="font-tile text-[10px] font-bold uppercase tracking-[0.12em] text-[#FFF3D9]">
                    {uploading ? `${progress}%` : action.label}
                  </span>
                </button>
              )}
            </MediaUploader>
          );
        })}
      </div>

      {error && (
        <p role="alert" className="rounded-xl border border-[#F52D45]/40 bg-[#F52D45]/10 px-3 py-2 text-xs text-[#ffb3bc]">
          {error}
        </p>
      )}
      {lastUploaded && !error && (
        <p className="text-xs text-[#2DD4BF]">{lastUploaded}</p>
      )}

      {recentMedia.length > 0 && (
        <div className="space-y-1.5 border-t border-[#1E1E1E] pt-3">
          <span className="font-tile text-[10px] font-bold uppercase tracking-[0.16em] text-[#A39E93]">
            Recent Files ({day?.media.length ?? 0})
          </span>
          <ul className="space-y-1.5">
            {recentMedia.map((item) => (
              <li key={item.id}>
                <a
                  href={buildApiUrl(`/api/media/${item.id}/file`)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#1E1E1E] bg-[#0B0B0B] px-3 py-1.5 text-xs text-[#D8D1C5] transition hover:border-[#333] hover:text-[#FFF3D9]"
                >
                  <span className="truncate">{item.originalFilename}</span>
                  <span className="shrink-0 font-mono text-[10px] text-[#7D786E]">
                    {item.mediaType} · {formatMediaBytes(item.fileSize)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
