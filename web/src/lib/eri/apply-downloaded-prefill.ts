/**
 * Applies a downloaded prefill artifact (portal camelCase or Form_ITR*) into ReturnData.
 */

import { applyPrefill } from '@/lib/eri/prefill-mapper';
import {
  applyPrefillToReturn,
  importPrefillFile,
  PrefillFileError,
  type PrefillFileResult,
} from '@/lib/eri/prefill-file';
import {
  describePortalPrefillInventory,
  inventoryPortalPrefill,
  isPortalPrefillShape,
  portalPrefillToPayload,
  type PortalPrefillInventory,
} from '@/lib/eri/portal-prefill-adapter';
import type { FormType, ReturnData } from '@/lib/itr/types';
import {
  portalPrefillDeviceFileName,
  saveTextToDevice,
} from '@/lib/files/save-to-device';
import { writePrefillArtifact } from '@/lib/session/prefill-artifact';
import { writeSessionPrefill } from '@/lib/session/portal-fetch-session';

export type ApplyDownloadedPrefillResult = {
  data: ReturnData;
  form: FormType;
  matched: number;
  message: string;
  kind: 'portal' | 'file';
  /** Set when the raw artifact was offered as a browser download. */
  savedToDevice?: boolean;
  deviceFileName?: string;
  pan?: string;
  inventory?: PortalPrefillInventory | null;
};

export function applyDownloadedPrefill(
  prev: ReturnData,
  artifactJson: string,
  options: {
    form: FormType;
    expectPan?: string;
    assessmentYear: string;
    cache?: boolean;
    /** When true, also download the raw JSON to the user's device. */
    saveToDevice?: boolean;
  },
): ApplyDownloadedPrefillResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(artifactJson) as unknown;
  } catch {
    throw new PrefillFileError('That file is not JSON we can read.', 'NOT_JSON');
  }

  const saveDevice = (pan: string, form: FormType): { savedToDevice: boolean; deviceFileName: string } | undefined => {
    if (!options.saveToDevice) return undefined;
    const deviceFileName = portalPrefillDeviceFileName({
      pan,
      assessmentYear: options.assessmentYear,
      form,
    });
    saveTextToDevice(artifactJson, deviceFileName);
    return { savedToDevice: true, deviceFileName };
  };

  if (isPortalPrefillShape(parsed)) {
    const payload = portalPrefillToPayload(parsed, {
      assessmentYear: options.assessmentYear,
      expectPan: options.expectPan,
    });
    if (options.expectPan && payload.pan && payload.pan !== options.expectPan.toUpperCase()) {
      throw new PrefillFileError(
        'That pre-fill file belongs to a different PAN.',
        'WRONG_PAN',
      );
    }
    const form = options.form;
    const { data, applied } = applyPrefill(prev, payload, form);
    const inv = inventoryPortalPrefill(payload);
    if (options.cache !== false) {
      writePrefillArtifact({
        pan: payload.pan || options.expectPan || '',
        assessmentYear: options.assessmentYear,
        form,
        artifactJson,
        savedAt: new Date().toISOString(),
      });
      writeSessionPrefill({
        pan: payload.pan || options.expectPan || '',
        assessmentYear: options.assessmentYear,
        form,
        prefillJson: artifactJson,
      });
    }
    const device = saveDevice(payload.pan || options.expectPan || '', form);
    const sessionNote = ' Kept in this browser session for filing.';
    const deviceNote = device
      ? ` Also saved ${device.deviceFileName} to your device.`
      : '';
    return {
      data: {
        ...data,
        meta: { ...data.meta, form },
      },
      form,
      matched: applied.length,
      message:
        (applied.length > 0
          ? `Inserted ${applied.length} prefill values into your ${form} form. ${describePortalPrefillInventory(inv)}`
          : `Prefill downloaded for ${form}, but none of its fields matched. ${describePortalPrefillInventory(inv)}`) +
        sessionNote +
        deviceNote,
      kind: 'portal',
      pan: payload.pan || options.expectPan || '',
      inventory: inv,
      ...device,
    };
  }

  const imported: PrefillFileResult = importPrefillFile(parsed, {
    form: options.form,
    expectPan: options.expectPan,
  });
  if (options.cache !== false) {
    writePrefillArtifact({
      pan: imported.pan || options.expectPan || '',
      assessmentYear: options.assessmentYear,
      form: imported.form,
      artifactJson,
      savedAt: new Date().toISOString(),
    });
    writeSessionPrefill({
      pan: imported.pan || options.expectPan || '',
      assessmentYear: options.assessmentYear,
      form: imported.form,
      prefillJson: artifactJson,
    });
  }
  const device = saveDevice(imported.pan || options.expectPan || '', imported.form);
  const sessionNote = ' Kept in this browser session for filing.';
  const deviceNote = device
    ? ` Also saved ${device.deviceFileName} to your device.`
    : '';
  return {
    data: applyPrefillToReturn(prev, imported),
    form: imported.form,
    matched: imported.matched,
    message:
      (imported.matched > 0
        ? `Inserted ${imported.matched} prefill values into your ${imported.form} form (AY ${options.assessmentYear}). Review the continuous form and add anything the portal left blank.`
        : `Prefill downloaded for ${imported.form}, but none of its fields matched. Upload JSON manually or use live assist.`) +
      sessionNote +
      deviceNote,
    kind: 'file',
    pan: imported.pan || options.expectPan || '',
    inventory: null,
    ...device,
  };
}
