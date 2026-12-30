// A short check of the live site after each deploy (.github/workflows/pages.yml), or by hand:
//   BASE_URL=https://corkino.app/ node tests/live-smoke.cjs
// It walks the main path like a first-time visitor (welcome, search, the wine page, the tasting
// form, Me) and saves nothing: no tasting, no sign-in, no feedback. Fails on any page error.
const { chromium } = require('playwright');
const BASE = process.env.BASE_URL || 'https://corkino.app/';

async function run() {
  const b = await chromium.launch();
  const page = await b.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(45000);
  const step = async (name, fn) => {
    try { await fn(); console.log('ok  ', name); } catch (e) { errors.push(`${name}: ${e.message.split('\n')[0]}`); console.log('FAIL', name); }
  };
  await step('opens, with the welcome', async () => {
    await page.goto(BASE);
    await page.getByRole('dialog', { name: 'Welcome to Corkino' }).getByRole('button', { name: 'Start' }).click();
    await page.getByRole('heading', { name: /^(Which wine tonight\?|Wine for breakfast\?|A little early, no\?|A glass with lunch\?|Which wine for later\?|One more glass\?)$/ }).waitFor();
    await page.getByRole('link', { name: /In a shop/ }).waitFor();
  });
  await step('finds a wine by typing (the wine list loads)', async () => {
    await page.getByRole('link', { name: /Know the name\?/ }).click(); // from Home: opens My wines with the search
    await page.locator('#q').fill('casa valduga origem merlot');
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
  });
  await step('wine page answers and offers the two actions', async () => {
    await page.getByRole('group', { name: 'You and this wine' }).getByText('New to you', { exact: true }).waitFor();
    await page.getByRole('button', { name: /Want to try/ }).waitFor();
  });
  await step('tasting form opens', async () => {
    await page.getByRole('link', { name: 'Taste & rate' }).click();
    await page.getByRole('button', { name: 'Save tasting' }).waitFor();
  });
  await step('Me tab', async () => {
    await page.goto(BASE + '#/more');
    await page.getByRole('heading', { name: 'Me' }).waitFor();
    await page.locator('.feedback-tab').waitFor();
  });
  await b.close();
  return errors;
}

(async () => {
  let errors = await run();
  // GitHub Pages can serve the previous version for a minute after a deploy: try once more.
  if (errors.length) { console.log('retrying in 90 s:', errors); await new Promise((r) => setTimeout(r, 90000)); errors = await run(); }
  console.log(errors.length ? `failures: ${errors.join(' | ')}` : 'failures: none');
  process.exit(errors.length ? 1 : 0);
})();
