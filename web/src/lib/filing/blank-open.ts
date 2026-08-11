/**
 * Fresh form open: empty fields/tables. Meta may carry residency; GEN is not seeded.
 * Draft restore and session identity are intentionally omitted — portal fetch fills next.
 */

import type { ResidencyFacts } from '@/lib/itr/residency';
import {
  ASSESSMENT_YEAR,
  emptyReturn,
  type FormType,
  type ResidentialStatus,
  type ReturnData,
} from '@/lib/itr/types';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function blankOpenReturn(
  form: FormType,
  residency?: { status: ResidentialStatus; facts: ResidencyFacts },
): ReturnData {
  const blank = emptyReturn({
    form,
    assessmentYear: ASSESSMENT_YEAR,
    regime: 'new',
    status: 'I',
    residentialStatus: residency?.status ?? 'NRI',
    filingSection: '139(1)',
    filingDate: todayIso(),
    dueDate: '2026-07-31',
  });
  if (residency) {
    blank.meta.residentialStatus = residency.status;
    blank.meta.residencyFacts = residency.facts;
  }
  return blank;
}
