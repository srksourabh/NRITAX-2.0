import { NextResponse } from 'next/server';

import { readOidcConfig } from '@/lib/oidc/client';
import { buildDiscoveryDocument } from '@/lib/oidc/discovery';

export const dynamic = 'force-dynamic';

/** OpenID Provider configuration for TaxBuddy. */
export async function GET() {
  const config = readOidcConfig();
  if (!config) {
    return NextResponse.json(
      { error: 'temporarily_unavailable', error_description: 'Sign in with NRITAX is not configured.' },
      { status: 503 },
    );
  }
  return NextResponse.json(buildDiscoveryDocument(config), {
    headers: { 'Cache-Control': 'public, max-age=300' },
  });
}
