# ADR-001: TaxBuddy signs in with NRITAX via OIDC

## Status
Accepted

## Date
2026-08-13

## Context
TaxBuddy is building a white-label filing app for NRITAX. Users already sign into NRITAX with Google or email (Auth.js). TaxBuddy needs to know which NRITAX customer is on the other side, then complete filing on TaxBuddy's stack.

NRITAX must not become a public identity platform, must not put PAN or return data in tokens, and must not migrate the existing user table to Clerk or Auth0.

## Decision
NRITAX is the OpenID Connect provider for **one** confidential client: TaxBuddy.

- Authorization code + PKCE S256
- RS256 `id_token` and JWT access tokens, advertised at `/oauth/jwks`
- Claims: `sub`, `email`, `email_verified`, `name` only
- Client id, secret, redirect URIs, and SSO start URL come from environment variables
- Existing Auth.js sessions are reused; Google login is unchanged
- After sign-in, the path screen offers **File on NRITAX** or **File with TaxBuddy**. TaxBuddy opens `TAXBUDDY_SSO_START_URL`; TaxBuddy then starts the authorize request. No NRITAX prefill on that path.

## Alternatives considered

### Hosted IdP (Auth0, Clerk, WorkOS)
Would mean moving every NRITAX user onto a new store. Rejected: existing Auth.js + `user` table already works.

### node-oidc-provider
Complete OIDC server, Koa-shaped. Rejected: fights the Next.js App Router for five endpoints.

### Signed JWT redirect (not OIDC)
Fewer moving parts. Rejected: TaxBuddy asked for SSO; a standard OIDC library on their side is the integration they can ship.

### Public developer portal
Out of scope. One partner, one client.

## Consequences
- TaxBuddy can use any OIDC library against `/.well-known/openid-configuration`
- Tokens never carry PAN, AIS, drafts, or filing JSON. A later data share would be a second consent and a second scope
- Production authorization codes persist in `oauth_authorization_code`. Local demo may use an in-memory store
- We still need TaxBuddy's production and staging redirect URIs, plus the URL they want us to hit to start SSO
