/**
 * Build a blank ITR-2 / ITR-3 return for "Clear form", optionally re-applying
 * filing-session identity so the user stays on the page with shell fields.
 */

import {
  ASSESSMENT_YEAR,
  emptyReturn,
  type FormType,
  type ReturnData,
} from '@/lib/itr/types';
import {
  splitFullName,
  type FilingSession,
} from '@/lib/session/filing-session';

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function clearedReturn(
  form: FormType,
  session: FilingSession | null,
): ReturnData {
  const blank = emptyReturn({
    form,
    assessmentYear: ASSESSMENT_YEAR,
    regime: 'new',
    status: 'I',
    residentialStatus: 'NRI',
    filingSection: '139(1)',
    filingDate: todayIso(),
    dueDate: '2026-07-31',
  });

  if (!session) return blank;

  const { first, surname } = splitFullName(session.fullName);
  blank.fields['GEN.FirstName'] = first;
  blank.fields['GEN.SurNameOrOrgName'] = surname;
  blank.fields['GEN.firstName'] = first;
  blank.fields['GEN.surname'] = surname;
  blank.fields['GEN.PAN'] = session.pan;
  blank.fields['GEN.pan'] = session.pan;
  if (session.dob) {
    blank.fields['GEN.DOB'] = session.dob;
    blank.fields['GEN.dob'] = session.dob;
  }
  if (session.mobile) {
    blank.fields['GEN.MobileNo'] = session.mobile;
    blank.fields['GEN.mobile'] = session.mobile;
  }
  return blank;
}
