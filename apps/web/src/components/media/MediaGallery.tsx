import { useRef, useState } from 'react';
import { FileText, Globe, Lock, RefreshCw, Trash2, Upload } from 'lucide-react';
import type { DayMediaDto } from '@jour/shared';
import { apiRequest, buildApiUrl } from '../../services/api.js';

interface UploadTask {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'error';
  errorMessage?: string;
}

interface MediaGalleryProps {
  date: string;
  items: DayMediaDto[];
  onUploaded: (item: DayMediaDto) => void;
  onTogglePublic: (mediaId: string, isPublic: boolean) => void;
  onDeleted: (mediaId: string) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaGallery({ date, items, onUploaded, onTogglePublic, onDeleted }: MediaGalleryProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [tasks, setTasks] = useState<UploadTask[]>([]);

  async function uploadFile(file: File, existingTaskId?: string) {
    const taskId = existingTaskId ?? crypto.randomUUID();

    setTasks((prev) => {
      const next: UploadTask = { id: taskId, file, progress: 0, status: 'uploading' };
      return existingTaskId
        ? prev.map((t) => (t.id === taskId ? next : t))
        : [...prev, next];
    });

    try {
      const authRes = await apiRequest<{
        token: string;
        uploadUrl: string;
        uploadMode?: 'direct-r2' | 'worker-stream';
        headers?: Record<string, string>;
      }>('/api/media/upload-url', {
        method: 'POST',
        body: JSON.stringify({
          date,
          filename: file.name,
          mimeType: file.type || 'application/octet-stream',
          fileSize: file.size,
        }),
      });

      try {
        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open('PUT', buildApiUrl(authRes.uploadUrl));
          if (authRes.uploadMode !== 'direct-r2') {
            xhr.withCredentials = true;
          }
          if (authRes.headers) {
            for (const [k, v] of Object.entries(authRes.headers)) {
              xhr.setRequestHeader(k, v);
            }
          }
          xhr.upload.onprogress = (ev) => {
            if (ev.lengthComputable) {
              const pct = Math.round((ev.loaded / ev.total) * 100);
              setTasks((prev) =>
                prev.map((t) => (t.id === taskId ? { ...t, progress: pct } : t))
              );
            }
          };
          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) resolve();
            else reject(new Error(`Upload failed (${xhr.status})`));
          };
          xhr.onerror = () => reject(new Error('Network error during upload'));
          xhr.send(file);
        });
      } catch (uploadErr) {
        await apiRequest('/api/media/release', {
          method: 'POST',
          body: JSON.stringify({ token: authRes.token }),
        }).catch(() => {});
        throw uploadErr;
      }

      const completed = await apiRequest<DayMediaDto>('/api/media/complete', {
        method: 'POST',
        body: JSON.stringify({ token: authRes.token }),
      });

      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      onUploaded(completed);
    } catch (err) {
      setTasks((prev) =>
        prev.map((t) =>
          t.id === taskId
            ? {
                ...t,
                status: 'error',
                errorMessage: err instanceof Error ? err.message : 'Upload failed',
              }
            : t
        )
      );
    }
  }

  async function handleDelete(mediaId: string) {
    await apiRequest(`/api/media/${mediaId}`, { method: 'DELETE' });
    onDeleted(mediaId);
  }

  async function handleToggleVisibility(item: DayMediaDto) {
    const next = !item.isPublic;
    await apiRequest(`/api/media/${item.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isPublic: next }),
    });
    onTogglePublic(item.id, next);
  }

  return (
    <section className="rounded-3xl border border-[#222222] bg-[#141414] p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] pb-3">
        <div>
          <h2 className="font-tile text-lg sm:text-xl font-bold uppercase tracking-tight text-[#FFF3D9]">
            Media Gallery
          </h2>
          <p className="text-xs text-[#A39E93]">
            Photos, videos, voice recordings, PDFs, and documents stored privately in R2.
          </p>
        </div>

        <div>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,audio/*,application/pdf,text/plain"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              files.forEach((f) => void uploadFile(f));
              e.target.value = '';
            }}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-full bg-[#FFE58F] px-4 py-2 font-tile text-xs font-bold uppercase tracking-wider text-[#080808] hover:opacity-90 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Attach media</span>
          </button>
        </div>
      </div>

      {tasks.length > 0 && (
        <div className="space-y-2">
          {tasks.map((task) => (
            <div
              key={task.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#2A2A2A] bg-[#080808] px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-[#FFF3D9]">{task.file.name}</p>
                {task.status === 'uploading' ? (
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#262626]">
                    <div
                      className="h-full bg-[#FFC928] transition-all"
                      style={{ width: `${task.progress}%` }}
                    />
                  </div>
                ) : (
                  <p className="mt-0.5 text-[#F52D45]">{task.errorMessage}</p>
                )}
              </div>

              {task.status === 'error' && (
                <button
                  type="button"
                  onClick={() => void uploadFile(task.file, task.id)}
                  className="inline-flex items-center gap-1 rounded-full bg-[#FFF3D9] px-2.5 py-1 font-tile text-[10px] font-bold uppercase text-[#080808] cursor-pointer"
                >
                  <RefreshCw className="h-3 w-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <p className="py-4 text-center text-sm text-[#6E6A61]">
          No media attached to this day yet.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {items.map((item) => {
            const src = buildApiUrl(`/api/media/${item.id}`);
            return (
              <div
                key={item.id}
                className="overflow-hidden rounded-2xl bg-[#FFF3D9] text-[#080808]"
              >
                {item.mediaType === 'image' && (
                  <img
                    src={src}
                    alt={item.originalFilename}
                    className="h-56 w-full object-cover"
                    loading="lazy"
                  />
                )}
                {item.mediaType === 'video' && (
                  <video src={src} controls className="h-56 w-full bg-black object-contain" />
                )}
                {item.mediaType === 'audio' && (
                  <div className="p-4">
                    <audio src={src} controls className="w-full" />
                  </div>
                )}
                {item.mediaType === 'document' && (
                  <a
                    href={src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-4 hover:bg-[#FFE9BE]"
                  >
                    <FileText className="h-6 w-6 shrink-0 text-[#080808]" />
                    <span className="truncate text-sm font-medium text-[#080808] underline underline-offset-4">
                      {item.originalFilename}
                    </span>
                  </a>
                )}

                <div className="flex items-center justify-between gap-2 border-t border-[#080808]/12 px-3.5 py-2 text-xs text-[#44403C]">
                  <span className="truncate font-medium">
                    {item.originalFilename} &middot; {formatBytes(item.fileSize)}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleToggleVisibility(item)}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-tile text-[10px] font-bold uppercase cursor-pointer ${
                        item.isPublic
                          ? 'bg-[#2DD4BF] text-[#080808]'
                          : 'bg-[#080808]/10 text-[#080808]'
                      }`}
                    >
                      {item.isPublic ? <Globe className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                      <span>{item.isPublic ? 'Public' : 'Private'}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${item.originalFilename}`}
                      onClick={() => void handleDelete(item.id)}
                      className="rounded-lg p-1 text-[#44403C] hover:bg-[#F52D45]/15 hover:text-[#F52D45] cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
