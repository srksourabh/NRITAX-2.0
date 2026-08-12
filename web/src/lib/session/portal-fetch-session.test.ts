import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  clearPortalFetchSession,
  readPortalFetchSession,
  writeSessionAisFiles,
  writeSessionPrefill,
} from '@/lib/session/portal-fetch-session';

describe('portal-fetch session vault', () => {
  const store = new Map<string, string>();

  afterEach(() => {
    store.clear();
    vi.unstubAllGlobals();
  });

  function stubSessionStorage() {
    const sessionStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    };
    vi.stubGlobal('sessionStorage', sessionStorage);
    vi.stubGlobal('window', { sessionStorage });
  }

  it('keeps prefill and AIS files for this session only', () => {
    stubSessionStorage();
    writeSessionPrefill({
      pan: 'AYOPP8488P',
      assessmentYear: '2026-27',
      form: 'ITR3',
      jobId: 'job-1',
      prefillJson: '{"personalInfo":{}}',
    });
    writeSessionAisFiles({
      pan: 'AYOPP8488P',
      assessmentYear: '2026-27',
      form: 'ITR3',
      files: [
        {
          encoding: 'utf8',
          content: '{"Dividend":1}',
          kind: 'json',
          label: 'ais-json',
        },
      ],
    });

    const got = readPortalFetchSession();
    expect(got?.prefillJson).toContain('personalInfo');
    expect(got?.aisFiles).toHaveLength(1);
    expect(got?.aisFiles[0]?.kind).toBe('json');

    clearPortalFetchSession();
    expect(readPortalFetchSession()).toBeNull();
  });
});
