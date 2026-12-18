/**
 * Kalsada M1 — browser acceptance spot-checks (Hunter, QA).
 * Verifies catalogue-driven UI facts and keyboard/overflow behavior.
 * Read-only with respect to product code.
 */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const webBase = 'http://localhost:5173';
const shotDir = fileURLToPath(new URL('./screenshots/', import.meta.url));
await mkdir(shotDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce' });

const consoleErrors = [];
page.on('console', (message) => { if (message.type() === 'error') consoleErrors.push(message.text()); });
page.on('pageerror', (error) => consoleErrors.push(error.message));

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ` | ${detail}` : ''}`);
}
async function shot(name) { await page.screenshot({ path: `${shotDir}${name}.png` }); }
async function ready(path) {
  await page.goto(`${webBase}${path}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
}
async function noOverflow(label) {
  const dims = await page.evaluate(() => ({ viewport: innerWidth, content: document.documentElement.scrollWidth }));
  record(`${label}: no horizontal overflow at 390px`, dims.content <= dims.viewport + 1, JSON.stringify(dims));
}

const expectedRarityCounts = { Common: 2, Uncommon: 2, Rare: 3, Epic: 3, Legendary: 2, Mythic: 1 };
const modalFacts = [
  { gang: 'Bantay Kanto', vice: 'Lena Ramos', looks: ['Pagawaan Tanran', 'Kanto Coveralls', 'Bantay Watch'], hideout: 'Kanto workshop' },
  { gang: 'The Clowns', vice: 'Tess “Confetti” Agustin', looks: ['Juggler Check', 'Tailcoat Crew', 'Perya Overalls'], hideout: 'Perya midway' },
  { gang: 'Pulang Dragon', vice: 'Mayari Roxas', looks: ['Pulang Tanran', 'Fight Camp', 'Terracotta Court'], hideout: 'Red-tile courtyard' },
];

