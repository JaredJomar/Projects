const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { after, before, test } = require('node:test');
const { chromium } = require('playwright');

const fixtureUrl = 'https://www.twitch.tv/test-channel';
const fixture = readFileSync(join(__dirname, 'twitch.fixture.html'), 'utf8');
const userscript = readFileSync(join(__dirname, '..', 'TwitchEnhancements.js'), 'utf8');
let browser;

before(async () => { browser = await chromium.launch(); });
after(async () => { await browser?.close(); });

async function openFixture(t) {
  const context = await browser.newContext({ serviceWorkers: 'block' });
  t.after(() => context.close());
  await context.route('**/*', route => {
    switch (route.request().url()) {
      case fixtureUrl:
        return route.fulfill({ contentType: 'text/html', body: fixture });
      case new URL('/TwitchEnhancements.js', fixtureUrl).href:
        return route.fulfill({ contentType: 'text/javascript', body: userscript });
      default:
        return route.abort();
    }
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  t.after(() => assert.deepEqual(errors, [], 'userscript threw in the browser'));
  page.setDefaultTimeout(15_000);
  await page.goto(fixtureUrl);
  return page;
}

test('the menu and default F2 shortcut open and close the settings UI', async t => {
  const page = await openFixture(t);
  const heading = page.getByRole('heading', { name: 'Twitch Enhancements Settings' });
  assert.equal(await heading.isVisible(), false);

  await page.getByRole('button', { name: 'Twitch Enhancements Settings' }).click();
  await heading.waitFor();
  await page.keyboard.press('F2');
  assert.equal(await heading.isVisible(), false);

  await page.keyboard.press('F2');
  await heading.waitFor();
  assert.equal(await page.getByLabel('Settings Toggle Key:').inputValue(), 'F2');
});

test('cancel discards changes and save preserves settings and the shortcut on reload', async t => {
  const page = await openFixture(t);
  const heading = page.getByRole('heading', { name: 'Twitch Enhancements Settings' });
  const toggle = page.getByRole('checkbox', { name: 'Auto Theater Mode' });
  const toggleLabel = page.getByText('Auto Theater Mode', { exact: true });

  await page.keyboard.press('F2');
  assert.equal(await toggle.isChecked(), true);
  await toggleLabel.click();
  assert.equal(await toggle.isChecked(), false);
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  assert.equal(await heading.isVisible(), false);

  await page.reload();
  await page.keyboard.press('F2');
  assert.equal(await toggle.isChecked(), true);
  await toggleLabel.click();
  await page.getByRole('button', { name: 'Change Key' }).click();
  await page.keyboard.press('F8');
  assert.equal(await page.getByLabel('Settings Toggle Key:').inputValue(), 'F8');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  assert.equal(await heading.isVisible(), false);

  await page.clock.install();
  await page.reload();
  await page.clock.runFor(1100);
  const normalView = page.getByText('Normal view', { exact: true });
  assert.equal(await normalView.isVisible(), true, 'theater mode should stay off after startup');
  await page.keyboard.press('Escape');
  assert.equal(await normalView.isVisible(), true, 'Escape should not toggle disabled theater mode');

  await page.keyboard.press('F2');
  assert.equal(await heading.isVisible(), false);
  await page.keyboard.press('F8');
  await heading.waitFor();
  assert.equal(await page.getByLabel('Settings Toggle Key:').inputValue(), 'F8');
  assert.equal(await toggle.isChecked(), false);
});

test('theater mode activates at startup and Escape toggles the player view', async t => {
  const page = await openFixture(t);
  await page.getByText('Theater view', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('Normal view', { exact: true }).waitFor();
  await page.keyboard.press('Escape');
  await page.getByText('Theater view', { exact: true }).waitFor();
});
