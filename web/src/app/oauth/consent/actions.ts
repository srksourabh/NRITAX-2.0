'use server';

import { redirect } from 'next/navigation';

import { auth } from '@/lib/auth';
import { parseAuthorizeRequest, partnerRedirect } from '@/lib/oidc/authorize';
import { readOidcConfig } from '@/lib/oidc/client';
import { issueAuthorizationCode } from '@/lib/oidc/codes';
import { identityFromSession } from '@/lib/oidc/identity';
import { getAuthCodeStore } from '@/lib/oidc/store';

function paramsFromForm(formData: FormData): URLSearchParams {
  const params = new URLSearchParams();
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
    const value = String(formData.get(key) ?? '').trim();
    if (value) params.set(key, value);
  }
  return params;
}

/** Issues a one-time code and sends the taxpayer back to TaxBuddy. */
export async function allowTaxbuddyConsent(formData: FormData) {
  const config = readOidcConfig();
  if (!config) {
    redirect('/oauth/consent?error=unconfigured');
  }
  const session = await auth();
  const identity = identityFromSession(session?.user ?? {});
  if (!identity) {
    const search = new URLSearchParams(paramsFromForm(formData)).toString();
    redirect(`/login?callbackUrl=${encodeURIComponent(`/oauth/authorize?${search}`)}`);
  }

  const parsed = parseAuthorizeRequest(config, paramsFromForm(formData));
  if (!parsed.ok) {
    if (parsed.redirectUri) {
      redirect(
        partnerRedirect(parsed.redirectUri, {
          error: parsed.error,
          error_description: parsed.errorDescription,
          state: parsed.state,
        }),
      );
    }
    redirect('/oauth/consent?error=invalid');
  }

  const store = getAuthCodeStore();
  const code = await issueAuthorizationCode(store, {
    ...identity,
    clientId: parsed.request.clientId,
    redirectUri: parsed.request.redirectUri,
    codeChallenge: parsed.request.codeChallenge,
    nonce: parsed.request.nonce,
    scope: parsed.request.scope,
  });
  redirect(
    partnerRedirect(parsed.request.redirectUri, {
      code,
      state: parsed.request.state,
    }),
  );
}

/** Leaves TaxBuddy unsigned-in and returns to the filing sheet. */
export async function denyTaxbuddyConsent() {
  redirect('/filing');
}
