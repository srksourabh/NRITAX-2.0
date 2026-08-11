import { describe, expect, it } from 'vitest';

import { blankOpenReturn } from '@/lib/filing/blank-open';

describe('blankOpenReturn', () => {
  it('returns empty fields and tables for ITR-3', () => {
    const data = blankOpenReturn('ITR3');
    expect(data.meta.form).toBe('ITR3');
    expect(data.fields).toEqual({});
    expect(data.tables).toEqual({});
  });

  it('keeps residency on meta only — does not write GEN fields', () => {
    const data = blankOpenReturn('ITR2', {
      status: 'NRI',
      facts: {
        daysInPreviousYear: 40,
        daysInPrecedingFourYears: 100,
      },
    });
    expect(data.meta.residentialStatus).toBe('NRI');
    expect(data.meta.residencyFacts?.daysInPreviousYear).toBe(40);
    expect(data.fields['GEN.ResidentialStatus']).toBeUndefined();
    expect(data.fields['GEN.resStatus']).toBeUndefined();
    expect(data.fields['GEN.pan']).toBeUndefined();
    expect(data.fields['GEN.PAN']).toBeUndefined();
  });
});
