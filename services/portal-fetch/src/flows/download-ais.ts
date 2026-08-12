/**
 * After e-Filing login, open AIS Compliance SSO and download every file in the
 * Download AIS/TIS chooser (typically AIS PDF, AIS JSON, TIS PDF).
 *
 * Soft-fail: returns [] when the portal UI blocks automation.
 */

import type { BrowserContext, Page } from 'playwright-core';

import type { JobRecord } from '../store.js';

export type AisDownloadResult = {
  artifact: string | Buffer;
  kind: 'json' | 'zip' | 'pdf' | 'bin';
  source: 'api' | 'download';
  fileNameHint?: string;
  /** Which chooser row this came from. */
  label?: 'ais-json' | 'ais-pdf' | 'tis-pdf' | 'other';
};

export type AisDownloadBundle = {
  /** Prefer plaintext AIS JSON for Schedule OS mapping. */
  primary: AisDownloadResult | null;
  files: AisDownloadResult[];
};

function fyFromAssessmentYear(ay: string): string {
  // AY 2026-27 → FY 2025-26
  const m = /^(\d{4})-(\d{2})$/.exec(ay.trim());
  if (!m) return '2025-26';
  const start = Number(m[1]) - 1;
  const end = String(Number(m[1]) % 100).padStart(2, '0');
  return `${start}-${end}`;
}

function sniffKind(buf: Buffer, nameHint?: string): AisDownloadResult['kind'] {
  if (nameHint?.toLowerCase().endsWith('.pdf')) return 'pdf';
  if (nameHint?.toLowerCase().endsWith('.zip')) return 'zip';
  if (nameHint?.toLowerCase().endsWith('.json')) return 'json';
  if (buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return 'pdf';
  }
  if (buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b) return 'zip';
  const head = buf.subarray(0, Math.min(buf.length, 64)).toString('utf8').trim();
  if (head.startsWith('{') || head.startsWith('[')) return 'json';
  return 'bin';
}

function classifyLabel(text: string): AisDownloadResult['label'] {
  const t = text.replace(/\s+/g, ' ').trim();
  if (/AIS.*JSON|JSON.*AIS|JSON \(for AIS Utility\)/i.test(t)) return 'ais-json';
  if (/TIS|Taxpayer Information Summary/i.test(t) && /PDF/i.test(t)) return 'tis-pdf';
  if (/AIS|Annual Information Statement/i.test(t) && /PDF/i.test(t)) return 'ais-pdf';
  if (/\bJSON\b/i.test(t)) return 'ais-json';
  if (/\bPDF\b/i.test(t)) return 'ais-pdf';
  return 'other';
}

export function pickPrimaryAis(files: AisDownloadResult[]): AisDownloadResult | null {
  const json =
    files.find((f) => f.label === 'ais-json' || f.kind === 'json') ||
    files.find((f) => f.kind === 'json');
  if (json) return json;
  return files[0] ?? null;
}

async function enableDownloads(page: Page, context: BrowserContext): Promise<void> {
  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Browser.setDownloadBehavior', {
      behavior: 'allow',
      downloadPath: 'downloads',
      eventsEnabled: true,
    });
  } catch {
    /* Browserbase may already allow downloads */
  }
}

async function clickAisMenu(page: Page): Promise<void> {
  // Prefer top-level "AIS" / Services → AIS (Angular SPA ignores hash-only URLs).
  await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('a,span,button,div,li'));
    const exactAis = nodes.find((n) => /^\s*AIS\s*$/i.test((n.textContent || '').trim()));
    if (exactAis) {
      exactAis.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      exactAis.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      return;
    }
    const services = nodes.find((n) => /^Services$/i.test((n.textContent || '').trim()));
    services?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    services?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(900);

  await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('a,span,button,li,div'));
    const ais =
      nodes.find((n) => /Annual Information Statement\s*\(AIS\)/i.test((n.textContent || '').trim())) ||
      nodes.find((n) => /Annual Information Statement/i.test((n.textContent || '').trim())) ||
      nodes.find((n) => /View\s*AIS/i.test((n.textContent || '').trim())) ||
      nodes.find((n) => /^\s*AIS\s*$/i.test((n.textContent || '').trim()));
    ais?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(1500);
}

async function clickProceed(page: Page): Promise<void> {
  await page
    .getByRole('button', { name: /proceed/i })
    .first()
    .click({ timeout: 8000 })
    .catch(() =>
      page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button,a,span')).find((b) =>
          /proceed/i.test((b.textContent || '').trim()),
        );
        (btn as HTMLElement | undefined)?.click();
      }),
    );
}

