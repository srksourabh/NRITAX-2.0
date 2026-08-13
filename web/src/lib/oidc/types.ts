/**
 * Identity claims NRITAX will put in an id_token or userinfo body.
 * PAN, filing JSON and anything else stay out of this shape on purpose.
 */
export interface IdentityClaims {
  sub: string;
  email: string;
  name: string;
  emailVerified: boolean;
}

/** One-time authorization code payload stored until TaxBuddy redeems it. */
export interface AuthCodeRecord extends IdentityClaims {
  clientId: string;
  redirectUri: string;
  codeChallenge: string;
  nonce?: string;
  scope: string;
  expiresAt: number;
  consumedAt?: number;
}

export interface AuthCodeStore {
  put(codeHash: string, record: AuthCodeRecord): Promise<void>;
  take(codeHash: string): Promise<AuthCodeRecord | null>;
}

export interface OidcClientConfig {
  issuer: string;
  clientId: string;
  clientSecret: string;
  redirectUris: string[];
  ssoStartUrl?: string;
  keyId: string;
  privateKeyPem: string;
}

export interface AuthorizeRequest {
  clientId: string;
  redirectUri: string;
  scope: string;
  state?: string;
  nonce?: string;
  codeChallenge: string;
}

export type AuthorizeParseResult =
  | { ok: true; request: AuthorizeRequest }
  | {
      ok: false;
      error: string;
      errorDescription: string;
      redirectUri?: string;
      state?: string;
    };
