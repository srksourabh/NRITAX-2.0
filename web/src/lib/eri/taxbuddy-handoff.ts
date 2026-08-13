/**
 * TaxBuddy white-label filing handoff. NRITAX keeps the login; TaxBuddy files.
 *
 * requestConsent returns TAXBUDDY_SSO_START_URL. TaxBuddy then starts the
 * OIDC authorize request (Sign in with NRITAX). NRITAX does not upload
 * departmental JSON on this path.
 */

import { EriError } from '@/lib/eri/types';
import type {
  ConsentResult,
  EriConfig,
  EriProvider,
  FilingStatus,
  PrefillPayload,
  UploadResult,
} from '@/lib/eri/types';

/** Trimmed SSO start URL, or empty when unset. */
export function taxbuddySsoStartUrl(startUrl: string | undefined): string {
  return startUrl?.trim() ?? '';
}

/** ERI-shaped wrapper that only redirects to TaxBuddy's SSO start URL. */
export function createTaxbuddyHandoffProvider(config: EriConfig): EriProvider {
  const startUrl = taxbuddySsoStartUrl(config.taxbuddySsoStartUrl);

  function requireStart(): string {
    if (!startUrl) {
      throw new EriError(
        'TaxBuddy handoff needs TAXBUDDY_SSO_START_URL. Ask TaxBuddy for the URL that starts Sign in with NRITAX, then set it in env.',
        'ERI_CONFIG',
      );
    }
    return startUrl;
  }

  return {
    name: 'taxbuddy',
    live: Boolean(startUrl),

    async requestConsent(): Promise<ConsentResult> {
      const url = requireStart();
      return {
        consentId: `taxbuddy-sso:${Date.now()}`,
        status: 'granted',
        redirectUrl: url,
        message:
          'Continue to TaxBuddy to file. Download your NRITAX JSON first if you want a backup. This handoff does not upload it.',
      };
    },

    async getConsent(consentId: string): Promise<ConsentResult> {
      const url = requireStart();
      return {
        consentId,
        status: 'granted',
        redirectUrl: url,
        message: 'Open TaxBuddy to finish filing.',
      };
    },

    async fetchPrefill(): Promise<PrefillPayload> {
      throw new EriError(
        'TaxBuddy handoff does not return prefill into NRITAX. Use ITD JSON upload or Sandbox helpers instead.',
        'ERI_UNSUPPORTED',
      );
    },

    async uploadReturn(): Promise<UploadResult> {
      const url = requireStart();
      return {
        status: 'pending_verification',
        verificationRedirectUrl: url,
        message:
          'Filing continues on TaxBuddy. NRITAX does not submit the JSON on this path.',
      };
    },

    async getFilingStatus(input): Promise<FilingStatus> {
      return {
        acknowledgementNumber: input.acknowledgementNumber,
        status: 'pending_verification',
        message: 'Check filing status in TaxBuddy or on the Income Tax portal.',
      };
    },
  };
}
