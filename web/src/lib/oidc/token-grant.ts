/**
 * Authorization-code grant for TaxBuddy. Pure so tests do not need Next.js.
 */

import { secretsEqual } from '@/lib/oidc/client';
import { consumeAuthorizationCode } from '@/lib/oidc/codes';
import { verifyPkceS256 } from '@/lib/oidc/pkce';
import { ACCESS_TOKEN_EXPIRES_IN, signAccessToken, signIdToken } from '@/lib/oidc/tokens';
import type { AuthCodeStore, OidcClientConfig } from '@/lib/oidc/types';

export interface TokenGrantInput {
  grantType: string;
  code: string;
  redirectUri: string;
  codeVerifier: string;
  clientId: string;
  clientSecret: string;
}

export type TokenGrantResult =
  | {
      ok: true;
      body: {
        access_token: string;
        token_type: 'Bearer';
        expires_in: number;
        id_token: string;
        scope: string;
      };
    }
  | { ok: false; status: number; error: string; errorDescription: string };

function fail(status: number, error: string, errorDescription: string): TokenGrantResult {
  return { ok: false, status, error, errorDescription };
}

/** Exchanges a one-time code for tokens. Never logs the code or secret. */
export async function exchangeAuthorizationCode(input: {
  config: OidcClientConfig;
  store: AuthCodeStore;
  grant: TokenGrantInput;
}): Promise<TokenGrantResult> {
  const { config, store, grant } = input;
  if (grant.grantType !== 'authorization_code') {
    return fail(400, 'unsupported_grant_type', 'grant_type must be authorization_code.');
  }
  if (grant.clientId !== config.clientId || !secretsEqual(grant.clientSecret, config.clientSecret)) {
    return fail(401, 'invalid_client', 'Client authentication failed.');
  }
  if (!grant.code || !grant.codeVerifier || !grant.redirectUri) {
    return fail(400, 'invalid_request', 'code, code_verifier and redirect_uri are required.');
  }
  const record = await consumeAuthorizationCode(store, grant.code);
  if (!record) {
    return fail(400, 'invalid_grant', 'Authorization code is invalid or already used.');
  }
  if (record.clientId !== grant.clientId || record.redirectUri !== grant.redirectUri) {
    return fail(400, 'invalid_grant', 'redirect_uri does not match the authorize request.');
  }
  if (!verifyPkceS256(grant.codeVerifier, record.codeChallenge)) {
    return fail(400, 'invalid_grant', 'PKCE verification failed.');
  }
  const identity = {
    sub: record.sub,
    email: record.email,
    name: record.name,
    emailVerified: record.emailVerified,
  };
  const [idToken, accessToken] = await Promise.all([
    signIdToken({ config, identity, nonce: record.nonce }),
    signAccessToken({ config, identity, scope: record.scope }),
  ]);
  return {
    ok: true,
    body: {
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: ACCESS_TOKEN_EXPIRES_IN,
      id_token: idToken,
      scope: record.scope,
    },
  };
}

/** Reads client_id and client_secret from body or HTTP Basic. */
export function readClientCredentials(
  headers: { authorization?: string | null },
  body: { client_id?: string; client_secret?: string },
): { clientId: string; clientSecret: string } {
  const header = headers.authorization?.trim() ?? '';
  if (header.toLowerCase().startsWith('basic ')) {
    const decoded = Buffer.from(header.slice(6).trim(), 'base64').toString('utf8');
    const colon = decoded.indexOf(':');
    if (colon >= 0) {
      return {
        clientId: decoded.slice(0, colon),
        clientSecret: decoded.slice(colon + 1),
      };
    }
  }
  return {
    clientId: body.client_id?.trim() ?? '',
    clientSecret: body.client_secret?.trim() ?? '',
  };
}
