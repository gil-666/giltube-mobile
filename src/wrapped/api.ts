import { apiRequest, localizedPath } from '@/api/client';

import type { WrappedData, WrappedStatus } from './types';

export const wrappedAPI = {
  status: () => apiRequest<{ wrapped: WrappedStatus | null }>('/wrapped').then((response) => response.wrapped),
  get: (year: number, user?: string) =>
    apiRequest<WrappedData>(localizedPath(`/wrapped/${year}${user ? `?user=${encodeURIComponent(user)}` : ''}`)),
  recordListen: (trackID: string, seconds: number) =>
    apiRequest<{ ok: boolean }>('/music/listens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track_id: trackID, seconds }),
    }),
};
