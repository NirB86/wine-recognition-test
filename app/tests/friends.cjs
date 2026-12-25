// Run: vite preview on :4173, then: node tests/friends.cjs <dir>  (<dir>/bc/unknown.png = an EAN-13 of 4006381333931; screenshots go to <dir>/fr/)
// Friends + shared list in the real app, two people (Ana, Ben), against an in-memory stand-in for Supabase.
const { chromium } = require('playwright');
const crypto = require('crypto');
const S = process.argv[2], B = 'http://localhost:4173/';
const HOST = 'https://bnhsjiocallijorbllkb.supabase.co';
const A = '00000000-0000-4000-8000-00000000000a', Bn = '00000000-0000-4000-8000-00000000000b';
let fails = 0;
const step = async (n, f) => { try { await f(); console.log('ok  ', n); } catch (e) { fails++; console.log('FAIL', n, e.message.split('\n')[0]); } };

// ---- the stand-in server (same rules as supabase/community.sql) ----
const db = { records: [], profiles: {}, shared: [], friends: [], scans: [] };
const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');
const ok = (a, o) => db.friends.find((f) => f.me === a && f.other === o);
const rpc = {
  push_records: (u, b) => { for (const r of b.rows) { db.records = db.records.filter((x) => !(x.user === u && x.kind === r.kind && x.id === r.id)); db.records.push({ user: u, ...r }); } return null; },
  shared_wine_list: (u) => db.shared.filter((s) => db.profiles[s.owner]?.share_wines !== false && db.profiles[s.owner])
    .map((s) => ({ ...s, id: s.key.startsWith('x:') ? s.key : 's:' + md5(s.owner + '|' + s.key), mine: s.owner === u, owner: undefined })),
  ask_friend: (u, { friend }) => {
    if (friend === u) return 'self';
    if (ok(friend, u)) { db.friends = db.friends.filter((f) => !(f.me === u && f.other === friend)); db.friends.push({ me: u, other: friend, status: 'ok' }); ok(friend, u).status = 'ok'; return 'friends'; }
    if (!ok(u, friend)) db.friends.push({ me: u, other: friend, status: 'asked' }); return 'asked';
  },
  answer_friend: (u, { friend, yes }) => { const r = ok(friend, u); if (!r) return null;
    if (yes) { r.status = 'ok'; if (!ok(u, friend)) db.friends.push({ me: u, other: friend, status: 'ok' }); else ok(u, friend).status = 'ok'; }
    else db.friends = db.friends.filter((f) => f !== r); return null; },
  remove_friend: (u, { friend }) => { db.friends = db.friends.filter((f) => !((f.me === u && f.other === friend) || (f.me === friend && f.other === u))); return null; },
  my_friends: (u) => [
    ...db.friends.filter((f) => f.me === u).map((f) => ({ user_id: f.other, name: db.profiles[f.other]?.name ?? '', state: f.status === 'ok' ? 'friend' : 'i_asked' })),
    ...db.friends.filter((f) => f.other === u && f.status === 'asked' && !ok(u, f.me)).map((f) => ({ user_id: f.me, name: db.profiles[f.me]?.name ?? '', state: 'asked_me' })),
  ],
  friend_tastings: (u) => db.friends.filter((a) => a.me === u && a.status === 'ok' && ok(a.other, u)?.status === 'ok')
    .flatMap((a) => { const p = db.profiles[a.other]; if (!p || p.friends_see === 'nothing') return [];
      return db.records.filter((r) => r.user === a.other && r.kind === 'tastings' && !r.deleted).map((r) => {
        const w = db.records.find((x) => x.user === a.other && x.kind === 'wines' && x.id === r.data.wineKey)?.data;
        return { friend: a.other, friend_name: p.name, wine_key: r.data.wineKey.startsWith('p:') ? 's:' + md5(a.other + '|' + r.data.wineKey) : r.data.wineKey,
          wine_name: w?.name ?? '', winery: w?.winery ?? '', year: r.data.year, rating: r.data.rating, date: r.data.date, notes: p.friends_see === 'notes' ? r.data.notes ?? null : null };
      }); }),
};
const jwt = (u) => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify({ sub: u, aud: 'authenticated', role: 'authenticated', exp: 4102444800 }), 'sig']
  .map((x, i) => i < 2 ? Buffer.from(x).toString('base64url') : x).join('.');
