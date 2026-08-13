/**
 * Authorization-code persistence. Memory for tests and local demo;
 * Supabase in production.
 */

import { getServiceClient } from '@/lib/db/client';
import { createMemoryAuthCodeStore } from '@/lib/oidc/codes';
import type { AuthCodeRecord, AuthCodeStore } from '@/lib/oidc/types';

function supabaseReady(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.NEXT_PUBLIC_SUPABASE_URL?.trim() && env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

type CodeRow = {
  codeHash: string;
  clientId: string;
  redirectUri: string;
  userId: string;
  email: string | null;
  name: string | null;
  emailVerified: boolean;
  codeChallenge: string;
  nonce: string | null;
  scope: string;
  expires: string;
  consumed: string | null;
};

function fromRow(row: CodeRow): AuthCodeRecord {
  return {
    clientId: row.clientId,
    redirectUri: row.redirectUri,
    sub: row.userId,
    email: row.email ?? '',
    name: row.name ?? '',
    emailVerified: row.emailVerified,
    codeChallenge: row.codeChallenge,
    nonce: row.nonce ?? undefined,
    scope: row.scope,
    expiresAt: Date.parse(row.expires),
    consumedAt: row.consumed ? Date.parse(row.consumed) : undefined,
  };
}

/** Persists hashed authorization codes in oauth_authorization_code. */
export function createSupabaseAuthCodeStore(): AuthCodeStore {
  return {
    async put(codeHash, record) {
      const db = getServiceClient();
      const { error } = await db.from('oauth_authorization_code').insert({
        codeHash,
        clientId: record.clientId,
        redirectUri: record.redirectUri,
        userId: record.sub,
        email: record.email,
        name: record.name,
        emailVerified: record.emailVerified,
        codeChallenge: record.codeChallenge,
        nonce: record.nonce ?? null,
        scope: record.scope,
        expires: new Date(record.expiresAt).toISOString(),
        consumed: null,
      });
      if (error) throw new Error(error.message);
    },
    async take(codeHash) {
      const db = getServiceClient();
      const { data, error } = await db
        .from('oauth_authorization_code')
        .select(
          'codeHash, clientId, redirectUri, userId, email, name, emailVerified, codeChallenge, nonce, scope, expires, consumed',
        )
        .eq('codeHash', codeHash)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!data) return null;
      const row = data as CodeRow;
      if (row.consumed) return null;
      if (Date.parse(row.expires) <= Date.now()) return null;
      const consumedAt = new Date().toISOString();
      const { error: updateError } = await db
        .from('oauth_authorization_code')
        .update({ consumed: consumedAt })
        .eq('codeHash', codeHash)
        .is('consumed', null);
      if (updateError) throw new Error(updateError.message);
      return fromRow(row);
    },
  };
}

let memory: AuthCodeStore | null = null;

/**
 * Production uses Supabase. Local demo without keys falls back to memory.
 */
export function getAuthCodeStore(
  env: Record<string, string | undefined> = process.env,
): AuthCodeStore {
  if (supabaseReady(env)) return createSupabaseAuthCodeStore();
  if (env.NODE_ENV === 'production') {
    throw new Error('oauth_authorization_code needs Supabase in production.');
  }
  if (!memory) memory = createMemoryAuthCodeStore();
  return memory;
}
