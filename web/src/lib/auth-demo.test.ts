import { describe, expect, it } from 'vitest';

import { readDemoAuth } from '@/lib/auth-demo-config';

describe('readDemoAuth production hardening', () => {
  it('disables demo in production unless AUTH_DEMO_LOGIN=1 and password set', () => {
    expect(
      readDemoAuth({
        NODE_ENV: 'production',
        AUTH_DEMO_PASSWORD: 'secret',
      }).enabled,
    ).toBe(false);

    expect(
      readDemoAuth({
        NODE_ENV: 'production',
        AUTH_DEMO_LOGIN: '1',
        AUTH_DEMO_PASSWORD: 'secret',
      }).enabled,
    ).toBe(true);
  });

  it('keeps demo enabled in development by default', () => {
    expect(
      readDemoAuth({
        NODE_ENV: 'development',
      }).enabled,
    ).toBe(true);
  });
});
