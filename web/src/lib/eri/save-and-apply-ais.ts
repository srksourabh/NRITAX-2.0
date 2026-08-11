/**
 * Save an AIS portal artifact to the user's device and map plaintext JSON into OS.
 */

import { applyAisJsonToReturn, tryParseAisJsonText } from '@/lib/eri/apply-ais';
import {
  portalAisDeviceFileName,
  saveBytesToDevice,
  saveTextToDevice,
} from '@/lib/files/save-to-device';
import type { FormType, ReturnData } from '@/lib/itr/types';
import type { PortalFetchPublicJob } from '@/lib/portal-fetch/types';

function fyFromAy(assessmentYear: string): string {
  if (assessmentYear.length < 7) return '2025-26';
  return `${Number(assessmentYear.slice(0, 4)) - 1}-${assessmentYear.slice(5)}`;
}

export function saveAndApplyAisArtifact(input: {
  ais: NonNullable<PortalFetchPublicJob['aisArtifact']>;
  pan: string;
  form: FormType;
  assessmentYear: string;
  data: ReturnData;
}): {
  data: ReturnData;
  note: string;
  deviceFileName: string;
  kind: NonNullable<PortalFetchPublicJob['aisArtifact']>['kind'];
  appliedFields: string[];
  mapped: boolean;
  summary: string;
} {
  const { ais, pan, form, assessmentYear } = input;
  let data = input.data;
  const fy = fyFromAy(assessmentYear);
  const ext = ais.kind === 'json' ? 'json' : ais.kind === 'zip' ? 'zip' : 'pdf';
  const fileName = portalAisDeviceFileName({
    pan,
    financialYear: fy,
    kind: 'ais',
    ext,
  });

  if (ais.encoding === 'utf8' || ais.kind === 'json') {
    const text =
      ais.encoding === 'utf8'
        ? ais.content
        : new TextDecoder().decode(Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0)));
    const jsonName = fileName.endsWith('.json') ? fileName : `${pan || 'UNKNOWN'}-AIS-${fy}.json`;
    if (ais.encoding === 'utf8') {
      saveTextToDevice(text, jsonName);
    } else {
      saveBytesToDevice(
        Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0)),
        jsonName,
        'application/json',
      );
    }
    const parsed = tryParseAisJsonText(text);
    if (parsed) {
      const applied = applyAisJsonToReturn(data, parsed, form);
      return {
        data: applied.data,
        note: ` ${applied.message}`,
        deviceFileName: jsonName,
        kind: ais.kind,
        appliedFields: applied.applied,
        mapped: applied.applied.length > 0,
        summary: applied.message,
      };
    }
    return {
      data,
      note: ` AIS JSON saved on your device as ${jsonName}. Could not auto-map — fill Schedule OS by hand if needed.`,
      deviceFileName: jsonName,
      kind: ais.kind,
      appliedFields: [],
      mapped: false,
      summary: 'AIS JSON saved; could not auto-map (encrypted utility JSON or unknown shape).',
    };
  }

  const raw = Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0));
  const mime =
    ais.kind === 'pdf' ? 'application/pdf' : ais.kind === 'zip' ? 'application/zip' : 'application/octet-stream';
  saveBytesToDevice(raw, fileName, mime);
  return {
    data,
    note: ` AIS ${ais.kind.toUpperCase()} saved on your device as ${fileName}.`,
    deviceFileName: fileName,
    kind: ais.kind,
    appliedFields: [],
    mapped: false,
    summary: `AIS ${ais.kind.toUpperCase()} saved on your device (not mapped into fields).`,
  };
}
