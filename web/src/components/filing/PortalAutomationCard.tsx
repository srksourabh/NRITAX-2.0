'use client';

import { useEffect, useRef, useState } from 'react';

import { PrefillFileError } from '@/lib/eri/prefill-file';
import { applyDownloadedPrefill } from '@/lib/eri/apply-downloaded-prefill';
import { saveAndApplyAisFiles } from '@/lib/eri/save-and-apply-ais';
import { ITD_PORTAL_HOME, ITD_PORTAL_LABEL } from '@/lib/itd/portal';
import { ASSESSMENT_YEAR, type FormType, type ReturnData } from '@/lib/itr/types';
import {
  isTerminalStatus,
  type PortalFetchPublicJob,
  type PortalFetchStatus,
} from '@/lib/portal-fetch/types';
import {
  buildPrefillEvidence,
  withAisEvidence,
  type PortalFetchEvidence,
} from '@/lib/portal-fetch/evidence';
import { readFilingSession } from '@/lib/session/filing-session';
import { cn } from '@/lib/cn';

type SoftJson = {
  ok: boolean;
  message?: string;
  [key: string]: unknown;
};

const STEPS = [
  { id: 'ready', label: 'Ready' },
  { id: 'login', label: 'Sign in to portal' },
  { id: 'otp', label: 'OTP if asked' },
  { id: 'download', label: 'Download prefill' },
  { id: 'done', label: 'Fill your form' },
] as const;

function fieldStr(data: ReturnData, ...keys: string[]): string {
  for (const key of keys) {
    const raw = data.fields[key];
    if (raw === null || raw === undefined) continue;
    const s = String(raw).trim();
    if (s) return s;
  }
  return '';
}

function genIdentity(data: ReturnData): { pan: string; name: string; dob: string } {
  const pan = fieldStr(data, 'GEN.pan', 'GEN.PAN').toUpperCase();
  const first = fieldStr(data, 'GEN.firstName', 'GEN.FirstName');
  const surname = fieldStr(data, 'GEN.surname', 'GEN.SurNameOrOrgName');
  const dob = fieldStr(data, 'GEN.dob', 'GEN.DOB');
  return { pan, name: [first, surname].filter(Boolean).join(' '), dob };
}

async function readSoftJson(res: Response): Promise<SoftJson> {
  try {
    return (await res.json()) as SoftJson;
  } catch {
    return { ok: false, message: undefined };
  }
}

function parseAisArtifact(raw: unknown): PortalFetchPublicJob['aisArtifact'] | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const enc = (raw as { encoding?: string }).encoding;
  const content = (raw as { content?: string }).content;
  const kind = (raw as { kind?: string }).kind;
  if (
    !(enc === 'utf8' || enc === 'base64') ||
    typeof content !== 'string' ||
    !(kind === 'json' || kind === 'zip' || kind === 'pdf' || kind === 'bin')
  ) {
    return undefined;
  }
  const label = (raw as { label?: string }).label;
  return {
    encoding: enc,
    content,
    kind,
    fileNameHint:
      typeof (raw as { fileNameHint?: string }).fileNameHint === 'string'
        ? (raw as { fileNameHint: string }).fileNameHint
        : undefined,
    label:
      label === 'ais-json' || label === 'ais-pdf' || label === 'tis-pdf' || label === 'other'
        ? label
        : undefined,
  };
}

function asJob(json: SoftJson): PortalFetchPublicJob | null {
  if (!json.ok || typeof json.id !== 'string' || typeof json.status !== 'string') {
    return null;
  }
  const aisArtifact = parseAisArtifact(json.aisArtifact);
  const rawList = json.aisArtifacts;
  const aisArtifacts = Array.isArray(rawList)
    ? rawList.map(parseAisArtifact).filter((x): x is NonNullable<typeof x> => Boolean(x))
    : undefined;
  return {
    id: json.id,
    status: json.status as PortalFetchStatus,
    assessmentYear: String(json.assessmentYear ?? ASSESSMENT_YEAR),
    formType: json.formType === 'ITR3' ? 'ITR3' : json.formType === 'ITR2' ? 'ITR2' : undefined,
    panMasked: String(json.panMasked ?? ''),
    message: typeof json.message === 'string' ? json.message : undefined,
    liveViewUrl: typeof json.liveViewUrl === 'string' ? json.liveViewUrl : undefined,
    artifactJson: typeof json.artifactJson === 'string' ? json.artifactJson : undefined,
    aisArtifact,
    aisArtifacts: aisArtifacts?.length ? aisArtifacts : undefined,
  };
}

