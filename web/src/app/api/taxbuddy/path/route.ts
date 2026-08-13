import { NextResponse } from 'next/server';

import { auth } from '@/lib/auth';
import { filingPathsFromEnv } from '@/lib/filing/path-mode';

export const dynamic = 'force-dynamic';

/**
 * Which filing paths the signed-in user may take (NRITAX wizard vs TaxBuddy SSO).
 * Never returns client secrets.
 */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ ok: false, message: 'Sign in required.' }, { status: 401 });
  }
  const paths = filingPathsFromEnv();
  return NextResponse.json({
    ok: true,
    paths: {
      mode: paths.mode,
      taxbuddyAvailable: paths.taxbuddyAvailable,
      startUrl: paths.taxbuddyStartUrl ?? null,
      offered: paths.offered,
    },
  });
}
