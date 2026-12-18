/**
 * Kalsada M1/M2 — LIVE end-to-end chat flow through the real browser UI.
 * No API mocking: this talks to the real backend at http://localhost:8787
 * (started with AI_MODE=demo) and the real Vite dev server at 5173.
 * Created by Hunter (QA). Read-only with respect to product code.
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const webBase = 'http://localhost:5173';
const apiOrigin = 'http://localhost:8787';
const shotDir = fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(shotDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });

const consoleErrors = [];
const failedRequests = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));
page.on('requestfailed', (request) => failedRequests.push(`${request.method()} ${request.url()} ${request.failure()?.errorText}`));
page.on('response', (response) => {
  if (response.status() >= 400) failedRequests.push(`${response.status()} ${response.url()}`);
});

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
}

async function shot(name) {
  await page.screenshot({ path: `${shotDir}${name}.png` });
}

let ticketId;
try {
  // 1. Page loads on the localhost origin (matches backend CORS allowlist).
  await page.goto(`${webBase}/`, { waitUntil: 'networkidle' });
  record('page loads from localhost origin', true);

  // 2. Open the mascot chat widget.
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  record('chat widget opens via mascot launcher', true);

  // 3. Send the Tier 3 capacity question against the REAL backend.
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('How many members can I deploy at Tier 3?');
  await page.getByRole('button', { name: 'Send message' }).click();
  const answer = page.locator('.chat-message--assistant').filter({ hasText: 'active NPCs' });
  await answer.waitFor({ timeout: 20000 });
  const answerText = await answer.textContent();
  const hasSeven = /7 active NPCs/.test(answerText);
  const demoLabel = await page.locator('.demo-label').first().textContent();
  const labelOk = /Demo answer · not live AI/.test(demoLabel ?? '');
  record('live answer contains capacity 7', hasSeven, (answerText ?? '').trim().slice(0, 120));
  record('live answer carries demo label', labelOk, demoLabel?.trim());
  await shot('live-chat-demo');

  // 4. Expand sources: citation must point at the catalogue hideout tier.
  await page.locator('.chat-sources summary').click();
  const sourcesText = await page.locator('.chat-sources').textContent();
  record('sources cite catalogue hideout tier 3', /Hideout tier 3/.test(sourcesText ?? ''), (sourcesText ?? '').trim().slice(0, 120));
  await shot('live-chat-sources');

  // 5. Session reuse: second question flows through the same session.
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('What is the Tier 2 capacity?');
  await page.getByRole('button', { name: 'Send message' }).click();
  const secondAnswer = page.locator('.chat-message--assistant').filter({ hasText: 'active NPCs' }).last();
  await secondAnswer.waitFor({ timeout: 20000 });
  const secondText = await secondAnswer.textContent();
  record('second live answer reuses session (capacity 5)', /5 active NPCs/.test(secondText ?? ''), (secondText ?? '').trim().slice(0, 120));

  // 6. Escalate to a support ticket with transcript consent.
  await page.getByRole('button', { name: 'Human support' }).click();
  await page.locator('#support-issue').fill('Live QA: I cannot log in with my account.');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create support request' }).click();
  await page.locator('.ticket-status').waitFor({ timeout: 20000 });
  const ticketStatus = await page.locator('.ticket-status').textContent();
  ticketId=await page.evaluate(()=>sessionStorage.getItem('kalsada.ticket'))
  record('ticket entered support queue', /support queue/i.test(ticketStatus??''))
  record('ticket id captured from UI', /^[0-9a-f-]{36}$/.test(ticketId), ticketId);
  await shot('live-chat-ticket');

  // 7. Check for human replies through the REAL GET endpoint (proves DB row + owner access).
  await page.getByRole('button', { name: 'Check for human replies' }).click();
  await page.getByText(/In the support queue/).waitFor({ timeout: 20000 });
  record('visitor sees open ticket status', true);
  await shot('live-chat-replies');

  // 8. No CORS/HTTP failures on the configured origin.
  const relevant = failedRequests.filter((entry) => entry.includes('8787'));
  record('no failed API requests on localhost origin', relevant.length === 0, relevant.join('; ') || 'none');
  const unexpectedConsole = consoleErrors.filter((entry) => !entry.includes('net::ERR_FAILED'));
  record('no unexpected console errors', unexpectedConsole.length === 0, unexpectedConsole.join('; ') || 'none');
} finally {
  await browser.close();
}

await writeFile(
  fileURLToPath(new URL('./live-chat-results.json', import.meta.url)),
  JSON.stringify({ ticketId, results, consoleErrors, failedRequests, passed: results.filter((r) => r.pass).length, total: results.length }, null, 2),
);
const failed = results.filter((r) => !r.pass);
console.log(`\nLIVE E2E: ${results.length - failed.length}/${results.length} checks passed. Ticket: ${ticketId}`);
if (failed.length) { console.error('FAILED:', JSON.stringify(failed, null, 2)); process.exitCode = 1; }
