import { describe, expect, it } from 'vitest';

import { createTaxbuddyHandoffProvider } from '@/lib/eri/taxbuddy-handoff';
import { ASSESSMENT_YEAR } from '@/lib/itr/types';

describe('taxbuddy handoff provider', () => {
  it('requires a start URL', async () => {
    const provider = createTaxbuddyHandoffProvider({ provider: 'taxbuddy' });
    await expect(
      provider.requestConsent({
        pan: 'ABCDE1234F',
        assessmentYear: ASSESSMENT_YEAR,
        name: 'Test',
        dateOfBirth: '1990-01-01',
        email: 'a@b.co',
      }),
    ).rejects.toMatchObject({ code: 'ERI_CONFIG' });
  });

  it('returns the SSO start URL on consent and upload', async () => {
    const start = 'https://file.nritax.example/sso/start';
    const provider = createTaxbuddyHandoffProvider({
      provider: 'taxbuddy',
      taxbuddySsoStartUrl: start,
    });
    expect(provider.live).toBe(true);
    const consent = await provider.requestConsent({
      pan: 'ABCDE1234F',
      assessmentYear: ASSESSMENT_YEAR,
      name: 'Test',
      dateOfBirth: '1990-01-01',
      email: 'a@b.co',
    });
    expect(consent.status).toBe('granted');
    expect(consent.redirectUrl).toBe(start);

    const upload = await provider.uploadReturn({
      pan: 'ABCDE1234F',
      assessmentYear: ASSESSMENT_YEAR,
      form: 'ITR2',
      consentId: consent.consentId,
      json: { ITR: {} },
    });
    expect(upload.status).toBe('pending_verification');
    expect(upload.verificationRedirectUrl).toBe(start);
  });
});
