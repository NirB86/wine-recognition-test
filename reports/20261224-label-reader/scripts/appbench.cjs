// The 100 test labels through the real app (camera screen -> Photos -> scan), scored from the scan log.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const dir = process.argv[2], N = Number(process.argv[3] || 100);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); await ctx.addInitScript(() => localStorage.setItem('guideSeen', '1'));
  const p = await ctx.newPage();
  await p.goto('http://localhost:4175/'); await p.waitForTimeout(2000);
  const files = fs.readdirSync(dir).filter((f) => f.endsWith('.jpeg')).sort().slice(0, N);
  const t0 = Date.now();
  for (const [i, f] of files.entries()) {
    await p.goto('http://localhost:4175/#/capture');
    const chooser = p.waitForEvent('filechooser');
    await p.getByRole('button', { name: 'Choose a photo from your library' }).click();
    await (await chooser).setFiles(path.join(dir, f));
    await p.waitForURL(/#\/scan\//);
    await p.waitForFunction(() => /Is this it\?|Couldn't|Type the name instead|Not a wine\?|doesn't look like a wine|Not sure\. Is it/.test(document.body.innerText) && !/Reading the words|Getting the phone/.test(document.body.innerText), null, { timeout: 90000 }).catch(() => {});
    await p.waitForTimeout(300);
    if (i % 10 === 9) { const lg = await p.evaluate(() => new Promise((res) => { const r = indexedDB.open('wine-memory'); r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('scanLog'); g.onsuccess = () => res(g.result?.value ?? []); }; })); fs.writeFileSync(process.argv[4] + '.part', JSON.stringify({ files: files.slice(0, i + 1), log: lg })); } if (i % 20 === 19) console.log(i + 1, 'done', Math.round((Date.now() - t0) / 1000) + 's');
  }
  await p.goto('http://localhost:4175/#/'); await p.waitForTimeout(800);
  const log = await p.evaluate(() => new Promise((res) => {
    const r = indexedDB.open('wine-memory');
    r.onsuccess = () => { const g = r.result.transaction('kv').objectStore('kv').get('scanLog'); g.onsuccess = () => res(g.result?.value ?? []); };
  }));
  fs.writeFileSync(process.argv[4], JSON.stringify({ files, log }, null, 1));
  let first = 0, top5 = 0, failed = 0;
  const ms = [];
  log.forEach((e, i) => {
    const want = 'x:' + files[i].replace('.jpeg', '');
    const rank = e.suggestions.findIndex((s) => s.key === want);
    if (rank === 0) first++;
    if (rank >= 0) top5++;
    if (e.reader === 'failed') failed++;
    if (e.totalMs) ms.push(e.totalMs);
  });
  ms.sort((a, b) => a - b);
  console.log(`scans ${log.length}: right first ${first}, top 5 ${top5}, failed ${failed}, median ${ms[ms.length >> 1]} ms, readers ${[...new Set(log.map((e) => e.reader))]}`);
  await b.close();
})();
