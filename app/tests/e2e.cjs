// End-to-end walk through the built app in a phone-sized browser (Playwright).
// /api/claude is stubbed with a fixed label reading, so no API key is needed.
//   npm run build && npx vite preview --port 4173 &   then   node tests/e2e.cjs [screenshot-dir]
const { chromium } = require('playwright');
const path = require('path');
const S = (process.argv[2] || path.join(__dirname, '..', 'e2e-shots')) + '/';
require('fs').mkdirSync(S, { recursive: true });
const BASE = process.env.BASE_URL || 'http://localhost:4173/';
const LABEL = path.join(__dirname, '..', '..', 'data', 'XWines_Test_100_labels', '100062.jpeg');
const LABEL2 = path.join(__dirname, '..', '..', 'data', 'XWines_Test_100_labels', '100191.jpeg');
const errors = [];
const step = async (name, fn) => { try { await fn(); console.log('ok  ', name); } catch (e) { console.log('FAIL', name, e.message.split('\n')[0]); errors.push(name); await page?.screenshot({ path: S + 'FAIL-' + name.replace(/[^a-z0-9]+/gi, '-') + '.png' }).catch(() => {}); } };
let page;
// The search field lives in the search view, which opens from the dock.
// Settings is a list of folded sections: open them all, as someone looking for a setting would.
const openSettings = async (p) => {
  await p.locator('details.set-sec').first().waitFor();
  await p.evaluate(() => document.querySelectorAll('details.set-sec').forEach((d) => { d.open = true; }));
  await p.waitForTimeout(300);
};
const typeSearch = async (text) => {
  if (!(await page.locator('#q').isVisible())) {
    // a new user (no wines) has the big "Type a name" button instead of the bottom bar
    // Whichever of the two is on screen: picking the first in the page could pick a hidden one and wait forever.
    const open = page.getByRole('button', { name: 'Search: have I tasted it?' }).or(page.getByRole('button', { name: 'Type a name' }));
    // The screen may still be drawing after a tab change: wait for whichever button appears.
    await open.locator('visible=true').first().waitFor({ state: 'visible', timeout: 15000 });
    await page.waitForTimeout(200);
    await open.locator('visible=true').first().click();
  }
  await page.fill('#q', text);
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, serviceWorkers: 'allow' });
  // Most steps use the Tastings list; the sky (its default) has its own step.
  await ctx.addInitScript(() => { if (!localStorage.getItem('tastingsView')) localStorage.setItem('tastingsView', 'list'); });
  page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('pageerror:', e.message));
  page.on('console', (m) => m.type() === 'error' && !/tile|wikipedia|nominatim|ERR_|Failed to load/i.test(m.text()) && console.log('console:', m.text()));
  let apiCalls = 0;
  let fakeLabel = null; // set: the AI reader's answer for the next labels
  await page.route('**/api/claude', async (r) => {
    apiCalls++;
    const body = JSON.parse(r.request().postData() || '{}');
    if (r.request().headers()['x-app-passcode'] !== 'test') return r.fulfill({ status: 401, json: { error: 'bad passcode' } });
    if (body.task === 'label' && fakeLabel) return r.fulfill({ json: fakeLabel });
    if (body.task === 'label') return r.fulfill({ json: { producer: 'Casa Valduga', wine_name: 'Origem Merlot', vintage: null, country: 'Brazil', region: 'Vale dos Vinhedos', wine_type: 'Red', grapes: ['Merlot'], visible_text: ['CASA VALDUGA', 'ORIGEM', 'MERLOT'], confidence: 'high' } });
    return r.fulfill({ json: { text: 'Test summary text.' } });
  });

  await step('welcome guide on first open', async () => {
    await page.goto(BASE);
    const guide = page.getByRole('dialog', { name: 'Welcome to Corkino' });
    await guide.getByText('Your pocket sommelier').waitFor();
    await page.screenshot({ path: S + '00-welcome-1.png' });
    await guide.getByRole('button', { name: 'Start' }).click();
    await guide.waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('heading', { name: /^(Which wine tonight\?|Wine for breakfast\?|A little early, no\?|A glass with lunch\?|Which wine for later\?|One more glass\?)$/ }).waitFor();
    await page.waitForTimeout(800);
    if (await guide.count()) throw new Error('guide shown again');
  });

  await step('home: the sommelier, the three bottle rows, three tabs', async () => {
    await page.goto(BASE);
    await page.getByRole('heading', { name: /^(Which wine tonight\?|Wine for breakfast\?|A little early, no\?|A glass with lunch\?|Which wine for later\?|One more glass\?)$/ }).waitFor();
    await page.getByRole('link', { name: /In a shop/ }).waitFor();
    await page.getByRole('link', { name: /Restaurant/ }).waitFor();
    await page.getByRole('link', { name: /Know the name\?/ }).waitFor(); await page.getByText(/Step 1 of \d/).waitFor();
    // three tabs: Sommelier (Home), My wines, Me
    for (const t of ['Sommelier', 'My wines', 'Me']) await page.locator('.nav').getByRole('link', { name: t, exact: true }).waitFor();
    await page.locator('#splash').waitFor({ state: 'hidden' });
    await page.screenshot({ path: S + '00b-home-new.png' });
  });

  await step('home loads: a practice glass that teaches swirl and pour', async () => {
    await page.goto(BASE + '#/glass');
    await page.getByRole('heading', { name: 'A practice glass' }).waitFor();
    await page.getByText('A playful way to taste and rate a wine').waitFor(); // the three steps sit at the top
    await page.getByRole('button', { name: 'Scan a bottle' }).waitFor();
    await page.locator('#splash').waitFor({ state: 'hidden' }); // the Corkino start screen has gone
    await page.screenshot({ path: S + '01-home.png' });
    // swirl: circles on the glass show smells to look for, and the tip moves on to step 2
    const g = await page.locator('svg.wine-glass').boundingBox();
    const cx = g.x + g.width / 2, cy = g.y + g.height * 0.38;
    await page.mouse.move(cx + 40, cy); await page.mouse.down();
    for (let a = 0; a < Math.PI * 7; a += 0.3) await page.mouse.move(cx + 40 * Math.cos(a), cy + 30 * Math.sin(a));
    await page.mouse.up();
    await page.getByText('Smells often found in this wine. Can you find them?').waitFor();
    // pour to rate: full glass = loved it; practice saves nothing and leads to step 3, scanning
    await page.getByRole('button', { name: '2. Pour to rate' }).click();
    await page.mouse.move(cx, g.y + g.height * 0.6); await page.mouse.down(); await page.mouse.move(cx, g.y + g.height * 0.1, { steps: 8 }); await page.mouse.up();
    await page.getByText('Loved it', { exact: true }).waitFor();
    await page.getByText("That's how you rate a wine. Now try it with a bottle of your own.").waitFor();
    await page.screenshot({ path: S + '01a-home-practice.png' });
    // the old home is now "My wines"
    await page.goto(BASE + '#/wines');
    await page.getByRole('heading', { name: 'My wines' }).waitFor();
    await page.getByText("Find a wine to see if you've had it").waitFor();
  });

  await step('Me tab, feedback, install help', async () => {
    let sent = null;
    await page.route('**/rest/v1/feedback*', (r) => { sent = r.request().postDataJSON(); r.fulfill({ status: 201, body: '' }); });
    await page.locator('.nav').getByRole('link', { name: 'Me', exact: true }).click();
    await page.getByRole('heading', { name: 'Me' }).waitFor();
    for (const t of ['Map', 'Taste profile', 'Friends and sharing', 'Settings']) await page.getByRole('link', { name: new RegExp(t) }).waitFor();
    await page.screenshot({ path: S + '01b-more.png' });
    await page.getByRole('button', { name: /Put Corkino on your home screen/ }).click();
    await page.getByRole('dialog', { name: 'Put Corkino on your home screen' }).getByText(/Install app|Add to home screen/).first().waitFor();
    await page.getByRole('button', { name: 'Not now' }).click();
    await page.locator('.feedback-tab').click();
    const fb = page.getByRole('dialog', { name: 'Feedback' });
    await fb.getByLabel('Your feedback').fill('test: what does Set vintage do?');
    await page.screenshot({ path: S + '01c-feedback.png' });
    await fb.getByRole('button', { name: 'Send' }).click();
    await fb.getByText(/Thank you!/).waitFor();
    if (sent && JSON.stringify(sent).indexOf('/more') < 0) throw new Error('feedback without its screen: ' + JSON.stringify(sent));
    await fb.getByRole('button', { name: 'Close' }).click();
    await page.getByRole('link', { name: 'My wines' }).click();
  });

  await step('typed search finds Origem Merlot', async () => {
    await typeSearch('origem merl');
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().waitFor({ timeout: 30000 });
    await page.screenshot({ path: S + '02-search.png' });
  });

  await step('result asks for vintage, shows new', async () => {
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
    await page.waitForURL(/#\/wine\//);
    // no vintage question first: the answer and the actions are there at once
    await page.getByRole('group', { name: 'You and this wine' }).getByText('New to you', { exact: true }).waitFor();
    await page.getByRole('link', { name: 'Taste & rate' }).waitFor();
    await page.screenshot({ path: S + '03a-result-no-vintage.png' });
    await page.getByRole('button', { name: 'Set vintage' }).click();
    await page.getByRole('button', { name: '2019' }).first().click();
    // with a vintage picked the card says "Not tasted yet" (the same answer)
    await page.getByRole('group', { name: 'You and this wine' }).getByText(/^(New to you|Not tasted yet)$/).waitFor();
    await page.screenshot({ path: S + '03-result-new.png' });
  });

  await step('tasting requires rating, saves', async () => {
    await page.getByRole('link', { name: 'Taste & rate' }).click();
    await page.getByRole('button', { name: 'Save tasting' }).click();
    await page.getByText(/Answer the first question/).waitFor();
    // what this wine usually tastes like: a hint, with the usual answer marked but not picked
    await page.locator('.expect-card').getByText(/^Usually /).waitFor();
    if (await page.locator('.qopt.typical').count() < 1) throw new Error('no typical answer marked');
    if (await page.locator('.qopt.typical.on').count()) throw new Error('typical answer picked for the taster');
    await page.getByRole('button', { name: 'Liked it' }).click();
    await page.getByRole('button', { name: 'Smooth and soft' }).click();
    if (await page.getByRole('button', { name: 'Perfect match' }).count()) throw new Error('match question before a meal');
    await page.getByRole('button', { name: 'Red meat or barbecue', exact: true }).click();
    await page.getByRole('button', { name: 'Perfect match' }).click();
    await page.getByRole('button', { name: 'A bit warm' }).click();
    if (await page.getByText('Nose: aromas').count()) throw new Error('expert part should start folded');
    await page.screenshot({ path: S + '04-tasting.png', fullPage: true });
    await page.getByRole('button', { name: 'Save tasting' }).click();
    // back home, with a "Tasting saved" banner linking to the serving tip and suggestions
    await page.waitForURL(/#\/\?done=tasting/);
    await page.getByText('Tasting saved', { exact: true }).waitFor();
    await page.screenshot({ path: S + '04a-home-saved.png' });
    await page.getByRole('link', { name: /Serving tip and wines like it/ }).click();
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.getByText('Tasting saved.').waitFor();
    await page.getByText(/shows best at/).waitFor();
    await page.getByRole('heading', { name: 'You may also like' }).waitFor();
    await page.locator('#like .tile').first().waitFor();
    await page.screenshot({ path: S + '04b-saved.png', fullPage: true });
    await page.goBack();
    await page.waitForURL(/#\/(\?done=tasting.*)?$/);
    await page.goForward();
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.screenshot({ path: S + '05-winecard.png' });
    await page.screenshot({ path: S + '05b-winecard-full.png', fullPage: true });
  });

  await step('glass home: your wine on the shelf, pour to rate opens the tasting', async () => {
    await page.goto(BASE + '#/glass');
    await page.getByRole('heading', { name: 'A practice glass' }).waitFor(); // opens as practice, never a bottle of yours by itself
    await page.getByRole('button', { name: /Pour Casa Valduga Origem Merlot/ }).click();
    await page.getByRole('heading', { name: 'Origem Merlot' }).waitFor();
    await page.locator('.glass-kind').getByText('A Bordeaux glass').waitFor();
    await page.locator('.glass-kind').getByText('A wide bowl lets a red breathe.').waitFor();
    await page.getByRole('button', { name: '2. Pour to rate' }).click();
    const glass = page.getByRole('slider');
    await glass.focus();
    await page.keyboard.press('ArrowDown'); // liked it (4) → it was OK
    await page.getByRole('button', { name: 'Save: It was OK' }).click();
    await page.waitForURL(/#\/wine\/[^/]+\/taste\?r=3/);
    if (await page.getByRole('button', { name: 'It was OK', exact: true }).getAttribute('aria-pressed') !== 'true') throw new Error('rating not carried to the form');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await page.getByRole('heading', { name: 'Origem Merlot' }).waitFor();
  });

  await step('taste wheel: spin to a taste, your wine with it, a grape to try', async () => {
    await page.goto(BASE + '#/glass');
    await page.getByRole('link', { name: 'What do you feel like?' }).click();
    await page.getByRole('heading', { name: 'What do you feel like?' }).waitFor();
    // fling it: it stops on a family by itself
    const w = await page.locator('svg.aroma-wheel').boundingBox();
    const cx = w.x + w.width / 2, cy = w.y + w.height / 2, r = w.width * 0.4;
    await page.mouse.move(cx - r, cy); await page.mouse.down();
    for (let a = Math.PI; a > Math.PI / 2; a -= 0.15) await page.mouse.move(cx + r * Math.cos(a), cy - r * Math.sin(a));
    await page.mouse.up();
    await page.waitForTimeout(2500);
    // turn to Dark fruit with the arrows: the Merlot tasted earlier has it
    for (let k = 0; k < 8 && (await page.locator('.wheel-family').textContent()) !== 'Dark fruit'; k++) {
      await page.getByRole('button', { name: 'Next taste' }).click();
      await page.waitForTimeout(400);
    }
    await page.locator('.wheel-wine', { hasText: 'Origem Merlot' }).getByText('Merlot often has').waitFor();
    await page.screenshot({ path: S + '05c-wheel.png' });
    await page.locator('.wheel-try').click();
    await page.waitForURL(/#\/find\?grape=/);
    await page.locator('.tile-title').first().waitFor();
  });

  await step('same vintage → tasted this vintage', async () => {
    // home: the tasting is under Your last wines, with its stars
    await page.goto(BASE + '#/');
    await page.locator('.start-row', { hasText: 'Origem Merlot' }).getByText('★ 4').waitFor();
    await page.screenshot({ path: S + '05d-home-tasted.png' });
    // My wines: no bottles, so it opens on Tasted; the latest wine has a NEW tag
    await page.goto(BASE + '#/wines');
    await page.getByRole('tab', { name: 'Tasted · 1', selected: true }).waitFor();
    await page.locator('.wine-row', { hasText: 'Origem Merlot' }).locator('.new-tag').waitFor();
    await typeSearch('casa valduga origem merlot');
    await page.locator('.list-row', { hasText: 'Origem Merlot' }).first().click();
    await page.waitForURL(/#\/wine\//);
    const status = page.getByRole('group', { name: 'You and this wine' });
    await status.getByText('★ 4').waitFor();
    await page.getByRole('group', { name: 'Vintage' }).getByRole('button', { name: /^2019/ }).click();
    await status.getByText('1 tasting').waitFor();
    await page.screenshot({ path: S + '06-result-tasted.png' });
  });

  await step('other vintage → tasted another vintage', async () => {
    await page.getByRole('button', { name: '+ Vintage' }).click();
    await page.getByRole('dialog').getByRole('button', { name: '2018' }).first().click();
    await page.getByRole('group', { name: 'You and this wine' }).getByText('Not tasted yet').waitFor();
    await page.getByRole('group', { name: 'You and this wine' }).getByText(/★ 4 for other vintages/).waitFor();
    await page.screenshot({ path: S + '07-result-other.png' });
  });

  await step('scan reads the words on the phone first (no AI needed when sure)', async () => {
    await page.goto(BASE + '#/wines');
    const before = apiCalls;
    await page.setInputFiles('input[type=file]', LABEL);
    await page.getByText('Origem Merlot').first().waitFor({ timeout: 60000 });
    if (await page.getByText('Words read on this device').count()) throw new Error('raw words still shown');
    if (apiCalls !== before) throw new Error('the AI reader was asked for a label the phone was sure of');
    await page.screenshot({ path: S + '08-scan-nopass.png' });
  });

  await step('settings saves passcode', async () => {
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.getByText('For testing').click();
    await page.getByLabel('Passcode (APP_PASSCODE)').fill('test');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Saved' }).waitFor();
    await page.screenshot({ path: S + '09-settings.png' });
  });

  await step('the phone can\'t read it: the AI reader is asked, and a wine not in the list is filled in to add', async () => {
    fakeLabel = { is_wine: true, producer: 'Kerem Testim', wine_name: 'Nowhere Blend', vintage: 2021, country: 'Israel', region: 'Galilee',
      wine_type: 'Red', grapes: ['Syrah'], visible_text: ['KEREM TESTIM', 'NOWHERE BLEND'], confidence: 'high' };
    await page.goto(BASE + '#/wines');
    const before = apiCalls;
    await page.setInputFiles('input[type=file]', path.join(__dirname, 'fixtures', 'plain.jpg'));
    await page.getByText("This wine isn't in our list yet").waitFor({ timeout: 60000 });
    await page.getByText('Kerem Testim Nowhere Blend 2021').waitFor();
    if (apiCalls !== before + 1) throw new Error('expected one AI read, got ' + (apiCalls - before));
    await page.screenshot({ path: S + '09b-scan-ai-new-wine.png' });
    await page.getByRole('link', { name: 'Add this wine' }).first().click();
    await page.getByLabel('Wine name *').waitFor();
    if ((await page.getByLabel('Wine name *').inputValue()) !== 'Nowhere Blend') throw new Error('name not filled in');
    if ((await page.getByLabel('Producer', { exact: true }).inputValue()) !== 'Kerem Testim') throw new Error('producer not filled in');
    fakeLabel = null;
  });

  await step('scan reads label, matches, asks vintage', async () => {
    fakeLabel = null;
    await page.goto(BASE + '#/wines');
    await page.setInputFiles('input[type=file]', LABEL);
    await page.getByText('Origem Merlot').first().waitFor({ timeout: 30000 });
    // A certain match opens by itself after a moment; stay on the list to pick the vintage.
    const stay = page.getByRole('button', { name: 'Not this one: show other matches' });
    if (await stay.isVisible().catch(() => false)) { console.log('     certain match: auto-open offered'); await stay.click(); }
    await page.getByText('Vintage (optional)').waitFor();
    await page.screenshot({ path: S + '10-scan.png', fullPage: true });
    await page.getByRole('button', { name: '2019' }).first().click();
    await page.getByRole('button', { name: 'Yes, this one' }).click();
    await page.getByRole('group', { name: 'You and this wine' }).getByText('1 tasting').waitFor();
  });

  await step('a scan corrected by search is remembered', async () => {
    await page.goto(BASE + '#/wines');
    await page.waitForTimeout(1000); // the wine page goes first: its own file input would take the photo
    // Another label, not seen before: say the suggestions are wrong.
    await page.setInputFiles('input[type=file]', LABEL2);
    const stay = page.getByRole('button', { name: 'Not this one: show other matches' });
    await page.getByRole('link', { name: /Not listed\? Search for it/ }).or(stay).first().waitFor({ timeout: 30000 });
    if (await stay.isVisible().catch(() => false)) await stay.click();
    // Say the label is another wine: search for it and confirm.
    await page.getByRole('link', { name: /Not listed\? Search for it/ }).click();
    await page.locator('#q').waitFor();
    await page.waitForTimeout(800); // the search screen fills in the last search as it opens
    await typeSearch('penfolds bin 389');
    await page.locator('.list-row', { hasText: 'Bin 389' }).first().waitFor({ timeout: 20000 });
    await page.locator('.list-row', { hasText: 'Bin 389' }).first().click();
    await page.waitForURL(/#\/wine\//);
    await page.getByRole('group', { name: 'The bottle you just scanned' }).getByRole('button', { name: 'Yes, remember this label' }).click();
    await page.getByText('Label learned.').waitFor();
    await page.screenshot({ path: S + '10a-learned.png' });
    // The same label again: the wine it was taught now comes up.
    await page.goto(BASE + '#/wines');
    await page.waitForTimeout(1000); // the wine page goes first: its own file input would take the photo
    await page.setInputFiles('input[type=file]', LABEL2);
    await page.getByText('Bin 389').first().waitFor({ timeout: 30000 });
  });

  await step('scan log in settings', async () => {
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.getByText('For testing').click();
    const box = page.getByRole('group', { name: 'Scan results' });
    await box.getByText('Scans').waitFor();
    const nums = await box.locator('b').allInnerTexts();
    console.log('     scan log:', nums.join(' / '));
    if (Number(nums[0]) < 2 || Number(nums[1]) < 1) throw new Error('scan log totals ' + nums);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save the scan log as a file' }).click()]);
    const csv = require('fs').readFileSync(await dl.path(), 'utf8');
    if (!/^at,source,reader,outcome/.test(csv) || !/picked,1,/.test(csv)) throw new Error('scan log file: ' + csv.slice(0, 200));
    await page.screenshot({ path: S + '10b-scan-log.png', fullPage: true });
  });

  await step('want to try + private wine', async () => {
    await page.goto(BASE + '#/wines');
    await typeSearch('Domaine Imaginaire Cuvee Zzyzx');
    await page.getByRole('link', { name: /^Add this wine$|Not listed\? Help us add it/ }).first().click();
    await page.getByRole('heading', { name: 'Help us get to know this wine' }).waitFor();
    await page.getByLabel('Producer', { exact: true }).fill('Domaine Imaginaire');
    await page.getByRole('button', { name: 'Red' }).click();
    await page.getByLabel('Country').fill('France');
    await page.getByRole('button', { name: /no vintage/i }).click();
    await page.screenshot({ path: S + '11-private.png', fullPage: true });
    // picking the colour offers that colour's grapes; what we can tell so far follows
    await page.getByRole('group', { name: 'Grapes' }).getByRole('button', { name: 'Merlot', exact: true }).click();
    await page.locator('.expect-card').getByText(/Serve at/).waitFor();
    // suggesting it for everyone is the taster's choice: unticked, then asked once after saving
    if (await page.getByRole('checkbox', { name: /Help Corkino grow/ }).isChecked()) throw new Error('suggestion ticked by default');
    await page.getByRole('button', { name: 'Save wine' }).click();
    await page.getByText('Wine saved', { exact: true }).waitFor(); // home, with the banner
    // only the wine's details go (feedback is stubbed in this test)
    const suggested = page.waitForRequest((r) => /\/rest\/v1\/feedback/.test(r.url()) && /New wine/.test(r.postData() || ''), { timeout: 15000 });
    await page.getByRole('button', { name: 'Send its details' }).click();
    const body = (await suggested).postData();
    if (!/Domaine Imaginaire/.test(body) || /notes|rating/.test(body)) throw new Error('suggestion: ' + body.slice(0, 300));
    await page.getByText(/^Thank you!/).waitFor();
    await page.getByRole('link', { name: /See the wine/ }).click();
    await page.goto(page.url().replace('/details', ''));
    await page.getByText(/Private wine/).first().waitFor();
    await page.getByRole('button', { name: /Want to try/ }).click();
    await page.screenshot({ path: S + '12-private-result.png' });
  });

  await step('private wine found by typing', async () => {
    await page.goto(BASE + '#/wines');
    await typeSearch('imaginaire zzyzx');
    await page.locator('.list-row', { hasText: 'Zzyzx' }).first().waitFor();
  });

  await step('edit a private wine', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Domaine Imaginaire Cuvee Zzyzx').first().click();
    await page.getByRole('link', { name: 'Edit details' }).click();
    await page.getByRole('heading', { name: 'Edit wine' }).waitFor();
    await page.getByLabel('Region').fill('Loire');
    await page.getByLabel('Another grape').fill('Chenin Blanc');
    await page.getByRole('button', { name: 'Add “Chenin Blanc”' }).click();
    await page.getByRole('button', { name: 'Save changes' }).click();
    await page.getByText('Edit details').waitFor();
    await page.locator('details.wfold summary', { hasText: 'About this wine' }).click(); // grapes are folded under About this wine
    await page.getByText('Chenin Blanc').first().waitFor();
    await page.screenshot({ path: S + '12b-private-edited.png' });
  });

  await step('collection', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByRole('heading', { name: 'Tasting notes' }).waitFor();
    await page.getByText('Origem Merlot').first().waitFor();
    await page.screenshot({ path: S + '13-collection.png' });
  });

  await step('tastings sky: a star per wine, tap for the moment, back to the list', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByRole('button', { name: 'Sky', exact: true }).click();
    await page.getByRole('heading', { name: 'Your sky' }).waitFor();
    await page.screenshot({ path: S + '13a-sky.png' });
    await page.getByRole('button', { name: /Casa Valduga Origem Merlot/ }).first().click();
    await page.locator('.sky-card').getByRole('link', { name: 'See this wine' }).waitFor();
    // the choice is remembered: the sky again on the next visit
    await page.reload();
    await page.getByRole('heading', { name: 'Your sky' }).waitFor();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.getByRole('heading', { name: 'Tasting notes' }).waitFor();
  });

  await step('label wall on home', async () => {
    await page.goto(BASE + '#/wines');
    const cancel = page.getByRole('button', { name: 'Cancel' });
    if (await cancel.isVisible()) await cancel.click();
    await page.getByRole('heading', { name: 'My wines' }).waitFor();
    await page.getByRole('tab', { name: /^Tasted/ }).click();
    await page.getByRole('button', { name: 'Labels', exact: true }).click();
    await page.getByRole('link', { name: /Casa Valduga Origem Merlot 2019, rated/ }).waitFor();
    await page.getByRole('tab', { name: /^Want/ }).click();
    await page.getByText('Wines to try: saved from scans and from friends.').waitFor();
    await page.getByRole('link', { name: /want to try/ }).first().waitFor();
    await page.screenshot({ path: S + '13b-wall.png' });
  });

  await step('home views: list and by country', async () => {
    await page.goto(BASE + '#/wines?tab=tasted');
    await page.getByRole('button', { name: /^All/ }).click();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.locator('.wine-row', { hasText: 'Origem Merlot' }).first().waitFor();
    await page.screenshot({ path: S + '13c-list.png', fullPage: true });
    await page.reload();
    await page.locator('.wine-row').first().waitFor(); // remembered
    await page.getByRole('button', { name: 'By country', exact: true }).click();
    await page.locator('.country-head', { hasText: 'Brazil' }).waitFor();
    await page.getByRole('button', { name: 'Labels', exact: true }).click();
    await page.locator('.label-card').first().waitFor();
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

  await step('extra features start off, and the switch turns them on', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.getByRole('button', { name: 'One bottle more' }).waitFor();
    if (await page.getByRole('button', { name: /Price, shop, when to drink/ }).count()) throw new Error('price button shown to a new user');
    if (await page.getByRole('button', { name: 'Merge with another wine' }).count()) throw new Error('merge shown to a new user');
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.getByLabel(/Extra features/).check();
  });

  await step('bottles in stock, drinking window, wall badge', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.getByRole('button', { name: 'One bottle more' }).click();
    await page.getByRole('button', { name: 'One bottle more' }).click();
    await page.getByText('2 bottles', { exact: true }).first().waitFor();
    await page.getByRole('button', { name: /Price, shop, when to drink/ }).click();
    await page.getByLabel('Price a bottle').fill('89');
    await page.getByLabel('Shop / where seen').fill('Wine Route');
    const usual = page.getByRole('button', { name: /Use the usual window: \d{4}–\d{4}/ });
    const [, uFrom, uTo] = (await usual.textContent()).match(/(\d{4})–(\d{4})/);
    await usual.click();
    if ((await page.getByLabel('Drink from').inputValue()) !== uFrom || (await page.getByLabel('Drink by').inputValue()) !== uTo) throw new Error('usual window not filled');
    console.log('     usual window', uFrom, uTo);
    await page.getByLabel('Drink from').fill('2020');
    await page.getByLabel('Drink by').fill('2099');
    await page.locator('.sheet').getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Ready to drink').waitFor();
    await page.getByText(/\$89 a bottle · from .?Wine Route/).waitFor();
    await page.screenshot({ path: S + '17-stock.png', fullPage: true });
    await page.goto(BASE + '#/wines');
    await page.getByRole('tab', { name: /^Cellar · 1/ }).click();
    await page.getByRole('link', { name: /2 bottles in stock/ }).waitFor();
    await page.getByText('2 bottles · worth about $178').waitFor();
    await page.getByRole('button', { name: 'List', exact: true }).click();
    await page.getByText('$89 · Wine Route').waitFor();
    await page.locator('.wine-row', { hasText: 'Origem Merlot' }).getByText('you gave it ★ 4').waitFor();
    await page.getByRole('button', { name: 'Labels', exact: true }).click();
    if (await page.getByLabel('Sort the wall').count()) throw new Error('sort shown for a single wine');
    // home: the wine under Your last wines, with its stars
    await page.goto(BASE + '#/');
    await page.locator('.start-row', { hasText: 'Origem Merlot' }).getByText('★ 4').waitFor();
    await page.screenshot({ path: S + '18-home-cellar.png' });
    await page.goto(BASE + '#/wines');
    // Drink by: this year makes it "drink soon" on the wine page, the wall and the filter.
    const thisYear = String(new Date().getFullYear());
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.getByRole('button', { name: /Price, shop, when to drink/ }).click();
    await page.getByLabel('Drink by').fill(thisYear);
    await page.locator('.sheet').getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByText('Last year of its window').waitFor();
    await page.goto(BASE + '#/wines');
    // The reminder on home: tapping it shows those bottles; "Later" hides it until something else is due.
    const card = page.getByRole('button', { name: /2 bottles to drink soon.*Origem Merlot · this year/ });
    await card.waitFor();
    await page.screenshot({ path: S + '18c-drink-reminder.png' });
    await card.click();
    await page.getByRole('button', { name: 'Drink soon', exact: true, pressed: true }).waitFor();
    await page.getByRole('button', { name: 'All', exact: false, pressed: false }).first().waitFor();
    await page.getByRole('button', { name: 'Later' }).click();
    await card.waitFor({ state: 'detached' });
    await page.reload();
    await page.getByRole('heading', { name: 'My wines' }).waitFor();
    if (await card.count()) throw new Error('reminder back after Later');
    await page.getByRole('button', { name: 'Drink soon', exact: true }).click();
    await page.getByRole('link', { name: new RegExp('Origem Merlot.*drink by ' + thisYear) }).waitFor();
    await page.locator('.drink-tag.soon').first().waitFor();
    await page.screenshot({ path: S + '18b-drink-soon.png' });
    await page.getByRole('button', { name: 'All' }).click();
  });

  await step('tasting: quick note, rating word, opened a bottle', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.getByRole('link', { name: 'Taste & rate' }).click();
    await page.getByRole('button', { name: 'Liked it' }).click();
    if (await page.getByText('Depth of colour').count()) throw new Error('detail should start folded');
    if (await page.getByText('Better avoid').count()) throw new Error('serving guide should start folded');
    await page.getByRole('button', { name: /How to serve/ }).click();
    await page.getByText('Better avoid').waitFor();
    await page.getByRole('button', { name: /How to serve/ }).click();
    await page.getByRole('button', { name: /Expert tasting/ }).click();
    await page.getByText('Depth of colour').waitFor();
    await page.getByText('Very good', { exact: true }).waitFor();
    await page.getByRole('button', { name: '+ ½ star' }).click();
    await page.getByRole('button', { name: 'Earthy and spicy' }).click();
    await page.getByLabel('Notes').fill('second bottle, still lovely');
    await page.screenshot({ path: S + '19-tasting-quick.png', fullPage: true });
    await page.getByRole('button', { name: 'Save tasting' }).click();
    // Bottles in the cellar: saving asks whether this was one of them.
    await page.getByRole('dialog', { name: 'Is it still in your cellar?' }).waitFor();
    await page.screenshot({ path: S + '19b-cellar-ask.png' });
    await page.getByRole('button', { name: /^Yes, I opened one: 1 left$/ }).click();
    await page.getByRole('link', { name: /Serving tip and wines like it/ }).click();
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.getByText('1 bottle', { exact: true }).first().waitFor();
    await page.getByText(/average of 2 tastings/).waitFor();
  });

  await step('share a tasting as a picture', async () => {
    await page.locator('a[href*="/taste?"][href*="id="]').first().click();
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share as a picture' }).click()]);
    const out = S + '20-share.png';
    await dl.saveAs(out);
    console.log('     share picture saved', require('fs').statSync(out).size, 'bytes');
  });

  await step('share a wine with a friend by link', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.evaluate(() => { window.__copied = ''; navigator.share = undefined; navigator.clipboard.writeText = (t) => { window.__copied = t; return Promise.resolve(); }; });
    await page.getByText('Share, find, remove').click(); // folded on the wine page
    await page.getByRole('button', { name: 'Share with a friend' }).click();
    const sheet = page.getByRole('dialog', { name: 'Share with a friend' });
    if (!(await sheet.getByRole('checkbox', { name: 'Include my stars and a note' }).isChecked())) throw new Error('stars should be included');
    await sheet.getByLabel('Note for your friend').fill('Great with lamb — שווה!');
    await sheet.getByLabel("Your name, so your friend knows who it's from").fill('Dana');
    await page.screenshot({ path: S + '20b-share-wine.png' });
    await sheet.getByRole('button', { name: 'Copy link' }).click();
    await sheet.getByText('Link copied').waitFor();
    const text = await page.evaluate(() => window.__copied);
    const link = text.split('\n').pop();
    if (!/Try this wine: Casa Valduga Origem Merlot/.test(text) || !link.includes('#/shared?w=')) throw new Error('copied: ' + text);
    // The friend: a fresh browser, first time in Corkino.
    const other = await b.newContext({ viewport: { width: 390, height: 844 } });
    const f = await other.newPage();
    await f.goto(link);
    await f.getByText('Dana recommends this wine').waitFor();
    await f.getByText(/★ 4\.5 from Dana/).waitFor();
    await f.getByText('Great with lamb — שווה!').waitFor();
    await f.getByText("You haven't tasted or saved this wine. Nothing is added until you choose below.").waitFor();
    if (await f.getByRole('dialog', { name: 'Welcome to Corkino' }).count()) throw new Error('guide covers the shared wine');
    await f.screenshot({ path: S + '20c-shared-wine.png' });
    // home remembers it until it's saved
    await f.goto(link.split('#')[0] + '#/');
    const hello = f.getByRole('dialog', { name: 'Welcome to Corkino' });
    await hello.getByRole('button', { name: 'Start' }).click({ timeout: 5000 }).catch(() => {}); // first visit on this phone
    await f.getByText('Dana shared Casa Valduga Origem Merlot with you.').waitFor();
    await f.getByRole('link', { name: 'See it' }).click();
    await f.getByRole('button', { name: 'Save to Want to try' }).click();
    await f.getByRole('button', { name: 'On my list' }).waitFor();
    await f.getByText('On your Want to try list.').waitFor();
    await f.getByRole('link', { name: /See the full wine page/ }).click();
    await f.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await f.getByRole('heading', { name: /Origem Merlot/ }).waitFor();
    await f.goto(link.replace(/w=.*/, 'w=broken'));
    await f.getByText("This link doesn't open").waitFor();
    await other.close();
  });

  await step('notes: filter panel', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByRole('button', { name: /^Filter/ }).click();
    await page.locator('.sheet').getByRole('button', { name: /^Red$/ }).click();
    await page.locator('.sheet').getByRole('button', { name: /^Show \d+ wines?$/ }).click();
    await page.getByRole('button', { name: 'Remove filter Red' }).waitFor();
    await page.screenshot({ path: S + '21-notes-filter.png' });
    await page.getByRole('button', { name: 'Remove filter Red' }).click();
    await page.locator('#cq').fill('wine route'); // the shop is searchable
    await page.getByText('Origem Merlot').first().waitFor();
    await page.locator('#cq').fill('');
  });

  await step('taste profile', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByRole('link', { name: /Your taste profile/ }).click();
    await page.getByRole('heading', { name: 'Taste profile' }).waitFor();
    await page.getByRole('region', { name: 'Your taste in short' }).waitFor();
    await page.getByText('All the numbers').click(); // the details are folded under the short read
    await page.getByText('Merlot').first().waitFor();
    // Spending, from the price saved on the vintage.
    const spend = page.locator('section[aria-labelledby="spend-head"]');
    await spend.getByText('Average bottle').waitFor();
    await spend.getByText('$89').first().waitFor();
    await spend.getByText('Wine Route').waitFor();
    await page.screenshot({ path: S + '22-profile.png', fullPage: true });
  });

  await step('move wines by copy and paste', async () => {
    // Copy with the clipboard blocked (as in a preview): the export is shown to copy by hand.
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('blocked')); });
    await page.getByText("Can't save files? Copy and paste instead").click();
    await page.getByRole('button', { name: 'Copy everything' }).click();
    const text = await page.getByLabel('Your export').inputValue();
    if (!text.includes('wine-memory-export')) throw new Error('no export shown');
    // A fresh copy of the app (another site): paste it in by hand.
    const other = await b.newContext({ viewport: { width: 390, height: 844 } });
    const p2 = await other.newPage();
    await p2.addInitScript(() => { localStorage.setItem('guideSeen', '1'); if (!localStorage.getItem('tastingsView')) localStorage.setItem('tastingsView', 'list'); });
    await p2.goto(BASE + '#/settings'); await openSettings(p2);
    await p2.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('blocked')); });
    await p2.getByText("Can't save files? Copy and paste instead").click();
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
    await page.goto(BASE + '#/settings'); await openSettings(page);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Save a backup' }).click()]);
    const p = await dl.path();
    const j = JSON.parse(require('fs').readFileSync(p, 'utf8'));
    console.log('     export:', j.wines.length, 'wines', j.tastings.length, 'tastings', j.photos.length, 'photos');
  });

  await step('remove a wine from the cellar', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Domaine Imaginaire Cuvee Zzyzx').first().click();
    await page.getByText('Share, find, remove').click(); // folded on the wine page
    await page.getByRole('button', { name: 'Remove from my cellar' }).click();
    await page.locator('.sheet').getByRole('button', { name: 'Remove from my cellar' }).click();
    await page.getByRole('heading', { name: 'My wines' }).waitFor();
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
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.getByText('Your tastings').waitFor();
    await page.getByRole('heading', { name: /Terroir Merlot/ }).waitFor();
    await page.screenshot({ path: S + '16-moved.png' });
  });

  await step('merge a duplicate wine', async () => {
    await page.goto(BASE + '#/collection');
    await page.getByText('Origem Merlot').first().click();
    await page.getByText('Share, find, remove').click(); // folded on the wine page
    await page.getByRole('button', { name: 'Merge with another wine' }).click();
    await page.getByLabel('Search for the wine it duplicates').fill('casa valduga terroir merlot');
    await page.getByRole('button', { name: /Terroir Merlot/ }).first().click();
    await page.getByRole('button', { name: 'Merge into this wine' }).click();
    await page.waitForURL(/#\/wine\/[^/?]+(\?.*)?$/);
    await page.getByRole('heading', { name: /Terroir Merlot/ }).waitFor();
    await page.getByText(/average of 2 tastings/).waitFor();
    await page.goto(BASE + '#/collection');
    await page.getByText('Terroir Merlot').first().waitFor();
    if (await page.getByText('Origem Merlot').count()) throw new Error('duplicate still listed');
  });

  await step('wine list: a photo of a restaurant list finds its wines', async () => {
    // tests/fixtures/wine-list.jpg is drawn from wine-list.html: 7 English wines, 3 Hebrew, one made-up
    await page.goto(BASE + '#/'); await page.waitForTimeout(800);
    await page.getByRole('link', { name: /Restaurant/ }).click();
    await page.waitForURL(/#\/list/);
    await page.setInputFiles('input[type=file]:not([capture])', path.join(__dirname, 'fixtures', 'wine-list.jpg'));
    await page.locator('.list-row').first().waitFor({ timeout: 180000 });
    const rows = (await page.locator('.list-row').allInnerTexts()).join(' / ');
    for (const w of ['Cloudy Bay', 'Penfolds', 'Tignanello', 'Riscal', 'Chablis']) if (!rows.includes(w)) throw new Error('missing ' + w + ': ' + rows);
    if (/Zzyzx/.test(rows)) throw new Error('matched a made-up wine');
    await page.getByRole('button', { name: /Lines we couldn't match/ }).click();
    await page.getByRole('link', { name: /Zzyzx/ }).waitFor();
  });

  await step('taste quiz: five answers give a starting style', async () => {
    await page.goto(BASE + '#/quiz'); await page.waitForTimeout(600);
    for (const label of ['Strong and black', 'Plums, figs, blackberries', 'Dark, 70% or more', 'Vanilla, toast, butter']) await page.getByRole('button', { name: label }).click();
    await page.getByRole('button', { name: 'Red wine' }).click();
    await page.getByRole('button', { name: 'See my taste' }).click();
    await page.getByText('bold, full-bodied reds').waitFor();
    await page.getByRole('link', { name: /Cabernet Sauvignon/ }).first().waitFor();
    await page.getByRole('link', { name: 'Done' }).click();
  });

  await step('food and wine: a typed dish is read and paired', async () => {
    await page.goto(BASE + '#/pair'); await page.waitForTimeout(800);
    await page.fill('#dish', 'sushi');
    await page.getByText('Seafood and sushi', { exact: true }).waitFor();
    await page.getByText(/Look for: Sauvignon Blanc/).waitFor();
    await page.fill('#dish', 'pierogi');
    await page.getByText("We don't know this dish yet. Pick the closest:").waitFor();
    await page.getByRole('button', { name: 'Spicy food' }).click();
    await page.getByText(/Look for: Riesling/).waitFor();
  });

  await step('quick rating: one tap on the wine page saves stars, notes later', async () => {
    await page.goto(BASE + '#/wine/x%3A174180');
    const q = page.getByRole('group', { name: 'Quick rating' });
    await q.getByRole('button', { name: '4 stars' }).click();
    await q.getByText('Saved').waitFor();
    await page.getByRole('group', { name: 'You and this wine' }).getByText('★ 4').waitFor();
    await page.screenshot({ path: S + '22b-quick-rate.png' });
    await q.getByRole('link', { name: /Add notes/ }).click();
    await page.getByRole('button', { name: 'Save tasting' }).waitFor();
  });

  await step('tonight: one bottle from the cellar, with why', async () => {
    await page.goto(BASE + '#/');
    await page.getByRole('button', { name: /At home/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Tonight, from your cellar' });
    await sheet.getByRole('link', { name: 'Open this one' }).waitFor();
    await page.screenshot({ path: S + '22c-tonight.png' });
    await sheet.getByRole('link', { name: 'Open this one' }).click();
    await page.waitForURL(/#\/wine\//);
  });

  await step('text size', async () => {
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.getByRole('button', { name: 'Larger' }).click();
    const z = await page.evaluate(() => document.documentElement.style.zoom);
    if (z !== '1.25') throw new Error('zoom ' + z);
    await page.goto(BASE + '#/');
    await page.screenshot({ path: S + '23-larger-text.png' });
    const sw = await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
    if (!sw) throw new Error('page wider than the screen at larger text');
    await page.goto(BASE + '#/settings'); await openSettings(page);
    await page.getByRole('button', { name: 'Normal' }).click();
  });

  await step('offline: app and search still work', async () => {
    await page.goto(BASE + '#/wines');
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
