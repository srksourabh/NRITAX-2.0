import { NextResponse } from 'next/server';

import { readOidcConfig } from '@/lib/oidc/client';
import { verifyAccessToken } from '@/lib/oidc/tokens';

export const dynamic = 'force-dynamic';

/** Returns identity claims for a valid TaxBuddy access token. */
export async function GET(req: Request) {
  const config = readOidcConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Sign in with NRITAX is not configured.' },
      { status: 503 },
    );
  }

  const header = req.headers.get('authorization')?.trim() ?? '';
  const match = /^Bearer\s+(\S+)/i.exec(header);
  if (!match) {
    return NextResponse.json(
      { error: 'invalid_token', error_description: 'Bearer access token required.' },
      { status: 401 },
    );
  }

  try {
    const identity = await verifyAccessToken(config, match[1]);
    return NextResponse.json(
      {
        sub: identity.sub,
        email: identity.email,
        email_verified: identity.emailVerified,
        name: identity.name,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch {
    return NextResponse.json(
      { error: 'invalid_token', error_description: 'Access token is invalid or expired.' },
      { status: 401 },
    );
  }
}
