import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pickPrimaryAis, type AisDownloadResult } from './download-ais.js';

describe('pickPrimaryAis', () => {
  it('prefers AIS JSON over PDFs', () => {
    const files: AisDownloadResult[] = [
      { artifact: Buffer.from('%PDF'), kind: 'pdf', source: 'download', label: 'ais-pdf' },
      { artifact: '{"a":1}', kind: 'json', source: 'download', label: 'ais-json' },
      { artifact: Buffer.from('%PDF'), kind: 'pdf', source: 'download', label: 'tis-pdf' },
    ];
    const primary = pickPrimaryAis(files);
    assert.equal(primary?.label, 'ais-json');
    assert.equal(primary?.kind, 'json');
  });

  it('falls back to first file when no JSON', () => {
    const files: AisDownloadResult[] = [
      { artifact: Buffer.from('%PDF'), kind: 'pdf', source: 'download', label: 'ais-pdf' },
    ];
    assert.equal(pickPrimaryAis(files)?.label, 'ais-pdf');
  });
});
