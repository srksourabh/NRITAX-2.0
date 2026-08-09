/**
 * Gate SUCCESS: only accept real portal prefill / Form_ITR* for the job PAN.
 */

export type PrefillValidation =
  | { ok: true; pan: string; kind: 'portal' | 'form'; bytes: number }
  | { ok: false; reason: string };

function asObject(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function str(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return undefined;
}

function extractPan(parsed: Record<string, unknown>): string | undefined {
  const personal = asObject(parsed.personalInfo);
  const fromPortal =
    str(personal?.pan)?.toUpperCase() ||
    str(personal?.assesseVerPan)?.toUpperCase();
  if (fromPortal) return fromPortal;

  for (const formKey of ['Form_ITR3', 'Form_ITR2'] as const) {
    const form = asObject(parsed[formKey]);
    const gen = asObject(form?.PartA_GEN1) ?? asObject(form?.PersonalInfo);
    const info = asObject(gen?.PersonalInfo) ?? gen;
    const pan = str(info?.PAN ?? info?.pan)?.toUpperCase();
    if (pan) return pan;
  }

  const itr = asObject(parsed.ITR);
  for (const key of ['ITR3', 'ITR2'] as const) {
    const form = asObject(itr?.[key]);
    const info = asObject(form?.PersonalInfo) ?? asObject(form?.PartA_GEN1);
    const pan = str(info?.PAN ?? info?.pan)?.toUpperCase();
    if (pan) return pan;
  }
  return undefined;
}

function hasUsablePortalIdentity(parsed: Record<string, unknown>): boolean {
  const personal = asObject(parsed.personalInfo);
  if (!personal) return false;
  const name = asObject(personal.assesseeName);
  const address = asObject(personal.address);
  if (str(name?.firstName) || str(name?.surNameOrOrgName)) return true;
  if (str(personal.assesseeVerName)) return true;
  if (str(address?.emailAddress) || str(address?.pinCode) || str(address?.mobileNo)) {
    return true;
  }
  if (Array.isArray(parsed.bankAccountDtls) && parsed.bankAccountDtls.length > 0) {
    return true;
  }
  if (asObject(parsed.form26as)) return true;
  return false;
}

/**
 * Reject empty shells, wrong-PAN files, and unwrap leftovers that are not prefill.
 */
export function validatePrefillArtifact(
  artifactJson: string,
  expectPan: string,
): PrefillValidation {
  const expected = expectPan.trim().toUpperCase();
  const text = artifactJson.trim();
  if (text.length < 400) {
    return { ok: false, reason: 'Prefill JSON is too small to be a real download.' };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return { ok: false, reason: 'Downloaded file is not valid JSON.' };
  }
  const root = asObject(parsed);
  if (!root) {
    return { ok: false, reason: 'Downloaded JSON root is not an object.' };
  }

  const hasForm = 'Form_ITR2' in root || 'Form_ITR3' in root || 'ITR' in root;
  const hasPortal = 'personalInfo' in root || 'form26as' in root || 'bankAccountDtls' in root;
  if (!hasForm && !hasPortal) {
    return { ok: false, reason: 'JSON is not portal prefill or Form_ITR*.' };
  }

  const pan = extractPan(root);
  if (!pan) {
    return { ok: false, reason: 'Prefill JSON has no PAN — download likely failed.' };
  }
  if (expected && pan !== expected) {
    return {
      ok: false,
      reason: `Prefill PAN ${pan} does not match login PAN ${expected}.`,
    };
  }

  if (!hasForm && !hasUsablePortalIdentity(root)) {
    return {
      ok: false,
      reason: 'Prefill JSON has no usable identity/bank/TDS data.',
    };
  }

  return {
    ok: true,
    pan,
    kind: hasForm ? 'form' : 'portal',
    bytes: text.length,
  };
}