async function openAisPortal(page: Page, context: BrowserContext): Promise<Page | null> {
  await page
    .goto('https://eportal.incometax.gov.in/iec/foservices/#/dashboard', {
      waitUntil: 'domcontentloaded',
      timeout: 45_000,
    })
    .catch(() => undefined);
  await page.waitForTimeout(2500);

  const popupPromise = context.waitForEvent('page', { timeout: 25_000 }).catch(() => null);
  await clickAisMenu(page);
  await clickProceed(page);

  const popup = await popupPromise;
  let aisPage = popup || page;
  if (popup) {
    await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
    await popup.waitForTimeout(3000);
  } else {
    await page.waitForTimeout(4000);
  }

  if (!/ais\.insight\.gov\.in/i.test(aisPage.url())) {
    // Retry via e-File → View AIS wording if first path stayed on eportal.
    const popup2 = context.waitForEvent('page', { timeout: 20_000 }).catch(() => null);
    await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('a,span,button,li,div'));
      const efile = nodes.find((n) => /^e-?File$/i.test((n.textContent || '').trim()));
      efile?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      efile?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await page.waitForTimeout(800);
    await page.evaluate(() => {
      const nodes = Array.from(document.querySelectorAll('a,span,button,li,div'));
      const view =
        nodes.find((n) => /View\s*AIS/i.test((n.textContent || '').trim())) ||
        nodes.find((n) => /^\s*AIS\s*$/i.test((n.textContent || '').trim()));
      view?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    });
    await page.waitForTimeout(1200);
    await clickProceed(page);
    const p2 = await popup2;
    if (p2) {
      await p2.waitForLoadState('domcontentloaded').catch(() => undefined);
      await p2.waitForTimeout(3000);
      aisPage = p2;
    } else {
      await page.waitForTimeout(3000);
      aisPage = page;
    }
  }

  if (!/ais\.insight\.gov\.in/i.test(aisPage.url())) return null;
  await enableDownloads(aisPage, context);
  return aisPage;
}

async function openDownloadChooser(aisPage: Page, fy: string): Promise<boolean> {
  const dlBtn = aisPage
    .getByRole('button', { name: new RegExp(`download ais\\/tis.*${fy}|download ais\\/tis`, 'i') })
    .or(aisPage.getByText(/download ais\/tis/i))
    .first();

  return dlBtn
    .click({ timeout: 12_000 })
    .then(() => true)
    .catch(async () =>
      aisPage.evaluate(() => {
        const el = Array.from(document.querySelectorAll('button,a,span')).find((n) =>
          /download ais\/tis/i.test((n.textContent || '').trim()),
        );
        if (!el) return false;
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        return true;
      }),
    );
}

type ChooserRow = { label: AisDownloadResult['label']; index: number; text: string };

async function listChooserRows(aisPage: Page): Promise<ChooserRow[]> {
  return aisPage.evaluate(() => {
    const rows: { label: string; index: number; text: string }[] = [];
    const candidates = Array.from(document.querySelectorAll('button,a,span,div,li,mat-list-item'));
    const seen = new Set<string>();
    for (const n of candidates) {
      const text = (n.textContent || '').replace(/\s+/g, ' ').trim();
      if (text.length < 8 || text.length > 180) continue;
      const isAisJson = /AIS.*JSON|JSON \(for AIS Utility\)|Annual Information Statement \(AIS\)\s*-\s*JSON/i.test(
        text,
      );
      const isAisPdf = /Annual Information Statement \(AIS\)\s*-\s*PDF|^AIS\s*-\s*PDF/i.test(text);
      const isTisPdf = /Taxpayer Information Summary|TIS.*PDF/i.test(text);
      if (!isAisJson && !isAisPdf && !isTisPdf) continue;
      const key = text.slice(0, 80);
      if (seen.has(key)) continue;
      seen.add(key);
      let label = 'other';
      if (isAisJson) label = 'ais-json';
      else if (isTisPdf) label = 'tis-pdf';
      else if (isAisPdf) label = 'ais-pdf';
      rows.push({ label, index: rows.length, text: key });
    }

    // Fallback: three Download buttons near chooser copy.
    if (rows.length === 0) {
      const downloads = Array.from(document.querySelectorAll('button,a,span')).filter((n) =>
        /^download$/i.test((n.textContent || '').trim()),
      );
      downloads.slice(0, 3).forEach((el, i) => {
        const parentText = (el.parentElement?.textContent || el.textContent || '')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 120);
        let label = 'other';
        if (/json/i.test(parentText)) label = 'ais-json';
        else if (/tis/i.test(parentText)) label = 'tis-pdf';
        else if (/ais|pdf/i.test(parentText)) label = i === 0 ? 'ais-pdf' : 'other';
        rows.push({ label, index: i, text: parentText || `download-${i}` });
      });
    }
    return rows;
  }) as Promise<ChooserRow[]>;
}

