// Takes the store screenshots from the real game, in the six languages and the three sizes the stores ask for.
// Needs Playwright:  npx -p playwright node store/make-screenshots.cjs [en es ...]
const { chromium } = require('playwright');
const { mkdirSync, readFileSync } = require('node:fs');
const { createServer } = require('node:http');
const { extname, join } = require('node:path');

const WEB = join(__dirname, '../apps/web'), KEY = 'mindfulness.v1';
const SIZES = { iphone: [440, 956, 3], ipad: [1032, 1376, 2], android: [360, 640, 3] };   // 1320 × 2868, 2064 × 2752, 1080 × 1920
const LANGS = process.argv.length > 2 ? process.argv.slice(2) : ['en', 'es', 'pt', 'fr', 'el', 'hi'];
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

const server = createServer((q, r) => {
  const path = q.url.split('?')[0];
  try { r.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }); r.end(readFileSync(join(WEB, path === '/' ? 'index.html' : path))); } catch { r.writeHead(404); r.end(); }
});

// menu: which option of the home screen, then which option inside it. The rest is clicked until the practice starts.
const SCENES = [
  { name: '1-room' },
  { name: '2-breath', menu: [2, 0], wait: 2500 },
  { name: '3-courtyard', menu: [2, 2], until: 'guide', wait: 400 },
  { name: '4-table', menu: [3, 0], until: 'guide', wait: 400 },
  { name: '5-walk', menu: [3, 1], until: 'city', wait: 2500 },
  { name: '6-journal', menu: [5] },
  { name: '7-character', menu: [6], being: 6, form: 0 },
];

async function shoot(browser, lang, size) {
  const [width, height, deviceScaleFactor] = SIZES[size], dir = join(__dirname, 'screenshots', lang, size); mkdirSync(dir, { recursive: true });
  await Promise.all(SCENES.map(async s => {
    const page = await (await browser.newContext({ viewport: { width, height }, deviceScaleFactor, locale: lang })).newPage();
    const url = `http://localhost:${server.address().port}/?fast=${s.until ? 8 : 1}`, click = (i = 0) => page.locator('.opts .btn').nth(i).click();
    await page.goto(url);
    await page.evaluate(([key, lang]) => {
      const day = k => new Date(Date.now() - k * 864e5).toISOString().slice(0, 10), T = I18N[lang];
      const note = T.tpoem.map(l => l[1]).join('\n');
      localStorage.setItem(key, JSON.stringify({ lang, seen: true, sound: true, w: 2, weeks: [Array(7).fill(day(9)), [day(3), day(2), day(1)], [], []], draft: '', prefs: {}, today: null,
        journal: [{ k: 'table', d: new Date(Date.now() - 864e5).toISOString(), w: 2, n: 3, said: 1, note }, { k: 'free', d: new Date(Date.now() - 2 * 864e5).toISOString(), w: 2, n: 2, m: 20, note: '' }] }));
    }, [KEY, lang]);
    await page.reload(); await page.waitForTimeout(500); await click(); await page.waitForTimeout(1500);
    for (const i of s.menu || []) { await click(i); await page.waitForTimeout(600); }
    // Buttons are pressed until the practice starts; then the timers run until the moment to show.
    if (s.menu?.length > 1) await page.waitForFunction(until => {
      const p = document.getElementById('panel'), on = p.querySelector('.mid');
      if (!on) (p.querySelector('.opts .btn.main') || p.querySelector('.opts .btn'))?.click();
      return until === 'city' ? p.querySelector('p.big.mid') : until === 'guide' ? on && p.querySelector('p.lead')?.textContent : on;
    }, s.until, { polling: 300, timeout: 40000 });
    if (s.being) { await page.locator('.three .btn').nth(s.form).click(); await page.locator('.being').nth(s.being).click(); await page.evaluate(() => { document.activeElement.blur(); scrollTo(0, 0); }); await page.waitForTimeout(400); }
    await page.waitForTimeout(s.wait || 0);
    await page.screenshot({ path: join(dir, s.name + '.png') });
    await page.context().close();
  }));
}

server.listen(0, async () => {
  const browser = await chromium.launch();
  for (const lang of LANGS) for (const size of Object.keys(SIZES)) await shoot(browser, lang, size);
  await browser.close(); server.close();
});
