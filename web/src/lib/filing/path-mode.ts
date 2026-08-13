/**
 * Which filing path NRITAX offers after sign-in: self-serve wizard vs TaxBuddy SSO.
 */

export type FilingPathId = 'nritax' | 'taxbuddy';

export type FilingPathMode = 'choice' | 'nritax_only' | 'taxbuddy_only';

export interface FilingPathAvailability {
  mode: FilingPathMode;
  /** TaxBuddy SSO start URL is set and can be opened. */
  taxbuddyAvailable: boolean;
  taxbuddyStartUrl?: string;
  /** Paths the UI should offer (never empty: falls back to nritax). */
  offered: FilingPathId[];
}

function read(value: string | undefined): string | undefined {
  const trimmed = value?.trim();
  return trimmed === undefined || trimmed === '' ? undefined : trimmed;
}

/** Parses FILING_PATH_MODE; unknown values fall back to choice. */
export function readFilingPathMode(
  env: Record<string, string | undefined> = process.env,
): FilingPathMode {
  const raw = read(env.FILING_PATH_MODE)?.toLowerCase();
  if (raw === 'nritax_only' || raw === 'nritax') return 'nritax_only';
  if (raw === 'taxbuddy_only' || raw === 'taxbuddy') return 'taxbuddy_only';
  return 'choice';
}

/**
 * Resolves which path buttons to show. TaxBuddy-only without a start URL
 * falls back to NRITAX so the user is never stranded.
 */
export function resolveFilingPaths(input: {
  mode: FilingPathMode;
  taxbuddyStartUrl?: string;
}): FilingPathAvailability {
  const start = input.taxbuddyStartUrl?.trim() ?? '';
  const taxbuddyAvailable = Boolean(start);
  if (input.mode === 'nritax_only' || !taxbuddyAvailable) {
    return {
      mode: input.mode === 'taxbuddy_only' && !taxbuddyAvailable ? 'choice' : input.mode,
      taxbuddyAvailable,
      taxbuddyStartUrl: taxbuddyAvailable ? start : undefined,
      offered: ['nritax'],
    };
  }
  if (input.mode === 'taxbuddy_only') {
    return {
      mode: input.mode,
      taxbuddyAvailable: true,
      taxbuddyStartUrl: start,
      offered: ['taxbuddy'],
    };
  }
  return {
    mode: 'choice',
    taxbuddyAvailable: true,
    taxbuddyStartUrl: start,
    offered: ['nritax', 'taxbuddy'],
  };
}

/** Builds availability from process env (server). */
export function filingPathsFromEnv(
  env: Record<string, string | undefined> = process.env,
): FilingPathAvailability {
  return resolveFilingPaths({
    mode: readFilingPathMode(env),
    taxbuddyStartUrl: read(env.TAXBUDDY_SSO_START_URL),
  });
}
