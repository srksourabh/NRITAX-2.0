import { describe, expect, it } from 'vitest';

import { applyAisJsonToReturn } from '@/lib/eri/apply-ais';
import { ASSESSMENT_YEAR, emptyReturn } from '@/lib/itr/types';

function blank(form: 'ITR2' | 'ITR3') {
  return emptyReturn({
    form,
    assessmentYear: ASSESSMENT_YEAR,
    regime: 'new',
    status: 'I',
    residentialStatus: 'NRI',
    filingSection: '139(1)',
    filingDate: '2026-07-15',
    dueDate: '2026-07-31',
  });
}

const specimen = {
  taxpayerData: {
    informationCategories: [
      { informationCategoryDescription: 'Dividend', derivedValue: 12000 },
      { informationCategoryDescription: 'Interest from savings bank', derivedValue: 3400 },
      { informationCategoryDescription: 'Interest from deposits', derivedValue: 5600 },
    ],
  },
};

describe('applyAisJsonToReturn', () => {
  it('fills ITR-2 Schedule OS blank fields', () => {
    const result = applyAisJsonToReturn(blank('ITR2'), specimen, 'ITR2');
    expect(result.applied).toEqual(expect.arrayContaining(['OS.osDiv', 'OS.osSb', 'OS.osFd']));
    expect(result.data.fields['OS.osDiv']).toBe(12000);
    expect(result.data.fields['OS.osSb']).toBe(3400);
    expect(result.data.fields['OS.osFd']).toBe(5600);
  });

  it('fills ITR-3 Schedule OS blank fields', () => {
    const result = applyAisJsonToReturn(blank('ITR3'), specimen, 'ITR3');
    expect(result.data.fields['OS.Dividend1a']).toBe(12000);
    expect(result.data.fields['OS.IntSavings']).toBe(3400);
    expect(result.data.fields['OS.IntDeposits']).toBe(5600);
    expect(result.data.fields['OS.Interest1b']).toBe(9000);
  });

  it('does not overwrite filled ITR-2 fields', () => {
    const start = blank('ITR2');
    start.fields['OS.osDiv'] = 1;
    const result = applyAisJsonToReturn(start, specimen, 'ITR2');
    expect(result.data.fields['OS.osDiv']).toBe(1);
    expect(result.skipped).toContain('OS.osDiv');
  });
});
