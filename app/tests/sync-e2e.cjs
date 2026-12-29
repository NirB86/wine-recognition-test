// Two "phones" (separate browser profiles) syncing through a local Supabase:
//   npx supabase start  (then load supabase/schema.sql), npm run build && npx vite preview --port 4173 &
//   SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_ANON_KEY=... node tests/sync-e2e.cjs
const { chromium } = require('playwright');
const path = require('path');
const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const URL_ = process.env.SUPABASE_URL, KEY = process.env.SUPABASE_ANON_KEY;
const LABEL = path.join(__dirname, '..', '..', 'data', 'XWines_Test_100_labels', '100191.jpeg');
const email = process.env.TEST_EMAIL || `test-${Date.now()}@example.com`, password = process.env.TEST_PASSWORD || 'test-password-1';
const errors = [];
const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); errors.push(name); } };

async function phone(b, name) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, ...(process.env.E2E_PROXY ? { proxy: { server: process.env.E2E_PROXY, bypass: 'localhost,127.0.0.1' }, ignoreHTTPSErrors: true } : {}) });
  await ctx.addInitScript(() => { localStorage.setItem('guideSeen', '1'); if (!localStorage.getItem('tastingsView')) localStorage.setItem('tastingsView', 'list'); });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log(name, 'pageerror:', e.message));
  await page.goto(BASE);
  return page;
}
// Settings is a list of folded sections: open them all.
const openSettings = (p) => p.evaluate(() => document.querySelectorAll('details.set-sec').forEach((d) => { d.open = true; }));
async function connect(page, create) {
  await page.goto(BASE + '#/settings'); await page.locator('details.set-sec').first().waitFor(); await openSettings(page);
  if (URL_ && KEY) { // projects built in (syncConfig.ts) skip this form
    await page.getByLabel('Project URL').fill(URL_);
    await page.getByLabel('Anon key').fill(KEY);
    await page.getByRole('button', { name: 'Connect' }).click();
  }
  await page.getByRole('tab', { name: create ? 'New here' : 'I have an account' }).click();
  if (create) await page.getByLabel('Your name, as friends see it').fill('Test');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: create ? 'Create my account' : 'Sign in', exact: true }).click();
  await page.getByText(/Signed in as/).waitFor();
  await page.getByText(/Synced /).waitFor();
}
async function sync(page) {
  await page.goto(BASE + '#/settings'); await page.locator('details.set-sec').first().waitFor(); await openSettings(page);
  await page.getByRole('button', { name: 'Sync now' }).click();
  await page.getByText(/Synced /).waitFor();
  await page.waitForTimeout(300);
}
const count = (page, table) => page.evaluate((t) => new Promise((res) => {
  const r = indexedDB.open('wine-memory');
  r.onsuccess = () => { const q = r.result.transaction(t).objectStore(t).count(); q.onsuccess = () => res(q.result); };
}), table);

