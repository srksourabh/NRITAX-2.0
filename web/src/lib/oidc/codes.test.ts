import { describe, expect, it } from 'vitest';

import {
  consumeAuthorizationCode,
  createMemoryAuthCodeStore,
  issueAuthorizationCode,
} from '@/lib/oidc/codes';

function record() {
  return {
    sub: 'user-1',
    email: 'a@b.co',
    name: 'Ada',
    emailVerified: true,
    clientId: 'taxbuddy',
    redirectUri: 'https://file.nritax.example/sso/callback',
    codeChallenge: 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    scope: 'openid email profile',
  };
}

describe('authorization codes', () => {
  it('issues a code that can be consumed once', async () => {
    const store = createMemoryAuthCodeStore();
    const code = await issueAuthorizationCode(store, record());
    const first = await consumeAuthorizationCode(store, code);
    expect(first?.sub).toBe('user-1');
    expect(first?.email).toBe('a@b.co');
    const second = await consumeAuthorizationCode(store, code);
    expect(second).toBeNull();
  });

  it('rejects an unknown code', async () => {
    const store = createMemoryAuthCodeStore();
    expect(await consumeAuthorizationCode(store, 'nope')).toBeNull();
  });
});
