import type { DayMediaDto } from '@jour/shared';
import { apiRequest, buildApiUrl } from './api.js';

export interface UploadProgressHandler {
  (percent: number): void;
}

export interface UploadMediaOptions {
  date: string;
  file: File;
  sectionId?: string | null;
  onProgress?: UploadProgressHandler;
}

interface UploadAuthResponse {
  token: string;
  uploadUrl: string;
  uploadMode?: 'direct-r2' | 'worker-stream';
  headers?: Record<string, string>;
}

/**
 * Uploads a media file through JOUR's R2 reservation -> PUT -> completion flow.
 * Releases the quota reservation automatically if the PUT request fails.
 */
export async function uploadMediaFile({
  date,
  file,
  sectionId = null,
  onProgress,
}: UploadMediaOptions): Promise<DayMediaDto> {
  const mimeType = file.type || 'application/octet-stream';
  const authRes = await apiRequest<UploadAuthResponse>('/api/media/upload-url', {
    method: 'POST',
    body: JSON.stringify({
      date,
      sectionId,
      filename: file.name,
      mimeType,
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
        if (ev.lengthComputable && onProgress) {
          onProgress(Math.round((ev.loaded / ev.total) * 100));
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

  return apiRequest<DayMediaDto>('/api/media/complete', {
    method: 'POST',
    body: JSON.stringify({ token: authRes.token }),
  });
}

export function formatMediaBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