const who = (req) => { const t = (req.headers()['authorization'] ?? '').replace('Bearer ', ''); try { return JSON.parse(Buffer.from(t.split('.')[1], 'base64url')).sub; } catch { return null; } };
async function serve(route) {
  const req = route.request(), url = new URL(req.url()), u = who(req), body = req.postData() ? JSON.parse(req.postData()) : null;
  const json = (x, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(x) });
  const p = url.pathname;
  if (p.startsWith('/auth/v1/user')) return json({ id: u, aud: 'authenticated', email: u === A ? 'ana@example.test' : 'ben@example.test', user_metadata: {} });
  if (p.startsWith('/storage/')) return json({});
  if (p.startsWith('/rest/v1/rpc/')) { const f = rpc[p.split('/').pop()]; return f ? json(f(u, body ?? {})) : json({ code: 'PGRST202', message: 'Could not find the function' }, 404); }
  if (p === '/rest/v1/records') return json([]);
  if (p === '/rest/v1/profiles') { db.profiles[u] = body; return json([]); }
  if (p === '/rest/v1/shared_wines') {
    if (req.method() === 'GET') return json(db.shared.filter((s) => s.owner === u).map((s) => ({ key: s.key })));
    if (req.method() === 'DELETE') { const keys = (url.searchParams.get('key') ?? '').replace(/^in\.\(|\)$/g, '').split(',').map((k) => k.replace(/"/g, ''));
      db.shared = db.shared.filter((s) => !(s.owner === u && keys.includes(s.key))); return json([]); }
    for (const r of [].concat(body)) { db.shared = db.shared.filter((s) => !(s.owner === u && s.key === r.key)); db.shared.push({ ...r, owner: u }); } return json([]);
  }
  if (p === '/rest/v1/scan_reports') { db.scans.push(...[].concat(body)); return json([]); }
  return json({ message: 'not in stand-in: ' + p }, 404);
}

async function person(b, uid, name) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  await ctx.route(HOST + '/**', serve);
  await ctx.route('**/nominatim.openstreetmap.org/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  const session = { access_token: jwt(uid), token_type: 'bearer', expires_in: 3600000, expires_at: 4102444800, refresh_token: 'r',
    user: { id: uid, aud: 'authenticated', email: name.toLowerCase() + '@example.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' } };
  await ctx.addInitScript(([s]) => { localStorage.setItem('guideSeen', '1'); localStorage.setItem('wine-memory-auth', s); }, [JSON.stringify(session)]);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log(name, 'pageerror', e.message));
  return p;
}
const backup = (wines, tastings) => JSON.stringify({ format: 'wine-memory-export', version: 1, exportedAt: new Date().toISOString(), wines, vintages: [], tastings, photos: [] });
const T = (id, wineKey, year, rating, notes, extra = {}) => ({ id, wineKey, year, date: '2026-12-1' + id.slice(-1), rating, aromas: [], palate: {}, photoIds: [], complete: true,
  createdAt: '2026-12-10T10:00:00Z', updatedAt: '2026-12-10T10:00:00Z', notes, place: 'Secret place', people: 'Secret people', ...extra });
async function importInto(p, text) {
  await p.goto(B + '#/settings'); await p.waitForTimeout(800);
  await p.evaluate(() => { navigator.clipboard.readText = () => Promise.reject(new Error('blocked')); });
  await p.getByText("Can't save files? Copy and paste instead").click();
  await p.getByRole('button', { name: 'Paste a backup' }).click();
  await p.getByLabel('Paste your export here').fill(text);
  await p.getByRole('button', { name: 'Import', exact: true }).click();
  await p.getByText(/Imported [1-9]/).waitFor({ timeout: 10000 });
}
const syncAndWait = async (p, ms = 2500) => { await p.goto(B + '#/settings'); await p.waitForTimeout(600); const s = p.getByRole('button', { name: 'Sync now' }); if (await s.count()) await s.first().click(); await p.waitForTimeout(ms); };

