import { describe, expect, it } from 'vitest';

import {
  portalAisDeviceFileName,
  portalPrefillDeviceFileName,
} from '@/lib/files/save-to-device';

describe('save-to-device filenames', () => {
  it('builds a stable prefill download name', () => {
    expect(
      portalPrefillDeviceFileName({
        pan: 'AYOPP8488P',
        assessmentYear: '2026-27',
        form: 'ITR3',
      }),
    ).toBe('AYOPP8488P-ITR3-2026-27-prefill.json');
  });

  it('builds AIS / TIS device names', () => {
    expect(
      portalAisDeviceFileName({
        pan: 'AYOPP8488P',
        financialYear: '2025-26',
        kind: 'ais',
        ext: 'json',
      }),
    ).toBe('AYOPP8488P-AIS-2025-26.json');
  });
});