try {
  // --- Gangs page: 13 cards, exact rarity filter counts ---
  await ready('/gangs');
  assert.equal(await page.locator('.gang-card').count(), 13);
  record('gangs page renders 13 cards', true);
  for (const [rarity, count] of Object.entries(expectedRarityCounts)) {
    await page.getByRole('button', { name: new RegExp(`^${rarity}`) }).click();
    const actual = await page.locator('.gang-card').count();
    record(`rarity filter ${rarity} shows ${count}`, actual === count, `actual=${actual}`);
  }
  await shot('spot-filter-mythic');
  await page.getByRole('button', { name: /^All/ }).click();
  assert.equal(await page.locator('.gang-card').count(), 13);
  record('All filter restores 13 cards', true);

  // --- Detail modals: vice leader, 3 looks, hideout (3 gangs incl. Pulang Dragon) ---
  for (const fact of modalFacts) {
    await page.getByRole('button', { name: `View ${fact.gang} details` }).click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const text = await dialog.textContent();
    record(`${fact.gang}: modal shows vice leader`, text.includes(fact.vice), fact.vice);
    record(`${fact.gang}: modal shows 3 wardrobe looks`, fact.looks.every((look) => text.includes(look)), fact.looks.join(', '));
    const lookCount = await dialog.locator('.wardrobe-list ol li').count();
    record(`${fact.gang}: exactly 3 look list items`, lookCount === 3, `count=${lookCount}`);
    record(`${fact.gang}: modal shows hideout`, text.includes(fact.hideout), fact.hideout);
    if (fact.gang === 'Pulang Dragon') await shot('spot-modal-pulang');
    await page.getByRole('button', { name: 'Close gang details' }).click();
  }

  // --- Keyboard: Enter opens modal, Escape closes, focus returns ---
  await ready('/gangs');
  const trigger = page.getByRole('button', { name: 'View Bantay Kanto details' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('dialog').waitFor();
  record('keyboard: Enter opens gang modal', true);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  const focusBack = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  record('keyboard: Escape closes modal and restores focus', focusBack === 'View Bantay Kanto details', `focus=${focusBack}`);
  await shot('spot-keyboard-modal');

  // --- Hideouts page: 4 tiers with capacities 3/5/7/9 ---
  await ready('/hideouts');
  assert.equal(await page.locator('.tier-card').count(), 4);
  const capacityTexts = await page.locator('.tier-capacity strong').allTextContents();
  record('hideouts page: 4 tier cards', true);
  record('hideout capacities 3/5/7/9 shown', JSON.stringify(capacityTexts) === JSON.stringify(['3', '5', '7', '9']), `observed=${JSON.stringify(capacityTexts)}`);
  const mainText = await page.locator('main').textContent();
  record('roster explains 9 NPCs with shared vice cap', /09 NPC members/.test(mainText ?? '') && /vice \+ eight others/.test(mainText ?? ''));
  await shot('spot-hideouts');

  // --- FAQ page ---
  await ready('/faq');
  const faqText = await page.locator('main').textContent();
  record('FAQ shows release-date honesty', /No release date has been confirmed/.test(faqText ?? ''));
  record('FAQ shows 13 gangs / 39 looks fact', /13 gangs/.test(faqText ?? '') && /39 wardrobe/.test(faqText ?? ''));

  // --- Chat widget keyboard: Escape closes, Enter on focused launcher reopens ---
  await ready('/');
  const launcher = page.getByRole('button', { name: 'Open Kalsada support chat' });
  await launcher.click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await page.waitForTimeout(300); // let the widget's delayed input focus settle
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor({ state: 'hidden' });
  const chatFocus = await page.evaluate(() => document.activeElement?.getAttribute('aria-label'));
  record('keyboard: Escape closes chat and restores launcher focus', chatFocus === 'Open Kalsada support chat', `focus=${chatFocus}`);
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  record('keyboard: Enter on focused launcher reopens chat', true);
  await page.waitForTimeout(300);
  await page.keyboard.press('Escape');
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor({ state: 'hidden' });
  record('keyboard: Escape closes reopened chat', true);

  // Probe (informational): Escape pressed immediately after keyboard-open,
  // before the widget's 50ms focus timeout lands.
  await page.waitForTimeout(300);
  await page.keyboard.press('Enter');
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(600);
  const stillOpen = await page.getByRole('dialog', { name: 'Kalsada Support' }).isVisible().catch(() => false);
  record('probe: immediate Escape after keyboard-open closes chat (informational)', stillOpen === false, stillOpen ? 'dialog remained open — focus had not landed yet' : 'dialog closed');
  if (stillOpen) { await page.keyboard.press('Escape'); }

  // --- Mobile 390px: no horizontal overflow on main routes ---
  await page.setViewportSize({ width: 390, height: 844 });
  await ready('/'); await noOverflow('home');
  await shot('spot-home-mobile');
  await ready('/gangs'); await noOverflow('gangs');
  await page.getByRole('button', { name: 'View Pulang Dragon details' }).click();
  await page.getByRole('dialog').waitFor();
  await noOverflow('gang modal');
  await shot('spot-modal-mobile');
  await page.getByRole('button', { name: 'Close gang details' }).click();
  await ready('/hideouts'); await noOverflow('hideouts');
  await ready('/faq'); await noOverflow('faq');
  await ready('/');
  await page.getByRole('button', { name: 'Open Kalsada support chat' }).click();
  await page.getByRole('dialog', { name: 'Kalsada Support' }).waitFor();
  await noOverflow('chat widget');
  await shot('spot-chat-mobile');

  const unexpected = consoleErrors.filter((entry) => !entry.includes('net::ERR_FAILED'));
  record('no unexpected console errors', unexpected.length === 0, unexpected.join('; ') || 'none');
} finally {
  await browser.close();
}

await writeFile(
  fileURLToPath(new URL('./spot-check-results.json', import.meta.url)),
  JSON.stringify({ results, consoleErrors, passed: results.filter((r) => r.pass).length, total: results.length }, null, 2),
);
const failed = results.filter((r) => !r.pass);
console.log(`\nSPOT CHECKS: ${results.length - failed.length}/${results.length} checks passed.`);
if (failed.length) { console.error('FAILED:', JSON.stringify(failed, null, 2)); process.exitCode = 1; }
