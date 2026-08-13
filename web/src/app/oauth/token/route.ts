import { NextResponse } from 'next/server';

import { readOidcConfig } from '@/lib/oidc/client';
import { getAuthCodeStore } from '@/lib/oidc/store';
import { exchangeAuthorizationCode, readClientCredentials } from '@/lib/oidc/token-grant';

export const dynamic = 'force-dynamic';

function formValue(params: URLSearchParams, key: string): string {
  return params.get(key)?.trim() ?? '';
}

/** Exchanges a one-time authorization code for tokens. */
export async function POST(req: Request) {
  const config = readOidcConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Sign in with NRITAX is not configured.' },
      { status: 503 },
    );
  }

  const text = await req.text();
  const params = new URLSearchParams(text);
  const creds = readClientCredentials(
    { authorization: req.headers.get('authorization') },
    {
      client_id: formValue(params, 'client_id'),
      client_secret: formValue(params, 'client_secret'),
    },
  );

  let store;
  try {
    store = getAuthCodeStore();
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Authorization store unavailable.';
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: message },
      { status: 503 },
    );
  }

  const result = await exchangeAuthorizationCode({
    config,
    store,
    grant: {
      grantType: formValue(params, 'grant_type'),
      code: formValue(params, 'code'),
      redirectUri: formValue(params, 'redirect_uri'),
      codeVerifier: formValue(params, 'code_verifier'),
      clientId: creds.clientId,
      clientSecret: creds.clientSecret,
    },
  });

  if (!result.ok) {
    return NextResponse.json(
      { error: result.error, error_description: result.errorDescription },
      { status: result.status },
    );
  }

  return NextResponse.json(result.body, {
    headers: { 'Cache-Control': 'no-store' },
  });
}
