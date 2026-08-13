/**
 * Parses and validates an OIDC authorize query for the TaxBuddy client.
 */

import { isAllowedRedirectUri } from '@/lib/oidc/client';
import type { AuthorizeParseResult, OidcClientConfig } from '@/lib/oidc/types';

const ALLOWED_SCOPES = new Set(['openid', 'email', 'profile']);

function first(value: string | null | undefined): string {
  return (value ?? '').trim();
}

function allowedScope(raw: string): string | null {
  const parts = raw.split(/\s+/).filter(Boolean);
  if (!parts.includes('openid')) return null;
  if (parts.some((p) => !ALLOWED_SCOPES.has(p))) return null;
  return [...new Set(parts)].join(' ');
}

/** Validates TaxBuddy's authorize query. Invalid redirect stays on NRITAX. */
export function parseAuthorizeRequest(
  config: OidcClientConfig,
  params: URLSearchParams,
): AuthorizeParseResult {
  const clientId = first(params.get('client_id'));
  const redirectUri = first(params.get('redirect_uri'));
  const responseType = first(params.get('response_type'));
  const scopeRaw = first(params.get('scope'));
  const state = first(params.get('state')) || undefined;
  const nonce = first(params.get('nonce')) || undefined;
  const codeChallenge = first(params.get('code_challenge'));
  const method = first(params.get('code_challenge_method'));

  const redirectOk =
    Boolean(redirectUri) && isAllowedRedirectUri(config, redirectUri) && clientId === config.clientId;

  const fail = (error: string, errorDescription: string): AuthorizeParseResult => ({
    ok: false,
    error,
    errorDescription,
    redirectUri: redirectOk ? redirectUri : undefined,
    state: redirectOk ? state : undefined,
  });

  if (clientId !== config.clientId) {
    return fail('invalid_client', 'Unknown client_id.');
  }
  if (!redirectOk) {
    return fail('invalid_request', 'redirect_uri is not registered for this client.');
  }
  if (responseType !== 'code') {
    return fail('unsupported_response_type', 'response_type must be code.');
  }
  const scope = allowedScope(scopeRaw);
  if (!scope) {
    return fail('invalid_scope', 'scope must be openid email profile.');
  }
  if (method !== 'S256' || !codeChallenge) {
    return fail('invalid_request', 'PKCE S256 code_challenge is required.');
  }

  return {
    ok: true,
    request: {
      clientId,
      redirectUri,
      scope,
      state,
      nonce,
      codeChallenge,
    },
  };
}

/** Builds the TaxBuddy redirect after consent, or an OIDC error redirect. */
export function partnerRedirect(
  redirectUri: string,
  query: Record<string, string | undefined>,
): string {
  const url = new URL(redirectUri);
  for (const [key, value] of Object.entries(query)) {
    if (value != null && value !== '') url.searchParams.set(key, value);
  }
  return url.toString();
}
