import { describe, expect, it, vi } from 'vitest';

import { createPortalFetchClient } from '@/lib/portal-fetch/client';

describe('portal-fetch client ownership header', () => {
  it('sends X-Portal-Fetch-User on get', async () => {
    const fetchMock = vi.fn(async () =>
      Response.json({
        ok: true,
        id: 'job-1',
        status: 'running',
      }),
    );

    const client = createPortalFetchClient({
      baseUrl: 'https://worker.example',
      token: 'secret',
      fetch: fetchMock as unknown as typeof fetch,
    });

    await client.get('job-1', 'user-abc');

    expect(fetchMock).toHaveBeenCalledOnce();
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit;
    const headers = init.headers as Record<string, string>;
    expect(headers['X-Portal-Fetch-User']).toBe('user-abc');
    expect(headers['X-Portal-Fetch-Token']).toBe('secret');
  });
});
