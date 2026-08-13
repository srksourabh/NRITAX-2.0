import { exportPKCS8, generateKeyPair, jwtVerify, createLocalJWKSet } from 'jose';
import { describe, expect, it } from 'vitest';

import type { OidcClientConfig } from '@/lib/oidc/types';
import { buildJwks, signAccessToken, signIdToken, verifyAccessToken } from '@/lib/oidc/tokens';

async function testConfig(): Promise<OidcClientConfig> {
  const { privateKey } = await generateKeyPair('RS256', { extractable: true });
  return {
    issuer: 'https://nritax.example',
    clientId: 'taxbuddy',
    clientSecret: 's3cret',
    redirectUris: ['https://file.nritax.example/sso/callback'],
    keyId: 'nritax-test',
    privateKeyPem: await exportPKCS8(privateKey),
  };
}

const identity = {
  sub: 'user-1',
  email: 'ada@nritax.example',
  name: 'Ada Lovelace',
  emailVerified: true,
};

describe('OIDC tokens', () => {
  it('signs an id_token with identity claims and no PAN', async () => {
    const config = await testConfig();
    const idToken = await signIdToken({ config, identity, nonce: 'n-1' });
    const jwks = createLocalJWKSet(await buildJwks(config));
    const { payload } = await jwtVerify(idToken, jwks, {
      issuer: config.issuer,
      audience: config.clientId,
    });
    expect(payload.sub).toBe('user-1');
    expect(payload.email).toBe('ada@nritax.example');
    expect(payload.email_verified).toBe(true);
    expect(payload.name).toBe('Ada Lovelace');
    expect(payload.nonce).toBe('n-1');
    expect(payload).not.toHaveProperty('pan');
    expect(JSON.stringify(payload)).not.toMatch(/AYOPP|pan/i);
  });

  it('round-trips an access token for userinfo', async () => {
    const config = await testConfig();
    const access = await signAccessToken({
      config,
      identity,
      scope: 'openid email profile',
    });
    const claims = await verifyAccessToken(config, access);
    expect(claims).toEqual(identity);
  });
});
