import { describe, expect, it } from 'vitest';

import { parseAuthorizeRequest, partnerRedirect } from '@/lib/oidc/authorize';
import type { OidcClientConfig } from '@/lib/oidc/types';

const config: OidcClientConfig = {
  issuer: 'https://nritax.example',
  clientId: 'taxbuddy',
  clientSecret: 's3cret',
  redirectUris: ['https://file.nritax.example/sso/callback'],
  keyId: 'nritax-1',
  privateKeyPem: '-----BEGIN PRIVATE KEY-----',
};

function params(overrides: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({
    client_id: 'taxbuddy',
    redirect_uri: 'https://file.nritax.example/sso/callback',
    response_type: 'code',
    scope: 'openid email profile',
    code_challenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    code_challenge_method: 'S256',
    state: 'st',
    ...overrides,
  });
}

describe('parseAuthorizeRequest', () => {
  it('accepts a complete TaxBuddy authorize query', () => {
    const result = parseAuthorizeRequest(config, params());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.request.redirectUri).toBe('https://file.nritax.example/sso/callback');
      expect(result.request.scope).toBe('openid email profile');
    }
  });

  it('does not redirect when the redirect_uri is unknown', () => {
    const result = parseAuthorizeRequest(
      config,
      params({ redirect_uri: 'https://evil.example/cb' }),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.redirectUri).toBeUndefined();
      expect(result.error).toBe('invalid_request');
    }
  });

  it('rejects missing PKCE', () => {
    const raw = params();
    raw.delete('code_challenge');
    const result = parseAuthorizeRequest(config, raw);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.redirectUri).toBe('https://file.nritax.example/sso/callback');
      expect(result.error).toBe('invalid_request');
    }
  });
});

describe('partnerRedirect', () => {
  it('appends code and state', () => {
    expect(
      partnerRedirect('https://file.nritax.example/sso/callback', { code: 'abc', state: 'st' }),
    ).toBe('https://file.nritax.example/sso/callback?code=abc&state=st');
  });
});
