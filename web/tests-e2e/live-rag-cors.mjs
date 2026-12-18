/**
 * Kalsada — live browser checks for RAG-unavailable transparency and the
 * 127.0.0.1 CORS hazard (Hunter, QA). No API mocking.
 * Precondition: backend running with default env (AI_MODE=rag, no provider keys).
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const shotDir = fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(shotDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });

const consoleErrors = [];
const corsBlocked = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
}
async function shot(name) { await page.screenshot({ path: `${shotDir}${name}.png` }); }

try {
  // --- Part 1: default env (rag) on the localhost origin ---
  const readyResponse = await fetch('http://localhost:8787/api/ready').then((r) => r.json());
  record('backend default mode is rag, not demo', readyResponse.mode === 'rag', JSON.stringify(readyResponse.capabilities));

  await page.goto('http://localhost:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('What is Kalsada?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.chat-error').waitFor({ timeout: 20000 });
  const errorText = await page.locator('.chat-error').textContent();
  const transparent = /Live RAG is unavailable because required provider configuration is missing/.test(errorText ?? '');
  const noCanned = !/13 gangs|Pulang Dragon/.test(errorText ?? '');
  record('widget shows the transparent RAG-unavailable reason (503 surfaced, no canned answer)', transparent && noCanned, (errorText ?? '').trim().slice(0, 200));
  await shot('live-chat-rag-unavailable');

  // --- Part 2: same backend, page served from 127.0.0.1 origin ---
  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('What is Kalsada?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.chat-error').waitFor({ timeout: 20000 });
  const corsErrorText = await page.locator('.chat-error').textContent();
  const corsConsole = consoleErrors.filter((entry) => /Access-Control-Allow-Origin|CORS/.test(entry));
  record('127.0.0.1 origin: chat request is blocked (CORS) even though backend is up', corsConsole.length > 0 || /offline/.test(corsErrorText ?? ''), `console: ${corsConsole.join('; ') || 'none'}`);
  record('127.0.0.1 origin: widget misreports a live backend as offline (generic error)', /Support service offline/.test(corsErrorText ?? ''), (corsErrorText ?? '').trim().slice(0, 160));
  await shot('live-chat-cors-127');
} finally {
  await browser.close();
}

await writeFile(
  fileURLToPath(new URL('./live-rag-cors-results.json', import.meta.url)),
  JSON.stringify({ results, consoleErrors, passed: results.filter((r) => r.pass).length, total: results.length }, null, 2),
);
console.log(`\nRAG/CORS LIVE: ${results.filter((r) => r.pass).length}/${results.length} checks passed (some checks are bug documentation).`);
