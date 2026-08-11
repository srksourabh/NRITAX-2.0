/**
 * Map AIS utility / category JSON into blank Schedule OS fields for ITR-2 and ITR-3.
 * Does not overwrite taxpayer-filled values. Saves nothing — caller saves to device.
 */

import type { FormType, ReturnData } from '@/lib/itr/types';

export type AisApplyResult = {
  data: ReturnData;
  applied: string[];
  skipped: string[];
  message: string;
};

type OsKeys = {
  dividend: string;
  interestGross?: string;
  savings: string;
  deposits: string;
  otherInterest?: string;
  refundInterest?: string;
};

const ITR2_OS: OsKeys = {
  dividend: 'OS.osDiv',
  savings: 'OS.osSb',
  deposits: 'OS.osFd',
  otherInterest: 'OS.osOthInt',
  refundInterest: 'OS.osItr',
};

const ITR3_OS: OsKeys = {
  dividend: 'OS.Dividend1a',
  interestGross: 'OS.Interest1b',
  savings: 'OS.IntSavings',
  deposits: 'OS.IntDeposits',
  refundInterest: 'OS.IntITRefund',
};

function asObject(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function toAmount(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.round(value);
  const n = Number.parseFloat(String(value).replace(/,/g, ''));
  return Number.isFinite(n) ? Math.round(n) : undefined;
}

function fieldFilled(data: ReturnData, key: string): boolean {
  const v = data.fields[key];
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (typeof v === 'number') return Number.isFinite(v);
  return true;
}

function writeBlank(
  data: ReturnData,
  key: string,
  amount: number,
  applied: string[],
  skipped: string[],
): void {
  if (fieldFilled(data, key)) {
    skipped.push(key);
    return;
  }
  data.fields[key] = amount;
  applied.push(key);
}

type Bucket = 'dividend' | 'savings' | 'deposits' | 'refund' | 'otherInterest';

function classify(label: string): Bucket | null {
  const t = label.toLowerCase();
  if (/dividend/.test(t)) return 'dividend';
  if (/refund/.test(t) && /interest|income.?tax/.test(t)) return 'refund';
  if (/saving/.test(t)) return 'savings';
  if (/term deposit|fixed deposit|time deposit|deposit/.test(t)) return 'deposits';
  if (/interest/.test(t)) return 'otherInterest';
  return null;
}

function collectLabeledAmounts(node: unknown, out: { label: string; amount: number }[], depth = 0): void {
  if (depth > 8 || node == null) return;
  if (Array.isArray(node)) {
    for (const item of node) collectLabeledAmounts(item, out, depth + 1);
    return;
  }
  const obj = asObject(node);
  if (!obj) return;

  const label =
    String(
      obj.informationCategoryDescription ??
        obj.informationCategory ??
        obj.categoryDescription ??
        obj.category ??
        obj.description ??
        obj.infoCategory ??
        obj.name ??
        '',
    ).trim();
  const amount =
    toAmount(obj.derivedValue) ??
    toAmount(obj.acceptedValue) ??
    toAmount(obj.processedValue) ??
    toAmount(obj.amount) ??
    toAmount(obj.totalAmount) ??
    toAmount(obj.value) ??
    toAmount(obj.modifiedAmountValue);

  if (label && amount !== undefined && amount !== 0) {
    out.push({ label, amount });
  }

  for (const value of Object.values(obj)) {
    if (value && typeof value === 'object') collectLabeledAmounts(value, out, depth + 1);
  }
}

function keysFor(form: FormType): OsKeys {
  return form === 'ITR3' ? ITR3_OS : ITR2_OS;
}

/**
 * Apply plaintext AIS JSON into Schedule OS. Password-protected / encrypted
 * AIS utility files will not parse — caller should still save the raw file.
 */
export function applyAisJsonToReturn(
  prev: ReturnData,
  raw: unknown,
  form: FormType = prev.meta.form,
): AisApplyResult {
  const data: ReturnData = {
    ...prev,
    fields: { ...prev.fields },
    tables: { ...prev.tables },
    meta: { ...prev.meta, form },
  };
  const applied: string[] = [];
  const skipped: string[] = [];
  const keys = keysFor(form);

  const labeled: { label: string; amount: number }[] = [];
  collectLabeledAmounts(raw, labeled);

  const totals: Record<Bucket, number> = {
    dividend: 0,
    savings: 0,
    deposits: 0,
    refund: 0,
    otherInterest: 0,
  };
  for (const row of labeled) {
    const bucket = classify(row.label);
    if (!bucket) continue;
    totals[bucket] += row.amount;
  }

  if (totals.dividend) writeBlank(data, keys.dividend, totals.dividend, applied, skipped);
  if (totals.savings) writeBlank(data, keys.savings, totals.savings, applied, skipped);
  if (totals.deposits) writeBlank(data, keys.deposits, totals.deposits, applied, skipped);
  if (totals.refund && keys.refundInterest) {
    writeBlank(data, keys.refundInterest, totals.refund, applied, skipped);
  }
  if (totals.otherInterest && keys.otherInterest) {
    writeBlank(data, keys.otherInterest, totals.otherInterest, applied, skipped);
  }

  const interestSum = totals.savings + totals.deposits + totals.otherInterest + totals.refund;
  if (interestSum && keys.interestGross) {
    writeBlank(data, keys.interestGross, interestSum, applied, skipped);
  }

  if (applied.length === 0) {
    return {
      data,
      applied,
      skipped,
      message:
        labeled.length === 0
          ? 'AIS file saved on your device. It could not be auto-mapped (encrypted utility JSON or unknown shape) — review in AIS Utility or fill Schedule OS by hand.'
          : 'AIS file saved on your device. No blank Schedule OS fields matched the categories found.',
    };
  }

  return {
    data,
    applied,
    skipped,
    message: `AIS applied to ${form}: filled ${applied.length} Schedule OS field(s). Review interest and dividend before filing.`,
  };
}

export function tryParseAisJsonText(text: string): unknown | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return null;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return null;
  }
}
