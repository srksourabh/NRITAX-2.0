/**
 * Hold AIS portal artifacts in this browser session and map plaintext JSON into OS.
 * Device download is optional — session vault is the source of truth for this tab.
 */

import { applyAisJsonToReturn, tryParseAisJsonText } from '@/lib/eri/apply-ais';
import {
  portalAisDeviceFileName,
  saveBytesToDevice,
  saveTextToDevice,
} from '@/lib/files/save-to-device';
import type { FormType, ReturnData } from '@/lib/itr/types';
import type { PortalFetchPublicJob } from '@/lib/portal-fetch/types';
import { writeSessionAisFiles } from '@/lib/session/portal-fetch-session';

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
  jobId?: string;
  /** When true, also offer browser downloads (default: session only). */
  saveToDevice?: boolean;
}): {
  data: ReturnData;
  note: string;
  deviceFileName: string;
  kind: NonNullable<PortalFetchPublicJob['aisArtifact']>['kind'];
  appliedFields: string[];
  mapped: boolean;
  summary: string;
} {
  return saveAndApplyAisFiles({
    files: [input.ais],
    pan: input.pan,
    form: input.form,
    assessmentYear: input.assessmentYear,
    data: input.data,
    jobId: input.jobId,
    saveToDevice: input.saveToDevice,
  });
}

/** Keep every AIS/TIS chooser file in session; map Schedule OS from JSON when present. */
export function saveAndApplyAisFiles(input: {
  files: NonNullable<PortalFetchPublicJob['aisArtifact']>[];
  pan: string;
  form: FormType;
  assessmentYear: string;
  data: ReturnData;
  jobId?: string;
  /** When true, also offer browser downloads (default: session only). */
  saveToDevice?: boolean;
}): {
  data: ReturnData;
  note: string;
  deviceFileName: string;
  kind: NonNullable<PortalFetchPublicJob['aisArtifact']>['kind'];
  appliedFields: string[];
  mapped: boolean;
  summary: string;
} {
  const { pan, form, assessmentYear } = input;
  const saveToDevice = input.saveToDevice === true;
  let data = input.data;
  const fy = fyFromAy(assessmentYear);
  const files = input.files.filter(Boolean);
  if (files.length === 0) {
    return {
      data,
      note: '',
      deviceFileName: '',
      kind: 'bin',
      appliedFields: [],
      mapped: false,
      summary: '',
    };
  }

  writeSessionAisFiles({
    pan,
    assessmentYear,
    form,
    jobId: input.jobId,
    files,
  });

  const savedNames: string[] = [];
  let mappedFields: string[] = [];
  let mapped = false;
  let mapSummary = '';
  let primaryKind: NonNullable<PortalFetchPublicJob['aisArtifact']>['kind'] = files[0]!.kind;
  let primaryName = '';

  const ordered = [...files].sort((a, b) => {
    const rank = (f: (typeof files)[number]) =>
      f.label === 'ais-json' || f.kind === 'json' ? 0 : f.label === 'ais-pdf' ? 1 : 2;
    return rank(a) - rank(b);
  });

  for (const ais of ordered) {
    const kindHint =
      ais.label === 'tis-pdf' ? 'tis' : ais.label === 'ais-pdf' || ais.label === 'ais-json' ? 'ais' : 'ais';
    const ext = ais.kind === 'json' ? 'json' : ais.kind === 'zip' ? 'zip' : 'pdf';
    const fileName =
      ais.fileNameHint?.replace(/[^\w.\-]+/g, '_') ||
      portalAisDeviceFileName({
        pan,
        financialYear: fy,
        kind: kindHint,
        ext,
      });

    if (ais.encoding === 'utf8' || ais.kind === 'json') {
      const text =
        ais.encoding === 'utf8'
          ? ais.content
          : new TextDecoder().decode(Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0)));
      const jsonName = fileName.endsWith('.json') ? fileName : `${pan || 'UNKNOWN'}-AIS-${fy}.json`;
      if (saveToDevice) {
        if (ais.encoding === 'utf8') {
          saveTextToDevice(text, jsonName);
        } else {
          saveBytesToDevice(
            Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0)),
            jsonName,
            'application/json',
          );
        }
        savedNames.push(jsonName);
      } else if (!primaryName) {
        savedNames.push(jsonName);
      }
      if (!mapped) {
        const parsed = tryParseAisJsonText(text);
        if (parsed) {
          const applied = applyAisJsonToReturn(data, parsed, form);
          data = applied.data;
          mappedFields = applied.applied;
          mapped = applied.applied.length > 0;
          mapSummary = applied.message;
          primaryKind = 'json';
          primaryName = jsonName;
        }
      }
      if (!primaryName) {
        primaryName = jsonName;
        primaryKind = ais.kind;
      }
      continue;
    }

    if (saveToDevice) {
      const raw = Uint8Array.from(atob(ais.content), (c) => c.charCodeAt(0));
      const mime =
        ais.kind === 'pdf' ? 'application/pdf' : ais.kind === 'zip' ? 'application/zip' : 'application/octet-stream';
      saveBytesToDevice(raw, fileName, mime);
      savedNames.push(fileName);
    } else {
      savedNames.push(fileName);
    }
    if (!primaryName) {
      primaryName = fileName;
      primaryKind = ais.kind;
    }
  }

  const count = files.length;
  const sessionNote = ` Kept ${count} AIS/TIS file(s) in this browser session.`;
  const deviceNote =
    saveToDevice && savedNames.length
      ? ` Also saved to your device: ${savedNames.join(', ')}.`
      : '';
  const note =
    mapped && mapSummary
      ? ` ${mapSummary}${sessionNote}${deviceNote}`
      : `${sessionNote}${deviceNote}`;

  return {
    data,
    note,
    deviceFileName: primaryName || savedNames[0] || '',
    kind: primaryKind,
    appliedFields: mappedFields,
    mapped,
    summary: mapSummary || `Held ${count} AIS/TIS file(s) in this session.`,
  };
}
