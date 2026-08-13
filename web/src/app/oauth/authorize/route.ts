import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { parseAuthorizeRequest, partnerRedirect } from '@/lib/oidc/authorize';
import { readOidcConfig } from '@/lib/oidc/client';

export const dynamic = 'force-dynamic';

function loginUrl(origin: string, authorizeSearch: string): URL {
  const login = new URL('/login', origin);
  login.searchParams.set('callbackUrl', `/oauth/authorize${authorizeSearch}`);
  return login;
}

function consentUrl(origin: string, authorizeSearch: string): URL {
  return new URL(`/oauth/consent${authorizeSearch}`, origin);
}

/** Starts the TaxBuddy authorization-code + PKCE flow. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const config = readOidcConfig();
  if (!config) {
    return new NextResponse('Sign in with NRITAX is not configured.', { status: 503 });
  }

  const parsed = parseAuthorizeRequest(config, url.searchParams);
  if (!parsed.ok) {
    if (parsed.redirectUri) {
      return NextResponse.redirect(
        partnerRedirect(parsed.redirectUri, {
          error: parsed.error,
          error_description: parsed.errorDescription,
          state: parsed.state,
        }),
      );
    }
    return new NextResponse(parsed.errorDescription, { status: 400 });
  }

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(loginUrl(url.origin, url.search));
  }

  return NextResponse.redirect(consentUrl(url.origin, url.search));
}
