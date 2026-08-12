/**
 * Job ownership: Browserbase sessions stay, but only the NRITAX user who
 * started the job may poll OTP/live/artifacts — even when the shared worker
 * token is present (Next.js BFF must pass X-Portal-Fetch-User).
 */

export function isValidPortalUserId(userId: string): boolean {
  const id = userId.trim();
  if (!id) return false;
  if (id === 'unknown') return false;
  if (id.toLowerCase().startsWith('guest:')) return false;
  return true;
}

export function assertJobOwner(
  jobUserId: string,
  callerUserId: string | undefined,
): { ok: true } | { ok: false; status: 403; message: string } {
  const caller = String(callerUserId ?? '').trim();
  if (!isValidPortalUserId(caller) || jobUserId !== caller) {
    return { ok: false, status: 403, message: 'Forbidden.' };
  }
  return { ok: true };
}
