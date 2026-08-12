# Secure browser-based portal jobs

NRITAX keeps **Browserbase + Playwright** for e-Filing prefill/AIS. Security is
enforced at the app boundary — not by removing automation.

## Threat model (what we closed)

| Risk | Before | After |
|------|--------|--------|
| Anyone can `POST /api/portal-fetch/start` | Unauthenticated Browserbase burn | **401** without NRITAX session |
| Guess/leak job UUID → artifacts / live URL | Capability URL | Session + **job owner** must match |
| Shared `PORTAL_FETCH_SECRET` lets BFF read any job | Token-only worker auth | Worker also requires `X-Portal-Fetch-User` = `job.userId` |
| Guest / `unknown` userIds | Allowed | Rejected |
| `/api/pay/mock-complete` in prod | Could grant plans | **403** in production / when Razorpay configured |
| Demo credentials in prod | Password alone could enable | Needs `AUTH_DEMO_LOGIN=1` **and** password |

## How to use browser jobs securely (operators)

1. User signs into NRITAX (Google / email / demo only in non-prod or explicit prod flag).
2. From `/filing`, start portal fetch with PAN + portal password + consents.
3. Next.js BFF attaches `session.user.id` and calls the worker with:
   - `X-Portal-Fetch-Token: $PORTAL_FETCH_SECRET`
   - `X-Portal-Fetch-User: <same user id>`
4. Worker stores `userId` on the job; every get/otp/live call re-checks ownership.
5. Prefill/AIS JSON and Browserbase `liveViewUrl` are returned only to that user.
6. Password/OTP live only in worker memory for the job TTL; wiped on terminal success/failure.

## Deploy checklist

- Redeploy **web** (Vercel) so API gates are live.
- Redeploy **portal-fetch** (Cloud Run) so ownership checks are live.
- Keep `PORTAL_FETCH_URL` / `PORTAL_FETCH_SECRET` as server-only env (never `NEXT_PUBLIC_`).
- Do **not** set `AUTH_DEMO_LOGIN=1` in production unless you intentionally need a demo account.
- Confirm `RAZORPAY_KEY_ID` is set in production so mock pay stays off.

## Residual / follow-ups

- **Rate limit** start by `userId` (and optionally IP) to limit Browserbase spend.
- **Postgres RLS** — app uses service role today; see `web/supabase-rls.sql` for deny-by-default on anon keys. Full claim-based RLS needs Auth.js JWT → Supabase JWT alignment (tracked separately).
- **CA/admin RBAC** remains a product backlog item (SEC-005).

## Manual smoke

```bash
# Unauthenticated start must be 401
curl -s -o /dev/null -w "%{http_code}" -X POST https://<web>/api/portal-fetch/start \
  -H "content-type: application/json" -d '{}'

# Unauthenticated get must be 401
curl -s -o /dev/null -w "%{http_code}" https://<web>/api/portal-fetch/<any-uuid>
```

Signed-in filing flow: start → OTP/live if needed → apply prefill — unchanged UX.
