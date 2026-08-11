/**
 * After e-Filing login, open AIS Compliance SSO and download AIS JSON.
 * Soft-fail: returns null when the portal UI blocks automation.
 */

import type { BrowserContext, Page } from 'playwright-core';

import type { JobRecord } from '../store.js';

export type AisDownloadResult = {
  artifact: string | Buffer;
  kind: 'json' | 'zip' | 'pdf' | 'bin';
  source: 'api' | 'download';
  fileNameHint?: string;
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

async function openAisPortal(page: Page, context: BrowserContext): Promise<Page | null> {
  await page.goto('https://eportal.incometax.gov.in/iec/foservices/#/dashboard', {
    waitUntil: 'domcontentloaded',
    timeout: 45_000,
  }).catch(() => undefined);
  await page.waitForTimeout(2000);

  const popupPromise = context.waitForEvent('page', { timeout: 20_000 }).catch(() => null);

  await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('a,span,button,div'));
    const services = nodes.find((n) => /^Services$/i.test((n.textContent || '').trim()));
    services?.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    services?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(900);

  await page.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('a,span,button,li'));
    const ais =
      nodes.find((n) => /Annual Information Statement\s*\(AIS\)/i.test((n.textContent || '').trim())) ||
      nodes.find((n) => /Annual Information Statement/i.test((n.textContent || '').trim())) ||
      nodes.find((n) => /^\s*AIS\s*$/i.test((n.textContent || '').trim()));
    ais?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(1500);

  await page
    .getByRole('button', { name: /proceed/i })
    .first()
    .click({ timeout: 8000 })
    .catch(() =>
      page.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('button')).find((b) =>
          /proceed/i.test((b.textContent || '').trim()),
        );
        btn?.click();
      }),
    );

  const popup = await popupPromise;
  const aisPage = popup || page;
  if (popup) {
    await popup.waitForLoadState('domcontentloaded').catch(() => undefined);
    await popup.waitForTimeout(2500);
  } else {
    await page.waitForTimeout(3000);
  }

  if (!/ais\.insight\.gov\.in/i.test(aisPage.url())) return null;
  return aisPage;
}

/**
 * Download AIS JSON (utility) for the job's FY. Prefers JSON over PDF.
 */
export async function runAisJsonDownload(
  page: Page,
  context: BrowserContext,
  job: JobRecord,
): Promise<AisDownloadResult | null> {
  const aisPage = await openAisPortal(page, context);
  if (!aisPage) return null;

  const fy = fyFromAssessmentYear(job.assessmentYear);
  const dlBtn = aisPage
    .getByRole('button', { name: new RegExp(`download ais\\/tis.*${fy}|download ais\\/tis`, 'i') })
    .or(aisPage.getByText(/download ais\/tis/i))
    .first();

  const opened = await dlBtn
    .click({ timeout: 10_000 })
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
  if (!opened) return null;
  await aisPage.waitForTimeout(2000);

  // Click the JSON row's Download — not the first PDF button.
  const jsonRowClicked = await aisPage.evaluate(() => {
    const nodes = Array.from(document.querySelectorAll('button,a,span,div,li'));
    const label = nodes.find((n) =>
      /Annual Information Statement\s*\(AIS\)\s*-\s*JSON/i.test((n.textContent || '').trim()),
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
    // Fallback: click any control whose nearby text mentions JSON
    const jsonDownload = nodes.find((n) => {
      const t = (n.textContent || '').replace(/\s+/g, ' ').trim();
      return /json/i.test(t) && /download/i.test(t);
    });
    if (jsonDownload) {
      (jsonDownload as HTMLElement).click();
      return true;
    }
    return false;
  });
  if (!jsonRowClicked) {
    // Last resort: getByText JSON then nearby Download
    await aisPage
      .getByText(/AIS\)\s*-\s*JSON|JSON \(for AIS Utility\)/i)
      .first()
      .click({ timeout: 3000 })
      .catch(() => undefined);
    await aisPage.waitForTimeout(500);
    await aisPage
      .getByRole('button', { name: /^download$/i })
      .nth(1)
      .click({ timeout: 3000 })
      .catch(() => undefined);
  }

  const isAisResponse = (url: string) =>
    /ais\.insight\.gov\.in/i.test(url) &&
    /download|ais|json|export/i.test(url) &&
    !/static|assets|chunk|i18n/i.test(url);

  const apiPromise = aisPage
    .waitForResponse(
      (res) => {
        if (res.request().method() === 'OPTIONS') return false;
        if (res.status() >= 400) return false;
        return isAisResponse(res.url());
      },
      { timeout: 60_000 },
    )
    .catch(() => null);

  const downloadPromise = aisPage.waitForEvent('download', { timeout: 60_000 }).catch(() => null);
  const [apiRes, download] = await Promise.all([apiPromise, downloadPromise]);

  if (download) {
    const suggested = download.suggestedFilename();
    const path = await download.path().catch(() => null);
    if (path) {
      const { readFile } = await import('node:fs/promises');
      const buf = await readFile(path);
      const kind = sniffKind(buf, suggested);
      if (kind === 'json') {
        return {
          artifact: buf.toString('utf8'),
          kind,
          source: 'download',
          fileNameHint: suggested,
        };
      }
      return { artifact: buf, kind, source: 'download', fileNameHint: suggested };
    }
  }

  if (apiRes) {
    const buf = Buffer.from(await apiRes.body());
    const kind = sniffKind(buf, apiRes.url());
    // Prefer non-PDF when possible; PDF-only still returned so client can save it.
    if (kind === 'json') {
      return {
        artifact: buf.toString('utf8'),
        kind,
        source: 'api',
        fileNameHint: 'ais.json',
      };
    }
    return {
      artifact: buf,
      kind,
      source: 'api',
      fileNameHint: kind === 'pdf' ? 'ais.pdf' : 'ais.bin',
    };
  }

  return null;
}

export function aisArtifactToBase64(result: AisDownloadResult): {
  encoding: 'utf8' | 'base64';
  content: string;
  kind: AisDownloadResult['kind'];
  fileNameHint?: string;
} {
  if (typeof result.artifact === 'string') {
    return {
      encoding: 'utf8',
      content: result.artifact,
      kind: result.kind,
      fileNameHint: result.fileNameHint,
    };
  }
  return {
    encoding: 'base64',
    content: result.artifact.toString('base64'),
    kind: result.kind,
    fileNameHint: result.fileNameHint,
  };
}
