/**
 * PKCE S256 (RFC 7636). TaxBuddy must send code_challenge at authorize
 * and the matching code_verifier at token.
 */

import { createHash, timingSafeEqual } from 'node:crypto';

/** BASE64URL(SHA256(verifier)) with no padding. */
export function pkceChallengeS256(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

/** True when verifier hashes to the stored challenge. Length-mismatch is false. */
export function verifyPkceS256(verifier: string, challenge: string): boolean {
  const computed = pkceChallengeS256(verifier);
  const expected = challenge.trim();
  if (computed.length !== expected.length) return false;
  return timingSafeEqual(Buffer.from(computed), Buffer.from(expected));
}
