'use client';

import { useEffect, useState } from 'react';

import { FormChoiceCard } from '@/components/shell/AppShell';
import type { FilingPathId } from '@/lib/filing/path-mode';

type PathState = {
  offered: FilingPathId[];
  startUrl: string | null;
  mode: string;
  loading: boolean;
  error: string | null;
};

/**
 * First screen after sign-in: File on NRITAX (wizard) or File with TaxBuddy (SSO).
 * TaxBuddy path does not open ITR-2/3 or prefill on NRITAX.
 */
export function FilingPathStep({
  onChooseNritax,
}: {
  onChooseNritax: () => void;
}) {
  const [state, setState] = useState<PathState>({
    offered: ['nritax'],
    startUrl: null,
    mode: 'choice',
    loading: true,
    error: null,
  });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch('/api/taxbuddy/path');
        const json = (await res.json()) as {
          ok?: boolean;
          message?: string;
          paths?: {
            offered?: FilingPathId[];
            startUrl?: string | null;
            mode?: string;
          };
        };
        if (cancelled) return;
        if (!json.ok || !json.paths) {
          setState({
            offered: ['nritax'],
            startUrl: null,
            mode: 'choice',
            loading: false,
            error: json.message ?? null,
          });
          return;
        }
        const offered = json.paths.offered?.length ? json.paths.offered : ['nritax'];
        setState({
          offered,
          startUrl: json.paths.startUrl ?? null,
          mode: json.paths.mode ?? 'choice',
          loading: false,
          error: null,
        });
        if (offered.length === 1 && offered[0] === 'taxbuddy' && json.paths.startUrl) {
          setBusy(true);
          window.location.assign(json.paths.startUrl);
        }
      } catch {
        if (!cancelled) {
          setState({
            offered: ['nritax'],
            startUrl: null,
            mode: 'choice',
            loading: false,
            error: 'Could not load filing paths.',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function openTaxbuddy() {
    if (!state.startUrl || busy) return;
    setBusy(true);
    window.location.assign(state.startUrl);
  }

  const showNritax = state.offered.includes('nritax');
  const showTaxbuddy = state.offered.includes('taxbuddy') && Boolean(state.startUrl);

  return (
    <main className="ntx-page">
      <p className="text-[var(--caption)] font-semibold tracking-[0.18em] text-[var(--text-muted)] uppercase">
        How do you want to file?
      </p>
      <h1 className="ntx-display-lg mt-3 text-[var(--ink)]">Choose your filing path</h1>
      <p className="mt-3 max-w-xl text-[var(--text-muted)]">
        File on NRITAX yourself, or continue to TaxBuddy with Sign in with NRITAX. The TaxBuddy
        path does not pull prefill into NRITAX — you complete filing on their white-label portal.
      </p>
      <hr className="ntx-double-rule mt-6 max-w-xs" />

      {state.error ? (
        <p className="ntx-panel mt-6 border-[var(--notice)] px-4 py-3 text-[var(--body-sm)] text-[var(--notice-text)]">
          {state.error} You can still file on NRITAX.
        </p>
      ) : null}

      {state.loading ? (
        <p className="mt-8 text-[var(--text-muted)]">Loading filing paths…</p>
      ) : (
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          {showNritax ? (
            <FormChoiceCard
              title="File on NRITAX"
              subtitle="Choose ITR-2 or ITR-3, optional prefill and CAS, fill schedules here, validate, then download JSON for the Income Tax portal."
              busy={busy}
              cta="Continue on NRITAX"
              onSelect={() => {
                if (!busy) onChooseNritax();
              }}
            />
          ) : null}
          {showTaxbuddy ? (
            <FormChoiceCard
              title="File with TaxBuddy"
              subtitle="Partner white-label portal. Sign in with NRITAX, then prefill and file on TaxBuddy. NRITAX does not run prefill on this path."
              busy={busy}
              cta="Continue to TaxBuddy"
              onSelect={openTaxbuddy}
            />
          ) : null}
        </div>
      )}

      {showTaxbuddy ? (
        <p className="mt-6 max-w-xl text-[var(--caption)] text-[var(--text-muted)]">
          TaxBuddy receives your NRITAX user id, email, and name only — not PAN, AIS, or return
          JSON — through Sign in with NRITAX.
        </p>
      ) : null}
    </main>
  );
}
