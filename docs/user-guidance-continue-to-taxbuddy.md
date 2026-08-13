# Filing paths — user guidance (NRITAX vs TaxBuddy)

**Who this is for:** Taxpayers using NRITAX 2.0.  
**Who this is not for:** TaxBuddy engineers (see [partners/taxbuddy-white-label-paths.md](./partners/taxbuddy-white-label-paths.md) and [partners/taxbuddy-sso.md](./partners/taxbuddy-sso.md)).

---

## In one sentence

After you sign into NRITAX, you choose **File on NRITAX** (fill and download JSON here) or **File with TaxBuddy** (Sign in with NRITAX, then complete everything on the TaxBuddy white-label portal — no prefill on NRITAX).

---

## The two paths

| | **File on NRITAX** | **File with TaxBuddy** |
| --- | --- | --- |
| Where you work | NRITAX filing sheet | TaxBuddy white-label portal |
| Prefill on NRITAX | Optional (portal JSON, Fetch prefill, CAS, DigiLocker helpers) | **None** — TaxBuddy handles prefill on their side |
| Form choice | ITR-2 / ITR-3 (or short quiz) on NRITAX | On TaxBuddy |
| How you finish | Download departmental JSON → upload on incometax.gov.in | File and verify on TaxBuddy |
| Login to TaxBuddy | Not used | Sign in with NRITAX (partner SSO) |

Your operator may show both buttons, only one path, or (later) pick the path from your plan. If TaxBuddy is not configured, you only see the NRITAX path.

---

## What Sign in with NRITAX shares

When you take the TaxBuddy path, NRITAX confirms who you are. TaxBuddy receives:

| Shared | Not shared |
| --- | --- |
| NRITAX user id | PAN |
| Email | Date of birth |
| Name (if set) | AIS, 26AS, CAS, Form 16 |
| | Schedules or filing JSON |
| | Payment details |
| | Other people’s data |

They cannot change your NRITAX account. A future “send my return JSON” feature would need a **second** consent and is not this login.

---

## Step by step — File on NRITAX

1. Sign in to NRITAX (email link, Google, or test sign-in on demo).
2. On **Choose your filing path**, pick **File on NRITAX**.
3. Choose **ITR-2** or **ITR-3** (or answer the short quiz).
4. Confirm residency.
5. Optionally use prefill / CAS / Sandbox helpers — all skippable.
6. Fill schedules, validate, download JSON.
7. Upload the JSON yourself on the Income Tax portal and e-verify there.

---

## Step by step — File with TaxBuddy

1. Sign in to NRITAX.
2. On **Choose your filing path**, pick **File with TaxBuddy**.
3. You leave NRITAX for TaxBuddy’s start page; TaxBuddy starts Sign in with NRITAX.
4. Approve the consent screen (user id, email, name only) — or stay on NRITAX if you change your mind.
5. Land on the white-label TaxBuddy portal already signed in.
6. Prefill and complete filing **there** (form choice, schedules, submit, acknowledgement).

NRITAX does not fetch portal prefill or open the ITR wizard on this path.

---

## Privacy and control

- You pick the path (unless your plan forces one).
- Consent is explicit before TaxBuddy receives identity.
- Signing out of NRITAX does not end a TaxBuddy session you already started — sign out of TaxBuddy separately.
- Prefer NRITAX-only? Choose **File on NRITAX**, or ask the operator to hide TaxBuddy.

---

## If something goes wrong

| What you see | What to try |
| --- | --- |
| Only one path button | Expected when the operator forces a single mode, or TaxBuddy is not configured. |
| “Sign in with NRITAX is not configured” | Operator must set OIDC env vars. |
| Consent shows the wrong email | Sign out of NRITAX, sign in with the right account, choose TaxBuddy again. |
| TaxBuddy opens but you are not signed in | Retry from **File with TaxBuddy**; TaxBuddy must finish the OIDC callback. |
| You wanted prefill on NRITAX | Use **File on NRITAX**, not the TaxBuddy path. |

Never paste authorization codes or tokens into email or chat.

---

## Journey map

```mermaid
flowchart TD
  A([Sign in to NRITAX]) --> B[Choose your filing path]
  B -->|File on NRITAX| C[ITR-2 or ITR-3]
  C --> D[Residency]
  D --> E[Optional prefill / helpers]
  E --> F[Fill and validate]
  F --> G[Download JSON]
  G --> H([Portal upload])
  B -->|File with TaxBuddy| I[SSO consent]
  I --> J[TaxBuddy white-label]
  J --> K([Prefill and file on TaxBuddy])
```

---

## FAQ

**Is TaxBuddy “after validate” on NRITAX?**  
No. TaxBuddy is a separate path from the start. You do not fill the NRITAX form first.

**Can I use both?**  
You can download JSON on the NRITAX path anytime you stay on that path. Starting TaxBuddy does not require a prior NRITAX draft.

**Does TaxBuddy get my return from NRITAX via SSO?**  
No. Identity only. Prefill and figures are collected on TaxBuddy.

**Do I need an Indian mobile for NRITAX login?**  
No.

---

## Operator notes (short)

- `FILING_PATH_MODE=choice` | `nritax_only` | `taxbuddy_only`
- TaxBuddy button needs `TAXBUDDY_SSO_START_URL` plus OIDC client env (see `.env.example`).
- Partner alignment doc to share: [partners/taxbuddy-white-label-paths.md](./partners/taxbuddy-white-label-paths.md).

---

## Related docs

| Doc | Audience |
| --- | --- |
| [partners/taxbuddy-white-label-paths.md](./partners/taxbuddy-white-label-paths.md) | TaxBuddy product + eng |
| [partners/taxbuddy-sso.md](./partners/taxbuddy-sso.md) | OIDC endpoints |
| [user-journey-phase-1.md](./user-journey-phase-1.md) | NRITAX self-serve journey |
| [decisions/ADR-001-taxbuddy-oidc.md](./decisions/ADR-001-taxbuddy-oidc.md) | Why OIDC |
