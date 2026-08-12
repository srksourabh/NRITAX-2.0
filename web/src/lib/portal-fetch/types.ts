/**
 * Shared portal-fetch job types (web + worker).
 * Credentials never appear on public status payloads.
 */

export const PORTAL_FETCH_STATUSES = [
  'queued',
  'logging_in',
  'awaiting_otp',
  'needs_live_assist',
  'downloading',
  'succeeded',
  'failed',
  'timed_out',
] as const;

export type PortalFetchStatus = (typeof PORTAL_FETCH_STATUSES)[number];

export const TERMINAL_STATUSES: ReadonlySet<PortalFetchStatus> = new Set([
  'succeeded',
  'failed',
  'timed_out',
]);

export interface PortalFetchPublicJob {
  id: string;
  status: PortalFetchStatus;
  assessmentYear: string;
  formType?: 'ITR2' | 'ITR3';
  panMasked: string;
  message?: string;
  liveViewUrl?: string;
  /** Present only when status is succeeded. */
  artifactJson?: string;
  /** Optional AIS file from the same portal session (prefer JSON). */
  aisArtifact?: {
    encoding: 'utf8' | 'base64';
    content: string;
    kind: 'json' | 'zip' | 'pdf' | 'bin';
    fileNameHint?: string;
    label?: 'ais-json' | 'ais-pdf' | 'tis-pdf' | 'other';
  };
  /** All AIS/TIS chooser downloads when the portal offers multiple files. */
  aisArtifacts?: NonNullable<PortalFetchPublicJob['aisArtifact']>[];
}

export interface PortalFetchStartInput {
  pan: string;
  name: string;
  dob: string;
  password: string;
  mobile: string;
  assessmentYear: string;
  formType: 'ITR2' | 'ITR3';
  politicallyExposed: boolean;
  filingType: 'original' | 'revised' | 'belated' | 'updated';
  /** Both must be true; enforced by API and UI. */
  consentFetch: boolean;
  consentLiability: boolean;
}

export function maskPan(pan: string): string {
  const p = pan.trim().toUpperCase();
  if (p.length < 4) return '****';
  return `${p.slice(0, 2)}******${p.slice(-2)}`;
}

export function isTerminalStatus(status: PortalFetchStatus): boolean {
  return TERMINAL_STATUSES.has(status);
}
