# Continue to TaxBuddy — user guidance

**Who this is for:** You are filing an Indian income tax return with NRITAX 2.0 and, when the handoff is enabled, finishing the filing on TaxBuddy’s white-label app using Sign in with NRITAX.

**Who this is not for:** TaxBuddy engineers wiring OIDC (see [partners/taxbuddy-sso.md](./partners/taxbuddy-sso.md)). Operators setting env vars (see the Operator checklist at the end).

---

## In one sentence

You prepare and check your return on NRITAX. When you choose **Continue to TaxBuddy**, you sign in once with your NRITAX account so TaxBuddy knows who you are, then you complete filing on TaxBuddy. NRITAX does not send them your PAN, AIS, or return JSON through that login.

---

## Two ways to finish

| Path | What you do | Who files |
| --- | --- | --- |
| **Download JSON** (always available) | Download the departmental JSON from NRITAX, then upload it yourself on [incometax.gov.in](https://www.incometax.gov.in) | You, on the Income Tax portal |
| **Continue to TaxBuddy** (when enabled) | After validate, open TaxBuddy with Sign in with NRITAX and finish there | TaxBuddy’s filing product |

You can download JSON even if you later continue to TaxBuddy. Keep a local copy if you want a backup. Continue to TaxBuddy does **not** upload that JSON for you.

---

## What Sign in with NRITAX means

**Single sign-on (SSO)** here means: you already have an NRITAX account (email link or Google). TaxBuddy asks NRITAX to confirm that account. You approve a short consent screen. TaxBuddy then starts its own session for you.

| TaxBuddy receives | TaxBuddy does **not** receive |
| --- | --- |
| Your NRITAX user id | PAN |
| Email on the account | Date of birth |
| Name on the account, if set | AIS, 26AS, CAS, Form 16 |
| | Draft schedules and filing JSON |
| | Payment or entitlement details |
| | Access to anyone else’s return |

They cannot change your NRITAX draft, passwords, or settings. They cannot see other users.

A later feature that shares return data would need a **second** consent and is not part of this login.

---

## Step by step

### 1. Sign in to NRITAX

Open NRITAX and sign in with:

- **Email** — a one-time link (when email is configured), or  
- **Google**, or  
- **Enter for testing** on demo deployments only

You do not need an Indian mobile number for NRITAX sign-in.

### 2. Open your filing sheet

Choose **ITR-2** or **ITR-3**, then work through the schedules.

Optional helpers (all skippable):

- Prefill JSON from the Income Tax portal (file upload or Fetch prefill when available)
- Mutual fund CAS (CAMS / KFintech)
- Sandbox PAN / IFSC / DigiLocker helpers

Nothing optional blocks the form. Enter figures by hand when a helper is missing.

### 3. Validate

Run validation. Fix Category messages until the return is clear enough to proceed.

Download JSON before you leave NRITAX if you want a local copy.

### 4. Continue to TaxBuddy

When TaxBuddy handoff is enabled, after validate you will see **Continue to TaxBuddy**.

1. Click **Continue to TaxBuddy**.  
2. You may land on TaxBuddy first; TaxBuddy then sends you back to NRITAX for Sign in with NRITAX.  
3. If you are not signed in, NRITAX asks you to sign in.  
4. Consent screen: **Continue to TaxBuddy**. It lists that they will receive your user id, email, and name only.  
5. Click **Continue to TaxBuddy** to allow, or **Stay on NRITAX** to cancel.

After you allow, TaxBuddy opens your white-label filing session. Complete filing and verification there.

### 5. After TaxBuddy

Check status and acknowledgement in TaxBuddy or on the Income Tax portal. NRITAX does not automatically pull TaxBuddy’s acknowledgement into your draft today; you can still record a portal acknowledgement number on NRITAX if you use the manual transport fields.

---

## What NRITAX never does on this path

- It never asks for your Income Tax **portal password** for TaxBuddy SSO. If any screen asks for that password for “SSO,” treat it as wrong and stop.
- It does not upload your departmental JSON through Continue to TaxBuddy.
- It does not give TaxBuddy your PAN or schedules through the login tokens.
- It does not turn NRITAX into a public “Sign in with NRITAX” for every app — only the TaxBuddy client your operator configured.

---

## Privacy and control

- **You choose** Continue to TaxBuddy. Stay on NRITAX and download JSON if you prefer to file yourself.
- **Consent is explicit.** The screen names the fields shared before you continue.
- **Revoking later:** Signing out of NRITAX does not delete a TaxBuddy session you already started. Sign out of TaxBuddy separately. To stop new handoffs, do not click Continue to TaxBuddy; ask the operator to disable the handoff if it should not appear at all.

---

## If something goes wrong

| What you see | What to try |
| --- | --- |
| No **Continue to TaxBuddy** button | Handoff is not enabled on this deployment. Use Download JSON and upload on the portal, or ask the operator to set TaxBuddy env vars. |
| “Sign in with NRITAX is not configured” | Operator must set OIDC and TaxBuddy client settings. You cannot fix this from the filing sheet. |
| “This sign-in request is not valid” | Start again from TaxBuddy or from Continue to TaxBuddy. Do not reuse an old browser tab. |
| Consent lists wrong email | Sign out of NRITAX, sign in with the account you want TaxBuddy to see, then continue again. |
| TaxBuddy opens but does not know you | TaxBuddy must complete the OIDC callback. Retry Continue to TaxBuddy; if it fails again, contact support with the time of the attempt (do not paste codes or tokens into chat). |
| You wanted only JSON download | Ignore Continue to TaxBuddy. Use Download JSON → Income Tax portal upload. |

Never paste authorization codes, tokens, or client secrets into email or chat.

---

## Journey map (TaxBuddy path)

```mermaid
flowchart TD
  A([Arrive at NRITAX]) --> B[Sign in]
  B --> C[Choose ITR-2 or ITR-3]
  C --> D[Optional helpers]
  D --> E[Fill schedules]
  E --> F[Validate]
  F --> G{How do you file?}
  G -->|Yourself| H[Download JSON]
  H --> I[Upload on incometax.gov.in]
  G -->|TaxBuddy handoff| J[Continue to TaxBuddy]
  J --> K[Consent: name and email only]
  K --> L[TaxBuddy white-label session]
  L --> M([File and verify on TaxBuddy])
```

---

## Short FAQ

**Is this the same as “Sign in with Google”?**  
Google signs you into NRITAX. Sign in with NRITAX signs you into TaxBuddy using your NRITAX account.

**Will TaxBuddy see my return numbers from this login?**  
No. Login shares identity only. If you later upload or enter figures on TaxBuddy, that is separate from this SSO step.

**Do I still need to download JSON?**  
Not required for the TaxBuddy path, but recommended as a backup before you leave NRITAX.

**Can I use Continue to TaxBuddy without validating?**  
Use the after-validate path. Fix validation issues first so what you take to TaxBuddy matches a checked return.

**Does this replace e-Filing portal login?**  
TaxBuddy handles filing on their product. Your relationship with the Income Tax Department for verification and acknowledgement still follows their rules.

---

## Operator checklist (NRITAX side)

Not for taxpayers. For the person running the deployment:

1. Run `web/supabase-schema.sql` so `oauth_authorization_code` exists.  
2. Set `OIDC_ISSUER`, `OIDC_PRIVATE_KEY`, `OIDC_KEY_ID`.  
3. Set `TAXBUDDY_CLIENT_ID`, `TAXBUDDY_CLIENT_SECRET`, `TAXBUDDY_REDIRECT_URIS`.  
4. Set `TAXBUDDY_SSO_START_URL` to TaxBuddy’s start URL.  
5. Set `ERI_PROVIDER=taxbuddy`.  
6. Send TaxBuddy the issuer URL, client id, client secret, and confirm their redirect URIs match the allowlist.  
7. Point TaxBuddy at [partners/taxbuddy-sso.md](./partners/taxbuddy-sso.md) for OIDC details.

Decision record: [decisions/ADR-001-taxbuddy-oidc.md](./decisions/ADR-001-taxbuddy-oidc.md).

---

## Related docs

| Doc | Audience |
| --- | --- |
| [user-journey-phase-1.md](./user-journey-phase-1.md) | Phase 1 download-JSON journey |
| [partners/taxbuddy-sso.md](./partners/taxbuddy-sso.md) | TaxBuddy engineers |
| [decisions/ADR-001-taxbuddy-oidc.md](./decisions/ADR-001-taxbuddy-oidc.md) | Why OIDC was chosen |
| [CONTRACTS.md](./CONTRACTS.md) | Build rules for the repo |
