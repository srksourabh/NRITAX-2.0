/**
 * Live Browserbase: login → download prefill → validate artifact quality.
 * Writes under repo tmp/prefill/. Run: npx tsx scripts/live-probe.mjs
 */
import Browserbase from '@browserbasehq/sdk';
import { chromium } from 'playwright-core';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

import { runPrefillDownload } from '../src/flows/file-itr-prefill.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(__dirname, '../../../tmp/prefill');
fs.mkdirSync(outDir, { recursive: true });

const pan = (process.env.TEST_PAN || 'AYOPP8488P').toUpperCase();
const password = process.env.TEST_PASSWORD || '';
const ay = process.env.TEST_AY || '2026-27';

if (!password) {
  console.error('Set TEST_PASSWORD');
  process.exit(2);
}
if (!process.env.BROWSERBASE_API_KEY || !process.env.BROWSERBASE_PROJECT_ID) {
  console.error('Missing Browserbase env');
  process.exit(2);
}

function validateArtifact(text, expectPan) {
  const issues = [];
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, issues: ['not_json'], pan: null, keys: [] };
  }
  const hasForm = parsed.Form_ITR2 || parsed.Form_ITR3 || parsed.ITR;
  const pi = parsed.personalInfo || {};
  const foundPan = (
    pi.pan ||
    pi.assesseVerPan ||
    parsed.Form_ITR3?.PartA_GEN1?.PersonalInfo?.PAN ||
    ''
  )
    .toString()
    .toUpperCase();
  if (!hasForm && !Object.keys(pi).length) issues.push('no_personalInfo_or_form');
  if (!foundPan) issues.push('missing_pan');
  else if (foundPan !== expectPan) issues.push(`pan_mismatch:${foundPan}`);
  if (!hasForm) {
    const name = pi.assesseeName?.firstName || pi.assesseeVerName;
    const addr = pi.address?.emailAddress || pi.address?.pinCode;
    const banks = Array.isArray(parsed.bankAccountDtls);
    if (!name && !addr && !banks) issues.push('empty_identity');
  }
  if (text.length < 500) issues.push('too_small');
  return {
    ok: issues.length === 0,
    issues,
    pan: foundPan || null,
    keys: Object.keys(parsed).slice(0, 15),
    bytes: text.length,
  };
}

const bb = new Browserbase({ apiKey: process.env.BROWSERBASE_API_KEY });
const session = await bb.sessions.create({
  projectId: process.env.BROWSERBASE_PROJECT_ID,
  browserSettings: { recordSession: true },
});
console.log('SESSION=' + session.id);
console.log('LIVE=https://www.browserbase.com/sessions/' + session.id);

const browser = await chromium.connectOverCDP(session.connectUrl);
const context = browser.contexts()[0] ?? (await browser.newContext());
const page = context.pages()[0] ?? (await context.newPage());

try {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Browser.setDownloadBehavior', {
    behavior: 'allow',
    downloadPath: 'downloads',
    eventsEnabled: true,
  });
} catch {
  /* optional */
}

async function shot(name) {
  const p = path.join(outDir, `live-${name}.png`);
  await page.screenshot({ path: p, fullPage: false }).catch(() => undefined);
  console.log('SHOT=' + name + ' url=' + page.url());
}

await page.goto('https://eportal.incometax.gov.in/iec/foservices/#/login', {
  waitUntil: 'domcontentloaded',
  timeout: 60_000,
});
await page.waitForTimeout(2500);
await shot('01-login');

const user = page
  .locator('input[placeholder*="User ID" i], input[name="userId"], input[type="text"]')
  .first();
await user.waitFor({ state: 'visible', timeout: 45_000 });
await user.fill(pan);
await page.getByRole('button', { name: /continue/i }).first().click();
await page.waitForTimeout(3000);
await shot('02-password');

const pass = page.locator('input[type="password"]').first();
await pass.waitFor({ state: 'visible', timeout: 20_000 });
await pass.click();
await pass.fill('');
await pass.type(password, { delay: 35 });

