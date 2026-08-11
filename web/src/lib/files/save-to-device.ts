/**
 * Trigger a browser download so portal artifacts land in the user's Downloads folder.
 * Worker/Browserbase files are ephemeral; the client must save them locally.
 */

export function saveTextToDevice(text: string, fileName: string): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function saveBytesToDevice(
  bytes: ArrayBuffer | Uint8Array,
  fileName: string,
  mime = 'application/octet-stream',
): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  const part: BlobPart =
    bytes instanceof ArrayBuffer ? bytes : (bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  const blob = new Blob([part], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function portalPrefillDeviceFileName(input: {
  pan?: string;
  assessmentYear: string;
  form: string;
}): string {
  const pan = (input.pan || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'UNKNOWN';
  const ay = input.assessmentYear.replace(/[^0-9-]/g, '') || 'AY';
  const form = input.form.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'ITR';
  return `${pan}-${form}-${ay}-prefill.json`;
}

export function portalAisDeviceFileName(input: {
  pan?: string;
  financialYear: string;
  kind: 'ais' | 'tis';
  ext: 'json' | 'pdf' | 'zip';
}): string {
  const pan = (input.pan || 'UNKNOWN').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'UNKNOWN';
  const fy = input.financialYear.replace(/[^0-9-]/g, '') || 'FY';
  return `${pan}-${input.kind.toUpperCase()}-${fy}.${input.ext}`;
}