(async () => {
  console.log('sync test as', email);
  const b = await chromium.launch();
  const A = await phone(b, 'A'), B = await phone(b, 'B');

  await step('A: tasting before having an account', async () => {
    await A.fill('#q', 'origem merlot');
    await A.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
    await A.getByRole('button', { name: '2019' }).first().click();
    await A.getByRole('link', { name: /Tasting it now/ }).click();
    await A.getByRole('button', { name: '4 stars' }).click();
    await A.getByLabel(/Place/i).first().fill('Tel Aviv').catch(() => {});
    await A.getByRole('button', { name: 'Save tasting' }).click();
    await A.waitForURL(/details/);
  });

  // TEST_EMAIL of an existing, confirmed account: sign in instead of creating one
  await step('A: account, existing wines go up', async () => connect(A, !process.env.TEST_EMAIL));

  await step('A: private wine with a label photo', async () => {
    await A.goto(BASE + '#/add?name=Cuvee%20Sync%20Test');
    await A.getByLabel('Producer *').fill('Domaine Test');
    await A.setInputFiles('input[type=file]', LABEL);
    await A.locator('img[alt="Label"]').waitFor();
    await A.getByRole('button', { name: /no vintage/i }).click();
    await A.getByRole('button', { name: 'Save wine' }).click();
    await A.getByText('Private wine (added by you)').waitFor();
    await A.getByRole('button', { name: /Want to try/ }).click();
    await A.waitForTimeout(500);
    await sync(A);
  });

  await step('B: sign in, gets everything', async () => {
    await connect(B, false);
    await B.goto(BASE + '#/collection');
    await B.getByText('Origem Merlot').first().waitFor();
    await B.getByText('Cuvee Sync Test').first().waitFor();
    const [t, p] = [await count(B, 'tastings'), await count(B, 'photos')];
    if (t !== 1 || p !== 1) throw new Error(`tastings ${t}, photos ${p}`);
  });

  await step('B: private wine is searchable and shows its photo', async () => {
    await B.goto(BASE + '#/wines?search=1');
    await B.fill('#q', 'cuvee sync test');
    await B.locator('.list-row', { hasText: 'Cuvee Sync Test' }).first().click();
    await B.getByText('Private wine (added by you)').waitFor();
    const key = decodeURIComponent(B.url().split('#/wine/')[1].split('?')[0]);
    await B.goto(BASE + `#/wine/${encodeURIComponent(key)}/details`);
    await B.locator('img').first().waitFor();
  });

  await step('edit on B (later) wins over edit on A (earlier)', async () => {
    const edit = async (page, stars) => {
      await page.goto(BASE + '#/collection');
      await page.getByText('Origem Merlot').first().click();
      await page.locator('a[href*="/taste?"][href*="id="]').first().click();
      await page.getByRole('button', { name: `${stars} star${stars > 1 ? 's' : ''}` }).click();
      await page.getByRole('button', { name: 'Save tasting' }).click();
      await page.waitForURL(/details/);
    };
    await edit(A, 2);
    await A.waitForTimeout(50);
    await edit(B, 5);
    await sync(B); await sync(A); await sync(B);
    for (const [n, p] of [['A', A], ['B', B]]) {
      await p.goto(BASE + '#/collection');
      await p.getByText('★ 5.0').first().waitFor({ timeout: 5000 }).catch(() => { throw new Error(`${n} doesn't show ★ 5.0`); });
    }
  });

  await step('delete on A reaches B', async () => {
    await A.goto(BASE + '#/collection');
    await A.getByText('Origem Merlot').first().click();
    await A.locator('a[href*="/taste?"][href*="id="]').first().click();
    A.once('dialog', (d) => d.accept());
    await A.getByRole('button', { name: 'Delete tasting' }).click();
    await A.waitForURL(/details/);
    await sync(A); await sync(B);
    const t = await count(B, 'tastings');
    if (t !== 0) throw new Error(`B still has ${t} tastings`);
  });

  await step('currency chosen on A reaches B', async () => {
    await A.goto(BASE + '#/settings');
    await A.getByRole('button', { name: 'ILS', exact: true }).click();
    await A.waitForTimeout(1500); // the choice syncs on its own soon after
    await sync(A); await sync(B);
    await B.goto(BASE + '#/settings'); await B.locator('details.set-sec').first().waitFor(); await openSettings(B);
    await B.getByRole('button', { name: 'ILS', exact: true, pressed: true }).waitFor({ timeout: 5000 })
      .catch(() => { throw new Error("B doesn't show ₪"); });
  });

  await step('sign out keeps local data', async () => {
    await B.goto(BASE + '#/settings'); await B.locator('details.set-sec').first().waitFor(); await openSettings(B);
    await B.getByRole('button', { name: 'Sign out' }).click();
    await B.getByRole('tab', { name: 'I have an account' }).waitFor();
    if ((await count(B, 'wines')) < 2) throw new Error('wines gone');
  });

  console.log('failures:', errors.length ? errors.join(', ') : 'none');
  await b.close();
  process.exit(errors.length ? 1 : 0);
})();
