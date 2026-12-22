// End-to-end walk through the built app in a phone-sized browser (Playwright).
// /api/claude is stubbed with a fixed label reading, so no API key is needed.
//   npm run build && npx vite preview --port 4173 &   then   node tests/e2e.cjs [screenshot-dir]
const { chromium } = require('playwright');
const path = require('path');
const S = (process.argv[2] || path.join(__dirname, '..', 'e2e-shots')) + '/';
require('fs').mkdirSync(S, { recursive: true });
const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const LABEL = path.join(__dirname, '..', '..', 'data', 'XWines_Test_100_labels', '100062.jpeg');
const errors = [];
const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); errors.push(name); await page?.screenshot({ path: S + 'FAIL-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png' }).catch(() => {}); } };
let page;
// The search field lives in the search view, which opens from the dock.
const typeSearch = async (text) => {
  if (!(await page.locator('#q').isVisible())) await page.getByRole('button', { name: 'Search: have I tasted it?' }).click();
  await page.fill('#q', text);
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'allow' });
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  page.on('console', (m) => m.type() === 'error' && !/tile|wikipedia|nominatim|ERR_|Failed to load/i.test(m.text()) && console.log('console:', m.text()));
  let apiCalls = 0;
  await page.route('**/api/claude', async (r) => {
    apiCalls++;
    const body = JSON.parse(r.request().postData() || '{}');
    if (r.request().headers()['x-app-passcode'] !== 'test') return r.fulfill({ status: 401, json: { error: 'bad passcode' } });
    if (body.task === 'label') return r.fulfill({ json: { producer: 'Casa Valduga', wine_name: 'Origem Merlot', vintage: null, country: 'Brazil', region: 'Vale dos Vinhedos', wine_type: 'Red', grapes: ['Merlot'], visible_text: ['CASA VALDUGA', 'ORIGEM', 'MERLOT'], confidence: 'high' } });
    return r.fulfill({ json: { text: 'Test summary text.' } });
  });

  await step('home loads', async () => {
    await page.goto(BASE);
    await page.getByRole('heading', { name: 'My cellar' }).waitFor();
    await page.getByText('Your cellar is empty, for now.').waitFor();
    await page.screenshot({ path: S + '01-home.png' });
  });

  await step('typed search finds Origem Merlot', async () => {
    await typeSearch('origem merl');
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().waitFor({ timeout: 30000 });
    await page.screenshot({ path: S + '02-search.png' });
  });

  await step('result asks for vintage, shows new', async () => {
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
    await page.getByText('Which vintage is it?').waitFor();
    await page.getByRole('button', { name: '2019' }).first().click();
    await page.getByText('New to you').waitFor();
    await page.screenshot({ path: S + '03-result-new.png' });
  });

  await step('tasting requires rating, saves', async () => {
    await page.getByRole('link', { name: /Tasting it now/ }).click();
    await page.getByRole('button', { name: '4 stars' }).click();
    await page.getByRole('button', { name: /½/ }).first().click().catch(() => {});
    await page.locator('button.chip', { hasText: 'Cherry' }).first().click().catch(() => {});
    await page.screenshot({ path: S + '04-tasting.png', fullPage: true });
    await page.getByRole('button', { name: 'Save tasting' }).click();
    await page.waitForURL(/details/);
    await page.screenshot({ path: S + '05-winecard.png' });
    await page.screenshot({ path: S + '05b-winecard-full.png', fullPage: true });
  });

  await step('same vintage → tasted this vintage', async () => {
    await page.goto(BASE + '#/');
    await typeSearch('casa valduga origem merlot');
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
    await page.getByRole('button', { name: '2019' }).first().click();
    await page.getByText("You've tasted this vintage").waitFor();
    await page.screenshot({ path: S + '06-result-tasted.png' });
  });

  await step('other vintage → tasted another vintage', async () => {
    await page.getByRole('button', { name: 'Change vintage' }).click();
    await page.getByRole('button', { name: '2018' }).first().click();
    await page.getByText(/another vintage/i).first().waitFor();
    await page.screenshot({ path: S + '07-result-other.png' });
  });

  await step('scan without Claude reads the words on the phone', async () => {
    await page.goto(BASE + '#/');
    await page.setInputFiles('input[type=file]', LABEL);
    await page.getByText('Words read on this phone').waitFor({ timeout: 60000 });
    await page.getByText(/Read without Claude \(To read labels, sign in under Settings/).waitFor();
    await page.getByText('Origem Merlot').first().waitFor();
    await page.screenshot({ path: S + '08-scan-nopass.png' });
  });

  await step('settings saves passcode', async () => {
    await page.goto(BASE + '#/settings');
    await page.getByText('Using your own Vercel server instead').click();
    await page.getByLabel('Passcode (APP_PASSCODE)').fill('test');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Saved' }).waitFor();
    await page.screenshot({ path: S + '09-settings.png' });
  });

  await step('scan reads label, matches, asks vintage', async () => {
    await page.goto(BASE + '#/');
    await page.setInputFiles('input[type=file]', LABEL);
    await page.getByText('Origem Merlot').first().waitFor({ timeout: 30000 });
    await page.getByText(/not on this label/).waitFor();
    await page.screenshot({ path: S + '10-scan.png', fullPage: true });
    await page.getByRole('button', { name: '2019' }).first().click();
    await page.getByRole('button', { name: 'Yes, this one' }).click();
    await page.getByText("You've tasted this vintage").waitFor();
  });

  await step('want to try + private wine', async () => {
    await page.goto(BASE + '#/');
    await typeSearch('Domaine Imaginaire Cuvee Zzyzx');
    await page.getByText(/private wine/).click();
    await page.getByLabel('Producer *').fill('Domaine Imaginaire');
    await page.getByRole('button', { name: 'Red' }).click();
    await page.getByLabel('Country').fill('France');
    await page.getByRole('button', { name: /No vintage/ }).click();
    await page.screenshot({ path: S + '11-private.png', fullPage: true });
    await page.getByRole('button', { name: 'Save wine' }).click();
    await page.getByText('Private wine (added by you)').waitFor();
    await page.getByRole('button', { name: /Want to try/ }).click();
    await page.screenshot({ path: S + '12-private-result.png' });
  });

  await step('private wine found by typing', async () => {
    await page.goto(BASE + '#/');
    await typeSearch('imaginaire zzyzx');
    await page.locator('.list-row', { hasText: 'Zzyzx' }).first().waitFor();
  });

  await step('edit a private wine', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Domaine Imaginaire Cuvee Zzyzx').first().click();
    await page.getByRole('link', { name: 'Edit details' }).click();
    await page.getByRole('heading', { name: 'Edit wine' }).waitFor();
    await page.getByLabel('Region').fill('Loire');
    await page.getByLabel('Grapes (comma separated)').fill('Chenin Blanc');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Edit details').waitFor();
    await page.getByText('Chenin Blanc').first().waitFor();
    await page.screenshot({ path: S + '12b-private-edited.png' });
  });

  await step('collection', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByRole('heading', { name: 'Tasting notes' }).waitFor();
    await page.getByText('Origem Merlot').first().waitFor();
    await page.screenshot({ path: S + '13-collection.png' });
  });

  await step('label wall on home', async () => {
    await page.goto(BASE + '#/');
    const cancel = page.getByRole('button', { name: 'Cancel' });
    if (await cancel.isVisible()) await cancel.click();
    await page.getByRole('heading', { name: 'My cellar' }).waitFor();
    await page.getByRole('link', { name: /Casa Valduga Origem Merlot 2019, rated/ }).waitFor();
    await page.getByRole('button', { name: 'Want to try' }).click();
    await page.getByRole('link', { name: /want to try/ }).first().waitFor();
    await page.screenshot({ path: S + '13b-wall.png' });
  });

  await step('find by criteria', async () => {
    await page.goto(BASE + '#/find');
    await page.getByRole('button', { name: 'Red', exact: true }).click();
    await page.getByText(/Add another criterion/).waitFor({ timeout: 30000 });
    await page.getByLabel('Country').selectOption('Brazil');
    await page.getByLabel('Grape').fill('Merlot');
    await page.waitForTimeout(800);
    await page.screenshot({ path: S + '14-find.png', fullPage: true });
  });

  await step('map', async () => {
    await page.goto(BASE + '#/map');
    await page.getByText('Wine passport').waitFor();
    await page.locator('path.leaflet-interactive').first().waitFor({ timeout: 15000 });
    // Pins can still be moving while region positions arrive: tap again until the card opens.
    for (let i = 0; i < 6 && !(await page.getByRole('link', { name: 'Show these wines' }).isVisible()); i++) {
      await page.waitForTimeout(800);
      await page.locator('path.leaflet-interactive').first().click({ force: true });
    }
    await page.getByRole('link', { name: 'Show these wines' }).waitFor({ timeout: 5000 });
    await page.waitForTimeout(2500);
    await page.screenshot({ path: S + '15-map.png' });
    await page.getByRole('link', { name: 'Show these wines' }).click();
    await page.getByRole('heading', { name: 'Tasting notes' }).waitFor();
  });

  await step('move wines by copy and paste', async () => {
    // Copy with the clipboard blocked (as in a preview): the export is shown to copy by hand.
    await page.goto(BASE + '#/settings');
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
    await page.getByRole('button', { name: 'Copy everything' }).click();
    const text = await page.getByLabel('Your export').inputValue();
    if (!text.includes('wine-memory-export')) throw new Error('no export shown');
    // A fresh copy of the app (another site): paste it in by hand.
    const other = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await other.newPage();
    await p2.goto(BASE + '#/settings');
    await p2.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('blocked')); });
    await p2.getByRole('button', { name: 'Paste a backup' }).click();
    await p2.getByLabel('Paste your export here').fill(text);
    await p2.getByRole('button', { name: 'Import', exact: true }).click();
    const m = await p2.getByRole('status').textContent({ timeout: 10000 });
    if (!/Imported [1-9]/.test(m)) throw new Error(m);
    console.log('     ' + m);
    await p2.goto(BASE + '#/collection');
    await p2.getByText('Origem Merlot').first().waitFor();
    await other.close();
  });

  await step('export', async () => {
    await page.goto(BASE + '#/settings');
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save as a file' }).click()]);
    const p = await dl.path();
    const j = JSON.parse(require('fs').readFileSync(p, 'utf8'));
    console.log('     export:', j.wines.length, 'wines', j.tastings.length, 'tastings', j.photos.length, 'photos');
  });

  await step('remove a wine from the cellar', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Domaine Imaginaire Cuvee Zzyzx').first().click();
    await page.getByRole('button', { name: 'Remove from my cellar' }).click();
    await page.locator('.sheet').getByRole('button', { name: 'Remove from my cellar' }).click();
    await page.getByRole('heading', { name: 'My cellar' }).waitFor();
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().waitFor();
    if (await page.getByText('Domaine Imaginaire Cuvee Zzyzx').count()) throw new Error('still listed');
  });

  await step('move a tasting to the right wine', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.locator('a[href*="/taste?"][href*="id="]').first().click();
    await page.getByRole('button', { name: 'Wrong wine? Move this tasting' }).click();
    await page.getByLabel('Search for the right wine').fill('casa valduga terroir merlot');
    await page.getByRole('button', { name: /Terroir Merlot/ }).first().click();
    await page.getByRole('button', { name: /^Move to / }).click();
    await page.waitForURL(/details/);
    await page.getByText('Your tastings').waitFor();
    await page.getByRole('heading', { name: /Terroir Merlot/ }).waitFor();
    await page.screenshot({ path: S + '16-moved.png' });
  });

  await step('offline: app and search still work', async () => {
    await page.goto(BASE);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForTimeout(1500);
    await ctx.setOffline(true);
    await page.reload();
    await typeSearch('sandeman fine ruby');
    await page.locator('.list-row', { hasText: 'Ruby' }).first().waitFor({ timeout: 30000 });
    await ctx.setOffline(false);
  });

  console.log('api calls', apiCalls, '| failures:', errors.length ? errors.join(', ') : 'none');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
