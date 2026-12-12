import { describe, expect, it } from 'vitest';
import { buildApiUrl, normalizeApiBaseUrl } from '../apps/web/src/services/api.js';

describe('Frontend VITE_API_URL normalization and resolution', () => {
  it('normalizes empty, trailing slashes, and trailing /api suffixes', () => {
    expect(normalizeApiBaseUrl(undefined)).toBe('');
    expect(normalizeApiBaseUrl('')).toBe('');
    expect(normalizeApiBaseUrl('https://api.jour.com/')).toBe('https://api.jour.com');
    expect(normalizeApiBaseUrl('https://api.jour.com/api/')).toBe('https://api.jour.com');
    expect(normalizeApiBaseUrl('https://api.jour.com/api')).toBe('https://api.jour.com');
  });

  it('builds relative URLs when base is empty and absolute URLs when configured', () => {
    expect(buildApiUrl('/api/calendar/2026/12', '')).toBe('/api/calendar/2026/12');
    expect(buildApiUrl('api/media/123', 'https://api.jour.com')).toBe(
      'https://api.jour.com/api/media/123'
    );
    expect(buildApiUrl('https://cdn.example.com/file.png', 'https://api.jour.com')).toBe(
      'https://cdn.example.com/file.png'
    );
  });
});
