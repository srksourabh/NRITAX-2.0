import type { JobRecord } from '../store.js';

/**
 * Minimal specimen ITD-shaped JSON for mock / CI runs.
 * Real Mode A replaces this with the downloaded portal file.
 */
export function specimenPrefillJson(job: JobRecord): string {
  const ay = job.assessmentYear.replace(/[^0-9]/g, '').slice(0, 4) || '2026';
  const parts = job.name.trim().split(/\s+/);
  const firstName = parts[0] ?? 'TAXPAYER';
  const surname = parts.length > 1 ? parts[parts.length - 1]! : 'NRITAX';
  const personal = {
    AssesseeName: {
      FirstName: firstName,
      SurNameOrOrgName: surname,
    },
    PAN: job.pan,
    DOB: job.dob.replace(/-/g, ''),
  };

  if (job.formType === 'ITR3') {
    return JSON.stringify({
      Form_ITR3: {
        FormName: 'ITR-3',
        AssessmentYear: ay,
        SchemaVer: 'Ver1.0',
        PartA_GEN1: { PersonalInfo: personal },
      },
    });
  }

  return JSON.stringify({
    Form_ITR2: {
      FormName: 'ITR-2',
      AssessmentYear: ay,
      SchemaVer: 'Ver1.0',
      PartA_GEN1: { PersonalInfo: personal },
    },
  });
}

/** Plaintext AIS category totals for mock Mode A (maps into Schedule OS). */
export function specimenAisJson(job: JobRecord): string {
  return JSON.stringify({
    taxpayerData: {
      pan: job.pan,
      informationCategories: [
        { informationCategoryDescription: 'Dividend', derivedValue: 12000 },
        { informationCategoryDescription: 'Interest from savings bank', derivedValue: 3400 },
        { informationCategoryDescription: 'Interest from deposits', derivedValue: 5600 },
      ],
    },
  });
}