async function clickChooserRow(aisPage: Page, row: ChooserRow): Promise<boolean> {
  return aisPage.evaluate((target) => {
    const downloads = Array.from(document.querySelectorAll('button,a,span')).filter((n) =>
      /^download$/i.test((n.textContent || '').trim()),
    );
    // Stable portal order: 0 AIS-PDF, 1 AIS-JSON, 2 TIS-PDF
    if (
      typeof target.index === 'number' &&
      target.index >= 0 &&
      target.index < downloads.length &&
      (target.label === 'ais-pdf' || target.label === 'ais-json' || target.label === 'tis-pdf')
    ) {
      (downloads[target.index] as HTMLElement).click();
      return true;
    }

    const nodes = Array.from(document.querySelectorAll('button,a,span,div,li,mat-list-item'));
    const match = nodes.find((n) => {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      return t.includes(target.text.slice(0, 40)) || t === target.text;
    });
    if (!match) {
      const btn = downloads[target.index] as HTMLElement | undefined;
      if (!btn) return false;
      btn.click();
      return true;
    }
    const container = match.closest('div,li,tr,section,mat-list-item') || match.parentElement;
    const btn =
      (container?.querySelector('button') as HTMLElement | null) ||
      (Array.from(container?.querySelectorAll('a,button,span') || []).find((el) =>
        /^download$/i.test((el.textContent || '').trim()),
      ) as HTMLElement | undefined);
    if (btn) {
      btn.click();
      return true;
    }
    (match as HTMLElement).click();
    return true;
  }, row);
}

async function captureOneDownload(
  aisPage: Page,
  afterClick: () => Promise<boolean>,
  label: AisDownloadResult['label'],
): Promise<AisDownloadResult | null> {
  const isAisResponse = (url: string) =>
    /ais\.insight\.gov\.in/i.test(url) &&
    /download|ais|tis|json|export|pdf/i.test(url) &&
    !/static|assets|chunk|i18n/i.test(url);

  const apiPromise = aisPage
    .waitForResponse(
      (res) => {
        if (res.request().method() === 'OPTIONS') return false;
        if (res.status() >= 400) return false;
        return isAisResponse(res.url());
      },
      { timeout: 45_000 },
    )
    .catch(() => null);
  const downloadPromise = aisPage.waitForEvent('download', { timeout: 45_000 }).catch(() => null);

  const clicked = await afterClick();
  if (!clicked) {
    await apiPromise;
    await downloadPromise;
    return null;
  }

  const [apiRes, download] = await Promise.all([apiPromise, downloadPromise]);

  if (download) {
    const suggested = download.suggestedFilename();
    try {
      const { mkdtemp, readFile, rm } = await import('node:fs/promises');
      const { tmpdir } = await import('node:os');
      const { join } = await import('node:path');
      const dir = await mkdtemp(join(tmpdir(), 'ais-dl-'));
      const target = join(dir, (suggested || 'ais.bin').replace(/[^\w.\-]+/g, '_'));
      await download.saveAs(target);
      const buf = await readFile(target);
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
      if (buf.length >= 50) {
        const kind = sniffKind(buf, suggested);
        const resolvedLabel = label === 'other' ? classifyLabel(suggested || '') : label;
        if (kind === 'json') {
          return {
            artifact: buf.toString('utf8'),
            kind,
            source: 'download',
            fileNameHint: suggested,
            label: resolvedLabel,
          };
        }
        return {
          artifact: buf,
          kind,
          source: 'download',
          fileNameHint: suggested,
          label: resolvedLabel,
        };
      }
    } catch {
      try {
        const stream = await download.createReadStream();
        if (stream) {
          const chunks: Buffer[] = [];
          for await (const chunk of stream) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
          }
          const buf = Buffer.concat(chunks);
          if (buf.length >= 50) {
            const kind = sniffKind(buf, suggested);
            const resolvedLabel = label === 'other' ? classifyLabel(suggested || '') : label;
            if (kind === 'json') {
              return {
                artifact: buf.toString('utf8'),
                kind,
                source: 'download',
                fileNameHint: suggested,
                label: resolvedLabel,
              };
            }
            return {
              artifact: buf,
              kind,
              source: 'download',
              fileNameHint: suggested,
              label: resolvedLabel,
            };
          }
        }
      } catch {
        /* fall through to API body */
      }
    }
  }

  if (apiRes) {
    const buf = Buffer.from(await apiRes.body());
    if (buf.length < 50) return null;
    const kind = sniffKind(buf, apiRes.url());
    const resolvedLabel =
      label === 'other'
        ? kind === 'json'
          ? 'ais-json'
          : classifyLabel(apiRes.url())
        : label;
    if (kind === 'json') {
      return {
        artifact: buf.toString('utf8'),
        kind,
        source: 'api',
        fileNameHint: 'ais.json',
        label: resolvedLabel,
      };
    }
    return {
      artifact: buf,
      kind,
      source: 'api',
      fileNameHint: kind === 'pdf' ? 'ais.pdf' : 'ais.bin',
      label: resolvedLabel,
    };
  }

  return null;
}

