# NRITAX × TaxBuddy white-label — product paths (for TaxBuddy)

**Audience:** TaxBuddy product and engineering.  
**Purpose:** Agree how NRITAX and TaxBuddy split the filing journey, what SSO does, and what each side builds.  
**Related:** OIDC wiring in [taxbuddy-sso.md](./taxbuddy-sso.md). Taxpayer copy in [user-guidance-continue-to-taxbuddy.md](../user-guidance-continue-to-taxbuddy.md).

---

## Product decision (locked)

After the user signs into **NRITAX**, they see **two clear paths** (or one path if the plan / operator forces a single route):

| Path | Button label (product) | What happens |
| --- | --- | --- |
| **NRITAX path** | File on NRITAX | Stay on NRITAX: choose ITR-2/3 → residency → optional prefill / CAS / helpers → fill schedules → validate → download JSON (and/or portal upload). |
| **TaxBuddy path** | File with TaxBuddy | Leave NRITAX **immediately** via Sign in with NRITAX (SSO). **No** NRITAX prefill fetch, **no** ITR-2/3 wizard on NRITAX. User completes filing on the **NRITAX white-label TaxBuddy portal**. |

The TaxBuddy path is a **partner login handoff**, not “prepare the return on NRITAX then finish on TaxBuddy.” Prefill and form fill for that path are TaxBuddy’s job.

```mermaid
flowchart TD
  A([User opens NRITAX]) --> B[Sign in to NRITAX]
  B --> C{Filing path}
  C -->|NRITAX path| D[Choose ITR-2 or ITR-3]
  D --> E[Residency]
  E --> F[Optional prefill / CAS / helpers]
  F --> G[Fill schedules on NRITAX]
  G --> H[Validate]
  H --> I[Download JSON / portal upload]
  C -->|TaxBuddy path| J[Consent: Sign in with NRITAX]
  J --> K[OIDC to TaxBuddy white-label]
  K --> L[Prefill + file on TaxBuddy]
  L --> M([Ack / e-verify on TaxBuddy])
```

---

## What each side owns

### NRITAX owns

- Customer account (email magic link / Google / demo).
- Path selection UI (two buttons, or forced path by plan / env).
- OpenID Connect **issuer** for Sign in with NRITAX (identity only).
- Consent screen: what TaxBuddy will receive before the user continues.
- NRITAX self-serve wizard (ITR-2/3, prefill helpers, validation, JSON download).

### TaxBuddy owns

- White-label filing UI branded for NRITAX (or co-branded as agreed).
- Starting the OIDC authorize request after the user hits the TaxBuddy path (or after NRITAX opens `TAXBUDDY_SSO_START_URL`).
- Prefill, AIS, form selection, schedules, computation, ERI / portal filing, acknowledgement, e-verify — **on TaxBuddy**.
- Mapping the NRITAX `sub` / email to a TaxBuddy user / case.

### Neither side (SSO tokens)

SSO does **not** send:

- PAN, DOB, AIS, 26AS, CAS, Form 16  
- Draft schedules or departmental JSON  
- Payment / plan details  
- Portal passwords  

If TaxBuddy later needs return JSON from NRITAX, that is a **second product** (separate consent + API). Not part of Sign in with NRITAX.

---

## User experience — TaxBuddy path

1. User signs into NRITAX (no Indian mobile required).
2. Path screen: **File with TaxBuddy** (and optionally **File on NRITAX**).
3. NRITAX sends the browser to TaxBuddy’s **SSO start URL** (`TAXBUDDY_SSO_START_URL`).
4. TaxBuddy starts standard OIDC (authorization code + PKCE) against NRITAX.
5. If needed, NRITAX shows consent: TaxBuddy gets user id, email, name only.
6. User lands on TaxBuddy white-label already authenticated as that NRITAX customer.
7. User completes filing entirely on TaxBuddy (prefill included there).

NRITAX does not run portal-fetch or show ITR-2/3 for this path.

---

## User experience — NRITAX path

1. Same NRITAX sign-in.
2. User chooses **File on NRITAX**.
3. Existing NRITAX flow: form choice → residency → optional prefill / enrichment → fill → validate → download JSON / portal steps.
4. No TaxBuddy SSO unless the user later returns to the path screen and picks TaxBuddy (if still offered).

---

## Path selection rules (NRITAX)

Operators can choose how the path screen behaves:

