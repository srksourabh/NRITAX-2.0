/**
 * Maps an Auth.js session user to OIDC identity claims.
 */
import type { IdentityClaims } from '@/lib/oidc/types';

/** Returns claims when the session has an id. Email may be empty. */
export function identityFromSession(user: {
  id?: string | null;
  email?: string | null;
  name?: string | null;
}): IdentityClaims | null {
  const sub = user.id?.trim();
  if (!sub) return null;
  return {
    sub,
    email: user.email?.trim() ?? '',
    name: user.name?.trim() ?? '',
    emailVerified: Boolean(user.email?.trim()),
  };
}