function stepIndex(status: PortalFetchStatus | 'idle' | 'blocked' | 'error'): number {
  switch (status) {
    case 'idle':
    case 'blocked':
      return 0;
    case 'queued':
    case 'logging_in':
      return 1;
    case 'awaiting_otp':
    case 'needs_live_assist':
      return 2;
    case 'downloading':
      return 3;
    case 'succeeded':
      return 4;
    case 'failed':
    case 'timed_out':
    case 'error':
      return 1;
    default:
      return 0;
  }
}

function humanStatus(status: PortalFetchStatus | 'idle' | 'blocked' | 'error'): string {
  switch (status) {
    case 'idle':
      return 'Not started yet';
    case 'blocked':
      return 'Waiting on missing details';
    case 'queued':
      return 'Queued — opening a secure browser…';
    case 'logging_in':
      return 'Signing in to the Income Tax e-Filing portal…';
    case 'awaiting_otp':
      return 'Portal asked for OTP — enter the code sent to your registered mobile or email.';
    case 'needs_live_assist':
      return 'Need a moment of help — finish login in the live browser window.';
    case 'downloading':
      return 'Signed in. Downloading your pre-filled JSON…';
    case 'succeeded':
      return 'Prefill downloaded and applied to blank fields.';
    case 'failed':
      return 'Could not finish the portal visit.';
    case 'timed_out':
      return 'The portal visit timed out.';
    case 'error':
      return 'Something went wrong before we could open the portal.';
    default:
      return String(status);
  }
}

/**
 * Calm, always-visible portal automation card.
 * Makes every blocker and status change obvious — no silent failures.
 */
