/**
 * RS256 id_token and access_token for TaxBuddy. Claims are identity only.
 */

import { createLocalJWKSet, exportJWK, importPKCS8, SignJWT, jwtVerify, type JWK } from 'jose';

import type { IdentityClaims, OidcClientConfig } from '@/lib/oidc/types';

const ACCESS_TTL_SEC = 300;

function publicClaims(identity: IdentityClaims): Record<string, string | boolean> {
  return {
    email: identity.email,
    email_verified: identity.emailVerified,
    name: identity.name,
  };
}

/** Imports the PKCS8 PEM from env (literal newlines or \\n). */
export async function loadOidcPrivateKey(pem: string) {
  return importPKCS8(pem.replace(/\\n/g, '\n').trim(), 'RS256', { extractable: true });
}

/** JWKS document TaxBuddy uses to verify RS256 tokens. */
export async function buildJwks(config: OidcClientConfig): Promise<{ keys: JWK[] }> {
  const key = await loadOidcPrivateKey(config.privateKeyPem);
  const jwk = await exportJWK(key);
  return {
    keys: [
      {
        kty: jwk.kty,
        n: jwk.n,
        e: jwk.e,
        kid: config.keyId,
        use: 'sig',
        alg: 'RS256',
      },
    ],
  };
}

/** RS256 id_token with identity claims and optional nonce. */
export async function signIdToken(input: {
  config: OidcClientConfig;
  identity: IdentityClaims;
  nonce?: string;
  now?: Date;
}): Promise<string> {
  const key = await loadOidcPrivateKey(input.config.privateKeyPem);
  const claims: Record<string, string | boolean> = publicClaims(input.identity);
  if (input.nonce) claims.nonce = input.nonce;
  return new SignJWT(claims)
    .setProtectedHeader({ alg: 'RS256', kid: input.config.keyId, typ: 'JWT' })
    .setIssuer(input.config.issuer)
    .setAudience(input.config.clientId)
    .setSubject(input.identity.sub)
    .setIssuedAt(input.now)
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(key);
}

/** RS256 access token for /oauth/userinfo. */
export async function signAccessToken(input: {
  config: OidcClientConfig;
  identity: IdentityClaims;
  scope: string;
  now?: Date;
}): Promise<string> {
  const key = await loadOidcPrivateKey(input.config.privateKeyPem);
  return new SignJWT({
    ...publicClaims(input.identity),
    token_use: 'access',
    scope: input.scope,
  })
    .setProtectedHeader({ alg: 'RS256', kid: input.config.keyId, typ: 'at+jwt' })
    .setIssuer(input.config.issuer)
    .setAudience(input.config.clientId)
    .setSubject(input.identity.sub)
    .setIssuedAt(input.now)
    .setExpirationTime(`${ACCESS_TTL_SEC}s`)
    .sign(key);
}

/** Verifies a TaxBuddy access token and returns identity claims. */
export async function verifyAccessToken(
  config: OidcClientConfig,
  token: string,
): Promise<IdentityClaims> {
  const jwks = createLocalJWKSet(await buildJwks(config));
  const { payload } = await jwtVerify(token, jwks, {
    issuer: config.issuer,
    audience: config.clientId,
  });
  if (payload.token_use !== 'access') {
    throw new Error('Not an access token.');
  }
  const sub = typeof payload.sub === 'string' ? payload.sub : '';
  const email = typeof payload.email === 'string' ? payload.email : '';
  const name = typeof payload.name === 'string' ? payload.name : '';
  if (!sub) throw new Error('Access token missing sub.');
  return {
    sub,
    email,
    name,
    emailVerified: payload.email_verified === true,
  };
}

export const ACCESS_TOKEN_EXPIRES_IN = ACCESS_TTL_SEC;
