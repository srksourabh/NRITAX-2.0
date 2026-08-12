import { describe, expect, it } from 'vitest';

import { isMockPayAllowed } from '@/lib/billing/mock-pay-gate';

describe('isMockPayAllowed', () => {
  it('blocks production', () => {
    expect(isMockPayAllowed({ NODE_ENV: 'production' })).toBe(false);
  });

  it('blocks when Razorpay key is configured', () => {
    expect(
      isMockPayAllowed({ NODE_ENV: 'development', RAZORPAY_KEY_ID: 'rzp_test_x' }),
    ).toBe(false);
  });

  it('allows local mock when no Razorpay key', () => {
    expect(isMockPayAllowed({ NODE_ENV: 'development' })).toBe(true);
  });

  it('allows explicit ALLOW_MOCK_PAY only outside production', () => {
    expect(
      isMockPayAllowed({
        NODE_ENV: 'development',
        ALLOW_MOCK_PAY: '1',
        RAZORPAY_KEY_ID: 'rzp_test_x',
      }),
    ).toBe(true);
    expect(
      isMockPayAllowed({
        NODE_ENV: 'production',
        ALLOW_MOCK_PAY: '1',
      }),
    ).toBe(false);
  });
});
