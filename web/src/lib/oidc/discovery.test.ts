import { describe, expect, it } from 'vitest';

import { buildDiscoveryDocument } from '@/lib/oidc/discovery';
import type { OidcClientConfig } from '@/lib/oidc/types';

const config: OidcClientConfig = {
  issuer: 'https://nritax.example',
  clientId: 'taxbuddy',
  clientSecret: 's3cret',
  redirectUris: ['https://file.nritax.example/sso/callback'],
  keyId: 'nritax-1',
  privateKeyPem: '-----BEGIN PRIVATE KEY-----',
};

describe('OIDC discovery', () => {
  it('advertises authorize, token, userinfo and JWKS', () => {
    const doc = buildDiscoveryDocument(config);
    expect(doc.issuer).toBe('https://nritax.example');
    expect(doc.authorization_endpoint).toBe('https://nritax.example/oauth/authorize');
    expect(doc.token_endpoint).toBe('https://nritax.example/oauth/token');
    expect(doc.userinfo_endpoint).toBe('https://nritax.example/oauth/userinfo');
    expect(doc.jwks_uri).toBe('https://nritax.example/oauth/jwks');
    expect(doc.claims_supported).toEqual(['sub', 'email', 'email_verified', 'name']);
  });
});