(async () => {
  const b = await chromium.launch();
  const ana = await person(b, A, 'Ana'), ben = await person(b, Bn, 'Ben');
  const LIBER = { key: 'p:liber', source: 'private', name: 'Liber Pater', winery: 'Ippolito 1845', country: 'Italy', region: 'Cirò', type: 'Red', grapes: ['Gaglioppo'], barcodes: ['4006381333931'], createdAt: '2026-12-10T10:00:00Z' };
  const LIST = (k, n) => ({ key: k, source: 'xwines', name: n, winery: 'W', country: 'France', region: 'R', type: 'Red', grapes: [], createdAt: '2026-12-10T10:00:00Z' });

  await step('Ana: name, stars and notes for friends; her wines go up', async () => {
    await importInto(ana, backup([LIBER, LIST('x:100001', 'A'), LIST('x:100002', 'B'), LIST('x:100003', 'C')],
      [T('t1', 'p:liber', 2021, 4.5, 'Great with pasta'), T('t2', 'x:100001', 2019, 4, ''), T('t3', 'x:100002', 2019, 3, ''), T('t4', 'x:100003', 2018, 5, '')]));
    await ana.goto(B + '#/settings'); await ana.waitForTimeout(800);
    await ana.getByPlaceholder('e.g. Dana').fill('Ana'); await ana.getByPlaceholder('e.g. Dana').blur();
    await ana.getByRole('button', { name: 'Stars and notes' }).click();
    await syncAndWait(ana);
    if (db.profiles[A]?.name !== 'Ana' || db.profiles[A]?.friends_see !== 'notes') throw new Error('profile ' + JSON.stringify(db.profiles[A]));
    if (!db.shared.find((s) => s.key === 'p:liber' && s.name === 'Liber Pater')) throw new Error('Liber Pater not shared: ' + JSON.stringify(db.shared));
    if (db.records.filter((r) => r.user === A && r.kind === 'tastings').length !== 4) throw new Error('tastings not pushed');
    await ana.getByRole('heading', { name: 'Friends and sharing' }).or(ana.getByText('Friends and sharing')).first().scrollIntoViewIfNeeded();
    await ana.screenshot({ path: S + '/fr/1-settings.png' });
  });

  let link = '';
  await step('Ana makes an invite link', async () => {
    await ana.evaluate(() => { navigator.share = undefined; navigator.clipboard.writeText = (t) => { window.__copied = t; return Promise.resolve(); }; });
    await ana.getByRole('button', { name: 'Invite a friend' }).click();
    await ana.getByText('Invite link copied.').waitFor({ timeout: 5000 });
    link = await ana.evaluate(() => window.__copied);
    if (!link.includes('#/friend?u=' + A) || !link.includes('n=Ana')) throw new Error(link);
  });

  await step('Ben opens it and asks; Ana sees the request and accepts', async () => {
    await importInto(ben, backup([LIST('x:100001', 'A'), LIST('x:100002', 'B'), LIST('x:100003', 'C')],
      [T('u1', 'x:100001', 2019, 4, 'Ben note'), T('u2', 'x:100002', 2019, 3.5, ''), T('u3', 'x:100003', 2018, 4.5, '')]));
    await ben.goto(B + '#/settings'); await ben.waitForTimeout(600);
    await ben.getByPlaceholder('e.g. Dana').fill('Ben'); await ben.getByPlaceholder('e.g. Dana').blur();
    await syncAndWait(ben);
    await ben.goto(link.replace(/^.*#/, B + '#')); await ben.waitForTimeout(800);
    await ben.getByText('Ana wants to share wines with you').waitFor();
    await ben.screenshot({ path: S + '/fr/2-invite.png' });
    await ben.getByRole('button', { name: 'Be friends with Ana' }).click();
    await ben.getByText(/You'll be friends once Ana accepts/).waitFor({ timeout: 5000 });
    await syncAndWait(ana);
    await ana.getByText('Asking to be friends').waitFor({ timeout: 5000 });
    await ana.screenshot({ path: S + '/fr/3-request.png' });
    await ana.getByRole('button', { name: 'Accept' }).click();
    await ana.getByText('Ben', { exact: true }).waitFor({ timeout: 5000 });
  });

  await step('Ben sees Ana\'s stars and note on a wine, never where or with whom', async () => {
    await syncAndWait(ben);
    await ben.goto(B + '#/wine/' + encodeURIComponent('x:100001')); await ben.waitForTimeout(1500);
    await ben.getByText('Friends who tasted it').waitFor({ timeout: 5000 });
    await ben.getByText('Ana', { exact: true }).waitFor();
    // Only the friends section: Ben's own tastings (same test place) are listed on his wine page too.
    const html = await ben.getByText('Friends who tasted it').locator('xpath=ancestor::*[self::section or self::div][1]').innerHTML();
    if (!html.includes('Ana')) throw new Error('friends section not found');
    if (html.includes('Secret place') || html.includes('Secret people')) throw new Error('place/people leaked');
    await ben.getByText('Friends who tasted it').scrollIntoViewIfNeeded();
    await ben.screenshot({ path: S + '/fr/4-wine.png' });
  });

  await step('Ana\'s private wine: Ben finds it by name and by barcode, with her note', async () => {
    await ben.goto(B + '#/wines'); await ben.waitForTimeout(1000);
    await ben.getByRole('button', { name: 'Search: have I tasted it?' }).or(ben.getByRole('button', { name: 'Type a name' })).first().click();
    await ben.getByLabel('Search wines: winery, wine or grape').fill('Liber Pater Ippolito');
    await ben.getByText('Liber Pater').first().waitFor({ timeout: 15000 });
    await ben.getByText('Liber Pater').first().click(); await ben.waitForTimeout(1500);
    await ben.getByText('“Great with pasta”').waitFor({ timeout: 8000 });
    await ben.getByText('Friends who tasted it').scrollIntoViewIfNeeded();
    await ben.screenshot({ path: S + '/fr/5-liber.png' });
    // and by the barcode Ana taught
    await ben.goto(B + '#/capture'); await ben.waitForTimeout(800);
    await ben.getByRole('button', { name: 'Barcode', exact: true }).click();
    const ch = ben.waitForEvent('filechooser');
    await ben.getByRole('button', { name: 'Choose a photo from your library' }).click();
    await (await ch).setFiles(S + '/bc/unknown.png');
    await ben.waitForURL(/#\/wine\/s%3A/, { timeout: 30000 });
    await ben.getByText('Liber Pater').first().waitFor({ timeout: 8000 });
  });

  await step('Ben\'s taste profile: Ana\'s taste match and what she loved', async () => {
    await ben.goto(B + '#/profile'); await ben.waitForTimeout(1500);
    await ben.getByText(/% same taste/).waitFor({ timeout: 5000 });
    await ben.getByText('Friends loved, not tasted by you').waitFor();
    await ben.getByText(/% same taste/).scrollIntoViewIfNeeded();
    await ben.screenshot({ path: S + '/fr/6-profile.png' });
  });

  await step('Ana switches to "Nothing": Ben no longer sees her tastings', async () => {
    await ana.goto(B + '#/settings'); await ana.waitForTimeout(600);
    await ana.getByRole('button', { name: 'Nothing', exact: true }).click();
    await syncAndWait(ana); await syncAndWait(ben);
    await ben.goto(B + '#/wine/' + encodeURIComponent('x:100001')); await ben.waitForTimeout(1500);
    if (await ben.getByText('Friends who tasted it').count()) throw new Error('still shown');
  });

  await step('Ana turns sharing wines off: Liber Pater leaves the shared list', async () => {
    await ana.goto(B + '#/settings'); await ana.waitForTimeout(600);
    await ana.getByText('Add wines I create to the shared list').click();
    await syncAndWait(ana);
    if (db.shared.find((s) => s.owner === A)) throw new Error('still shared');
  });

  await step('the Hebrew settings section fits', async () => {
    await ana.goto(B + '#/settings'); await ana.waitForTimeout(600);
    await ana.getByRole('button', { name: 'עברית' }).click(); await ana.waitForTimeout(800);
    await ana.getByText('חברים ושיתוף').scrollIntoViewIfNeeded();
    const over = await ana.evaluate(() => document.documentElement.scrollWidth > innerWidth);
    if (over) throw new Error('page wider than the screen');
    await ana.screenshot({ path: S + '/fr/7-he.png' });
  });

  console.log('failures:', fails ? fails : 'none');
  await b.close();
})();
