import { describe, expect, it } from 'vitest';

import { isAllowedRedirectUri, readOidcConfig, secretsEqual } from '@/lib/oidc/client';

const PEM = '-----BEGIN PRIVATE KEY-----\\nMII\\n-----END PRIVATE KEY-----';

function env(overrides: Record<string, string | undefined> = {}) {
  return {
    OIDC_ISSUER: 'https://nritax.example',
    TAXBUDDY_CLIENT_ID: 'taxbuddy',
    TAXBUDDY_CLIENT_SECRET: 's3cret',
    TAXBUDDY_REDIRECT_URIS: 'https://file.nritax.example/sso/callback',
    OIDC_PRIVATE_KEY: PEM,
    ...overrides,
  };
}

describe('readOidcConfig', () => {
  it('returns a client when every required var is set', () => {
    const cfg = readOidcConfig(env());
    expect(cfg?.issuer).toBe('https://nritax.example');
    expect(cfg?.clientId).toBe('taxbuddy');
    expect(cfg?.redirectUris).toEqual(['https://file.nritax.example/sso/callback']);
    expect(cfg?.privateKeyPem).toContain('BEGIN PRIVATE KEY');
    expect(cfg?.privateKeyPem.includes('\\n')).toBe(false);
  });

  it('returns null when the secret is missing', () => {
    expect(readOidcConfig(env({ TAXBUDDY_CLIENT_SECRET: '' }))).toBeNull();
  });

  it('rejects a redirect URI that is not on the allowlist', () => {
    const cfg = readOidcConfig(env())!;
    expect(isAllowedRedirectUri(cfg, 'https://file.nritax.example/sso/callback')).toBe(true);
    expect(isAllowedRedirectUri(cfg, 'https://evil.example/cb')).toBe(false);
  });
});

describe('secretsEqual', () => {
  it('accepts the matching secret and rejects another', () => {
    expect(secretsEqual('s3cret', 's3cret')).toBe(true);
    expect(secretsEqual('s3cret', 'other')).toBe(false);
  });
});
