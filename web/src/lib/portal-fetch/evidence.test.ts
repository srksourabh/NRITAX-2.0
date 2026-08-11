import { describe, expect, it } from 'vitest';

import {
  buildPrefillEvidence,
  withAisEvidence,
} from '@/lib/portal-fetch/evidence';

describe('portal fetch evidence', () => {
  it('masks PAN and records prefill inventory for ITR-3', () => {
    const ev = buildPrefillEvidence({
      pan: 'AYOPP8488P',
      assessmentYear: '2026-27',
      form: 'ITR3',
      matched: 12,
      kind: 'portal',
      deviceFileName: 'AYOPP8488P-ITR3-2026-27-prefill.json',
      inventory: {
        identity: true,
        salary: true,
        tds: false,
        banks: true,
        interestOrDividend: true,
        challans: false,
        emptyBusiness: true,
      },
    });
    expect(ev.prefill.panMasked).toBe('AY******8P');
    expect(ev.prefill.form).toBe('ITR3');
    expect(ev.prefill.matched).toBe(12);
    expect(ev.prefill.inventory?.identity).toBe(true);
    expect(ev.prefill.inventory?.salary).toBe(true);
  });

  it('attaches AIS apply summary for ITR-2 OS fields', () => {
    const base = buildPrefillEvidence({
      pan: 'ABCDE1234F',
      assessmentYear: '2026-27',
      form: 'ITR2',
      matched: 3,
      kind: 'portal',
      inventory: null,
    });
    const ev = withAisEvidence(base, {
      kind: 'json',
      mapped: true,
      appliedFields: ['OS.osDiv', 'OS.osSb'],
      deviceFileName: 'ABCDE1234F-AIS-2025-26.json',
      summary: 'Mapped dividend and savings interest into Schedule OS.',
    });
    expect(ev.ais?.appliedFields).toContain('OS.osDiv');
    expect(ev.ais?.mapped).toBe(true);
  });
});
