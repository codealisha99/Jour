import type { ApiErrorResponse, ApiSuccessResponse } from '@jour/shared';

export function normalizeApiBaseUrl(raw?: string): string {
  if (!raw) return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  return trimmed.endsWith('/api') ? trimmed.slice(0, -4) : trimmed;
}

export const API_BASE_URL = normalizeApiBaseUrl(
  typeof import.meta !== 'undefined'
    ? (import.meta as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL
    : undefined
);

export function buildApiUrl(path: string, baseUrl = API_BASE_URL): string {
  if (/^https?:\/\//i.test(path)) return path;
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return `${baseUrl}${normalizedPath}`;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(buildApiUrl(path), {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    let errBody: ApiErrorResponse | null = null;
    try {
      errBody = (await response.json()) as ApiErrorResponse;
    } catch {
      // Ignore parse error on non-JSON error responses
    }
    throw new ApiClientError(
      response.status,
      errBody?.error?.code ?? 'REQUEST_FAILED',
      errBody?.error?.message ?? `Request failed with status ${response.status}`
    );
  }

  const json = (await response.json()) as ApiSuccessResponse<T>;
  return json.data;
}