| Mode | Behaviour |
| --- | --- |
| `choice` | Show both buttons when TaxBuddy SSO is configured. User picks. |
| `nritax_only` | Only NRITAX path (TaxBuddy button hidden). |
| `taxbuddy_only` | Only TaxBuddy path (or auto-redirect to SSO start). |

**Plans (optional later):** map Razorpay / entitlement plans to a mode, e.g. self-serve → `nritax_only` or `choice`, partner / TaxBuddy SKU → `taxbuddy_only`. Until that mapping ships, env `FILING_PATH_MODE` controls the screen.

---

## SSO contract (summary)

Full endpoint detail: [taxbuddy-sso.md](./taxbuddy-sso.md).

| Item | Value |
| --- | --- |
| Protocol | OIDC authorization code + PKCE S256 |
| Claims | `sub`, `email`, `email_verified`, `name` |
| Scopes | `openid email profile` |
| Client | One confidential TaxBuddy client (env on NRITAX) |
| NRITAX → TaxBuddy first hop | Browser opens `TAXBUDDY_SSO_START_URL` (no code on this hop) |
| TaxBuddy → NRITAX | Authorize → consent → code → token → userinfo |

TaxBuddy must:

1. Host a start URL that begins the authorize request.  
2. Register exact redirect URIs with NRITAX.  
3. Exchange the code server-side (client secret never in the browser).  
4. Create / resume a TaxBuddy session from `sub` (+ email).

---

## What TaxBuddy must build

| # | Deliverable | Notes |
| --- | --- | --- |
| 1 | White-label portal URL(s) | Staging + production |
| 2 | SSO start URL | Receives the user from NRITAX; kicks off OIDC |
| 3 | OIDC callback | Token exchange + session creation |
| 4 | Prefill + filing UX | Entire tax journey after login |
| 5 | Redirect URIs list | Exact strings for NRITAX allowlist |
| 6 | Branding assets / copy | Per white-label agreement |

## What NRITAX must build / configure

| # | Deliverable | Notes |
| --- | --- | --- |
| 1 | Path selection UI | Two buttons (or forced path) |
| 2 | OIDC issuer | Discovery, JWKS, authorize, token, userinfo |
| 3 | Consent page | Identity fields only |
| 4 | Env + secrets | Issuer, RSA key, client id/secret, redirect allowlist, start URL |
| 5 | NRITAX path unchanged | ITR-2/3 wizard remains for self-serve |

---

## Explicit non-goals (this integration)

- NRITAX does not prefill and then push JSON into TaxBuddy via SSO.
- NRITAX does not store Income Tax portal passwords for TaxBuddy.
- TaxBuddy does not become a generic “any developer” OIDC customer — one partner client.
- Path selection is not buried after validate; it is the **first** choice after sign-in (when both paths are on).

---

## Open items to confirm with TaxBuddy

1. Exact staging and production **SSO start URLs**.  
2. Exact **redirect URIs** (callback).  
3. White-label hostnames and brand (NRITAX seal / wordmark rules).  
4. Whether any plan SKU should **force** TaxBuddy-only (no NRITAX button).  
5. Post-filing: does acknowledgement need to sync back to NRITAX? (Out of scope for SSO; separate if needed.)  
6. Support handoff: who the taxpayer contacts when stuck on TaxBuddy vs NRITAX.

---

## Checklist before go-live

**TaxBuddy**

- [ ] Start URL live  
- [ ] OIDC client tested against NRITAX discovery  
- [ ] Consent → callback → session works with a real NRITAX demo user  
- [ ] Prefill and file complete without using NRITAX wizard  

**NRITAX**

- [ ] `OIDC_*` and `TAXBUDDY_*` env set  
- [ ] `oauth_authorization_code` table applied  
- [ ] Path screen shows correct mode  
- [ ] Consent copy reviewed  
- [ ] NRITAX path still works end-to-end for self-serve  

---

## Doc map

| Doc | For |
| --- | --- |
| This file | Product + partnership alignment |
| [taxbuddy-sso.md](./taxbuddy-sso.md) | TaxBuddy engineers (OIDC) |
| [user-guidance-continue-to-taxbuddy.md](../user-guidance-continue-to-taxbuddy.md) | Taxpayers |
| [ADR-001-taxbuddy-oidc.md](../decisions/ADR-001-taxbuddy-oidc.md) | Why OIDC on Auth.js |
