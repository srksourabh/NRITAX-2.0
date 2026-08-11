/**
 * Trust panel model: what portal prefill + AIS actually returned for this session.
 */

import type { PortalPrefillInventory } from '@/lib/eri/portal-prefill-adapter';
import type { FormType } from '@/lib/itr/types';
import { maskPan } from '@/lib/portal-fetch/types';

export type PortalFetchEvidence = {
  fetchedAt: string;
  jobId?: string;
  prefill: {
    panMasked: string;
    assessmentYear: string;
    form: FormType;
    matched: number;
    inventory: PortalPrefillInventory | null;
    deviceFileName?: string;
    kind: 'portal' | 'file';
  };
  ais?: {
    kind: 'json' | 'zip' | 'pdf' | 'bin';
    deviceFileName?: string;
    appliedFields: string[];
    mapped: boolean;
    summary: string;
  };
};

export function buildPrefillEvidence(input: {
  pan?: string;
  assessmentYear: string;
  form: FormType;
  matched: number;
  inventory: PortalPrefillInventory | null;
  deviceFileName?: string;
  kind: 'portal' | 'file';
  jobId?: string;
  fetchedAt?: string;
}): PortalFetchEvidence {
  return {
    fetchedAt: input.fetchedAt ?? new Date().toISOString(),
    jobId: input.jobId,
    prefill: {
      panMasked: maskPan(input.pan || ''),
      assessmentYear: input.assessmentYear,
      form: input.form,
      matched: input.matched,
      inventory: input.inventory,
      deviceFileName: input.deviceFileName,
      kind: input.kind,
    },
  };
}

export function withAisEvidence(
  base: PortalFetchEvidence,
  ais: NonNullable<PortalFetchEvidence['ais']>,
): PortalFetchEvidence {
  return { ...base, ais };
}
