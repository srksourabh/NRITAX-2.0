/**
 * One-time authorization codes. The raw code goes to TaxBuddy; we store SHA-256.
 */

import { createHash, randomBytes } from 'node:crypto';

import type { AuthCodeRecord, AuthCodeStore } from '@/lib/oidc/types';

export const AUTH_CODE_TTL_MS = 60_000;

/** Hex SHA-256 of the raw authorization code. */
export function hashAuthorizationCode(code: string): string {
  return createHash('sha256').update(code).digest('hex');
}

/** In-memory store for tests and local demo without Supabase. */
export function createMemoryAuthCodeStore(): AuthCodeStore {
  const rows = new Map<string, AuthCodeRecord>();
  return {
    async put(codeHash, record) {
      rows.set(codeHash, { ...record });
    },
    async take(codeHash) {
      const record = rows.get(codeHash);
      if (!record) return null;
      if (record.consumedAt != null) return null;
      if (record.expiresAt <= Date.now()) {
        rows.delete(codeHash);
        return null;
      }
      const consumed: AuthCodeRecord = { ...record, consumedAt: Date.now() };
      rows.set(codeHash, consumed);
      return { ...record };
    },
  };
}

/** Issues a raw code and persists the hashed record. */
export async function issueAuthorizationCode(
  store: AuthCodeStore,
  record: Omit<AuthCodeRecord, 'expiresAt' | 'consumedAt'>,
  now = Date.now(),
): Promise<string> {
  const code = randomBytes(32).toString('base64url');
  await store.put(hashAuthorizationCode(code), {
    ...record,
    expiresAt: now + AUTH_CODE_TTL_MS,
  });
  return code;
}

/**
 * Consumes a code exactly once. Returns null when missing, spent, or expired.
 */
export async function consumeAuthorizationCode(
  store: AuthCodeStore,
  code: string,
  now = Date.now(),
): Promise<AuthCodeRecord | null> {
  const record = await store.take(hashAuthorizationCode(code));
  if (!record) return null;
  if (record.expiresAt <= now) return null;
  return record;
}
