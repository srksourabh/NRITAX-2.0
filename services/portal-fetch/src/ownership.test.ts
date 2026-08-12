import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { assertJobOwner, isValidPortalUserId } from './ownership.js';

describe('isValidPortalUserId', () => {
  it('rejects empty, unknown, and guest ids', () => {
    assert.equal(isValidPortalUserId(''), false);
    assert.equal(isValidPortalUserId('unknown'), false);
    assert.equal(isValidPortalUserId('guest:ABCDE1234F'), false);
  });

  it('accepts real user ids', () => {
    assert.equal(
      isValidPortalUserId('00000000-0000-4000-8000-000000000001'),
      true,
    );
  });
});

describe('assertJobOwner', () => {
  it('allows matching owner', () => {
    assert.deepEqual(assertJobOwner('u1', 'u1'), { ok: true });
  });

  it('forbids cross-user access', () => {
    assert.deepEqual(assertJobOwner('u1', 'u2'), {
      ok: false,
      status: 403,
      message: 'Forbidden.',
    });
  });

  it('forbids missing caller', () => {
    assert.equal(assertJobOwner('u1', undefined).ok, false);
  });
});