const mat = page.locator('mat-checkbox').first();
if (await mat.isVisible({ timeout: 1500 }).catch(() => false)) {
  await mat.click({ force: true }).catch(() => undefined);
}
const continueBtn = page
  .locator('button.large-button-primary', { hasText: /^Continue/i })
  .or(page.getByRole('button', { name: /^continue/i }))
  .first();
await continueBtn.click({ force: true }).catch(() => undefined);
await page.waitForTimeout(1500);

// Dual Login Detected → Login Here (force via DOM click — visibility checks flake)
for (let i = 0; i < 8; i += 1) {
  const bodyNow = ((await page.locator('body').innerText().catch(() => '')) || '');
  const dual = /Dual Login Detected/i.test(bodyNow) || /Login Here/i.test(bodyNow);
  if (!dual && !/#\/login\/password/i.test(page.url())) break;
  if (!/Dual Login Detected/i.test(bodyNow)) break;
  console.log('DUAL_LOGIN=click_login_here try=' + i);
  const clicked = await page.evaluate(() => {
    const buttons = Array.from(document.querySelectorAll('button'));
    const btn = buttons.find((b) => /login here/i.test((b.textContent || '').trim()));
    if (!btn) return false;
    btn.click();
    return true;
  });
  console.log('DUAL_CLICKED=' + clicked);
  await page.waitForTimeout(2500);
  if (!/Dual Login Detected/i.test(((await page.locator('body').innerText().catch(() => '')) || ''))) {
    break;
  }
}
await shot('03-after-login');

const body = ((await page.locator('body').innerText().catch(() => '')) || '').slice(0, 1500);
console.log('BODY=' + body.replace(/\s+/g, ' ').slice(0, 800));

const otpVisible = await page
  .locator('input[name*="otp" i], input[id*="otp" i], input[placeholder*="OTP" i]')
  .first()
  .isVisible()
  .catch(() => false);
console.log('OTP_VISIBLE=' + otpVisible);
console.log('URL=' + page.url());
console.log('DASHBOARD=' + /#\/dashboard/i.test(page.url()));

if (otpVisible) {
  console.log('STOP=awaiting_otp');
  fs.writeFileSync(
    path.join(outDir, 'live-probe.json'),
    JSON.stringify({ session: session.id, status: 'awaiting_otp', url: page.url() }, null, 2),
  );
  await browser.close();
  process.exit(0);
}

const loggedIn =
  /#\/dashboard/i.test(page.url()) ||
  (await page.getByText(/session time/i).first().isVisible().catch(() => false));
if (!loggedIn) {
  console.log('STOP=not_logged_in');
  fs.writeFileSync(
    path.join(outDir, 'live-probe.json'),
    JSON.stringify({ session: session.id, status: 'not_logged_in', url: page.url(), body }, null, 2),
  );
  await browser.close();
  process.exit(1);
}

const job = {
  assessmentYear: ay,
  formType: 'ITR3',
  pan,
  politicallyExposed: false,
  filingType: 'original',
};

console.log('DOWNLOAD_START');
const result = await runPrefillDownload(page, job);
await shot('04-after-download');

if (!result?.artifactJson) {
  console.log('FAIL=no_artifact');
  fs.writeFileSync(
    path.join(outDir, 'live-probe.json'),
    JSON.stringify({ session: session.id, status: 'no_artifact', url: page.url() }, null, 2),
  );
  await browser.close();
  process.exit(1);
}

const v = validateArtifact(result.artifactJson, pan);
fs.writeFileSync(path.join(outDir, `live-${pan}-prefill.json`), result.artifactJson);
fs.writeFileSync(
  path.join(outDir, 'live-probe.json'),
  JSON.stringify(
    {
      session: session.id,
      status: v.ok ? 'ok' : 'invalid_artifact',
      source: result.source,
      validation: v,
    },
    null,
    2,
  ),
);
console.log('SOURCE=' + result.source);
console.log('VALIDATION=' + JSON.stringify(v));
await browser.close();
process.exit(v.ok ? 0 : 1);
