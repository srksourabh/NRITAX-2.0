import { exportPKCS8, generateKeyPair } from 'jose';
import { describe, expect, it } from 'vitest';

import { issueAuthorizationCode, createMemoryAuthCodeStore } from '@/lib/oidc/codes';
import { pkceChallengeS256 } from '@/lib/oidc/pkce';
import { exchangeAuthorizationCode } from '@/lib/oidc/token-grant';
import type { OidcClientConfig } from '@/lib/oidc/types';
import { verifyAccessToken } from '@/lib/oidc/tokens';

const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const challenge = pkceChallengeS256(verifier);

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

describe('authorization code grant', () => {
  it('returns tokens when PKCE and the secret match', async () => {
    const config = await testConfig();
    const store = createMemoryAuthCodeStore();
    const code = await issueAuthorizationCode(store, {
      sub: 'user-1',
      email: 'ada@nritax.example',
      name: 'Ada',
      emailVerified: true,
      clientId: 'taxbuddy',
      redirectUri: 'https://file.nritax.example/sso/callback',
      codeChallenge: challenge,
      scope: 'openid email profile',
    });
    const result = await exchangeAuthorizationCode({
      config,
      store,
      grant: {
        grantType: 'authorization_code',
        code,
        redirectUri: 'https://file.nritax.example/sso/callback',
        codeVerifier: verifier,
        clientId: 'taxbuddy',
        clientSecret: 's3cret',
      },
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const claims = await verifyAccessToken(config, result.body.access_token);
    expect(claims.sub).toBe('user-1');
    expect(JSON.stringify(result.body)).not.toMatch(/pan/i);
  });

  it('rejects a wrong PKCE verifier', async () => {
    const config = await testConfig();
    const store = createMemoryAuthCodeStore();
    const code = await issueAuthorizationCode(store, {
      sub: 'user-1',
      email: 'ada@nritax.example',
      name: 'Ada',
      emailVerified: true,
      clientId: 'taxbuddy',
      redirectUri: 'https://file.nritax.example/sso/callback',
      codeChallenge: challenge,
      scope: 'openid email profile',
    });
    const result = await exchangeAuthorizationCode({
      config,
      store,
      grant: {
        grantType: 'authorization_code',
        code,
        redirectUri: 'https://file.nritax.example/sso/callback',
        codeVerifier: 'this-verifier-does-not-match-the-challenge',
        clientId: 'taxbuddy',
        clientSecret: 's3cret',
      },
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe('invalid_grant');
  });

  it('rejects a consumed code', async () => {
    const config = await testConfig();
    const store = createMemoryAuthCodeStore();
    const code = await issueAuthorizationCode(store, {
      sub: 'user-1',
      email: 'ada@nritax.example',
      name: 'Ada',
      emailVerified: true,
      clientId: 'taxbuddy',
      redirectUri: 'https://file.nritax.example/sso/callback',
      codeChallenge: challenge,
      scope: 'openid email profile',
    });
    const grant = {
      grantType: 'authorization_code',
      code,
      redirectUri: 'https://file.nritax.example/sso/callback',
      codeVerifier: verifier,
      clientId: 'taxbuddy',
      clientSecret: 's3cret',
    };
    expect((await exchangeAuthorizationCode({ config, store, grant })).ok).toBe(true);
    const second = await exchangeAuthorizationCode({ config, store, grant });
    expect(second.ok).toBe(false);
    if (!second.ok) expect(second.error).toBe('invalid_grant');
  });
});
