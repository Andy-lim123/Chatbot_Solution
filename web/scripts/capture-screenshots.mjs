import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const baseURL = 'http://127.0.0.1:5173';
const output = fileURLToPath(new URL('../screenshots/', import.meta.url));
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
const consoleErrors = [];
const overflow = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));

async function ready(path) {
  await page.goto(`${baseURL}${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(250);
  const dimensions = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
  if (dimensions.content > dimensions.viewport + 1) overflow.push({ path, ...dimensions });
}
async function capture(name, fullPage = false) {
  await page.screenshot({ path: `${output}${name}.png`, fullPage });
}

try {
  await ready('/');
  assert.equal(await page.getByRole('heading', { level: 1 }).textContent(), 'KALSADA.');
  await capture('home-desktop');

  await ready('/gangs');
  assert.equal(await page.locator('.gang-card').count(), 13);
  await capture('gangs-desktop');
  await page.getByRole('button', { name: /^Epic/ }).click();
  assert.equal(await page.locator('.gang-card').count(), 3);
  await capture('gangs-filter-desktop');
  await page.getByRole('button', { name: 'View The Clowns details' }).click();
  await page.getByRole('dialog').waitFor();
  assert.match(await page.getByRole('dialog').textContent(), /Tess “Confetti” Agustin/);
  await capture('gang-modal-desktop');
  await page.getByRole('button', { name: 'Close gang details' }).click();
  await page.getByRole('button', { name: /^Mythic/ }).click();
  assert.equal(await page.locator('.gang-card').count(), 1);
  await capture('gang-pulang-desktop');
  await page.getByRole('button', { name: /^All/ }).click();
  await page.getByRole('button', { name: 'Hideouts', exact: true }).click();
  assert.equal(await page.locator('.gang-art--hideout').count(), 4);
  assert.equal(await page.locator('.gang-card .art-placeholder').count(), 9);

  await ready('/hideouts');
  assert.equal(await page.locator('.tier-card').count(), 4);
  assert.match(await page.locator('.tier-grid').textContent(), /Tier 3|District Hideout/i);
  await capture('hideouts-desktop');

  await ready('/');
  const keyboardLauncher = page.getByRole('button', { name: 'Open Kalsada support chat' });
  await keyboardLauncher.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Escape');
  assert.equal(await page.getByRole('dialog', { name: 'Kalsada Support' }).count(), 0, 'Escape must close chat before delayed focus runs');
  await capture('chat-instant-escape-desktop');
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await capture('chat-desktop');

  const testSession = { sessionId: '17e21a94-92f0-4b0f-b376-a962b53d783a', sessionToken: 'a'.repeat(64) };
  await page.route('**/api/chat', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({
      ...testSession,
      mode: 'demo',
      status: 'answered',
      answer: 'Demo answer (local catalogue lookup, not live AI): There are 13 gangs.',
      citations: [{ sourceId: 'catalogue', title: 'Kalsada catalogue (local demo)', url: null, section: 'FAQ: How many gangs are there?', version: 'shared/catalogue.json' }],
      needsHuman: false,
    }) });
  });
  await page.getByRole('button', { name: 'How many gangs are there?' }).click();
  await page.locator('.demo-label').waitFor();
  await page.locator('.chat-sources summary').click();
  assert.match(await page.locator('.chat-sources').textContent(), /FAQ: How many gangs are there/);
  await capture('chat-demo-desktop');
  await page.unroute('**/api/chat');

  const ragUnavailableAnswer = 'Live RAG is unavailable because required provider configuration is missing: gemini, qdrant. No AI answer was generated.';
  await page.route('**/api/chat', async (route) => {
    await route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({
      ...testSession,
      mode: 'rag',
      status: 'unavailable',
      answer: ragUnavailableAnswer,
      citations: [],
      needsHuman: true,
      message: { id: 'assistant-unavailable', role: 'assistant', content: ragUnavailableAnswer, mode: 'rag', status: 'unavailable' },
      error: { code: 'RAG_PROVIDERS_UNAVAILABLE', message: ragUnavailableAnswer },
    }) });
  });
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('What is Kalsada?');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.chat-unavailable-label').waitFor();
  assert.match(await page.locator('.chat-message--assistant').last().textContent(), /Live RAG unavailable · saved system response/);
  assert.match(await page.locator('.chat-message--assistant').last().textContent(), /No AI answer was generated/);
  assert.equal(await page.locator('.chat-error').count(), 0, 'Persisted 503 answer must not render as an offline error');
  await capture('chat-rag-unavailable-desktop');
  await page.unroute('**/api/chat');

  let ticketPayload;
  await page.route('**/api/tickets', async (route) => {
    ticketPayload = route.request().postDataJSON();
    await route.fulfill({ status: 201, contentType: 'application/json', body: JSON.stringify({
      ticket: { id: '60a8cc17-cf42-4fdc-855f-e51a56254ff5', deliveryState: 'pending', delivered: false },
      delivery: { state: 'pending', delivered: false, reason: 'Chatwoot is not configured; this ticket is saved locally and has not been delivered to a human agent.' },
    }) });
  });
  await page.getByRole('button', { name: 'Human support', exact: true }).click();
  await page.locator('#support-issue').fill('I need help with an account issue.');
  await page.getByText('Include this chat transcript with my request.').click();
  assert.equal(await page.getByRole('checkbox').isChecked(), true);
  await page.getByRole('button', { name: 'Create support request' }).click();
  await page.locator('.ticket-status').waitFor();
  assert.equal(ticketPayload.sessionId, testSession.sessionId);
  assert.equal(ticketPayload.sessionToken, testSession.sessionToken);
  assert.equal(ticketPayload.subject, 'I need help with an account issue.');
  assert.equal(ticketPayload.transcriptConsent, true);
  assert.match(await page.locator('.ticket-status').textContent(), /not been confirmed as delivered/);
  await capture('chat-escalation-desktop');
  await page.unroute('**/api/tickets');

  await page.route('**/api/tickets/*/replies', async (route) => {
    assert.equal(route.request().headers()['x-session-id'], testSession.sessionId);
    assert.equal(route.request().headers()['x-session-token'], testSession.sessionToken);
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ replies: [{ id: 'reply-1', authorType: 'agent', body: 'A human agent reply is visible here.', createdAt: new Date().toISOString() }] }) });
  });
  await page.getByRole('button', { name: 'Check for human replies' }).click();
  await page.locator('.human-reply').waitFor();
  await page.unroute('**/api/tickets/*/replies');

  await page.route('**/api/chat', (route) => route.abort('failed'));
  await page.getByRole('textbox', { name: 'Message Kalsada support' }).fill('This message should fail offline.');
  await page.getByRole('button', { name: 'Send message' }).click();
  await page.locator('.chat-error').waitFor({ timeout: 20000 });
  assert.match(await page.locator('.chat-error').textContent(), /Support service offline/);
  await capture('chat-offline-desktop');
  await page.unroute('**/api/chat');

  await page.setViewportSize({ width: 390, height: 844 });
  await ready('/');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  assert.equal(await page.getByRole('navigation', { name: 'Main navigation' }).isVisible(), true);
  await page.getByRole('button', { name: 'Close navigation' }).click();
  await capture('home-mobile');
  await ready('/gangs');
  assert.equal(await page.locator('.gang-card').count(), 13);
  await capture('gangs-mobile');
  await page.getByRole('button', { name: 'View Bantay Kanto details' }).click();
  await page.getByRole('dialog').waitFor();
  await capture('gang-modal-mobile');

  await ready('/hideouts');
  await capture('hideouts-mobile');
  await ready('/');
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await capture('chat-mobile');

  assert.deepEqual(overflow, [], `Horizontal overflow found: ${JSON.stringify(overflow)}`);
  const unexpectedConsoleErrors = consoleErrors.filter((message) => !message.includes('net::ERR_FAILED') && !message.includes('status of 503'));
  assert.deepEqual(unexpectedConsoleErrors, [], `Unexpected browser errors: ${unexpectedConsoleErrors.join('; ')}`);
  console.log(JSON.stringify({ screenshots: 16, expectedOfflineErrors: consoleErrors.length, unexpectedConsoleErrors, overflow, status: 'passed' }, null, 2));
} finally {
  await browser.close();
}
