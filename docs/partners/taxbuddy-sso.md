# Sign in with NRITAX (TaxBuddy)

NRITAX is the identity provider. TaxBuddy is the relying party. After login, the taxpayer files on TaxBuddy's white-label app. NRITAX does not upload departmental JSON on this path.

**Product paths (share with TaxBuddy):** [taxbuddy-white-label-paths.md](./taxbuddy-white-label-paths.md) — NRITAX self-serve vs TaxBuddy SSO from the first screen; no NRITAX prefill on the TaxBuddy path.

Taxpayer-facing walkthrough: [user-guidance-continue-to-taxbuddy.md](../user-guidance-continue-to-taxbuddy.md).

## What you receive

| Claim | Meaning |
| --- | --- |
| `sub` | Stable NRITAX user id |
| `email` | Account email |
| `email_verified` | True when NRITAX has an email for this user |
| `name` | Display name, when set |

## What you do not receive

PAN, date of birth, AIS, CAS, filing drafts, payment state, other users, or any env secret. You cannot change data in NRITAX. You create your own session and file on your stack.

Scopes: `openid email profile`. There is no tax-data scope.

## Endpoints

Replace `{issuer}` with `OIDC_ISSUER` (production: the public NRITAX origin, no trailing slash).

| Use | Method | URL |
| --- | --- | --- |
| Discovery | GET | `{issuer}/.well-known/openid-configuration` |
| JWKS | GET | `{issuer}/oauth/jwks` |
| Authorize | GET | `{issuer}/oauth/authorize` |
| Token | POST | `{issuer}/oauth/token` |
| Userinfo | GET | `{issuer}/oauth/userinfo` |

## Authorize query

Required:

- `client_id`
- `redirect_uri` (exact match against the allowlist NRITAX holds)
- `response_type=code`
- `scope=openid email profile`
- `code_challenge` (S256)
- `code_challenge_method=S256`

Recommended: `state`, `nonce`.

Unauthenticated users are sent to NRITAX login, then a consent screen that lists name and email only. After Allow, NRITAX redirects to your `redirect_uri` with `code` and `state`.

## Token request

`application/x-www-form-urlencoded`. Confidential client.

```
grant_type=authorization_code
code=...
redirect_uri=...   # same value as authorize
code_verifier=...
client_id=...
client_secret=...
```

`client_secret_basic` is also accepted. PKCE is required even with the secret.

Response:

```json
{
  "access_token": "...",
  "token_type": "Bearer",
  "expires_in": 300,
  "id_token": "...",
  "scope": "openid email profile"
}
```

Verify `id_token` with the JWKS (`RS256`). `aud` is your client id. `iss` is the issuer.

## Userinfo

```
Authorization: Bearer {access_token}
```

JSON body: `sub`, `email`, `email_verified`, `name`.

## NRITAX-initiated handoff

When the taxpayer chooses **File with TaxBuddy** on the NRITAX path screen, NRITAX opens `TAXBUDDY_SSO_START_URL`. Your start URL should kick off the authorize request above (SP-initiated). Do not expect a code on that first hop. Prefill and filing happen on TaxBuddy only — see [taxbuddy-white-label-paths.md](./taxbuddy-white-label-paths.md).

## Example (`openid-client`)

```js
import * as client from 'openid-client';

const issuer = new URL('https://www.nritax.example/.well-known/openid-configuration');
const config = await client.discovery(issuer, process.env.TAXBUDDY_CLIENT_ID, process.env.TAXBUDDY_CLIENT_SECRET);

const codeVerifier = client.randomPKCECodeVerifier();
const codeChallenge = await client.calculatePKCECodeChallenge(codeVerifier);
const state = client.randomState();
const nonce = client.randomNonce();

const url = client.buildAuthorizationUrl(config, {
  redirect_uri: 'https://file.nritax.example/sso/callback',
  scope: 'openid email profile',
  code_challenge: codeChallenge,
  code_challenge_method: 'S256',
  state,
  nonce,
});
```

At the callback, exchange the code with the same `redirect_uri`, `code_verifier`, `state`, and `nonce`.

## Credentials

NRITAX operators set, and send you out of band:

- `TAXBUDDY_CLIENT_ID`
- `TAXBUDDY_CLIENT_SECRET`
- allowlisted `TAXBUDDY_REDIRECT_URIS`
- issuer URL

You send NRITAX:

- production and staging redirect URIs
- the SSO start URL NRITAX should open from the filing sheet
