import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { validatePrefillArtifact } from './validate-prefill.js';

/** Minimal portal-shaped prefill that clears the size + identity gates. */
function portalSample(pan: string): string {
  const body = {
    personalInfo: {
      pan,
      assesseeVerName: 'SAMPLE TAXPAYER',
      address: {
        emailAddress: 'sample@example.com',
        pinCode: '110001',
        mobileNo: 9999999999,
        localityOrArea: 'Sample Locality '.repeat(20),
        roadOrStreet: 'Sample Road '.repeat(20),
      },
    },
    bankAccountDtls: [{ bankAccountNo: '1234567890', bankName: 'TEST BANK' }],
  };
  return JSON.stringify(body);
}

describe('validatePrefillArtifact', () => {
  it('accepts a portal prefill for matching PAN', () => {
    const v = validatePrefillArtifact(portalSample('AYOPP8488P'), 'AYOPP8488P');
    assert.equal(v.ok, true);
    if (v.ok) {
      assert.equal(v.pan, 'AYOPP8488P');
      assert.equal(v.kind, 'portal');
    }
  });

  it('rejects empty / wrong-PAN / non-prefill shells', () => {
    assert.equal(validatePrefillArtifact('{"ok":true}', 'AYOPP8488P').ok, false);
    assert.equal(
      validatePrefillArtifact(portalSample('AAAAA1111A'), 'AYOPP8488P').ok,
      false,
    );
    assert.equal(
      validatePrefillArtifact(
        JSON.stringify({ personalInfo: { pan: 'AYOPP8488P' } }),
        'AYOPP8488P',
      ).ok,
      false,
    );
  });
});
