import { NextResponse } from 'next/server';

import { readOidcConfig } from '@/lib/oidc/client';
import { buildJwks } from '@/lib/oidc/tokens';

export const dynamic = 'force-dynamic';

/** Public signing keys for TaxBuddy to verify id_token and access_token. */
export async function GET() {
  const config = readOidcConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Sign in with NRITAX is not configured.' },
      { status: 503 },
    );
  }
  const jwks = await buildJwks(config);
  return NextResponse.json(jwks, {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