export function PortalAutomationCard({
  form,
  data,
  setData,
  setActiveId,
  onStatus,
  onFormChange,
  onEvidence,
  sessionSeed,
  autoStart = false,
}: {
  form: FormType;
  data: ReturnData;
  setData: (next: ReturnData | ((prev: ReturnData) => ReturnData)) => void;
  setActiveId: (id: string) => void;
  onStatus: (message: string | null) => void;
  /** Switch the wizard schedules when prefill is for a different ITR. */
  onFormChange?: (form: FormType) => void;
  onEvidence?: (evidence: PortalFetchEvidence) => void;
  sessionSeed?: {
    pan?: string;
    name?: string;
    dob?: string;
    password?: string;
    mobile?: string;
    consent?: boolean;
    assessmentYear?: string;
    formType?: FormType;
    politicallyExposed?: boolean;
    filingType?: 'original' | 'revised' | 'belated' | 'updated';
  };
  autoStart?: boolean;
}) {
  const identity = genIdentity(data);
  const [pan, setPan] = useState(sessionSeed?.pan || identity.pan);
  const [password, setPassword] = useState(sessionSeed?.password ?? '');
  const [consent, setConsent] = useState(Boolean(sessionSeed?.consent));
  const [assessmentYear, setAssessmentYear] = useState(
    sessionSeed?.assessmentYear || data.meta.assessmentYear || ASSESSMENT_YEAR,
  );
  /** Form follows the return being prepared; not a separate user prompt. */
  const formType = sessionSeed?.formType || form;
  const [otp, setOtp] = useState('');
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState<'idle' | 'blocked' | 'error' | PortalFetchStatus>('idle');
  const [detail, setDetail] = useState<string | null>(null);
  const [job, setJob] = useState<PortalFetchPublicJob | null>(null);
  const [manualFileNote, setManualFileNote] = useState<string | null>(null);
  const appliedRef = useRef<string | null>(null);
  const autoTriedRef = useRef(false);
  const lastNoticeStatusRef = useRef<string | null>(null);
  const dataRef = useRef(data);

  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  // Prefer in-memory password; fall back to session so retry works after a successful fetch.
  const effectivePassword =
    password || sessionSeed?.password || readFilingSession()?.password || '';

  const displayName =
    sessionSeed?.name?.trim() ||
    identity.name.trim() ||
    'TAXPAYER';

  const blockers: string[] = [];
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(pan.trim().toUpperCase())) {
    blockers.push('Enter a valid PAN (this is your e-Filing User ID).');
  }
  if (!effectivePassword) blockers.push('Enter your e-Filing password.');
  if (!consent) blockers.push('Confirm you authorise a one-time portal visit for this session.');

  const canStart =
    blockers.length === 0 && !busy && (!job || isTerminalStatus(job.status));

  function announce(message: string, nextPhase: typeof phase = phase) {
    setDetail(message);
    setPhase(nextPhase);
    onStatus(message);
  }

  function applyArtifact(
    artifactJson: string,
    jobId: string,
    ais?: PortalFetchPublicJob['aisArtifact'],
    aisFiles?: PortalFetchPublicJob['aisArtifacts'],
  ) {
    if (appliedRef.current === jobId) return;
    try {
      const expectPan =
        genIdentity(dataRef.current).pan ||
        sessionSeed?.pan ||
        readFilingSession()?.pan ||
        undefined;
      const result = applyDownloadedPrefill(dataRef.current, artifactJson, {
        form: formType,
        expectPan,
        assessmentYear,
        // Session vault only — no Downloads folder for this filing tab.
        saveToDevice: false,
      });
      if (result.matched === 0) {
        appliedRef.current = jobId;
        announce(result.message, 'failed');
        return;
      }
      let nextData = result.data;
      let aisNote = '';
      let evidence = buildPrefillEvidence({
        pan: result.pan || expectPan,
        assessmentYear,
        form: result.form,
        matched: result.matched,
        inventory: result.inventory ?? null,
        deviceFileName: result.deviceFileName,
        kind: result.kind,
        jobId,
      });
      const files =
        aisFiles?.length ? aisFiles : ais ? [ais] : [];
      if (files.length) {
        const appliedAis = saveAndApplyAisFiles({
          files,
          pan: expectPan || result.pan || '',
          form: result.form,
          assessmentYear,
          data: nextData,
          jobId,
          saveToDevice: false,
        });
        nextData = appliedAis.data;
        aisNote = appliedAis.note;
        evidence = withAisEvidence(evidence, {
          kind: appliedAis.kind,
          deviceFileName: appliedAis.deviceFileName,
          appliedFields: appliedAis.appliedFields,
          mapped: appliedAis.mapped,
          summary: appliedAis.summary,
        });
      }
      onEvidence?.(evidence);
      onFormChange?.(result.form);
      setData(nextData);
      appliedRef.current = jobId;
      setPassword('');
      setOtp('');
      setActiveId('GEN');
      announce(`${result.message}${aisNote}`, 'succeeded');
      requestAnimationFrame(() => {
        document.getElementById('schedule-GEN')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (error) {
      appliedRef.current = jobId;
      announce(
        error instanceof PrefillFileError
          ? `Portal visit finished, but the file could not be read: ${error.message}`
          : 'Portal visit finished, but the prefill file could not be mapped. Upload JSON manually.',
        'failed',
      );
    }
  }

  function ingestJob(next: PortalFetchPublicJob) {
    setJob(next);
    // Never paint "succeeded" from the worker alone — only after fields are applied.
    if (next.status === 'succeeded') {
      if (!next.artifactJson) {
        setPhase('failed');
        const line =
          'Portal reported success but returned no prefill JSON. Retry or upload JSON manually.';
        setDetail(line);
        onStatus(line);
        lastNoticeStatusRef.current = 'failed';
        return;
      }
      setPhase('downloading');
      setDetail(humanStatus('downloading'));
      applyArtifact(next.artifactJson, next.id, next.aisArtifact, next.aisArtifacts);
      return;
    }
    setPhase(next.status);
    const line =
      next.message &&
      (next.status === 'failed' ||
        next.status === 'timed_out' ||
        next.status === 'needs_live_assist')
        ? next.message
        : next.message
          ? `${humanStatus(next.status)} ${next.message}`
          : humanStatus(next.status);
    setDetail(line);
    const statusChanged = lastNoticeStatusRef.current !== next.status;
    if (statusChanged || isTerminalStatus(next.status)) {
      lastNoticeStatusRef.current = next.status;
      onStatus(line);
    }
  }

  useEffect(() => {
    if (!job || isTerminalStatus(job.status)) return;
    let cancelled = false;
    let ticks = 0;
    const tick = async () => {
      if (cancelled) return;
      ticks += 1;
      try {
        const res = await fetch(`/api/portal-fetch/${encodeURIComponent(job.id)}`);
        const json = await readSoftJson(res);
        if (cancelled) return;
        const next = asJob(json);
        if (!next) {
          if (ticks >= 2) {
            announce(
              json.message ??
                'Lost contact with the portal worker. Try again, or upload prefill JSON manually.',
              'error',
            );
          }
          return;
        }
        ingestJob(next);
      } catch {
        if (!cancelled && ticks >= 2) {
          announce(
            'Could not reach the portal worker. Check your connection, or upload prefill JSON manually.',
            'error',
          );
        }
      }
    };
    void tick();
    const timer = window.setInterval(() => void tick(), 2500);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [job?.id, job?.status]);

  async function startFetch() {
    if (blockers.length > 0) {
      setPhase('blocked');
      announce(`Cannot visit the portal yet: ${blockers[0]}`, 'blocked');
      return;
    }
    setBusy(true);
    appliedRef.current = null;
    announce(
      `Starting secure browser visit for ${formType} · AY ${assessmentYear}…`,
      'queued',
    );
    try {
      const res = await fetch('/api/portal-fetch/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pan: pan.trim().toUpperCase(),
          name: displayName,
          dob: sessionSeed?.dob || identity.dob || '',
          password: effectivePassword,
          mobile: sessionSeed?.mobile || '',
          assessmentYear,
          formType,
          // Fixed agent defaults: offline original return, never PEP.
          politicallyExposed: false,
          filingType: 'original',
          consentFetch: true,
          consentLiability: true,
        }),
      });
      const json = await readSoftJson(res);
      const next = asJob(json);
      if (!next) {
        announce(
          json.message ??
            'Portal automation is not available right now (worker offline or not configured). Upload the prefill JSON from the e-Filing portal instead.',
          'error',
        );
        return;
      }
      ingestJob(next);
    } catch {
      announce(
        'Network error before we could open the portal. Try again, or upload prefill JSON manually.',
        'error',
      );
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!autoStart || autoTriedRef.current) return;
    autoTriedRef.current = true;
    if (blockers.length > 0) {
      // Defer so we do not setState synchronously inside the effect body.
      queueMicrotask(() => {
        setPhase('blocked');
        setDetail(`Ready when you are — ${blockers[0]}`);
        onStatus(`Portal fetch waiting: ${blockers[0]}`);
      });
      return;
    }
    queueMicrotask(() => {
      void startFetch();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);

  async function submitOtp() {
    if (!job || job.status !== 'awaiting_otp') return;
    const code = otp.trim();
    if (!/^\d{4,8}$/.test(code)) {
      announce('Enter the OTP from your registered mobile or email.', 'awaiting_otp');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/portal-fetch/${encodeURIComponent(job.id)}/otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ otp: code }),
      });
      const json = await readSoftJson(res);
      const next = asJob(json);
      if (!next) {
        announce(json.message ?? 'OTP rejected. Try again or upload JSON manually.', 'error');
        return;
      }
      setOtp('');
      ingestJob(next);
    } catch {
      announce('Could not submit OTP. Upload prefill JSON manually.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function openLiveAssist() {
    if (!job) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/portal-fetch/${encodeURIComponent(job.id)}/live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'open' }),
      });
      const json = await readSoftJson(res);
      const next = asJob(json);
      if (!next) {
        announce(json.message ?? 'Live assist unavailable. Upload JSON manually.', 'error');
        return;
      }
      ingestJob(next);
      if (next.liveViewUrl) {
        window.open(next.liveViewUrl, '_blank', 'noopener,noreferrer');
      }
    } catch {
      announce('Live assist unavailable. Upload the prefill JSON manually.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function signalLiveDone() {
    if (!job) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/portal-fetch/${encodeURIComponent(job.id)}/live`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'done' }),
      });
      const json = await readSoftJson(res);
      const next = asJob(json);
      if (!next) {
        announce(json.message ?? 'Could not resume download. Upload JSON manually.', 'error');
        return;
      }
      ingestJob(next);
    } catch {
      announce('Could not resume download. Upload the prefill JSON manually.', 'error');
    } finally {
      setBusy(false);
    }
  }

  async function onManualFile(file: File | null) {
    if (!file) return;
    try {
      const text = await file.text();
      const result = applyDownloadedPrefill(dataRef.current, text, {
        form: formType,
        expectPan: pan || undefined,
        assessmentYear,
      });
      if (result.matched === 0) {
        setManualFileNote(result.message);
        announce(result.message, 'error');
        return;
      }
      onFormChange?.(result.form);
      setData(result.data);
      setActiveId('GEN');
      setManualFileNote(result.message);
      announce(result.message, 'succeeded');
      requestAnimationFrame(() => {
        document.getElementById('schedule-GEN')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } catch (error) {
      const msg =
        error instanceof PrefillFileError
          ? error.message
          : 'That file is not a prefill JSON we can read.';
      setManualFileNote(msg);
      announce(msg, 'error');
    }
  }

  const activeStep = stepIndex(phase);
  const tone =
    phase === 'succeeded'
      ? 'ok'
      : phase === 'failed' || phase === 'timed_out' || phase === 'error' || phase === 'blocked'
        ? 'warn'
        : 'info';

  return (
    <section
      id="portal-automation"
      className={cn(
        'ntx-panel space-y-4 p-4 sm:p-5',
        tone === 'ok' && 'border-[var(--seal)]',
        tone === 'warn' && 'border-[var(--notice)]',
      )}
      aria-live="polite"
    >
      <div>
        <p className="text-[var(--caption)] font-semibold tracking-[0.14em] text-[var(--text-muted)] uppercase">
          Step 1 · Prefill
        </p>
        <h2 className="mt-1 text-[1.15rem] font-semibold text-[var(--ink)] sm:text-[length:var(--h2)]">
          Fetch your data from the Income Tax portal
        </h2>
        <p className="mt-1 max-w-2xl text-[var(--body-sm)] text-[var(--text-muted)]">
          Enter your PAN (User ID), e-Filing password, and assessment year. We sign in on the
          official {ITD_PORTAL_LABEL}, run an offline original {formType} download (non-political by
          default), and fill your continuous form from the prefill JSON.
        </p>
      </div>

      <ol className="flex flex-wrap gap-2" aria-label="Automation progress">
        {STEPS.map((s, i) => {
          const done = i < activeStep && phase !== 'failed' && phase !== 'timed_out' && phase !== 'error';
          const current = i === activeStep && phase !== 'succeeded';
          const allDone = phase === 'succeeded';
          return (
            <li
              key={s.id}
              className={cn(
                'rounded-[var(--radius-sm)] px-2.5 py-1 text-[var(--caption)]',
                (done || allDone) && 'bg-[var(--seal)] text-white',
                current && !allDone && 'bg-[var(--primary)] text-white',
                !done && !current && !allDone && 'bg-[var(--neutral-100)] text-[var(--text-muted)]',
              )}
            >
              {i + 1}. {s.label}
            </li>
          );
        })}
      </ol>

      <div
        className={cn(
          'rounded-[var(--radius-md)] px-3 py-3 text-[var(--body-sm)]',
          tone === 'ok' && 'bg-[var(--neutral-50)] text-[var(--ink)]',
          tone === 'warn' && 'bg-[var(--neutral-50)] text-[var(--ink)]',
          tone === 'info' && 'bg-[var(--neutral-50)] text-[var(--ink)]',
        )}
      >
        <p className="font-semibold">{humanStatus(phase)}</p>
        {detail ? <p className="mt-1 text-[var(--text-secondary)]">{detail}</p> : null}
        {job?.panMasked ? (
          <p className="mt-1 font-[family-name:var(--font-figure)] text-[var(--caption)] text-[var(--text-muted)]">
            Job · {job.panMasked} · AY {job.assessmentYear} · offline · original · non-political
          </p>
        ) : null}
      </div>

      {blockers.length > 0 && phase !== 'succeeded' ? (
        <ul className="list-disc space-y-1 pl-5 text-[var(--body-sm)] text-[var(--notice)]">
          {blockers.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="ntx-label" htmlFor="auto-pan">
            PAN (e-Filing User ID)
          </label>
          <input
            id="auto-pan"
            className="ntx-input ntx-figure"
            maxLength={10}
            value={pan}
            disabled={busy && Boolean(job && !isTerminalStatus(job.status))}
            onChange={(e) =>
              setPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))
            }
          />
        </div>
        <div>
          <label className="ntx-label" htmlFor="auto-ay">
            Assessment year
          </label>
          <select
            id="auto-ay"
            className="ntx-input"
            value={assessmentYear}
            disabled={busy && Boolean(job && !isTerminalStatus(job.status))}
            onChange={(e) => setAssessmentYear(e.target.value)}
          >
            <option value="2026-27">2026-27 (current)</option>
            <option value="2025-26">2025-26</option>
            <option value="2024-25">2024-25</option>
          </select>
        </div>
        <div className="sm:col-span-2">
          <label className="ntx-label" htmlFor="auto-password">
            e-Filing password
          </label>
          <input
            id="auto-password"
            className="ntx-input"
            type="password"
            autoComplete="current-password"
            value={password}
            disabled={busy && Boolean(job && !isTerminalStatus(job.status))}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
      </div>

      <p className="text-[var(--caption)] text-[var(--text-muted)]">
        Agent defaults (sent automatically): {formType} · offline · original return · not politically
        exposed.
      </p>
      <label className="flex items-start gap-2 text-[var(--body-sm)] text-[var(--text-secondary)]">
        <input
          type="checkbox"
          className="mt-1"
          checked={consent}
          onChange={(e) => setConsent(e.target.checked)}
          disabled={busy && Boolean(job && !isTerminalStatus(job.status))}
        />
        <span>
          I authorise a one-time browser visit to the Income Tax portal to download my prefill
          JSON. Password is not stored on NRITAX servers.
        </span>
      </label>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="ntx-btn ntx-btn-primary"
          disabled={!canStart}
          onClick={() => void startFetch()}
        >
          {busy && job && !isTerminalStatus(job.status)
            ? 'Visiting portal…'
            : 'Fetch from Income Tax portal'}
        </button>
        <a
          className="ntx-btn ntx-btn-secondary"
          href={ITD_PORTAL_HOME}
          target="_blank"
          rel="noopener noreferrer"
        >
          Open portal myself
        </a>
      </div>

      {job?.status === 'awaiting_otp' ? (
        <div className="flex flex-wrap items-end gap-3 border-t border-[var(--rule)] pt-3">
          <div className="min-w-[10rem] flex-1">
            <label className="ntx-label" htmlFor="auto-otp">
              OTP from Income Tax
            </label>
            <input
              id="auto-otp"
              className="ntx-input ntx-figure"
              inputMode="numeric"
              maxLength={8}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 8))}
            />
          </div>
          <button
            type="button"
            className="ntx-btn ntx-btn-primary"
            disabled={busy || !/^\d{4,8}$/.test(otp)}
            onClick={() => void submitOtp()}
          >
            Submit OTP
          </button>
        </div>
      ) : null}

      {job?.status === 'needs_live_assist' || job?.liveViewUrl ? (
        <div className="flex flex-wrap gap-2 border-t border-[var(--rule)] pt-3">
          {job.liveViewUrl ? (
            <a
              className="ntx-btn ntx-btn-secondary"
              href={job.liveViewUrl}
              target="_blank"
              rel="noopener noreferrer"
            >
              Open live assist window
            </a>
          ) : (
            <button
              type="button"
              className="ntx-btn ntx-btn-secondary"
              disabled={busy}
              onClick={() => void openLiveAssist()}
            >
              Open live assist window
            </button>
          )}
          {job.status === 'needs_live_assist' ? (
            <button
              type="button"
              className="ntx-btn ntx-btn-primary"
              disabled={busy}
              onClick={() => void signalLiveDone()}
            >
              I finished login — continue
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-[var(--rule)] pt-3">
        <p className="text-[var(--caption)] text-[var(--text-muted)]">
          Prefer to download the file yourself? On the portal: e-File → Income Tax Return →
          download Prefill JSON, then choose it here.
        </p>
        <input
          type="file"
          accept="application/json,.json"
          className="mt-2 block w-full text-[var(--body-sm)]"
          onChange={(e) => void onManualFile(e.target.files?.[0] ?? null)}
        />
        {manualFileNote ? (
          <p className="mt-2 text-[var(--caption)] text-[var(--text-secondary)]">{manualFileNote}</p>
        ) : null}
      </div>
    </section>
  );
}
