/**
 * Session-only vault for Browserbase portal artifacts (prefill + AIS/TIS files).
 * Lives in sessionStorage for this browser tab only — never the database.
 * Cleared when the filing session ends or a new fetch replaces it.
 */

import type { FormType } from '@/lib/itr/types';
import type { PortalFetchPublicJob } from '@/lib/portal-fetch/types';
import {
  PREFILL_ARTIFACT_KEY,
  clearPrefillArtifact,
  writePrefillArtifact,
} from '@/lib/session/prefill-artifact';

export const PORTAL_FETCH_SESSION_KEY = 'nritax.portalFetchSession';

export type SessionAisFile = NonNullable<PortalFetchPublicJob['aisArtifact']>;

export type PortalFetchSessionStore = {
  jobId?: string;
  pan: string;
  assessmentYear: string;
  form: FormType;
  savedAt: string;
  /** Raw prefill JSON from the worker. */
  prefillJson?: string;
  /** All AIS/TIS chooser files for this fetch. */
  aisFiles: SessionAisFile[];
};

export function readPortalFetchSession(): PortalFetchSessionStore | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(PORTAL_FETCH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PortalFetchSessionStore;
    if (!parsed?.pan) return null;
    return {
      ...parsed,
      aisFiles: Array.isArray(parsed.aisFiles) ? parsed.aisFiles : [],
    };
  } catch {
    return null;
  }
}

export function writePortalFetchSession(store: PortalFetchSessionStore): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(PORTAL_FETCH_SESSION_KEY, JSON.stringify(store));
  if (store.prefillJson) {
    writePrefillArtifact({
      pan: store.pan,
      assessmentYear: store.assessmentYear,
      form: store.form === 'ITR3' ? 'ITR3' : 'ITR2',
      artifactJson: store.prefillJson,
      savedAt: store.savedAt,
    });
  }
}

/** Merge AIS files into the current session vault (keeps existing prefill). */
export function writeSessionAisFiles(input: {
  pan: string;
  assessmentYear: string;
  form: FormType;
  jobId?: string;
  files: SessionAisFile[];
}): PortalFetchSessionStore {
  const prev = readPortalFetchSession();
  const next: PortalFetchSessionStore = {
    jobId: input.jobId ?? prev?.jobId,
    pan: input.pan || prev?.pan || '',
    assessmentYear: input.assessmentYear || prev?.assessmentYear || '',
    form: input.form,
    savedAt: new Date().toISOString(),
    prefillJson: prev?.prefillJson,
    aisFiles: input.files,
  };
  writePortalFetchSession(next);
  return next;
}

/** Merge prefill JSON into the session vault (keeps existing AIS files). */
export function writeSessionPrefill(input: {
  pan: string;
  assessmentYear: string;
  form: FormType;
  jobId?: string;
  prefillJson: string;
}): PortalFetchSessionStore {
  const prev = readPortalFetchSession();
  const next: PortalFetchSessionStore = {
    jobId: input.jobId ?? prev?.jobId,
    pan: input.pan,
    assessmentYear: input.assessmentYear,
    form: input.form,
    savedAt: new Date().toISOString(),
    prefillJson: input.prefillJson,
    aisFiles: prev?.aisFiles ?? [],
  };
  writePortalFetchSession(next);
  return next;
}

export function clearPortalFetchSession(): void {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(PORTAL_FETCH_SESSION_KEY);
  clearPrefillArtifact();
  try {
    window.sessionStorage.removeItem(PREFILL_ARTIFACT_KEY);
  } catch {
    /* ignore */
  }
}
