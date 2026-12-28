import { useRef, useState, type ReactNode } from 'react';
import type { DayMediaDto } from '@jour/shared';
import { uploadMediaFile } from '../../services/media-upload.js';

interface MediaUploaderProps {
  date: string;
  sectionId?: string | null;
  accept?: string;
  multiple?: boolean;
  onUploaded: (item: DayMediaDto) => void;
  onError?: (message: string) => void;
  children: (ctx: {
    openPicker: () => void;
    uploading: boolean;
    progress: number;
  }) => ReactNode;
}

export function MediaUploader({
  date,
  sectionId = null,
  accept,
  multiple = false,
  onUploaded,
  onError,
  children,
}: MediaUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setProgress(0);
    try {
      for (const file of Array.from(files)) {
        const uploaded = await uploadMediaFile({
          date,
          sectionId,
          file,
          onProgress: setProgress,
        });
        onUploaded(uploaded);
      }
    } catch (err) {
      onError?.(err instanceof Error ? err.message : 'Upload failed');
    } finally {
      setUploading(false);
      setProgress(0);
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        className="hidden"
        onChange={(e) => {
          void handleFiles(e.target.files);
          e.target.value = '';
        }}
      />
      {children({
        openPicker: () => inputRef.current?.click(),
        uploading,
        progress,
      })}
    </>
  );
}