/**
 * Download all AIS/TIS chooser files. Prefers JSON as `primary`.
 */
export async function runAisJsonDownload(
  page: Page,
  context: BrowserContext,
  job: JobRecord,
): Promise<AisDownloadResult | null> {
  const bundle = await runAisDownloads(page, context, job);
  return bundle.primary;
}

export async function runAisDownloads(
  page: Page,
  context: BrowserContext,
  job: JobRecord,
): Promise<AisDownloadBundle> {
  const empty: AisDownloadBundle = { primary: null, files: [] };
  const aisPage = await openAisPortal(page, context);
  if (!aisPage) return empty;

  const fy = fyFromAssessmentYear(job.assessmentYear);
  const opened = await openDownloadChooser(aisPage, fy);
  if (!opened) return empty;
  await aisPage.waitForTimeout(2000);

  let rows = await listChooserRows(aisPage);
  if (rows.length === 0) {
    // Single-shot legacy path: try JSON only.
    const one = await captureOneDownload(
      aisPage,
      async () =>
        aisPage.evaluate(() => {
          const nodes = Array.from(document.querySelectorAll('button,a,span,div,li'));
          const label = nodes.find((n) =>
            /Annual Information Statement\s*\(AIS\)\s*-\s*JSON|JSON \(for AIS Utility\)/i.test(
              (n.textContent || '').trim(),
            ),
          );
          if (!label) return false;
          const row = label.closest('div,li,tr,section') || label.parentElement;
          const btn =
            row?.querySelector('button') ||
            Array.from(row?.querySelectorAll('a,button,span') || []).find((el) =>
              /^download$/i.test((el.textContent || '').trim()),
            );
          if (btn) {
            (btn as HTMLElement).click();
            return true;
          }
          (label as HTMLElement).click();
          return true;
        }),
      'ais-json',
    );
    const files = one ? [one] : [];
    return { primary: pickPrimaryAis(files), files };
  }

  // Prefer JSON first so mapping works even if later PDF clicks fail.
  rows = [...rows].sort((a, b) => {
    const rank = (l: string) => (l === 'ais-json' ? 0 : l === 'ais-pdf' ? 1 : l === 'tis-pdf' ? 2 : 3);
    return rank(a.label) - rank(b.label);
  });

  // If we only detected labels without separate Download controls, fall back to
  // the three Download buttons in portal order: AIS PDF, AIS JSON, TIS PDF.
  if (rows.length < 3) {
    const downloadCount = await aisPage.evaluate(() =>
      Array.from(document.querySelectorAll('button,a,span')).filter((n) =>
        /^download$/i.test((n.textContent || '').trim()),
      ).length,
    );
    if (downloadCount >= 3) {
      rows = [
        { label: 'ais-pdf', index: 0, text: 'Annual Information Statement (AIS) - PDF' },
        { label: 'ais-json', index: 1, text: 'Annual Information Statement (AIS) - JSON (for AIS Utility)' },
        { label: 'tis-pdf', index: 2, text: 'Taxpayer Information Summary (TIS) - PDF' },
      ];
    }
  }

  const files: AisDownloadResult[] = [];
  const seenKeys = new Set<string>();
  for (const row of rows) {
    // Re-open chooser if a previous download closed it.
    const stillOpen = await aisPage
      .getByText(/JSON \(for AIS Utility\)|Taxpayer Information Summary|Download AIS\/TIS/i)
      .first()
      .isVisible({ timeout: 1500 })
      .catch(() => false);
    if (!stillOpen) {
      await openDownloadChooser(aisPage, fy);
      await aisPage.waitForTimeout(1500);
    }

    const got = await captureOneDownload(
      aisPage,
      async () => clickChooserRow(aisPage, row),
      row.label,
    ).catch(() => null);
    if (got) {
      const key = `${got.kind}:${got.fileNameHint || ''}:${
        typeof got.artifact === 'string' ? got.artifact.length : got.artifact.length
      }`;
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        files.push(got);
      }
    }
    await aisPage.waitForTimeout(1500);
  }

  return { primary: pickPrimaryAis(files), files };
}

export function aisArtifactToBase64(result: AisDownloadResult): {
  encoding: 'utf8' | 'base64';
  content: string;
  kind: AisDownloadResult['kind'];
  fileNameHint?: string;
  label?: AisDownloadResult['label'];
} {
  if (typeof result.artifact === 'string') {
    return {
      encoding: 'utf8',
      content: result.artifact,
      kind: result.kind,
      fileNameHint: result.fileNameHint,
      label: result.label,
    };
  }
  return {
    encoding: 'base64',
    content: result.artifact.toString('base64'),
    kind: result.kind,
    fileNameHint: result.fileNameHint,
    label: result.label,
  };
}
