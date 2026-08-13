import { describe, expect, it } from 'vitest';

import { readFilingPathMode, resolveFilingPaths } from '@/lib/filing/path-mode';

describe('filing path mode', () => {
  it('defaults to choice', () => {
    expect(readFilingPathMode({})).toBe('choice');
  });

  it('offers both paths when TaxBuddy is configured', () => {
    const r = resolveFilingPaths({
      mode: 'choice',
      taxbuddyStartUrl: 'https://file.example/sso/start',
    });
    expect(r.offered).toEqual(['nritax', 'taxbuddy']);
    expect(r.taxbuddyAvailable).toBe(true);
  });

  it('hides TaxBuddy when the start URL is missing', () => {
    const r = resolveFilingPaths({ mode: 'choice', taxbuddyStartUrl: '' });
    expect(r.offered).toEqual(['nritax']);
    expect(r.taxbuddyAvailable).toBe(false);
  });

  it('forces TaxBuddy-only when configured', () => {
    const r = resolveFilingPaths({
      mode: 'taxbuddy_only',
      taxbuddyStartUrl: 'https://file.example/sso/start',
    });
    expect(r.offered).toEqual(['taxbuddy']);
  });

  it('falls back to NRITAX if TaxBuddy-only has no start URL', () => {
    const r = resolveFilingPaths({ mode: 'taxbuddy_only' });
    expect(r.offered).toEqual(['nritax']);
  });
});
