// 16-bit style renderer. Every pixel is an index into 64 colours (4 lines of 16),
// each colour picked from the 512 that 3 bits per channel allow. Index 0 is transparent.
const GFX = (() => {
  const W = 320, H = 224;
  const fb = new Uint8Array(W * H);
  let ctx, img, px32;
  const base = new Float32Array(64 * 3);   // target palette, 0..7 per channel
  const lut = new Uint32Array(64);

  function attach(canvas) {
    canvas.width = W; canvas.height = H;
    ctx = canvas.getContext('2d');
    img = ctx.createImageData(W, H);
    px32 = new Uint32Array(img.data.buffer);
  }
  // line: 0..3, colours: '752 641 ...' (r g b digits, 0..7)
  function setLine(line, str) {
    str.trim().split(/\s+/).forEach((c, i) => {
      for (let k = 0; k < 3; k++) base[(line * 16 + i) * 3 + k] = +c[k];
    });
  }
  // the same, with colours already mixed: [[r, g, b], ...]
  const setLineRGB = (line, cs) => cs.forEach((c, i) => { for (let k = 0; k < 3; k++) base[(line * 16 + i) * 3 + k] = c[k]; });
  const step = v => Math.round(Math.max(0, Math.min(7, v))) * 255 / 7 | 0;
  // fn(i, r, g, b) may return a changed [r, g, b]; the result snaps back to the 512 colours
  function flush(fn) {
    for (let i = 0; i < 64; i++) {
      let r = base[i * 3], g = base[i * 3 + 1], b = base[i * 3 + 2];
      if (fn) [r, g, b] = fn(i, r, g, b);
      lut[i] = 0xff000000 | step(b) << 16 | step(g) << 8 | step(r);
    }
    for (let i = 0; i < fb.length; i++) px32[i] = lut[fb[i]];
    ctx.putImageData(img, 0, 0);
  }

  // A surface is {w, h, d}. The screen is one too, so the same tools draw on both.
  // `up` adds rows above y = 0, for whatever is taller than a head: crowns, horns, ears.
  const surface = (w, h, up = 0) => ({ w, h: h + up, up, d: new Uint8Array(w * (h + up)) });
  const screen = { w: W, h: H, up: 0, d: fb };
  const pset = (s, x, y, c) => {
    x |= 0; y = (y | 0) + s.up;
    if (x >= 0 && y >= 0 && x < s.w && y < s.h) s.d[y * s.w + x] = c;
  };
  function rect(s, x, y, w, h, c) {
    x |= 0; y = (y | 0) + s.up; w |= 0; h |= 0;
    const x0 = Math.max(0, x), x1 = Math.min(s.w, x + w);
    if (x1 <= x0) return;
    for (let j = Math.max(0, y); j < Math.min(s.h, y + h); j++) s.d.fill(c, j * s.w + x0, j * s.w + x1);
  }
  function dither(s, x, y, w, h, c, odd = 0) {
    for (let j = y | 0; j < y + h; j++) for (let i = x | 0; i < x + w; i++) if ((i + j + odd) % 2 === 0) pset(s, i, j, c);
  }
  function ellipse(s, cx, cy, rx, ry, c, dith) {
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++)
      for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        const a = (x - cx) / rx, b = (y - cy) / ry;
        if (a * a + b * b <= 1 && (!dith || (x + y) % 2 === 0)) pset(s, x, y, c);
      }
  }
  function limb(s, x0, y0, x1, y1, r, c) {      // thick line
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2));
    for (let i = 0; i <= n; i++) {
      const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
      rect(s, Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2), c);
    }
  }
  function poly(s, pts, c) {
    const ys = pts.map(p => p[1]);
    for (let y = Math.ceil(Math.min(...ys)); y <= Math.max(...ys); y++) {
      const xs = [];
      pts.forEach((p, i) => {
        const q = pts[(i + 1) % pts.length];
        if ((p[1] <= y) !== (q[1] <= y)) xs.push(p[0] + (y - p[1]) * (q[0] - p[0]) / (q[1] - p[1]));
      });
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) rect(s, Math.round(xs[i]), y, Math.round(xs[i + 1]) - Math.round(xs[i]) + 1, 1, c);
    }
  }
  function outline(s, c) {
    const src = s.d.slice(), at = (x, y) => x >= 0 && y >= 0 && x < s.w && y < s.h && src[y * s.w + x];
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++)
      if (!at(x, y) && (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1))) s.d[y * s.w + x] = c;
    return s;
  }
  function blit(dst, src, x, y, flip) {
    x = Math.round(x); y = Math.round(y) - src.up;
    for (let j = 0; j < src.h; j++) {
      const ty = y + j; if (ty < 0 || ty >= dst.h) continue;
      for (let i = 0; i < src.w; i++) {
        const c = src.d[j * src.w + (flip ? src.w - 1 - i : i)], tx = x + i;
        if (c && tx >= 0 && tx < dst.w) dst.d[ty * dst.w + tx] = c;
      }
    }
  }
  // scrolling plane; line(y) gives an extra offset per scanline, as raster effects did
  function plane(src, sx, y, wrap, line) {
    for (let j = 0; j < src.h; j++) {
      const ty = y + j; if (ty < 0 || ty >= H) continue;
      const off = Math.floor(sx) + (line ? Math.round(line(j)) : 0);
      for (let i = 0; i < W; i++) {
        let u = i + off;
        if (wrap) u = ((u % src.w) + src.w) % src.w; else if (u < 0 || u >= src.w) continue;
        const c = src.d[j * src.w + u];
        if (c) fb[ty * W + i] = c;
      }
    }
  }
  function sky(first, n, y0, y1) {             // banded gradient with dithered seams
    const h = (y1 - y0) / n;
    for (let y = y0; y < y1; y++) {
      const f = (y - y0) / h, k = Math.min(n - 1, f | 0), t = f - k;
      for (let x = 0; x < W; x++) {
        const mix = k < n - 1 && (t > .8 ? (x + y) % 2 === 0 : t > .55 && y % 2 === 0 && x % 4 === (y % 4 ? 2 : 0));
        fb[y * W + x] = first + k + (mix ? 1 : 0);
      }
    }
  }

  const GLYPH = {
    A: '01110100011000111111100011000110001', C: '01111100001000010000100001000001111',
    D: '11110100011000110001100011000111110', E: '11111100001000011110100001000011111',
    F: '11111100001000011110100001000010000', I: '11111001000010000100001000010011111',
    L: '10000100001000010000100001000011111', M: '10001110111010110101100011000110001',
    N: '10001110011010110011100011000110001', S: '01111100001000001110000010000111110',
    T: '11111001000010000100001000010000100', U: '10001100011000110001100011000101110',
    0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110',
    2: '01110100010000100110010001000011111', 3: '11110000010000101110000010000111110',
    4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110',
    6: '01110100001000011110100011000101110', 7: '11111000010001000100010000100001000',
    8: '01110100011000101110100011000101110', 9: '01110100011000101111000010000101110',
  };
  // colours: one per glyph row, so letters get the metallic gradient of the era
  function text(s, str, x, y, k, colours, edge) {
    const t = surface(str.length * 6 * k + 5, 7 * k + 4);
    [...str].forEach((ch, n) => {
      const g = GLYPH[ch]; if (!g) return;
      for (let i = 0; i < 35; i++) if (g[i] === '1')
        for (let q = 0; q < k; q++) {
          const row = (i / 5 | 0) * k + q;
          rect(t, 2 + n * 6 * k + (i % 5) * k, 2 + row, k + 1, 1, colours[row * colours.length / (7 * k) | 0]);
        }
    });
    if (edge) { outline(t, edge); outline(t, edge); }
    blit(s, t, x, y);
    return t.w;
  }
  const textWidth = (str, k) => str.length * 6 * k - k + 4;

  return { W, H, attach, setLine, setLineRGB, flush, surface, screen, pset, rect, dither, ellipse, limb, poly, outline, blit, plane, sky, text, textWidth };
})();
