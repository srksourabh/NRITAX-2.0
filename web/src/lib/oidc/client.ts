/**
 * Single TaxBuddy OIDC client, read from the environment.
 * There is no self-serve client registry.
 */

import { createHash, timingSafeEqual } from 'node:crypto';

import type { OidcClientConfig } from '@/lib/oidc/types';

function read(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
}

function stripTrailingSlash(url: string): string {
  return url.replace(/\/+$/, '');
}

/** SHA-256 compare so secret length does not leak through timingSafeEqual. */
export function secretsEqual(left: string, right: string): boolean {
  const a = createHash('sha256').update(left).digest();
  const b = createHash('sha256').update(right).digest();
  return timingSafeEqual(a, b);
}

/** True when redirectUri is on the exact allowlist (query string included). */
export function isAllowedRedirectUri(config: OidcClientConfig, redirectUri: string): boolean {
  return config.redirectUris.includes(redirectUri);
}

/**
 * Reads TaxBuddy OIDC settings. Returns null when the issuer is not fully
 * configured so routes can 503 instead of throwing at import time.
 */
export function readOidcConfig(
  env: Record<string, string | undefined> = process.env,
): OidcClientConfig | null {
  const issuer = stripTrailingSlash(
    read(env.OIDC_ISSUER) || read(env.AUTH_URL) || read(env.NEXT_PUBLIC_APP_URL) || '',
  );
  const clientId = read(env.TAXBUDDY_CLIENT_ID);
  const clientSecret = read(env.TAXBUDDY_CLIENT_SECRET);
  const redirectUris = (read(env.TAXBUDDY_REDIRECT_URIS) ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  const privateKeyPem = read(env.OIDC_PRIVATE_KEY)?.replace(/\\n/g, '\n');
  if (!issuer || !clientId || !clientSecret || redirectUris.length === 0 || !privateKeyPem) {
    return null;
  }
  return {
    issuer,
    clientId,
    clientSecret,
    redirectUris,
    ssoStartUrl: read(env.TAXBUDDY_SSO_START_URL),
    keyId: read(env.OIDC_KEY_ID) || 'nritax-1',
    privateKeyPem,
  };
}
