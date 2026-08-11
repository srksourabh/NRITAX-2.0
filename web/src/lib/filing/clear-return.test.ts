import { describe, expect, it } from 'vitest';

import { clearedReturn } from '@/lib/filing/clear-return';
import type { FilingSession } from '@/lib/session/filing-session';
import { ASSESSMENT_YEAR } from '@/lib/itr/types';

const session: FilingSession = {
  fullName: 'Priya Sharma',
  pan: 'ABCDE1234F',
  userId: 'ABCDE1234F',
  dob: '1990-01-15',
  mobile: '9876543210',
  accessMode: 'has_password',
  consentAutomation: true,
  savedAt: '2026-08-11T10:00:00.000Z',
};

describe('clearedReturn', () => {
  it('keeps form type and assessment year on a blank ITR-2', () => {
    const data = clearedReturn('ITR2', null);
    expect(data.meta.form).toBe('ITR2');
    expect(data.meta.assessmentYear).toBe(ASSESSMENT_YEAR);
    expect(Object.keys(data.fields).every((k) => !String(data.fields[k] ?? '').trim())).toBe(
      true,
    );
    expect(Object.keys(data.tables)).toHaveLength(0);
  });

  it('restores session identity after clear for ITR-3', () => {
    const data = clearedReturn('ITR3', session);
    expect(data.meta.form).toBe('ITR3');
    expect(data.fields['GEN.PAN']).toBe('ABCDE1234F');
    expect(data.fields['GEN.pan']).toBe('ABCDE1234F');
    expect(data.fields['GEN.FirstName']).toBe('Priya');
    expect(data.fields['GEN.SurNameOrOrgName']).toBe('Sharma');
    expect(data.fields['GEN.DOB']).toBe('1990-01-15');
    expect(data.fields['GEN.MobileNo']).toBe('9876543210');
  });
});
