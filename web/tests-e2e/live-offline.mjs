/**
 * Kalsada — live offline-honesty check (Hunter, QA). No API mocking.
 * Precondition: backend STOPPED. Verifies the widget never fakes answers.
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

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
}
async function shot(name) { await page.screenshot({ path: `${shotDir}${name}.png` }); }

try {
  const health = await fetch('http://localhost:8787/api/health').then(() => 'up').catch(() => 'down');
  record('precondition: backend is down', health === 'down', health);

  await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('Is the backend running?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.chat-error').waitFor({ timeout: 30000 });
  const errorText = await page.locator('.chat-error').textContent();
  record('offline error state shown', /Support service offline/.test(errorText ?? ''), (errorText ?? '').trim().slice(0, 140));
  record('widget says the message was NOT sent (no fake answer)', /has not been sent/.test(errorText ?? ''));
  record('retry button available', await page.getByRole('button', { name: 'Retry message' }).isVisible());
  const assistantCount = await page.locator('.chat-message--assistant .chat-bubble:has(p)').count();
  record('no fabricated assistant answer appeared', assistantCount === 1, `assistant bubbles=${assistantCount} (1 = welcome only)`);
  await shot('live-chat-offline');
} finally {
  await browser.close();
}

await writeFile(
  fileURLToPath(new URL('./live-offline-results.json', import.meta.url)),
  JSON.stringify({ results, passed: results.filter((r) => r.pass).length, total: results.length }, null, 2),
);
console.log(`\nOFFLINE LIVE: ${results.filter((r) => r.pass).length}/${results.length} checks passed.`);
