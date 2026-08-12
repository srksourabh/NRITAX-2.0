/**
 * Demo credentials policy (pure — safe to unit-test without NextAuth).
 */

export function readDemoAuth(
  env: NodeJS.ProcessEnv = process.env,
): {
  enabled: boolean;
  email: string;
  password: string | null;
} {
  const email = (env.AUTH_DEMO_EMAIL?.trim() || 'demo@nritax.app').toLowerCase();
  const configuredPassword = env.AUTH_DEMO_PASSWORD?.trim() || null;
  // Local/dev: working demo unless AUTH_DEMO_LOGIN=0.
  // Production: requires AUTH_DEMO_LOGIN=1 AND AUTH_DEMO_PASSWORD (no default).
  const isNonProduction = env.NODE_ENV !== 'production';
  const password = configuredPassword ?? (isNonProduction ? 'demo1234' : null);
  const prodLocked =
    !isNonProduction && env.AUTH_DEMO_LOGIN?.trim() !== '1';
  const disabled = env.AUTH_DEMO_LOGIN?.trim() === '0' || prodLocked;
  return {
    enabled: Boolean(password) && !disabled,
    email,
    password,
  };
}
