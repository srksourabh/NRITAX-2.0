import { redirect } from 'next/navigation';

import { AppShell } from '@/components/shell/AppShell';
import { auth } from '@/lib/auth';
import { parseAuthorizeRequest } from '@/lib/oidc/authorize';
import { readOidcConfig } from '@/lib/oidc/client';
import { identityFromSession } from '@/lib/oidc/identity';
import { allowTaxbuddyConsent, denyTaxbuddyConsent } from '@/app/oauth/consent/actions';

export const dynamic = 'force-dynamic';

function first(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? '';
}

export default async function OauthConsentPage({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = searchParams ? await searchParams : {};
  const errorCode = first(params.error);
  const config = readOidcConfig();
  if (!config) {
    return (
      <AppShell>
        <main className="ntx-page flex max-w-lg flex-1 flex-col justify-center py-16">
          <h1 className="ntx-display-sm text-[var(--ink)]">Sign in with NRITAX is not configured</h1>
          <p className="mt-3 text-[var(--text-muted)]">
            Ask the operator to set the TaxBuddy OIDC environment variables, then try again.
          </p>
        </main>
      </AppShell>
    );
  }

  const query = new URLSearchParams();
  for (const key of [
    'client_id',
    'redirect_uri',
    'response_type',
    'scope',
    'state',
    'nonce',
    'code_challenge',
    'code_challenge_method',
  ]) {
    const value = first(params[key]);
    if (value) query.set(key, value);
  }

  const session = await auth();
  if (!session?.user?.id) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/oauth/authorize?${query.toString()}`)}`);
  }

  const parsed = parseAuthorizeRequest(config, query);
  if (!parsed.ok) {
    return (
      <AppShell>
        <main className="ntx-page flex max-w-lg flex-1 flex-col justify-center py-16">
          <h1 className="ntx-display-sm text-[var(--ink)]">This sign-in request is not valid</h1>
          <p className="mt-3 text-[var(--text-muted)]">{parsed.errorDescription}</p>
        </main>
      </AppShell>
    );
  }

  const identity = identityFromSession(session.user);
  const errorNotice =
    errorCode === 'unconfigured'
      ? 'Sign in with NRITAX is not configured.'
      : errorCode === 'invalid'
        ? 'This sign-in request is not valid. Start again from TaxBuddy.'
        : null;

  return (
    <AppShell>
      <main className="ntx-page flex max-w-lg flex-1 flex-col justify-center py-16">
        <p className="text-[var(--caption)] font-semibold tracking-[0.18em] text-[var(--text-muted)] uppercase">
          Partner sign-in
        </p>
        <h1 className="ntx-display-sm mt-3 text-[var(--ink)]">Continue to TaxBuddy</h1>
        <p className="mt-3 text-[var(--text-muted)]">
          TaxBuddy will file on its own stack. NRITAX will tell them who you are, and nothing else.
        </p>
        <hr className="ntx-double-rule mt-6 max-w-xs" />

        {errorNotice ? (
          <p className="ntx-panel mt-6 border-[var(--notice)] px-4 py-3 text-[var(--body-sm)] text-[var(--notice-text)]">
            {errorNotice}
          </p>
        ) : null}

        <div className="ntx-panel mt-8 px-4 py-4">
          <p className="text-[var(--body-sm)] font-semibold text-[var(--ink)]">They will receive</p>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-[var(--body-sm)] text-[var(--text-muted)]">
            <li>Your NRITAX user id</li>
            <li>Email{identity?.email ? `: ${identity.email}` : ''}</li>
            <li>Name{identity?.name ? `: ${identity.name}` : ', if you have one on the account'}</li>
          </ul>
          <p className="mt-4 text-[var(--caption)] text-[var(--text-muted)]">
            They will not receive your PAN, AIS, drafts, or filing JSON.
          </p>
        </div>

        <form action={allowTaxbuddyConsent} className="mt-8 flex flex-col gap-3">
          {query.get('client_id') ? (
            <input type="hidden" name="client_id" value={query.get('client_id') ?? ''} />
          ) : null}
          <input type="hidden" name="redirect_uri" value={query.get('redirect_uri') ?? ''} />
          <input type="hidden" name="response_type" value={query.get('response_type') ?? 'code'} />
          <input type="hidden" name="scope" value={query.get('scope') ?? ''} />
          <input type="hidden" name="state" value={query.get('state') ?? ''} />
          <input type="hidden" name="nonce" value={query.get('nonce') ?? ''} />
          <input type="hidden" name="code_challenge" value={query.get('code_challenge') ?? ''} />
          <input
            type="hidden"
            name="code_challenge_method"
            value={query.get('code_challenge_method') ?? 'S256'}
          />
          <button type="submit" className="ntx-btn ntx-btn-primary">
            Continue to TaxBuddy
          </button>
        </form>
        <form action={denyTaxbuddyConsent} className="mt-3">
          <button type="submit" className="ntx-btn ntx-btn-secondary w-full">
            Stay on NRITAX
          </button>
        </form>
      </main>
    </AppShell>
  );
}
