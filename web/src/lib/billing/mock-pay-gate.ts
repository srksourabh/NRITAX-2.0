/**
 * Mock checkout must never grant paid plans in production or when Razorpay is live.
 */

export function isMockPayAllowed(env: {
  NODE_ENV?: string;
  RAZORPAY_KEY_ID?: string;
  ALLOW_MOCK_PAY?: string;
} = process.env): boolean {
  if (env.ALLOW_MOCK_PAY?.trim() === '1' && env.NODE_ENV !== 'production') {
    return true;
  }
  if (env.NODE_ENV === 'production') return false;
  if (env.RAZORPAY_KEY_ID?.trim()) return false;
  return true;
}
