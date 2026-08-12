/**
 * Portal-fetch jobs are browser-based (Browserbase) but must only run for a
 * signed-in NRITAX user. Guest/capability-URL access is forbidden.
 */

import { auth } from '@/lib/auth';

export type PortalFetchSessionUser = {
  id: string;
  email?: string | null;
};

export async function requirePortalFetchSession(): Promise<
  | { ok: true; user: PortalFetchSessionUser }
  | { ok: false; status: 401; message: string }
> {
  const session = await auth();
  const id = session?.user?.id?.trim();
  if (!id) {
    return {
      ok: false,
      status: 401,
      message: 'Sign in to NRITAX before starting a portal fetch.',
    };
  }
  return { ok: true, user: { id, email: session?.user?.email } };
}
