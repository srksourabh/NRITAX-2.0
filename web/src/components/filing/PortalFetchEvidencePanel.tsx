'use client';

import { useState } from 'react';

import type { PortalFetchEvidence } from '@/lib/portal-fetch/evidence';
import { cn } from '@/lib/cn';

function inventoryRows(inv: NonNullable<PortalFetchEvidence['prefill']['inventory']>) {
  return [
    { key: 'identity', label: 'Identity (name / PAN)', ok: inv.identity },
    { key: 'salary', label: 'Salary', ok: inv.salary },
    { key: 'tds', label: 'TDS', ok: inv.tds },
    { key: 'banks', label: 'Bank accounts', ok: inv.banks },
    { key: 'interestOrDividend', label: 'Interest / dividend', ok: inv.interestOrDividend },
    { key: 'challans', label: 'Tax payments', ok: inv.challans },
  ] as const;
}

export function PortalFetchEvidencePanel({
  evidence,
}: {
  evidence: PortalFetchEvidence | null;
}) {
  const [open, setOpen] = useState(true);

  return (
    <section className="ntx-panel overflow-hidden" aria-label="Fetched portal data">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        <span>
          <span className="block text-[var(--caption)] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
            Fetched data
          </span>
          <span className="text-[var(--body-sm)] font-semibold text-[var(--ink)]">
            Prefill + AIS evidence
          </span>
        </span>
        <span className="font-[family-name:var(--font-figure)] text-[var(--caption)] text-[var(--text-muted)]">
          {open ? 'Hide' : 'Show'}
        </span>
      </button>

      {open ? (
        <div className="space-y-3 border-t border-[var(--neutral-200)] px-3 py-3 text-[var(--body-sm)]">
          {!evidence ? (
            <p className="text-[var(--text-muted)]">
              No portal data yet. The form starts blank — portal automation will fetch prefill JSON
              and AIS with your e-Filing login.
            </p>
          ) : (
            <>
              <div className="space-y-1">
                <p className="font-semibold text-[var(--ink)]">Prefill</p>
                <p className="text-[var(--text-muted)]">
                  {evidence.prefill.panMasked} · AY {evidence.prefill.assessmentYear} ·{' '}
                  {evidence.prefill.form} · {evidence.prefill.matched} field
                  {evidence.prefill.matched === 1 ? '' : 's'}
                </p>
                {evidence.prefill.deviceFileName ? (
                  <p className="break-all text-[var(--caption)] text-[var(--text-muted)]">
                    Saved: {evidence.prefill.deviceFileName}
                  </p>
                ) : null}
              </div>

              {evidence.prefill.inventory ? (
                <ul className="space-y-1.5" aria-label="Prefill categories">
                  {inventoryRows(evidence.prefill.inventory).map((row) => (
                    <li key={row.key} className="flex items-center justify-between gap-2">
                      <span className="text-[var(--ink)]">{row.label}</span>
                      <span
                        className={cn(
                          'ntx-badge',
                          row.ok ? 'ntx-badge-filed' : 'ntx-badge-draft',
                        )}
                      >
                        {row.ok ? 'Present' : 'Empty'}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[var(--text-muted)]">
                  Prefill applied from Form_ITR file shape — review GEN and schedules.
                </p>
              )}

              <div className="space-y-1 border-t border-[var(--neutral-200)] pt-3">
                <p className="font-semibold text-[var(--ink)]">AIS</p>
                {evidence.ais ? (
                  <>
                    <p className="text-[var(--text-muted)]">
                      {evidence.ais.kind.toUpperCase()}
                      {evidence.ais.mapped
                        ? ` · mapped ${evidence.ais.appliedFields.length} OS field(s)`
                        : ' · saved only'}
                    </p>
                    {evidence.ais.deviceFileName ? (
                      <p className="break-all text-[var(--caption)] text-[var(--text-muted)]">
                        Saved: {evidence.ais.deviceFileName}
                      </p>
                    ) : null}
                    <p className="text-[var(--caption)] text-[var(--text-muted)]">
                      {evidence.ais.summary}
                    </p>
                    {evidence.ais.appliedFields.length > 0 ? (
                      <ul className="list-inside list-disc text-[var(--caption)] text-[var(--text-muted)]">
                        {evidence.ais.appliedFields.map((f) => (
                          <li key={f}>{f}</li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : (
                  <p className="text-[var(--text-muted)]">
                    AIS was not returned with this job (best-effort). Prefill still applied.
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      ) : null}
    </section>
  );
}
