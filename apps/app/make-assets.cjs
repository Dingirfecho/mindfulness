// Draws the icons and launch screens of both apps, and the Google Play banner, with the game's own art.
// Needs Playwright:  npx -p playwright node make-assets.cjs   (only when the drawing changes)
const { chromium } = require('playwright');
const { mkdirSync, writeFileSync } = require('node:fs');
const { dirname, join } = require('node:path');

const root = join(__dirname, '..'), res = join(root, 'android/app/src/main/res'), xc = join(root, 'ios/App/App/Assets.xcassets');
const store = join(root, '../store');

// Runs in the page. Layers are drawn at 108 × 108, the grid of Android's adaptive icons.
function setup() {
  const G = GFX, screen = document.createElement('canvas'); G.attach(screen);
  const PEOPLE = '000 102 754 633 421 311 113 312 621 667 155 034 762 531 733 512';   // line 0 of art.js
  const SKY = '102 203 304 415 515 624 733 743 752', N = 9;
  const layer = draw => {
    G.setLine(0, PEOPLE); G.setLine(1, '000 ' + SKY + ' 764 775 201 312'); G.screen.d.fill(0); draw(G.screen); G.flush();
    const c = document.createElement('canvas'); c.width = 320; c.height = 224; const x = c.getContext('2d'), d = screen.getContext('2d').getImageData(0, 0, 320, 224);
    for (let i = 0; i < G.screen.d.length; i++) if (!G.screen.d[i]) d.data[i * 4 + 3] = 0;
    x.putImageData(d, 0, 0); return c;
  };
  const back = (w, h, sx, sy, r, ground) => layer(s => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const f = y / ground * N, k = Math.min(N - 1, f | 0), mix = k < N - 1 && f - k > .7 && (x + y) % 2 === 0;
      s.d[y * 320 + x] = 17 + k + (mix ? 1 : 0);
    }
    for (let y = -r; y <= r; y++) { if (y > r * .15 && (y - r * .15 | 0) % 6 < 1 + y / r * 2) continue;    // the sun sinks behind raster stripes
      const u = Math.sqrt(r * r - y * y) | 0; G.rect(s, sx - u, sy + y, u * 2, 1, y < -r * .3 ? 27 : 26); }
    G.rect(s, 0, ground, w, h - ground, 28); G.dither(s, 0, ground, w, 2, 29);
  });
  const man = () => layer(s => G.blit(s, ART.sitters[2], 0, 0));
  self.make = (kind, w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false;
    const put = (src, sw, sh, dx, dy, k) => x.drawImage(src, 0, 0, sw, sh, dx, dy, sw * k, sh * k);
    const smooth = (draw, W, H) => {                        // whole-pixel scale first, then down to size, so small icons stay clean
      const big = document.createElement('canvas'), k = Math.max(1, Math.ceil(w / W)); big.width = W * k; big.height = H * k; const b = big.getContext('2d'); b.imageSmoothingEnabled = false;
      draw((src, sw, sh, dx, dy) => b.drawImage(src, 0, 0, sw, sh, dx * k, dy * k, sw * k, sh * k)); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(big, 0, 0, w, h);
    };
    if (kind === 'bg') smooth(p => p(back(108, 108, 54, 48, 32, 76), 108, 108, 0, 0), 108, 108);
    if (kind === 'fg') smooth(p => p(man(), 72, 72, 18, 20), 108, 108);
    if (kind === 'icon' || kind === 'round') {
      if (kind === 'round') { x.beginPath(); x.arc(w / 2, h / 2, w / 2, 0, 7); x.clip(); }
      smooth(p => { p(back(108, 108, 54, 48, 32, 76), 108, 108, -14, -14); p(man(), 72, 72, 4, 6); }, 80, 80);
    }
    if (kind === 'splash') {
      x.fillStyle = '#24104a'; x.fillRect(0, 0, w, h); const k = Math.max(1, Math.round(Math.min(w, h) / 190));
      put(man(), 72, 72, Math.round(w / 2 - 36 * k), Math.round(h / 2 - 36 * k), k);
    }
    if (kind === 'banner') {
      put(back(256, 125, 128, 60, 46, 92), 256, 125, 0, 0, 4);
      put(layer(s => [[2, 28], [1, 66], [0, 106], [5, 150], [4, 190], [3, 228]].forEach(([i, cx]) => { G.blit(s, ART.walkers[i].stand, cx - 17, 60, cx > 128); })), 256, 125, 0, 0, 4);
    }
    return c.toDataURL('image/png').split(',')[1];
  };
}

(async () => {
  const browser = await chromium.launch(), page = await browser.newPage();
  await page.setContent('<canvas></canvas>');
  for (const f of ['gfx', 'art']) await page.addScriptTag({ path: join(root, 'web/js', f + '.js') });
  await page.evaluate(`(${setup})()`);
  // The stores refuse transparency in the icon and the banner. A screenshot has no alpha channel, a canvas always does.
  const flat = async (data, width, height) => {
    await page.setViewportSize({ width, height });
    await page.evaluate(async src => { const i = new Image(); i.src = src; i.style = 'position:fixed;inset:0'; await i.decode(); document.body.replaceChildren(i); }, 'data:image/png;base64,' + data);
    return page.screenshot();
  };
  const save = async (file, kind, w, h = w) => {
    const data = await page.evaluate(([k, a, b]) => make(k, a, b), [kind, w, h]);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, kind === 'icon' || kind === 'banner' ? await flat(data, w, h) : Buffer.from(data, 'base64'));
  };

  await save(join(xc, 'AppIcon.appiconset/AppIcon-512@2x.png'), 'icon', 1024);
  for (const s of [1, 2, 3]) for (const d of ['', '-dark']) await save(join(xc, `Splash.imageset/Default@${s}x~universal~anyany${d}.png`), 'splash', 2732);
  for (const [d, k] of Object.entries({ ldpi: .75, mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
    const dir = join(res, 'mipmap-' + d);
    await save(join(dir, 'ic_launcher.png'), 'icon', 48 * k); await save(join(dir, 'ic_launcher_round.png'), 'round', 48 * k);
    await save(join(dir, 'ic_launcher_background.png'), 'bg', 108 * k); await save(join(dir, 'ic_launcher_foreground.png'), 'fg', 108 * k);
  }
  const sizes = { ldpi: [240, 320], mdpi: [320, 480], hdpi: [480, 800], xhdpi: [720, 1280], xxhdpi: [960, 1600], xxxhdpi: [1280, 1920] };
  await save(join(res, 'drawable/splash.png'), 'splash', 320, 480);
  for (const [d, [a, b]] of Object.entries(sizes)) { await save(join(res, `drawable-port-${d}/splash.png`), 'splash', a, b); await save(join(res, `drawable-land-${d}/splash.png`), 'splash', b, a); }
  await save(join(store, 'play-icon-512.png'), 'icon', 512);
  await save(join(store, 'play-banner-1024x500.png'), 'banner', 1024, 500);
  await browser.close();
})();
