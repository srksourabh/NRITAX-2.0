import { describe, expect, it } from 'vitest';

import { pkceChallengeS256, verifyPkceS256 } from '@/lib/oidc/pkce';

describe('PKCE S256', () => {
  it('matches RFC 7636 appendix B', () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
    expect(pkceChallengeS256(verifier)).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
    expect(verifyPkceS256(verifier, 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')).toBe(true);
  });

  it('rejects a wrong verifier', () => {
    expect(verifyPkceS256('wrong-verifier-value-that-is-long', 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM')).toBe(
      false,
    );
  });
});
