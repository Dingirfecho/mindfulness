// Everything seen on screen is drawn here by code: people, the room, the streets.
const ART = (() => {
  const G = GFX, { surface, rect, pset, ellipse, limb, poly, outline, blit, dither } = G;
  const rng = seed => () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

  // ---- Line 0: people. Shared by every scene.
  const PEOPLE = '000 102 754 633 421 311 113 352 621 667 155 034 762 531 733 512';
  const C = { ink: 1, light: [2, 3], dark: [4, 5], tan: [13, 4], black: 6, brown: 5, green: 7, red: 8, grey: 9,
    teal: [10, 11], gold: [12, 13], coral: [14, 15], navy: [6, 1], white: [9, 11], wine: [15, 5] };

  // The player first, then the five companions.
  const CAST = [
    { skin: C.light, hair: C.brown, style: 'short', top: C.coral, legs: C.navy, shoe: 9 },
    { name: 'Ada', skin: C.dark, hair: C.black, style: 'afro', top: C.gold, legs: C.wine, shoe: 6, long: 1 },
    { name: 'Teo', skin: C.light, hair: C.red, style: 'short', beard: 'full', top: C.teal, legs: C.navy, shoe: 5 },
    { name: 'Iris', skin: C.light, hair: C.grey, style: 'bun', top: C.wine, legs: C.navy, shoe: 1, long: 1 },
    { name: 'Ravi', skin: C.tan, hair: C.black, style: 'short', top: C.white, legs: C.wine, shoe: 5, scarf: 14 },
    { name: 'Noor', skin: C.tan, hair: 10, style: 'veil', top: C.coral, legs: C.navy, shoe: 9, long: 1 },
  ];

  // What the player can choose. Colours are pairs from line 0, light and shade.
  const LOOKS = {
    form: ['f', 'm', 'n'],
    skin: [C.light, [3, 13], C.tan, C.dark, [5, 1], [7, 11], [10, 11], [12, 13], [15, 5], [6, 1], [9, 10]],
    hair: ['short', 'long', 'curls', 'afro', 'bun', 'braids', 'mohawk', 'bald', 'veil'],
    tone: [6, 5, 13, 12, 8, 9, 10, 14, 7, 15],
    beard: [null, 'full', 'moustache'],
    top: ['jumper', 'tee', 'stripes', 'coat', 'overalls', 'dress', 'cocoon', 'puffer', 'blazer', 'cape', 'ruff', 'bow'],
    topc: [C.coral, C.gold, C.teal, C.wine, C.white, [8, 15], [7, 11], [6, 1]],
    legs: ['trousers', 'shorts', 'skirt', 'wide', 'balloon'],
    legc: [[6, 1, 11], [15, 5, 5], [11, 6, 10], [13, 4, 4], [9, 11, 11], [5, 1, 4]],
    shoe: [9, 6, 5, 14, 12, 10],
    sole: ['plain', 'chunky', 'boots'],
    extra: [null, 'glasses', 'scarf', 'beanie', 'flower', 'visor', 'brim', 'pearls'],
  };
  const HAUTE = { top: 6, legs: 3, sole: 1, extra: 5 };             // where the runway pieces begin in each list
  // Who the player can be. Each one comes in three forms: feminine, masculine and non-binary.
  // `is` holds the skin and the hair colour each one starts with; `hair` and `beard` hold one start for each form. The player can change it all.
  // The rest are the parts drawn on top of a person. Groups: Buddhist sutras, Thailand, Tibet and the Himalaya, fantasy.
  const BEINGS = {
    human: { group: 0, is: [0, 1], hair: [1, 0, 0], beard: [0, 1, 0] },
    apsara: { group: 0, is: [2, 0], hair: [4, 0, 1], crown: 'tiara', ribbon: 14 },
    gandharva: { group: 0, is: [6, 0], hair: [1, 0, 2], beard: [0, 2, 0], crown: 'garland', halo: 12 },
    asura: { group: 0, is: [8, 0], hair: [5, 7, 6], beard: [0, 1, 0], faces: 1, arms: 1, tusks: 1 },
    yaksha: { group: 0, is: [5, 0], hair: [1, 7, 0], beard: [0, 2, 0], crown: 'spire', tusks: 1, stare: 1 },
    garuda: { group: 0, is: [7, 9], hair: [1, 6, 7], beak: 12, wings: [15, 8, 12] },
    naga: { group: 0, is: [6, 0], hair: [1, 7, 5], beard: [0, 2, 0], hood: 1, tail: 'snake' },
    kinnari: { group: 1, is: [1, 0], hair: [4, 0, 1], crown: 'spire', wings: [12, 13, 9], tail: 'bird' },
    singha: { group: 1, is: [7, 4], hair: [7, 7, 7], mane: 1, ears: 'round', snout: [9, 5], tail: 'tuft' },
    vanara: { group: 1, is: [10, 5], hair: [1, 7, 0], beard: [0, 1, 0], crown: 'tiara', ears: 'side', snout: [3, 5], tail: 'long' },
    hatsadiling: { group: 1, is: [10, 5], hair: [5, 7, 4], ears: 'elephant', trunk: 1, wings: [15, 14, 12], crown: 'tiara' },
    nariphon: { group: 1, is: [1, 8], hair: [1, 0, 2], stem: 1 },
    phitakhon: { group: 1, is: [10, 0], hair: [1, 7, 5], mask: 1 },
    snowlion: { group: 2, is: [10, 6], hair: [7, 7, 7], mane: 1, ears: 'round', snout: [9, 1], tail: 'tuft' },
    windhorse: { group: 2, is: [10, 4], hair: [5, 7, 1], ears: 'tall', snout: [3, 5], long: 1, crest: 1, jewel: 1, tail: 'hair' },
    druk: { group: 2, is: [6, 3], hair: [1, 7, 7], beard: [0, 1, 0], horns: 'back', snout: [10, 1], mane: 1, whiskers: 1, tail: 'snake' },
    migo: { group: 2, is: [3, 5], hair: [5, 7, 4], fur: 1 },
    tsen: { group: 2, is: [8, 0], hair: [5, 7, 1], beard: [0, 1, 0], helmet: 1, stare: 1 },
    skeleton: { group: 2, is: [10, 0], hair: [1, 7, 5], skull: 1, crown: 'points' },
    stag: { group: 2, is: [3, 1], hair: [1, 7, 5], beard: [0, 1, 0], ears: 'leaf', horns: 'antlers', snout: [13, 1] },
    elf: { group: 3, is: [0, 3], hair: [5, 1, 0], ears: 'point' },
    dwarf: { group: 3, is: [1, 4], hair: [5, 0, 5], beard: [0, 1, 1], small: 2 },
    halfling: { group: 3, is: [1, 1], hair: [4, 0, 2], small: 3, ears: 'tip' },
    gnome: { group: 3, is: [0, 5], hair: [5, 0, 1], beard: [0, 1, 2], small: 4, crown: 'cone' },
    orc: { group: 3, is: [5, 0], hair: [5, 7, 6], beard: [0, 1, 0], ears: 'tip', tusks: 1 },
    goblin: { group: 3, is: [5, 0], hair: [4, 7, 6], small: 3, ears: 'point', stare: 1 },
    faun: { group: 3, is: [2, 1], hair: [1, 0, 2], beard: [0, 1, 0], ears: 'leaf', horns: 'short', tail: 'stub' },
  };
  const person = me => {
    const L = k => LOOKS[k][me[k]], top = L('top'), legs = top === 'dress' ? [...L('topc'), L('topc')[1]] : L('legc'), extra = L('extra');
    return { skin: L('skin'), hair: L('tone'), style: L('hair'), beard: L('beard'), cut: top, top: L('topc'), legs, low: top === 'dress' ? 'skirt' : L('legs'), shoe: L('shoe'), sole: L('sole'),
      long: top === 'coat' || top === 'dress' ? 1 : 0, scarf: extra === 'scarf' ? me.topc === 0 ? 10 : 14 : 0, extra, kin: BEINGS[me.kin], form: L('form') };
  };
  const NONE = {}, tri = (s, a, b, c, col) => poly(s, [a, b, c], col);

  // The parts of a being, from the side. `behind` goes under the body, the rest over the head. h is how far down the head is.
  function sideParts(s, p, h, behind) {
    const k = p.kin || NONE, [k0, k1] = p.skin, P = (pts, c) => poly(s, pts.map(([x, y]) => [x, y + h]), c), E = (x, y, a, b, c) => ellipse(s, x, y + h, a, b, c), R = (x, y, w, q, c) => rect(s, x, y + h, w, q, c);
    const L = (x0, y0, x1, y1, r, c) => limb(s, x0, y0 + h, x1, y1 + h, r, c);
    if (behind) {
      if (k.halo) { E(16, 9, 12, 12, k.halo); E(16, 9, 10.5, 10.5, 0); }
      if (k.ribbon) for (let i = 0; i < 26; i++) { const y = i * 1.3; R(6 - Math.sin(i / 25 * Math.PI) * 5 + (i > 18 ? (i - 18) * .4 : 0), y, 2, 3, i % 7 < 5 ? k.ribbon : 15); }
      if (k.hood) { E(12, 7, 9.5, 12, k0); E(10, 8, 6, 9, k1); for (const [x, y] of [[4, 0], [10, -6], [18, -6]]) { E(x, y, 3.4, 3, k0); pset(s, x + 1, y + h, 1); } }
      if (k.mane) { const f = p.form === 'f' ? 2 : 0; E(12, 10, 9 - f, 10 - f, p.hair); for (const [x, y] of [[4, 4], [3, 10], [5, 17], [10, 20]]) E(x + f, y - f / 2, 3, 3, p.hair); }
      if (k.arms) { L(15, 21, 7, 15, 1.5, p.top[1]); L(7, 15, 9, 8, 1.5, k1); }
      if (k.tail === 'snake') { L(12, 32, 6, 37, 2, k0); L(6, 37, 2, 34, 1.5, k0); L(2, 34, 3, 29, 1, k1); }
      if (k.tail === 'tuft') { L(12, 32, 5, 33, 1, k0); L(5, 33, 3, 27, 1, k0); E(3, 24, 3, 4, p.hair); }
      if (k.tail === 'long') { L(12, 32, 4, 36, 1, k0); L(4, 36, 2, 26, 1, k0); L(2, 26, 5, 22, 1, k0); }
      if (k.tail === 'hair') { L(12, 31, 5, 32, 2, p.hair); L(5, 32, 3, 43, 2, p.hair); }
      if (k.tail === 'bird') { P([[12, 30], [1, 26], [0, 31], [11, 35]], k.wings[0]); P([[12, 32], [2, 35], [4, 39], [13, 36]], k.wings[1]); }
      if (k.tail === 'stub') tri(s, [12, 30 + h], [7, 29 + h], [12, 34 + h], p.hair);
      return;
    }
    if (k.wings) { const [a, b, c] = k.wings; P([[15, 19], [6, 17], [1, 24], [2, 40], [7, 37], [12, 31]], a); P([[8, 24], [3, 27], [3, 38], [8, 33]], b); L(7, 18, 2, 24, 1, c); for (const y of [27, 31, 35]) R(3, y, 6 - (y - 27) / 3, 1, c); }
    if (k.fur) { E(16, 9, 7.5, 8, p.hair); for (const [x, y] of [[9, 5], [8, 11], [11, 16], [16, 1]]) tri(s, [x - 3, y + h + 3], [x - 2, y + h - 2], [x + 3, y + h], p.hair); R(18, 7, 5, 7, k0); R(20, 8, 1, 2, 1); R(20, 12, 3, 1, 1); }
    if (k.faces) { R(11, 8, 4, 7, k1); R(11, 10, 2, 1, 1); R(11, 13, 2, 1, 1); }
    if (k.snout) { const [a, n] = k.snout, q = k.long ? 6 : 4; E(21 + q * .3, 12, q, 3, k0); E(22 + q * .4, 13, q - 1, 2, a); R(24 + (k.long ? 3 : 0), 10, 2, 2, n); R(20, 14, 5, 1, 1); }
    if (k.beak) { P([[21, 8], [25, 9], [28, 14], [24, 13], [21, 14]], k.beak); R(21, 11, 4, 1, 13); }
    if (k.trunk) { L(22, 11, 27, 16, 2, k0); L(27, 16, 27, 23, 1.5, k0); L(27, 23, 30, 24, 1, k1); L(22, 15, 26, 14, .5, 9); }
    if (k.whiskers) { L(23, 14, 27, 18, .5, 12); L(18, 16, 19, 20, 1, 12); }
    if (k.tusks) { R(20, 14, 3, 1, 1); R(21, 11, 1, 3, 9); }
    if (k.stare) { R(19, 7, 3, 4, 9); R(20, 8, 2, 2, 1); R(18, 6, 4, 1, 1); }
    if (k.skull) { E(17, 9, 6, 6.5, k0); R(18, 7, 4, 4, 1); R(18, 14, 5, 3, k0); for (const x of [18, 20, 22]) R(x, 14, 1, 3, 1); E(12, 10, 3, 5, 14); E(12, 10, 1.6, 3.2, 12); }
    if (k.mask) { P([[13, 2], [22, 2], [24, 9], [21, 18], [13, 18]], 9); R(19, 6, 3, 3, 15); R(20, 7, 1, 1, 1); L(22, 10, 29, 13, 1.5, 15); R(18, 14, 5, 2, 1); R(19, 14, 1, 2, 12); R(21, 14, 1, 2, 12); P([[10, 3], [24, 3], [20, -7], [14, -7]], 13); for (const y of [-5, -2, 1]) R(12, y, 10, 1, 12); L(13, 3, 7, -5, 1.5, 14); }
    if (k.helmet) { P([[11, 7], [12, 1], [17, -4], [22, 1], [23, 7]], 13); R(11, 5, 12, 2, 12); R(11, 7, 3, 7, 13); L(17, -4, 17, -11, .5, 12); P([[17, -11], [9, -9], [17, -6]], 14); }
    if (k.crest) for (let i = 0; i < 9; i++) E(13 - Math.sin(i / 3) * 1.5 - i * .3, 0 + i * 2.2, 2.6, 2.4, p.hair);
    const ear = k.ears;
    if (ear === 'point') P([[17, 10], [7, 4], [14, 14]], k1);
    if (ear === 'tip') P([[17, 9], [11, 6], [15, 13]], k1);
    if (ear === 'round') { E(13, 3, 3, 3, k0); E(13, 3.6, 1.4, 1.4, 14); }
    if (ear === 'side') { E(14, 10, 3.2, 3.6, k0); E(14, 10, 1.6, 2, 3); }
    if (ear === 'tall') { P([[12, 5], [13, -5], [17, 4]], k0); }
    if (ear === 'leaf') P([[16, 8], [6, 7], [9, 12], [15, 12]], k1);
    if (ear === 'elephant') { E(11, 11, 6, 8, k0); E(10.5, 11.5, 4, 6, 14); }
    if (k.horns === 'back') { L(16, 3, 9, -3, 1.5, 12); L(9, -3, 6, -8, 1, 12); }
    if (k.horns === 'antlers') { L(16, 3, 13, -7, 1, 13); L(13, -7, 17, -12, 1, 13); L(14, -4, 8, -8, 1, 13); L(16, 0, 21, -5, 1, 13); }
    if (k.horns === 'short') { L(17, 3, 15, -3, 1.5, 9); L(15, -3, 18, -6, 1, 9); }
    if (k.crown === 'tiara' || k.crown === 'spire') { R(12, 3, 11, 2, 12); R(20, 2, 2, 2, 15); R(12, 5, 11, 1, 13); }
    if (k.crown === 'spire') { P([[13, 3], [21, 3], [18, -3], [16, -3]], 12); P([[16, -3], [18, -3], [17, -12]], 12); R(14, 0, 6, 1, 13); R(15, -3, 4, 1, 15); }
    if (k.crown === 'garland') for (let i = 0; i < 6; i++) E(12 + i * 2, 4 - (i % 2), 1.7, 1.7, i % 2 ? 12 : 14);
    if (k.crown === 'points') { R(12, 3, 11, 2, 12); for (const x of [13, 17, 21]) { E(x, 0, 1.8, 2, 9); pset(s, x, h, 1); } }
    if (k.crown === 'cone') { P([[9, 5], [24, 5], [15, -13]], 14); R(9, 4, 15, 2, 15); L(15, -10, 10, -9, 1, 14); }
    if (k.jewel) { E(17, -9, 3.6, 4, 15); tri(s, [14, h - 9], [20, h - 9], [17, h - 14], 14); E(17, -8, 2, 2, 12); }
    if (k.stem) { L(16, 3, 15, -4, 1, 7); P([[15, -3], [6, -7], [9, -1]], 7); P([[15, -2], [25, -7], [22, 0]], 7); }
  }
  // The same parts from the front. m is the middle, u rises with the breath.
  function frontParts(s, p, m, u, behind, open) {
    const k = p.kin || NONE, [k0, k1] = p.skin, both = f => { f(-1); f(1); };
    const P = (pts, c) => poly(s, pts.map(([x, y]) => [m + x, y - u]), c), E = (x, y, a, b, c) => ellipse(s, m + x, y - u, a, b, c), R = (x, y, w, q, c) => rect(s, m + x, y - u, w, q, c), L = (x0, y0, x1, y1, r, c) => limb(s, m + x0, y0 - u, m + x1, y1 - u, r, c);
    if (behind) {
      if (k.halo) { E(0, 15, 19, 19, k.halo); E(0, 15, 17, 17, 0); }
      if (k.ribbon) { E(0, 22, 27, 25, k.ribbon); E(0, 23, 24, 22.5, 0); both(d => { L(d * 26, 24, d * 30, 40, 1.5, k.ribbon); L(d * 30, 40, d * 25, 52, 1.5, 15); }); }
      if (k.wings) { const [a, b, c] = k.wings; both(d => { P([[d * 8, 32], [d * 22, 14], [d * 35, 16], [d * 34, 40], [d * 26, 54], [d * 12, 50]], a); P([[d * 12, 36], [d * 24, 26], [d * 33, 30], [d * 27, 50], [d * 14, 48]], b); L(d * 9, 31, d * 23, 14, 1, c); L(d * 23, 14, d * 34, 16, 1, c); for (const q of [0, 1, 2]) L(d * (20 + q * 5), 28 + q, d * (18 + q * 4), 48 - q * 2, .5, c); }); }
      if (k.hood) { P([[-9, 32], [-20, 14], [-12, -2], [12, -2], [20, 14], [9, 32]], k0); P([[-7, 32], [-15, 14], [-9, 3], [9, 3], [15, 14], [7, 32]], k1); for (const [x, y] of [[-19, 9], [-13, -1], [0, -6], [13, -1], [19, 9]]) { E(x, y, 4.6, 4, k0); R(x - 2, y, 1, 1, 1); R(x + 2, y, 1, 1, 1); R(x, y + 3, 1, 3, 15); } }
      if (k.mane) { const q = { f: 11, m: 15 }[p.form] ?? 13; E(0, 17, q + 1, q, p.hair); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; E(Math.cos(a) * q, 17 + Math.sin(a) * (q - 1), 4, 4, p.hair); } }
      if (k.fur) for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; E(Math.cos(a) * 11, 16 + Math.sin(a) * 11, 3.6, 3.6, p.hair); }
      if (k.arms) both(d => { L(d * 9, 34, d * 25, 30, 2, p.top[1]); L(d * 25, 30, d * 24, 17, 2, k1); R(d * 24 - 2, 14, 5, 4, k0); });
      if (k.tail === 'snake') { limb(s, m + 20, 60, m + 32, 56, 2.5, k0); limb(s, m + 32, 56, m + 31, 46, 2, k0); limb(s, m + 31, 46, m + 26, 43, 1, k1); }
      if (k.tail === 'tuft') { limb(s, m + 20, 60, m + 32, 54, 1, k0); limb(s, m + 32, 54, m + 30, 46, 1, k0); ellipse(s, m + 30, 42, 3.6, 5, p.hair); }
      if (k.tail === 'long') { limb(s, m + 20, 60, m + 33, 54, 1.5, k0); limb(s, m + 33, 54, m + 29, 38, 1.5, k0); limb(s, m + 29, 38, m + 33, 34, 1, k0); }
      if (k.tail === 'hair') { limb(s, m + 20, 58, m + 30, 52, 2, p.hair); limb(s, m + 30, 52, m + 33, 63, 2.5, p.hair); }
      if (k.tail === 'bird') for (const [x, y, c] of [[-34, 58, 0], [34, 58, 0], [-31, 65, 1], [31, 65, 1]]) limb(s, m, 56, m + x, y, 2, k.wings[c]);
      return;
    }
    if (k.faces) both(d => { E(d * 11, 18, 4.5, 7.5, k1); R(d * 12 - 1, 17, 3, 1, 1); R(d * 12 - 1, 22, 2, 1, 1); });
    if (k.fur) { E(0, 9, 9.5, 6, p.hair); both(d => E(d * 8, 17, 3, 7, p.hair)); E(0, 25, 7, 3, p.hair); R(-3, 20, 7, 2, k1); }
    if (k.snout) { const [a, n] = k.snout; E(0, 22, k.long ? 5 : 6.5, k.long ? 7 : 4.5, a); if (k.long) both(d => R(d * 2, 24, 1, 2, n)); else R(-2, 19, 5, 2, n); R(0, 22, 1, 3, 1); R(-3, k.long ? 27 : 24, 7, 1, 1); }
    if (k.beak) { P([[-6, 17], [6, 17], [2, 25], [0, 28], [-2, 25]], k.beak); R(-3, 20, 7, 1, 13); }
    if (k.trunk) { L(0, 18, 0, 30, 2.5, k0); L(0, 30, 5, 36, 2, k0); L(5, 36, 9, 34, 1.5, k1); for (const y of [22, 26, 30]) R(-2, y, 5, 1, k1); both(d => L(d * 4, 23, d * 8, 28, 1, 9)); }
    if (k.whiskers) both(d => { L(d * 5, 22, d * 13, 26, .5, 12); L(d * 13, 26, d * 14, 31, .5, 12); });
    if (k.tusks) { R(-4, 23, 9, 1, 1); both(d => R(d * 4 - (d > 0 ? 0 : 1), 20, 2, 4, 9)); }
    if (k.stare) both(d => { R(d * 4 - 3, 12, 6, 1, 1); if (open) { E(d * 4, 17, 2.6, 2.6, 9); R(d * 4 - 1, 16, 2, 2, 1); } });
    if (k.skull) { E(0, 16, 9, 9, k0); both(d => { E(d * 4, 17, 3, 3.2, 1); if (open) R(d * 4, 17, 1, 1, 12); E(d * 13, 17, 4, 7, 14); E(d * 13, 17, 2.4, 4.6, 12); }); R(0, 21, 1, 2, 1); R(-5, 24, 11, 4, k0); for (let x = -4; x < 6; x += 2) R(x, 24, 1, 4, 1); }
    if (k.mask) {
      P([[-10, 6], [10, 6], [12, 16], [7, 30], [-7, 30], [-12, 16]], 9); both(d => { E(d * 5, 15, 3.6, 3.4, 15); if (open) E(d * 5, 15, 1.6, 1.6, 1); else R(d * 5 - 2, 15, 5, 1, 1); R(d * 9 - 1, 21, 3, 3, 10); L(d * 9, 5, d * 17, -5, 1.5, 14); L(d * 17, -5, d * 15, -10, 1, 14); });
      R(-6, 24, 13, 4, 1); for (let x = -5; x < 7; x += 3) R(x, 24, 2, 2, 12); L(0, 15, 0, 23, 1.5, 15); E(0, 23, 2.4, 2, 14);
      P([[-13, 7], [13, 7], [8, -9], [-8, -9]], 13); for (const y of [-7, -3, 1, 5]) R(-8 - (y + 7) * .3, y, 17 + (y + 7) * .6, 1, 12);
    }
    if (k.helmet) { P([[-11, 11], [-9, 1], [0, -4], [9, 1], [11, 11]], 13); R(-11, 9, 23, 3, 12); both(d => R(d * 10 - 2, 12, 4, 12, 13)); L(0, -4, 0, -12, .5, 12); P([[0, -13], [11, -10], [0, -6]], 14); both(d => P([[d * 7, 1], [d * 15, -5], [d * 9, 5]], 14)); }
    if (k.crest) { E(0, 7, 4.5, 6, p.hair); P([[-3, 8], [4, 8], [1, 16]], p.hair); }
    const ear = k.ears;
    both(d => {
      if (ear === 'point') P([[d * 7, 14], [d * 20, 8], [d * 8, 21]], k0);
      if (ear === 'tip') P([[d * 7, 14], [d * 14, 10], [d * 8, 20]], k0);
      if (ear === 'round') { E(d * 9, 6, 4.4, 4.4, k0); E(d * 9, 6.5, 2.2, 2.2, 14); }
      if (ear === 'side') { E(d * 11, 16, 4, 4.6, k0); E(d * 11, 16, 2.2, 2.8, 3); }
      if (ear === 'tall') { P([[d * 3, 8], [d * 9, -6], [d * 10, 10]], k0); P([[d * 6, 6], [d * 8.6, -2], [d * 9, 7]], 3); }
      if (ear === 'leaf') P([[d * 7, 13], [d * 18, 9], [d * 19, 13], [d * 8, 18]], k1);
      if (ear === 'elephant') { E(d * 15, 17, 8, 10, k0); E(d * 15.5, 17.5, 5.4, 7.4, 14); }
      if (k.horns === 'back') { L(d * 5, 8, d * 11, -1, 1.5, 12); L(d * 11, -1, d * 10, -8, 1, 12); }
      if (k.horns === 'antlers') { L(d * 5, 8, d * 11, -4, 1, 13); L(d * 11, -4, d * 8, -11, 1, 13); L(d * 9, 0, d * 17, -5, 1, 13); L(d * 17, -5, d * 18, -10, 1, 13); }
      if (k.horns === 'short') { L(d * 5, 8, d * 7, 0, 1.5, 9); L(d * 7, 0, d * 5, -4, 1, 9); }
    });
    if (k.horns === 'antlers' || k.ears === 'round' || k.ears === 'elephant') R(-1, 8, 3, 1, k1);
    if (k.crown === 'tiara' || k.crown === 'spire') { R(-9, 8, 19, 3, 12); R(-9, 11, 19, 1, 13); P([[-4, 8], [4, 8], [0, 2]], 12); R(-1, 7, 3, 3, 15); both(d => R(d * 6, 9, 2, 1, 10)); }
    if (k.crown === 'spire') { P([[-7, 8], [7, 8], [3, 0], [-3, 0]], 12); R(-5, 4, 11, 1, 13); R(-4, 1, 9, 1, 15); P([[-2, 0], [2, 0], [0, -13]], 12); R(-1, -5, 3, 1, 13); both(d => P([[d * 8, 12], [d * 14, 4], [d * 10, 16]], 12)); }
    if (k.crown === 'garland') for (let i = -4; i < 5; i++) E(i * 2.3, 8 + Math.abs(i) * .5, 2.2, 2.2, i % 2 ? 12 : 14);
    if (k.crown === 'points') { R(-10, 8, 21, 2, 12); for (let i = -2; i < 3; i++) { const y = 3 + Math.abs(i); E(i * 5, y, 2.4, 2.8, 9); R(i * 5 - 1, y, 1, 1, 1); R(i * 5 + 1, y, 1, 1, 1); } }
    if (k.crown === 'cone') { P([[-12, 10], [12, 10], [2, -13]], 14); R(-12, 9, 25, 3, 15); E(3, -12, 2.6, 2.6, 9); }
    if (k.jewel) { E(0, -7, 5, 5, 15); P([[-4, -8], [4, -8], [0, -14]], 14); E(0, -6, 3, 3, 12); }
    if (k.stem) { L(0, 7, 0, -4, 1, 7); both(d => { P([[0, -2], [d * 13, -8], [d * 9, 1]], 7); L(0, -2, d * 9, -4, .5, 11); }); }
  }
  // Stripes and bibs only paint over cloth that is already there.
  const over = (s, x, y, w, h, on, c) => { for (let j = y | 0; j < y + h; j++) for (let i = x | 0; i < x + w; i++) if (on.includes(s.d[(j + s.up) * s.w + i])) pset(s, i, j, c); };

  // Side view, facing right. phase 0..1 is one full stride (two steps); null stands still.
  function walker(p, phase) {
    const s = surface(34, 52, 14), small = p.kin?.small || 0, len = 8 - small, a = phase == null ? 0 : phase * Math.PI * 2, move = phase == null ? 0 : 1;
    const bob = move ? Math.round(Math.abs(Math.cos(a)) * -1) + 1 + small * 2 : small * 2;
    const hx = 16, hy = 32 + bob;
    const leg = (t, c) => {
      const th = Math.sin(t) * .5 * move, bend = Math.max(0, Math.cos(t)) * .75 * move;
      const kx = hx + Math.sin(th) * len, ky = hy + Math.cos(th) * len;
      const fx = kx + Math.sin(th - bend) * len, fy = Math.min(48, ky + Math.cos(th - bend) * len);
      const bare = p.low === 'shorts' || p.low === 'skirt' || p.low === 'balloon', wide = p.low === 'wide' ? 2 : 0;
      limb(s, hx, hy, kx, ky, 2.5 + wide / 2, c); limb(s, kx, ky, fx, fy - wide / 2, (bare ? 1.5 : 2) + wide, bare ? p.skin[c === p.legs[0] ? 0 : 1] : c);
      if (p.sole === 'boots') limb(s, kx, ky, fx, fy, 2, p.shoe);
      if (p.sole === 'chunky') { rect(s, fx - 4, fy - 1, 9, 4, p.shoe); rect(s, fx - 4, fy + 2, 10, 2, p.shoe === 9 ? 10 : 9); } else rect(s, fx - 2, fy, 6, 3, p.shoe);
    };
    const big = p.cut === 'cocoon' || p.cut === 'puffer';
    const arm = (t, c) => {
      const q = Math.sin(t) * .55 * move, ex = hx + Math.sin(q) * 6, ey = 21 + bob + Math.cos(q) * 6;
      const wx = ex + Math.sin(q + .35) * 5, wy = ey + Math.cos(q + .35) * 5;
      const q0 = big ? 2.6 : 1.5; limb(s, hx, 21 + bob, ex, ey, q0, c); limb(s, ex, ey, wx, wy, q0, p.cut === 'tee' ? p.skin[c === p.top[0] ? 0 : 1] : c);
      rect(s, wx - 1, wy, 3, 3, p.skin[0]);
    };
    sideParts(s, p, bob, true);
    arm(a, p.top[1]); leg(a + Math.PI, p.legs[1]); leg(a, p.legs[0]);
    const base = p.long ? 38 - (small > 2 ? 2 : 0) : 33;
    poly(s, [[12, 18 + bob], [20, 18 + bob], [21 + (p.long ? 1 : 0), base + bob], [11 - (p.long ? 1 : 0), base + bob]], p.top[0]);
    for (let y = 19; y < base; y++) { pset(s, 12, y + bob, p.top[1]); pset(s, 13, y + bob, p.top[1]); }
    if (p.form === 'm') rect(s, 11, 19 + bob, 11, 5, p.top[0]);      // broad shoulders
    if (p.form === 'f') { rect(s, 20, 21 + bob, 2, 4, p.top[0]); for (const x of [11, 20, 21]) rect(s, x, 27 + bob, 1, 3, 0); }      // chest and waist
    rect(s, 12, base - 1 + bob, 9, 1, p.top[1]);
    if (p.cut === 'stripes') for (let y = 21; y < base; y += 4) over(s, 11, y + bob, 12, 2, p.top, p.top[0] === 9 ? 10 : 9);
    if (p.cut === 'overalls') { rect(s, 13, 25 + bob, 8, 9, p.legs[0]); rect(s, 18, 18 + bob, 2, 7, p.legs[0]); pset(s, 18, 25 + bob, 12); }
    if (p.cut === 'coat') { rect(s, 20, 19 + bob, 1, 8, 9); pset(s, 19, 30 + bob, 12); pset(s, 19, 34 + bob, 12); }
    if (p.cut === 'cocoon') { ellipse(s, 16, 28 + bob, 9, 10, p.top[0]); over(s, 6, 19 + bob, 5, 19, [p.top[0]], p.top[1]); }
    if (p.cut === 'puffer') { ellipse(s, 16, 26 + bob, 8.5, 8.5, p.top[0]); for (let y = 21; y < 35; y += 4) over(s, 6, y + bob, 20, 1, p.top, p.top[1]); }
    if (p.cut === 'blazer') { poly(s, [[8, 17 + bob], [24, 17 + bob], [19, 27 + bob], [22, 36 + bob], [10, 36 + bob], [13, 27 + bob]], p.top[0]); over(s, 8, 18 + bob, 5, 18, [p.top[0]], p.top[1]); pset(s, 18, 28 + bob, 12); }
    if (p.cut === 'bow') { poly(s, [[12, 24 + bob], [3, 17 + bob], [2, 30 + bob]], p.top[0]); poly(s, [[12, 25 + bob], [5, 42 + bob], [10, 40 + bob]], p.top[1]); rect(s, 10, 23 + bob, 4, 4, p.top[1]); }
    if (p.low === 'balloon') { ellipse(s, 16.5, 37 + bob, 9.5, 6.5, p.legs[0]); for (const x of [10, 15, 20]) over(s, x, 34 + bob, 1, 9, [p.legs[0]], p.legs[1]); }
    if (p.low === 'skirt') { const x = move ? Math.round(Math.abs(Math.sin(a)) * 2) : 0; poly(s, [[12, 30 + bob], [21, 30 + bob], [24 + x, Math.min(46, 42 + bob)], [9 - x, Math.min(46, 42 + bob)]], p.legs[0]); over(s, 7, 31 + bob, 7, 12, [p.legs[0]], p.legs[1]); }
    rect(s, 14, 15 + bob, 5, 4, p.skin[1]);
    // head
    const y = bob;
    ellipse(s, 17, 10 + y, 5.4, 6.2, p.skin[0]);
    rect(s, 22, 10 + y, 2, 2, p.skin[0]); pset(s, 20, 9 + y, C.ink); pset(s, 20, 10 + y, C.ink);
    pset(s, 20, 14 + y, p.skin[1]); pset(s, 19, 14 + y, p.skin[1]);
    const h = p.hair;
    if (p.style === 'afro') { ellipse(s, 14, 7 + y, 7.5, 7, h); rect(s, 18, 7 + y, 4, 7, p.skin[0]); pset(s, 20, 9 + y, 1); pset(s, 20, 10 + y, 1); }
    else if (p.style === 'veil') {
      ellipse(s, 15, 9 + y, 7, 7.5, h); rect(s, 10, 12 + y, 9, 8, h); rect(s, 10, 18 + y, 11, 3, 11);
      rect(s, 18, 6 + y, 4, 8, p.skin[0]); pset(s, 20, 9 + y, 1); pset(s, 20, 10 + y, 1);
    } else if (p.style === 'mohawk') { poly(s, [[12, 6 + y], [12, 1 + y], [21, 1 + y], [22, 5 + y]], h); rect(s, 11, 4 + y, 3, 6, h); }
    else if (p.style !== 'bald') {
      if (p.style === 'curls') { ellipse(s, 14, 7 + y, 6, 5.6, h); ellipse(s, 11, 12 + y, 3, 3, h); rect(s, 18, 7 + y, 4, 7, p.skin[0]); pset(s, 20, 9 + y, 1); pset(s, 20, 10 + y, 1); }
      rect(s, 12, 4 + y, 9, 3, h); rect(s, 13, 3 + y, 7, 1, h); rect(s, 11, 5 + y, 5, 6, h); rect(s, 21, 5 + y, 1, 2, h);
      pset(s, 15, 11 + y, p.skin[1]); pset(s, 16, 11 + y, p.skin[1]);
      if (p.style === 'bun') { ellipse(s, 9.5, 5 + y, 3, 3, h); }
      if (p.style === 'long') { rect(s, 10, 8 + y, 5, 14, h); rect(s, 9, 12 + y, 2, 9, h); }
      if (p.style === 'braids') { limb(s, 12, 10 + y, 10, 23 + y, 1.5, h); rect(s, 9, 23 + y, 3, 1, 12); rect(s, 9, 24 + y, 2, 2, h); }
    }
    if (p.beard === 'full') { rect(s, 16, 13 + y, 6, 4, h); rect(s, 18, 13 + y, 3, 1, p.skin[1]); }
    if (p.beard === 'moustache') rect(s, 19, 12 + y, 4, 2, h);
    sideParts(s, p, bob, false);
    if (!p.kin?.skull && !p.kin?.mask) {
      if (p.form === 'f') { pset(s, 21, 8 + y, C.ink); pset(s, 22, 7 + y, C.ink); if (!p.beard && !p.kin?.beak && !p.kin?.trunk) rect(s, 20, 14 + y, 2, 1, 15); }
      if (p.form === 'm') rect(s, 19, 7 + y, 3, 1, C.ink);
    }
    if (p.extra === 'glasses') { rect(s, 14, 9 + y, 5, 1, C.ink); rect(s, 18, 8 + y, 5, 4, C.ink); rect(s, 19, 9 + y, 3, 2, 9); }
    if (p.extra === 'beanie') { rect(s, 12, 1 + y, 9, 4, 12); rect(s, 13, y, 7, 1, 12); rect(s, 11, 4 + y, 12, 3, 13); }
    if (p.extra === 'flower') { ellipse(s, 14, 6 + y, 2.6, 2.6, 14); rect(s, 13, 5 + y, 2, 2, 12); }
    if (p.extra === 'visor') { rect(s, 15, 8 + y, 9, 4, C.ink); rect(s, 18, 9 + y, 5, 1, 10); }
    if (p.extra === 'brim') { rect(s, 12, y - 3, 10, 6, C.black); rect(s, 12, 2 + y, 10, 1, 12); ellipse(s, 16, 4 + y, 14, 1.6, C.black); }
    if (p.extra === 'pearls') for (let x = 13; x < 21; x += 2) rect(s, x, 17 + y + (x > 15 ? 1 : 0), 1, 2, 9);
    if (big) { rect(s, 12, 14 + y, 10, 5, p.top[0]); rect(s, 12, 14 + y, 3, 5, p.top[1]); }
    if (p.cut === 'ruff') for (const [q, c] of [[0, 9], [1, p.top[0]]]) for (let x = 10; x < 25; x += 4) ellipse(s, x + q * 2, 17 + y + q * 3, 2.6, 2, c);
    if (p.scarf) { rect(s, 13, 17 + y, 8, 3, p.scarf); rect(s, 11, 19 + y, 3, 8, p.scarf); }
    arm(a + Math.PI, p.top[1]);
    if (p.cut === 'cape') { poly(s, [[13, 16 + bob], [21, 16 + bob], [28, 40 + bob], [4, 40 + bob]], p.top[0]); for (const [x0, x1] of [[14, 8], [16, 14], [18, 21]]) limb(s, x0, 22 + bob, x1, 39 + bob, .5, p.top[1]); rect(s, 12, 15 + bob, 9, 3, p.top[1]); }
    return outline(s, C.ink);
  }
  const FRAMES = 12;
  const walkers = CAST.map(p => ({
    stand: walker(p, null),
    walk: Array.from({ length: FRAMES }, (_, i) => walker(p, i / FRAMES)),
  }));

  // Front view, eyes closed. b 0..3 is how full the lungs are.
  // pose: cushion, pigeon (on a chair, one shin across), squat (hips on a rolled mat), seiza, table (hidden from the waist down)
  function sitter(p, b, open, pose = 'cushion') {
    const s = surface(72, 88, 16), m = 36, up = b > 1 ? 1 : 0, [l0, l1] = p.legs, [c0, c1] = p.top, [k0, k1] = p.skin, bare = p.low === 'shorts' || p.low === 'skirt' || p.low === 'balloon', wide = p.low === 'wide' ? 2 : 0;
    const big = p.cut === 'cocoon' || p.cut === 'puffer' ? 2 : p.cut === 'blazer' ? .6 : 0;
    frontParts(s, p, m, up, true, open);
    if (pose === 'cushion') {
      ellipse(s, m, 64, 25, 6, 15); ellipse(s, m, 62, 25, 5, 14); rect(s, m - 20, 61, 40, 1, 12);
      ellipse(s, m, 56 - wide / 2, 27, 6.5 + wide, l0);                              // crossed legs
      limb(s, m - 22, 56, m + 6, 60, 3 + wide / 2, bare ? k0 : l0); limb(s, m + 22, 56, m - 6, 60, 3 + wide / 2, bare ? k1 : p.legs[2] ?? 11);
      rect(s, m + 5, 59, 8, 4, k1); rect(s, m - 13, 59, 8, 4, k0);
    } else if (pose === 'pigeon') {
      rect(s, m - 16, 24, 3, 60, 42); rect(s, m + 14, 24, 3, 60, 42); rect(s, m - 16, 26, 32, 4, 41); rect(s, m - 16, 38, 32, 3, 41);
      rect(s, m - 18, 58, 37, 5, 41); rect(s, m - 18, 62, 37, 2, 42);
    } else if (pose === 'squat') {
      ellipse(s, m, 63, 17, 5, 15); ellipse(s, m - 1, 62, 16, 4, 14); rect(s, m + 13, 60, 1, 5, 12);
    } else if (pose === 'seiza') { ellipse(s, m, 65, 27, 5, 15); ellipse(s, m, 64, 27, 4.4, 14); }
    const w = ({ f: 9.4, m: 13 }[p.form] ?? 11) + b * .7, y0 = 29 - up, hip = 9 + b * .4, waist = p.form === 'f' ? 6.6 + b * .4 : (w + hip) / 2;
    poly(s, [[m - w, y0 + 2], [m - w + 4, y0], [m + w - 4, y0], [m + w, y0 + 2], [m + waist, 45], [m + hip, 55], [m - hip, 55], [m - waist, 45]], c0);
    for (let y = y0 + 4; y < 55; y++) dither(s, m + (p.form === 'f' ? 3 : 5), y, p.form === 'f' ? 4 : 5, 1, c1);
    if (p.form === 'f') for (const x of [-6, 2]) rect(s, m + x, 39 - up, 5, 1, c1);
    if (p.cut === 'stripes') for (let y = y0 + 5; y < 54; y += 6) over(s, m - 14, y, 29, 3, p.top, c0 === 9 ? 10 : 9);
    if (p.cut === 'overalls') { rect(s, m - 7, 41, 15, 15, l0); rect(s, m - 7, y0 + 1, 3, 41 - y0, l0); rect(s, m + 5, y0 + 1, 3, 41 - y0, l0); rect(s, m - 3, 45, 7, 5, l1); pset(s, m - 6, 42, 12); pset(s, m + 6, 42, 12); }
    if (p.cut === 'coat') { poly(s, [[m - 4, y0], [m + 5, y0], [m + 1, 42]], 9); rect(s, m, 42, 1, 13, c1); for (const y of [44, 50]) pset(s, m + 3, y, 12); }
    if (p.cut === 'dress') rect(s, m - 9, 47, 19, 2, c1);
    if (p.cut === 'cocoon') { ellipse(s, m, 45, w + 6, 14, c0); for (let y = 32; y < 58; y++) over(s, m + 8, y, 12, 1, [c0], y % 2 ? c1 : c0); rect(s, m, 34, 1, 24, c1); }
    if (p.cut === 'puffer') { ellipse(s, m, 43, w + 5, 14, c0); for (let y = 35; y < 57; y += 6) over(s, m - 20, y, 41, 1, p.top, c1); rect(s, m, 32, 1, 25, 12); }
    if (p.cut === 'blazer') { poly(s, [[m - w - 7, y0 - 1], [m + w + 7, y0 - 1], [m + 8, 46], [m + 12, 57], [m - 12, 57], [m - 8, 46]], c0); poly(s, [[m - 5, y0 - 1], [m + 6, y0 - 1], [m, 45]], 9); for (const k of [-1, 1]) poly(s, [[m + k * 5, y0 - 1], [m + k * 12, y0 + 5], [m, 46]], c1); rect(s, m, 47, 2, 2, 12); }
    if (p.low === 'balloon' && pose !== 'table') { ellipse(s, m, 57, 24, 8, l0); for (const x of [-15, -8, 0, 8, 15]) limb(s, m + x * .7, 53, m + x, 63, .5, l1); }
    const foot = (x, y) => { rect(s, x, y, 10, 4, p.shoe); if (p.sole === 'chunky') { rect(s, x - 2, y - 1, 14, 4, p.shoe); rect(s, x - 2, y + 2, 14, 3, p.shoe === 9 ? 10 : 9); } };
    // arm from the shoulder through the elbow to the hand; k is -1 on the left of the screen
    const arm = (k, ex, ey, hx, hy) => { const c = k < 0 ? c0 : c1; limb(s, m + k * (w - 1 + big), y0 + 4, m + ex, ey, 2.5 + big, c); limb(s, m + ex, ey, m + hx, hy, 2 + big, p.cut === 'tee' ? k < 0 ? k0 : k1 : c); rect(s, m + hx - 3, hy, 6, 4, k < 0 ? k0 : k1); };
    if (pose === 'pigeon') {
      limb(s, m + 7, 58, m + 9, 63, 4, l1); limb(s, m + 9, 63, m + 9, 79, 3 + wide, p.sole === 'boots' ? p.shoe : bare ? k1 : l1); foot(m + 5, 80);
      limb(s, m - 5, 57, m - 21, 61, 4, l0); limb(s, m - 21, 63, m + 1, 62, 3, bare ? k0 : l0); rect(s, m + 2, 59, 8, 5, k0);
      arm(-1, -19, 45, -18, 55); arm(1, 16, 46, 5, 55);
    } else if (pose === 'squat') {
      for (const k of [-1, 1]) { const c = k < 0 ? l0 : l1; limb(s, m + k * 6, 56, m + k * 20, 44, 3.5, c); limb(s, m + k * 20, 44, m + k * 17, 64, 3 + wide / 2, p.sole === 'boots' ? p.shoe : bare ? k < 0 ? k0 : k1 : c); foot(m + k * 17 - 5, 65); }
      arm(-1, -11, 46, -6, 61); arm(1, 11, 46, 6, 61);
    } else if (pose === 'seiza') {
      for (const k of [-1, 1]) { const c = k < 0 ? l0 : l1; limb(s, m + k * 7, 54, m + k * 8, 60, 6, c); ellipse(s, m + k * 8, 61, 7, 5, c); }
      rect(s, m, 54, 1, 11, l1); arm(-1, -16, 44, -8, 52); arm(1, 16, 44, 8, 52);
    } else if (pose === 'table') { arm(-1, -19, 44, -9, 51); arm(1, 19, 44, 9, 51); }
    else { arm(-1, -18, 45, -18, 52); arm(1, 18, 45, 18, 52); }
    if (p.cut === 'cape') { poly(s, [[m - 8, y0 - 1], [m + 8, y0 - 1], [m + 29, 58], [m - 29, 58]], c0); for (const [x0, x1] of [[-5, -20], [-3, -9], [3, 9], [5, 20]]) limb(s, m + x0, y0 + 4, m + x1, 57, .7, c1); poly(s, [[m, y0 + 8], [m + 4, 58], [m - 4, 58]], l0); }
    // head
    if (p.style === 'long') { ellipse(s, m, 15 - up, 11.5, 11, p.hair); rect(s, m - 11, 15 - up, 23, 22, p.hair); over(s, m - 5, 30, 11, 8, [p.hair], c0); }
    rect(s, m - 3, 25 - up, 6, 6, k1);
    if (p.style === 'veil') { ellipse(s, m, 17 - up, 12.5, 13, p.hair); poly(s, [[m - 12, 18], [m + 12, 18], [m + 14, 33], [m - 14, 33]], p.hair); rect(s, m - 12, 31, 25, 2, 11); }
    if (p.style === 'bun') ellipse(s, m, 2 - up, 4.5, 3.6, p.hair);
    ellipse(s, m, 17 - up, 8.5, 9.5, k0); if (p.form === 'm') rect(s, m - 7, 20 - up, 15, 5, k0);      // a square jaw
    if (p.style !== 'veil') { rect(s, m - 10, 16 - up, 2, 4, k0); rect(s, m + 8, 16 - up, 2, 4, k1); }
    if (p.style === 'afro') { ellipse(s, m, 10 - up, 14, 10, p.hair); ellipse(s, m, 18 - up, 8, 8, k0); }
    if (p.style === 'curls') { for (const [x, y, q] of [[-8, 9, 5], [-4, 5, 5], [2, 4, 5], [7, 8, 5], [-10, 15, 3.5], [10, 15, 3.5]]) ellipse(s, m + x, y - up, q, q, p.hair); ellipse(s, m, 18 - up, 8, 8, k0); }
    if (p.style === 'veil') rect(s, m - 8, 7 - up, 17, 4, p.hair);
    else if (p.style === 'mohawk') poly(s, [[m - 3, 13 - up], [m - 4, 1], [m + 4, 1], [m + 3, 13 - up]], p.hair);
    else if (p.style !== 'bald') {
      ellipse(s, m, 11 - up, 9.4, 6.5, p.hair); rect(s, m - 9, 11 - up, 2, 5, p.hair); rect(s, m + 8, 11 - up, 2, 5, p.hair);
      rect(s, m - 5, 13 - up, 11, 4, k0); rect(s, m - 2, 12 - up, 9, 2, k0);
    }
    if (p.style === 'braids') for (const k of [-1, 1]) { limb(s, m + k * 9, 14 - up, m + k * 11, 36, 2, p.hair); rect(s, m + k * 11 - 2, 36, 4, 2, 12); rect(s, m + k * 11 - 1, 38, 3, 3, p.hair); }
    if (p.beard === 'full') { ellipse(s, m, 24 - up, 7, 4.5, p.hair); rect(s, m - 8, 18 - up, 2, 6, p.hair); rect(s, m + 7, 18 - up, 2, 6, p.hair); }
    for (const x of [m - 4, m + 4]) if (open) rect(s, x - 1, 16 - up, 2, 3, C.ink); else { rect(s, x - 1, 18 - up, 3, 1, k0 === 5 ? 4 : k0 === 6 ? 9 : k0 > 5 ? 1 : C.brown); }   // closed eyes
    pset(s, m, 20 - up, k1); pset(s, m + 1, 20 - up, k1);
    rect(s, m - 2, 23 - up, 5, 1, k1);
    if (p.beard === 'moustache') { rect(s, m - 4, 21 - up, 9, 2, p.hair); }
    frontParts(s, p, m, up, false, open);
    if (!p.kin?.skull && !p.kin?.mask) {
      const dark = k0 === 5 || k0 === 6 ? 9 : C.ink;
      if (p.form === 'f') { for (const k of [-1, 1]) { pset(s, m + k * 6, 17 - up, dark); pset(s, m + k * 7, 16 - up, dark); } if (!p.beard && !p.kin?.beak && !p.kin?.trunk && !p.kin?.snout) { rect(s, m - 2, 23 - up, 5, 1, k0 === 15 ? 14 : 15); rect(s, m - 1, 24 - up, 3, 1, k0 === 15 ? 14 : 15); } }
      if (p.form === 'm') for (const x of [m - 6, m + 3]) rect(s, x, 14 - up, 4, 1, dark);
    }
    if (p.extra === 'glasses') { for (const x of [m - 8, m + 1]) { rect(s, x, 14 - up, 7, 1, C.ink); rect(s, x, 20 - up, 7, 1, C.ink); rect(s, x, 14 - up, 1, 7, C.ink); rect(s, x + 6, 14 - up, 1, 7, C.ink); } rect(s, m - 1, 16 - up, 2, 1, C.ink); }
    if (p.extra === 'beanie') { ellipse(s, m, 8 - up, 10.4, 7, 12); rect(s, m - 10, 9 - up, 21, 4, 13); for (let x = m - 9; x < m + 11; x += 3) rect(s, x, 9 - up, 1, 4, 4); }
    if (p.extra === 'flower') { ellipse(s, m - 8, 8 - up, 4.2, 4.2, 14); ellipse(s, m - 8, 8 - up, 1.6, 1.6, 12); }
    if (p.extra === 'visor') { rect(s, m - 10, 14 - up, 21, 6, C.ink); rect(s, m - 8, 15 - up, 17, 2, 11); rect(s, m - 7, 15 - up, 6, 1, 10); }
    if (p.extra === 'brim') { ellipse(s, m, 3 - up, 10, 8, C.black); rect(s, m - 10, 5 - up, 21, 3, 12); ellipse(s, m, 9 - up, 25, 3, C.black); }
    if (p.extra === 'pearls') for (let i = -4; i < 5; i++) { ellipse(s, m + i * 2.2, 33 - Math.abs(i) * .9, 1, 1, 9); if (i % 2) pset(s, m + i * 2.2, 37 - Math.abs(i), 9); }
    if (big >= 2) { poly(s, [[m - 11, 24], [m + 11, 24], [m + 14, 40], [m - 14, 40]], c0); rect(s, m - 11, 24, 23, 1, c1); if (p.cut === 'puffer') rect(s, m - 12, 29, 25, 1, c1); }
    if (p.cut === 'ruff') for (const [y, q, c] of [[32, 17, c0], [28, 14, 9]]) for (let i = -3; i < 4; i++) { ellipse(s, m + i * q / 3, y - Math.abs(i) * .6, 3.4, 3, c); rect(s, m + i * q / 3, y - Math.abs(i) * .6, 1, 3, c === 9 ? 10 : c1); }
    if (p.cut === 'bow') { for (const k of [-1, 1]) { poly(s, [[m, 35], [m + k * 19, 26], [m + k * 19, 45]], c0); poly(s, [[m + k * 3, 35], [m + k * 15, 31], [m + k * 15, 39]], c1); poly(s, [[m, 36], [m + k * 12, 56], [m + k * 5, 57]], c0); } rect(s, m - 3, 32, 7, 7, 12); }
    if (p.scarf) { rect(s, m - 6, 27, 13, 4, p.scarf); rect(s, m + 3, 30, 4, 11, p.scarf); }
    return outline(s, C.ink);
  }
  const posed = {};                                               // drawn once, when first needed
  const figure = (who, pose, b = 0, open = false) => posed[[who, pose, b, open]] ??= sitter(CAST[who], b, open, pose);
  const sitters = [0, 1, 2, 3].map(b => figure(0, 'cushion', b));
  // The player's own look, drawn again only when it changes.
  let worn = '';
  function dress(me) {
    if (worn === (worn = JSON.stringify(me))) return;
    const p = CAST[0] = person(me);
    walkers[0] = { stand: walker(p, null), walk: Array.from({ length: FRAMES }, (_, i) => walker(p, i / FRAMES)) };
    for (const k in posed) if (k.startsWith('0,')) delete posed[k];
    for (const b of sitters.keys()) sitters[b] = figure(0, 'cushion', b);
  }
  const css = i => { const c = PEOPLE.split(' ')[i]; return `rgb(${[...c].map(v => Math.round(v * 255 / 7)).join(' ')})`; };
  function portrait(me) {                                         // head and shoulders on a small canvas
    const s = sitter(person(me), 1, true), c = document.createElement('canvas'); c.width = 56; c.height = 56;
    const x = c.getContext('2d');
    for (let j = 0; j < 56; j++) for (let i = 0; i < 56; i++) { const v = s.d[(j + 2) * s.w + i + 8]; if (v) { x.fillStyle = css(v); x.fillRect(i, j, 1, 1); } }
    return c;
  }
  // The wardrobe: the player twice their size, sitting and walking.
  function drawLook(t, still) {
    const S = G.screen, twice = (f, x, y) => { for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) { const c = f.d[j * f.w + i]; if (c) rect(S, x + i * 2, y + (j - f.up) * 2, 2, 2, c); } };
    G.sky(16, 8, 0, 176); ellipse(S, 160, 116, 74, 74, 25); ellipse(S, 160, 116, 66, 66, 24);
    for (let y = 122; y < 176; y += 8) rect(S, 80, y, 160, 1 + (y - 122) / 14, 23);
    rect(S, 0, 176, 320, 48, 32); for (let i = -8; i < 9; i++) limb(S, 160 + i * 22, 176, 160 + i * 60, 224, .5, 33); for (const y of [176, 184, 197, 214]) rect(S, 0, y, 320, 1, 33);
    ellipse(S, 96, 202, 62, 9, 34, true); ellipse(S, 236, 202, 26, 5, 34, true);
    const w = walkers[0];
    twice(figure(0, 'cushion', still ? 1 : Math.round((Math.sin(t * .9) + 1) * 1.5), true), 24, 64);
    twice(still ? w.stand : w.walk[Math.floor(t / 1.5 * FRAMES) % FRAMES], 202, 102);
  }
  const ada = [0, 1, 2, 3].map(b => figure(1, 'cushion', b)), adaTalks = figure(1, 'cushion', 1, true);

  // ---- The room
  // 16-23 dawn sky, 24 far roofs, 25 near roofs, 26 lit window, 27 cloud, 28-29 sun
  // 32-34 wall, 35 skirting, 36-39 floor, 40-42 wood, 43-44 curtain, 45-47 linen
  // 48-51 rug and aura, 52-54 plant, 55-56 pot, 57-60 books, 61-62 lamp, 63 light on floor
  const ROOM = {
    sky: [                                                       // night, dawn, day
      '001 001 102 102 103 113 213 314 102 001 763 113 677 566 000 667',
      '203 213 313 413 523 633 743 754 212 101 763 765 776 764 000 313',
      '145 146 256 256 367 367 477 577 356 234 356 777 777 775 000 256'],
    walls: '324 435 213 212 412 523 301 634 512 623 301 635 524 777 667 556',
    things: '513 624 735 302 142 253 031 641 420 256 742 632 415 773 763 634',
  };
  const rgb = str => str.split(' ').map(c => [+c[0], +c[1], +c[2]]);
  const SKY = ROOM.sky.map(rgb), WALLS = rgb(ROOM.walls), OBJECTS = rgb(ROOM.things), FOLK = rgb(PEOPLE);
  // p: 0 night, .5 dawn, 1 day
  function paintRoom(p) {
    const k = Math.min(1, p * 2) | 0, t = p * 2 - k, a = SKY[k], b = SKY[Math.min(2, k + 1)];
    G.setLineRGB(1, a.map((c, i) => c.map((v, q) => v + (b[i][q] - v) * t)));
    const dim = low => (c, i) => { const m = low + (1 - low) * p; return [c[0] * m, c[1] * m, c[2] * (m + .1 * (1 - p))]; };
    G.setLineRGB(0, FOLK.map(dim(.72))); G.setLineRGB(2, WALLS.map(dim(.5)));
    G.setLineRGB(3, OBJECTS.map((c, i) => i === 13 || i === 14 ? c : dim(.55)(c, i)));   // the lamp stays lit
  }
  const room = (() => {
    const s = surface(320, 224);
    rect(s, 0, 0, 320, 150, 32);
    for (let x = 0; x < 320; x += 16) { rect(s, x, 0, 1, 146, 34); for (let y = 8; y < 146; y += 16) { pset(s, x + 8, y, 33); pset(s, x + 7, y + 1, 33); pset(s, x + 9, y + 1, 33); pset(s, x + 8, y + 2, 33); } }
    rect(s, 0, 144, 320, 6, 35); rect(s, 0, 144, 320, 1, 33);
    rect(s, 0, 150, 320, 74, 36);
    for (let i = 0, y = 150; y < 224; i++) {                      // floorboards widen towards us
      const h = 5 + i * 2; rect(s, 0, y, 320, 1, 38); dither(s, 0, y + 1, 320, 1, 37);
      for (let x = (i * 53) % 90; x < 320; x += 90 + i * 6) rect(s, x, y, 1, h, 38);
      y += h;
    }
    // window opening (0 = see through)
    rect(s, 96, 14, 128, 96, 41); rect(s, 100, 18, 120, 88, 0);
    rect(s, 158, 18, 4, 88, 41); rect(s, 100, 58, 120, 3, 41); rect(s, 158, 18, 1, 88, 40); rect(s, 100, 60, 120, 1, 42);
    rect(s, 90, 108, 140, 6, 40); rect(s, 90, 113, 140, 2, 42);
    // curtains
    rect(s, 76, 8, 168, 3, 42); ellipse(s, 76, 9, 3, 3, 41); ellipse(s, 244, 9, 3, 3, 41);
    for (let i = 0; i < 26; i++) for (const side of [0, 1]) {
      const x = side ? 238 - i : 82 + i, len = 118 - Math.max(0, i - 12) * 1.5 | 0;
      rect(s, x, 11, 1, len, [43, 43, 44, 44, 43][i % 5]);
    }
    // shelf and books
    rect(s, 14, 60, 54, 4, 40); rect(s, 14, 63, 54, 2, 42); rect(s, 14, 100, 54, 4, 40); rect(s, 14, 103, 54, 2, 42);
    const r = rng(7);
    for (const y of [60, 100]) for (let x = 17; x < 58;) { const w = 3 + r() * 4 | 0, h = 16 + r() * 12 | 0, c = 57 + (r() * 4 | 0); rect(s, x, y - h, w, h, c); rect(s, x, y - h + 3, w, 1, 62); rect(s, x + w - 1, y - h, 1, h, 42); x += w; }
    // bed
    rect(s, 0, 128, 70, 34, 41); rect(s, 0, 122, 66, 16, 45); rect(s, 0, 134, 70, 14, 46); dither(s, 0, 140, 70, 6, 47); rect(s, 66, 118, 6, 48, 40); rect(s, 71, 118, 2, 48, 42);
    ellipse(s, 14, 121, 15, 6, 45); ellipse(s, 14, 123, 15, 4, 46);
    // table, lamp, plant
    rect(s, 254, 118, 50, 4, 40); rect(s, 254, 121, 50, 2, 42); rect(s, 258, 122, 4, 40, 41); rect(s, 296, 122, 4, 40, 41);
    rect(s, 291, 98, 2, 20, 42); rect(s, 286, 116, 12, 2, 42); poly(s, [[285, 98], [299, 98], [295, 84], [289, 84]], 61); rect(s, 285, 97, 15, 1, 62);
    // calendar sheet
    rect(s, 252, 34, 52, 26, 47); rect(s, 251, 33, 52, 26, 45); rect(s, 251, 33, 52, 7, 41); rect(s, 262, 31, 2, 4, 42); rect(s, 290, 31, 2, 4, 42);
    rect(s, 262, 108, 14, 10, 55); rect(s, 262, 108, 14, 2, 62); rect(s, 272, 110, 4, 8, 56);
    // rug
    ellipse(s, 160, 196, 92, 20, 51); ellipse(s, 160, 195, 88, 18, 48); ellipse(s, 160, 195, 78, 15.5, 51); ellipse(s, 160, 195, 75, 14.5, 49);
    return s;
  })();
  const roofs = (() => {
    const s = surface(128, 40), r = rng(21);
    for (let x = 0; x < 128;) { const w = 9 + r() * 13 | 0, h = 14 + r() * 24 | 0; rect(s, x, 40 - h, w, h, 24); x += w; }
    for (let x = 0; x < 128;) { const w = 12 + r() * 16 | 0, h = 5 + r() * 14 | 0; rect(s, x, 40 - h, w, h, 25); for (let i = 2; i < w - 2; i += 4) for (let y = 3; y < h - 2; y += 4) if (r() < .35) rect(s, x + i, 40 - h + y, 2, 2, 26); x += w; }
    return s;
  })();
  // parts of the seated body, for the body scan: boxes inside the 72 x 72 figure
  const PARTS = [[[25, 1, 23, 14]], [[31, 24, 11, 7]], [[22, 28, 29, 8]], [[14, 33, 12, 19], [47, 33, 12, 19]], [[13, 50, 11, 8], [49, 50, 11, 8]],
    [[26, 31, 21, 12]], [[26, 43, 21, 12]], [[6, 49, 60, 12]], [[21, 57, 30, 8]]];
  function glow(S, body, x, y, part, t) {
    const amount = .5 + .5 * Math.sin(t * 1.5);
    for (const [bx, by, w, h] of PARTS[part]) for (let j = by; j < by + h; j++) for (let i = bx; i < bx + w; i++) {
      const c = body.d[(j + body.up) * body.w + i];
      if (c > 1 && ((i + j) % 2 === 0 || amount > .45)) pset(S, x + i, y + j, 12);
    }
  }
  const LEAVES = [[1, -28], [-6, -22], [7, -20], [-10, -13], [11, -11], [-3, -14], [5, -15], [-1, -34]];
  // b: breath 0..1, t: seconds, p: time of day 0..1, days: practice days done,
  // ada: 0 no, 1 sitting beside, 2 talking. scan: part of the body, or null
  function drawRoom({ b, t, still, p, days, ada: guest, scan }) {
    const S = G.screen;
    G.sky(16, 8, 18, 106);
    if (p < .45) for (let i = 0; i < 26; i++) if (i / 26 > p * 1.6) pset(S, 101 + i * i * 31 % 118, 19 + i * i * 17 % 47, 31);
    const sun = p > .3, sy = sun ? 112 - (p - .3) / .7 * 72 : 34 + p * 200;    // the moon goes down, the sun comes up
    if (!sun) { ellipse(S, 128, sy, 8, 8, 28); ellipse(S, 131.5, sy - 2, 7, 7, 17); } else { ellipse(S, 133, sy, 13, 13, 29); ellipse(S, 132, sy - 1, 11, 11, 28); }
    const cx = still ? 0 : t * 1.5 % 200;
    for (const [x, y, w] of [[20, 34, 20], [90, 46, 14], [150, 30, 17]]) { const u = 90 + (x + cx) % 200; ellipse(S, u, y, w, 3, 27); ellipse(S, u + 4, y - 3, w * .5, 3, 27); }
    blit(S, roofs, 96, 68);
    // the building across the street
    rect(S, 170, 40, 46, 66, 24); rect(S, 168, 38, 50, 4, 25);
    for (const [x, y, on] of [[176, 48], [198, 48, 1], [176, 88, 1], [198, 88]]) rect(S, x, y, 9, 9, on ? 26 : 25);
    rect(S, 182, 62, 20, 20, 25); rect(S, 184, 64, 16, 16, days >= 3 ? 26 : 25);
    if (days >= 3) { rect(S, 191, 64, 1, 16, 25); rect(S, 184, 79, 16, 1, 25); }
    if (days >= 5 && !guest) { ellipse(S, 192, 69, 3.4, 3.4, 25); rect(S, 188, 73, 9, 7, 25); }
    if (days === 6) { const w = still ? 0 : Math.sin(t * 5) * 2; limb(S, 197, 75, 198 + w, 67, 1, 25); }
    if (days < 3) { rect(S, 186, 66, 2, 3, 24); }
    blit(S, room, 0, 0);
    for (let i = 0; i < 7; i++) { rect(S, 255 + i * 6.6, 45, 5, 8, 46); if (i < days) { rect(S, 255 + i * 6.6, 45, 5, 8, 53); rect(S, 256 + i * 6.6, 47, 3, 4, 52); } }
    LEAVES.slice(0, 2 + Math.min(6, days)).forEach(([dx, dy]) => { limb(S, 269, 108, 269 + dx, 108 + dy, 1, 54); ellipse(S, 269 + dx, 107 + dy, 3.5, 5, 52); ellipse(S, 268 + dx, 106 + dy, 1.6, 3, 53); });
    if (days >= 7) for (const [x, y] of [[-1, -38], [-12, -18], [13, -16]]) { ellipse(S, 269 + x, 107 + y, 3, 3, 57); rect(S, 268 + x, 106 + y, 2, 2, 61); }
    if (p < .55) { ellipse(S, 292, 92, 22 - p * 14, 18 - p * 12, 62, true); rect(S, 287, 88, 11, 9, 61); }
    const R = 34 + b * 44, k = Math.round(b * 3), x = guest ? 88 : 124;
    ellipse(S, 160, 195, R + 8, (R + 8) * .19, 50, true); ellipse(S, 160, 195, R, R * .19, 50);
    blit(S, sitters[k], x, 126);
    if (scan != null) glow(S, sitters[k], x, 126, scan, still ? 1 : t);
    if (guest) blit(S, guest === 2 ? adaTalks : ada[k], 160, 126);
  }

  // ---- The city. One set of colour slots, repainted for each street.
  // 16-23 sky, 24 far skyline, 25 far lights, 26 mid roofs, 27 mid lights, 28-29 sun or moon, 30 cloud, 31 star
  // 32-34 wall A (mid, shade, light), 35-37 wall B, 38 dark glass, 39-40 lit glass, 41-42 wood, 43-44 awning, 45-46 paint, 47 line
  // 48-51 pavement (mid, light, shade, kerb), 52-53 road, 54-56 leaf, 57 trunk, 58-59 glow, 60-61 metal, 62-63 water
  const GROUND = '666 777 444 555 223 334 142 363 021 311 774 763 234 456 256 577';
  const CITY = {
    avenue: ['102 203 304 414 524 634 743 753 213 652 202 541 776 765 645 777', '345 233 456 424 313 535 113 752 774 311 201 612 766 046 267 102', '434 545 323 656 112 223 132 253 021 211 774 763 334 556 156 477'],
    alley: ['013 114 124 235 345 456 566 677 234 453 223 442 776 765 677 777', '046 034 157 324 213 435 112 652 773 412 301 713 776 167 376 101', '444 555 333 666 223 334 143 364 032 311 774 763 334 556 156 577'],
    market: ['313 413 423 533 643 753 763 774 423 763 312 752 777 775 775 777', '743 632 754 654 543 765 212 763 775 421 311 612 776 145 367 201', '643 754 532 765 323 434 243 463 132 311 775 764 434 656 256 577'],
    park: ['145 156 256 266 367 477 577 677 354 465 243 354 777 775 777 777', '243 132 354 233 122 344 122 462 674 421 311 623 776 256 477 021', '654 765 543 776 253 264 142 363 031 311 775 774 334 556 156 577'],
    patio: ['256 266 367 367 477 577 677 777 356 667 245 356 777 775 777 777', '764 653 775 742 631 753 134 763 775 421 311 612 776 256 477 311', '633 744 522 411 422 533 253 364 142 310 775 763 445 667 256 577'],
    plaza: ['224 325 425 535 645 654 764 775 424 664 313 653 777 765 776 777', '753 642 764 652 541 763 213 763 775 421 311 513 776 246 467 201', '654 765 543 776 434 545 142 363 031 311 775 764 434 656 156 577'],
  };
  const LOOK = ['102 113 203 304 415 515 624 733 762 773 000 000 000 000 000 000', '201 412 100 000 000 000 000 000 000 000 000 000 000 000 000 000', '000'];
  const DREAM = {
    1: '102 104 206 316 427 547 667 776 315 773 205 763 677 467 756 777',
    2: '416 304 527 156 045 267 103 763 776 603 402 726 776 067 377 102',
    3: '325 446 214 567 103 214 056 277 034 304 777 773 325 547 046 377',
  };

  const skyline = seed => {
    const s = surface(512, 90), r = rng(seed);
    for (let x = 0; x < 512;) {
      const w = 14 + r() * 26 | 0, h = 26 + r() * 58 | 0;
      rect(s, x, 90 - h, Math.min(w, 512 - x), h, 24);
      if (r() < .3) rect(s, x + w / 2, 90 - h - 6, 1, 6, 24);
      for (let i = 3; i < w - 3; i += 4) for (let y = 4; y < h - 8; y += 5) if (r() < .22) rect(s, x + i, 90 - h + y, 1, 2, 25);
      x += w;
    }
    return s;
  };
  const far = skyline(5);
  const mid = (() => {
    const s = surface(512, 80), r = rng(11);
    for (let x = 0; x < 512;) {
      const w = 26 + r() * 40 | 0, h = 22 + r() * 40 | 0;
      rect(s, x, 80 - h, Math.min(w, 512 - x), h, 26);
      if (r() < .4) { rect(s, x + 5, 80 - h - 8, 9, 8, 26); rect(s, x + 6, 80 - h - 1, 1, 3, 26); }
      for (let i = 4; i < w - 5; i += 7) for (let y = 5; y < h - 8; y += 9) if (r() < .3) rect(s, x + i, 80 - h + y, 3, 4, 27);
      x += w;
    }
    return s;
  })();
  const grove = (() => {
    const s = surface(512, 80), r = rng(3);
    for (let i = 0; i < 46; i++) { const x = i * 11.2, h = 24 + r() * 28; for (const q of [-512, 0, 512]) ellipse(s, x + q, 80 - h * .4, 13 + r() * 4, h * .62, 26); }
    for (let i = 0; i < 90; i++) { const x = r() * 512, y = 34 + r() * 40; if (s.d[(y | 0) * 512 + (x | 0)]) dither(s, x, y, 5, 3, 27); }
    return s;
  })();

  const GROUND_Y = 158, STREET_W = 1040;
  function windowAt(s, x, y, w, h, r, lit) {
    rect(s, x - 1, y - 1, w + 2, h + 2, 47);
    const on = r() < lit; rect(s, x, y, w, h, on ? 39 : 38);
    if (on) rect(s, x, y, w, 2, 40); else { pset(s, x + 1, y + 1, 46); pset(s, x + 2, y + 1, 46); }
    rect(s, x + (w >> 1), y, 1, h, 47); rect(s, x - 2, y + h + 1, w + 4, 2, 44);
  }
  function building(s, x, w, h, r, o) {
    const c = r() < .5 ? 32 : 35, y = GROUND_Y - h;
    rect(s, x, y, w, h, c); rect(s, x + w - 4, y, 4, h, c + 1); rect(s, x, y, 2, h, c + 2);
    rect(s, x - 2, y, w + 3, 4, c + 2); rect(s, x - 2, y + 4, w + 3, 2, c + 1);
    if (o.brick) for (let j = y + 9; j < GROUND_Y; j += 5) for (let i = x + 4 + (j % 2) * 5; i < x + w - 8; i += 11) if (r() < .5) rect(s, i, j, 5, 1, c + 1);
    const shop = o.shop && w > 40, floor = shop ? 46 : 34;
    const cols = Math.max(1, (w - 8) / 18 | 0), gap = w / cols;
    for (let j = y + 13; j < GROUND_Y - floor - 14; j += 25)
      for (let i = 0; i < cols; i++) windowAt(s, x + gap * (i + .5) - 5 | 0, j, 9, 13, r, o.lit);
    if (shop) {
      const aw = r() < .5 ? 43 : 45;
      rect(s, x + 5, GROUND_Y - 32, w - 26, 24, 47); rect(s, x + 6, GROUND_Y - 31, w - 28, 22, 39); rect(s, x + 6, GROUND_Y - 31, w - 28, 4, 40);
      for (let i = x + 9; i < x + w - 26; i += 7) { rect(s, i, GROUND_Y - 15, 5, 6, [43, 45, 41, 34][r() * 4 | 0]); }
      for (let i = 0; i < w - 6; i++) { const k = (i / 5 | 0) % 2; rect(s, x + 3 + i, GROUND_Y - 42, 1, 9 + (i % 5 === 2 ? 2 : i % 5 === 0 ? 0 : 1), k ? 44 : aw); }
      door(s, x + w - 18, r);
    } else { door(s, x + (w >> 1) - 6, r); if (w > 46) { windowAt(s, x + 8, GROUND_Y - 25, 9, 12, r, o.lit); windowAt(s, x + w - 18, GROUND_Y - 25, 9, 12, r, o.lit); } }
  }
  function door(s, x) {
    rect(s, x - 1, GROUND_Y - 28, 14, 28, 47); rect(s, x, GROUND_Y - 27, 12, 27, 41); rect(s, x + 2, GROUND_Y - 24, 8, 9, 42); rect(s, x + 2, GROUND_Y - 12, 8, 9, 42);
    pset(s, x + 10, GROUND_Y - 13, 40); rect(s, x - 3, GROUND_Y - 2, 18, 2, 49);
  }
  function arcade(s, x, w, h) {
    const y = GROUND_Y - h;
    rect(s, x, y, w, h, 32); rect(s, x, y, w, 4, 34); rect(s, x, y + 4, w, 2, 33); rect(s, x, y + 40, w, 3, 34); rect(s, x, y + 43, w, 1, 33);
    for (let i = x + 8; i + 22 < x + w; i += 30) {
      ellipse(s, i + 11, GROUND_Y - 34, 11, 12, 38); rect(s, i, GROUND_Y - 34, 22, 34, 38); rect(s, i + 22, GROUND_Y - 40, 2, 40, 33); rect(s, i - 2, GROUND_Y - 40, 2, 40, 34);
      ellipse(s, i + 11, GROUND_Y - 24, 3, 4, 40); rect(s, i + 6, y + 14, 10, 16, 38); ellipse(s, i + 11, y + 14, 5, 5, 38); rect(s, i + 11, y + 10, 1, 20, 33); rect(s, i + 4, y + 30, 14, 2, 34);
    }
  }
  function hedge(s, r) {
    for (let x = -6; x < STREET_W; x += 9) { const h = 17 + r() * 7; ellipse(s, x, GROUND_Y - h * .45, 9, h * .6, 54); ellipse(s, x - 2, GROUND_Y - h * .7, 4, 3, 55); dither(s, x - 4, GROUND_Y - 6, 10, 5, 56); }
    for (let i = 0; i < 90; i++) { const x = r() * STREET_W, y = GROUND_Y - 4 - r() * 14; rect(s, x, y, 2, 2, [43, 40, 44][r() * 3 | 0]); }
  }
  const streets = {};
  function street(kind) {
    if (streets[kind]) return streets[kind];
    const s = surface(STREET_W, 224), r = rng({ avenue: 31, alley: 47, market: 59, park: 71, plaza: 83 }[kind]);
    if (kind === 'park') hedge(s, r);
    else if (kind === 'plaza') { for (let x = 0; x < STREET_W;) { const w = 158 + (r() * 3 | 0) * 30; if (r() < .65) arcade(s, x, w, 92); else building(s, x, w * .6 | 0, 108, r, { lit: .5, shop: 1 }), x -= w * .4 | 0; x += w; } }
    else for (let x = -6; x < STREET_W;) {
      const o = { avenue: { w: 54, dw: 50, h: 116, dh: 60, lit: .55, shop: r() < .4 }, alley: { w: 60, dw: 60, h: 130, dh: 30, lit: .3, brick: 1 }, market: { w: 58, dw: 34, h: 70, dh: 40, lit: .45, shop: 1 } }[kind];
      const w = o.w + r() * o.dw | 0; building(s, x, w, o.h + r() * o.dh | 0, r, o); x += w + (kind === 'market' && r() < .3 ? 8 : 0);
    }
    if (kind === 'market') for (let x = 0; x < STREET_W; x++) { const u = x % 104 / 104, y = 84 + 26 * (u * (1 - u)) * 4 * .5 | 0; pset(s, x, y, 47); if (x % 13 === 6) { ellipse(s, x, y + 3, 2, 2, 58); pset(s, x, y + 3, 40); } }
    // pavement and road
    const park = kind === 'park';
    rect(s, 0, GROUND_Y, STREET_W, 44, 48); rect(s, 0, GROUND_Y, STREET_W, 1, 50); dither(s, 0, GROUND_Y + 1, STREET_W, 2, 50);
    if (park) for (let i = 0; i < 700; i++) pset(s, r() * STREET_W, GROUND_Y + 4 + r() * 38, r() < .5 ? 49 : 50);
    else for (let j = 0, y = GROUND_Y + 5; y < GROUND_Y + 42; j++) { const h = 6 + j * 2; rect(s, 0, y, STREET_W, 1, 50); for (let x = j % 2 * 14; x < STREET_W; x += 28) { rect(s, x, y, 1, h, 50); rect(s, x + 1, y + 1, 26, 1, 49); } y += h; }
    rect(s, 0, 200, STREET_W, 3, 51); rect(s, 0, 203, STREET_W, 2, 50); rect(s, 0, 205, STREET_W, 19, park ? 54 : 52);
    if (park) for (let i = 0; i < 1500; i++) { const x = r() * STREET_W, y = 205 + r() * 19; rect(s, x, y, 1, 2, r() < .6 ? 55 : 56); }
    else for (let x = 0; x < STREET_W; x += 48) rect(s, x, 214, 24, 2, 53);
    return streets[kind] = s;
  }

  // ---- Things worth looking at. x is their centre on screen; dream shows their other life.
  const THINGS = {
    lamp(S, x, t, d) {
      rect(S, x - 1, 88, 3, 82, 60); rect(S, x - 1, 88, 1, 82, 61); rect(S, x - 5, 167, 11, 4, 60); rect(S, x - 3, 163, 7, 4, 60);
      ellipse(S, x, 82, 17, 15, 59, true); rect(S, x - 7, 72, 15, 2, 60); rect(S, x - 4, 69, 9, 3, 60);
      if (d) { ellipse(S, x, 82, 11, 7.5, 58); const k = Math.sin(t * .8) * 4; if (t % 5 > .18) { ellipse(S, x + k, 82, 4.5, 5, 45); ellipse(S, x + k, 82, 2, 2.5, 1); pset(S, x + k - 1, 80, 44); } else rect(S, x - 9, 82, 19, 1, 1); }
      else { rect(S, x - 5, 74, 11, 14, 58); rect(S, x - 5, 74, 2, 14, 40); }
    },
    tree(S, x, t, d) {
      const w = d ? Math.sin(t * 1.1) * 3 : 0;
      limb(S, x, 168, x, 116, 4, 57); limb(S, x, 132, x - 15, 106, 2, 57); limb(S, x, 128, x + 15, 102, 2, 57); rect(S, x + 2, 118, 2, 50, 1); rect(S, x - 8, 166, 17, 3, 57);
      for (const [a, b, q] of [[-20, 96, 17], [18, 94, 18], [0, 80, 21], [-9, 104, 15], [10, 106, 14]]) ellipse(S, x + a + w, b, q, q * .8, 56);
      for (const [a, b, q] of [[-21, 92, 14], [17, 90, 15], [-1, 76, 18]]) ellipse(S, x + a + w, b, q, q * .75, 54);
      for (const [a, b, q] of [[-25, 86, 6], [12, 84, 7], [-7, 68, 8]]) ellipse(S, x + a + w, b, q, q * .6, 55);
      if (d) { rect(S, x - 5, 134, 3, 3, 44); rect(S, x + 2, 134, 3, 3, 44); pset(S, x - 4, 135, 1); pset(S, x + 3, 135, 1); ellipse(S, x, 146, 2.5, 2 + Math.sin(t * 3) * 1.4, 1);
        for (let i = 0; i < 3; i++) { const u = (t * .35 + i / 3) % 1; rect(S, x + 10 + u * 26, 144 - u * 34 + Math.sin(u * 9) * 3, 2, 2, 44); } }
    },
    bike(S, x, t, d) {
      const y = d ? -16 + Math.sin(t * 1.3) * 5 : 0;
      if (d) for (let i = 0; i < 4; i++) for (let k = -34; k < 34; k++) if ((k + i) % 2) pset(S, x + k, 161 + i * 3 + Math.sin(k * .25 + t * 2 + i) * 1.5, 62 + i % 2);
      for (const a of [-13, 13]) for (let i = 0; i < 40; i++) { const q = i * Math.PI / 20; rect(S, x + a + Math.cos(q) * 9, 160 + y + Math.sin(q) * 9, 1, 1, 1); if (i % 5 === 0) limb(S, x + a, 160 + y, x + a + Math.cos(q + t * (d ? 1 : 0)) * 8, 160 + y + Math.sin(q + t * (d ? 1 : 0)) * 8, .5, 61); }
      limb(S, x - 13, 160 + y, x - 6, 147 + y, 1, 43); limb(S, x - 6, 147 + y, x + 9, 147 + y, 1, 43); limb(S, x - 6, 147 + y, x - 1, 160 + y, 1, 43); limb(S, x - 13, 160 + y, x - 1, 160 + y, 1, 43); limb(S, x - 1, 160 + y, x + 9, 147 + y, 1, 43); limb(S, x + 13, 160 + y, x + 8, 142 + y, 1, 60);
      rect(S, x - 10, 143 + y, 9, 2, 1); rect(S, x + 5, 140 + y, 8, 2, 1);
    },
    mural(S, x, t, d) {
      rect(S, x - 36, 94, 72, 56, 47); rect(S, x - 35, 95, 70, 54, 45);
      ellipse(S, x + 16, 110, 9, 9, 40); for (let i = 0; i < 3; i++) for (let k = -35; k < 35; k++) rect(S, x + k, 136 + i * 5 + Math.sin(k * .2 + i + (d ? t * 2 : 0)) * 2, 1, 2, i % 2 ? 46 : 44);
      const u = d ? (t * 9) % 96 - 48 : -10, v = d ? Math.sin(t * 2) * 5 : 0, clip = q => Math.abs(q) < 33 || d;   // the fish leaves the wall in the dream
      if (clip(u)) { ellipse(S, x + u, 122 + v, 13, 7, 43); poly(S, [[x + u - 11, 122 + v], [x + u - 21, 115 + v], [x + u - 21, 129 + v]], 43); rect(S, x + u + 6, 119 + v, 2, 2, 44); for (let i = 0; i < 3; i++) rect(S, x + u - 5 + i * 4, 118 + v, 1, 8, 40); }
    },
    cafe(S, x, t, d) {
      const n = d ? 3 : 1;
      rect(S, x - 11, 148, 23, 3, 44); rect(S, x - 11, 151, 23, 1, 47); rect(S, x, 152, 2, 15, 60); rect(S, x - 6, 167, 14, 2, 60);
      for (const k of [-22, 20]) { rect(S, x + k - 4, 156, 10, 2, 43); rect(S, x + k + (k < 0 ? -4 : 4), 144, 2, 24, 43); rect(S, x + k + (k < 0 ? 4 : -4), 158, 2, 10, 43); }
      rect(S, x - 4, 143, 7, 5, 49); rect(S, x + 3, 144, 2, 3, 49); rect(S, x - 4, 143, 7, 1, 57);
      for (let q = 0; q < n; q++) for (let i = 0; i < 26; i++) { const y = 141 - i * (d ? 2.2 : 1); if ((i + t * 6 | 0) % 5) rect(S, x - 1 + (q - (n - 1) / 2) * i * .5 + Math.sin(i * .35 + t * 2 + q * 2) * (1 + i * (d ? .22 : .08)), y, d ? 2 : 1, 1, 44); }
      if (d) for (let i = 0; i < 5; i++) { const q = t * .4 + i * 1.26; rect(S, x + Math.cos(q) * 22, 92 + Math.sin(q) * 8, 3, 3, 40); }
    },
    fountain(S, x, t, d) {
      ellipse(S, x, 164, 42, 9, 50); ellipse(S, x, 161, 42, 8, 49); ellipse(S, x, 160, 37, 6, 62); rect(S, x - 4, 124, 9, 36, 49); rect(S, x + 2, 124, 3, 36, 50); ellipse(S, x, 124, 18, 4, 49); ellipse(S, x, 123, 15, 2.5, 62);
      const top = d ? 60 : 98;
      for (let i = 0; i < 90; i++) {                             // in the dream the water climbs
        const u = ((i * .618 + t * .7) % 1), side = i % 2 ? 1 : -1, k = d ? 1 - u : u, a = (i % 5) / 5;
        const q = k * k, px = x + side * (3 + k * (12 + a * 22)), py = top + (1 - (1 - k * 1.6) ** 2) * -14 + q * (158 - top) + 14;
        rect(S, px, py, 1, 2, i % 3 ? 63 : 62);
      }
    },
    cat(S, x, t, d) {
      const c = d ? 40 : 1, y = 0, tail = Math.sin(t * 1.4) * 4;
      if (d) { ellipse(S, x, 152, 26, 24, 59, true); }
      ellipse(S, x, 161 + y, 7, 8, c); ellipse(S, x + 3, 149, 6, 5.5, c); poly(S, [[x - 2, 147], [x - 1, 140], [x + 3, 145]], c); poly(S, [[x + 4, 145], [x + 8, 140], [x + 9, 148]], c);
      limb(S, x - 5, 167, x - 14, 163, 1.5, c); limb(S, x - 14, 163, x - 15 + tail, 152, 1.5, c); rect(S, x - 1, 167, 9, 2, c);
      if (t % 4 > .2) { rect(S, x + 1, 148, 2, 2, d ? 45 : 40); rect(S, x + 6, 148, 2, 2, d ? 45 : 40); }
      if (d) { rect(S, x - 3, 157, 2, 2, 44); rect(S, x + 2, 162, 1, 1, 44); rect(S, x - 1, 165, 1, 1, 44); }
    },
    laundry(S, x, t, d) {
      for (let i = -52; i <= 52; i++) pset(S, x + i, 78 + (1 - (i / 52) ** 2) * 6, 47);
      [[-38, 43], [-14, 44], [10, 45], [32, 40]].forEach(([a, c], n) => {
        const y = 78 + (1 - (a / 52) ** 2) * 6, sway = i => Math.sin(t * (d ? 2 : 1.2) + n + i * .12) * i * (d ? .16 : .07);
        for (let i = 0; i < 24; i++) rect(S, x + a - 7 + sway(i), y + i, 14, 1, c);
        for (let i = 0; i < 7; i++) { rect(S, x + a - 11 + sway(i) - (d ? Math.sin(t * 3 + n) * 3 : 0), y + i, 5, 1, c); rect(S, x + a + 6 + sway(i) + (d ? Math.sin(t * 3 + n) * 3 : 0), y + i, 5, 1, c); }
        if (d) { rect(S, x + a - 4 + sway(8), y + 8, 2, 2, 1); rect(S, x + a + 2 + sway(8), y + 8, 2, 2, 1); }
      });
    },
  };
  const FOUND_IN = { avenue: ['lamp', 'bike', 'tree'], alley: ['mural', 'laundry', 'cat'], market: ['cafe', 'cat', 'bike'], park: ['tree', 'cat', 'lamp'], plaza: ['fountain', 'lamp', 'cafe'] };

  function paint(kind, dream) {
    G.setLine(0, PEOPLE);
    const p = kind === 'look' ? LOOK : CITY[kind];
    [1, 2, 3].forEach((l, i) => G.setLine(l, dream ? DREAM[l] : p[i]));
  }
  // cam: scroll in pixels, things: [{type, x}] in street pixels, people: [{i, x, y, phase, flip}]
  function drawCity(o) {
    const S = G.screen, { kind, cam, t, dream, still } = o;
    const wave = dream && !still ? amp => y => Math.sin(y * .11 + t * 1.6) * amp : () => null;
    G.sky(16, 8, 0, 170);
    if (dream || kind === 'avenue') for (let i = 0; i < 40; i++) { const x = i * 83 % 320, y = i * 37 % 80; if (still || (t * 1.5 + i) % 7 > .5) pset(S, x, y, 31); }
    ellipse(S, 248, dream ? 40 : 52, dream ? 24 : 15, dream ? 24 : 15, 29); ellipse(S, dream ? 244 : 247, dream ? 37 : 51, dream ? 19 : 12, dream ? 19 : 12, 28);
    for (const [x, y, w] of [[30, 30, 26], [170, 22, 20], [300, 44, 30]]) { const u = ((x - cam * .08 - (still ? 0 : t * 2)) % 400 + 400) % 400 - 40; ellipse(S, u, y, w, 4, 30); ellipse(S, u + 6, y - 4, w * .5, 4, 30); ellipse(S, u - 8, y - 2, w * .4, 3, 30); }
    G.plane(far, cam * .2, 70, true, wave(5));
    G.plane(kind === 'park' ? grove : mid, cam * .45, 82, true, wave(2.5));
    G.plane(street(kind), cam, 0, false);
    for (const q of o.things) { const x = q.x - cam; if (x > -60 && x < 380) THINGS[q.type](S, Math.round(x), still ? 1 : t, dream); }
    for (const p of [...o.people].sort((a, b) => a.y - b.y)) {
      const w = walkers[p.i], f = p.phase == null ? w.stand : w.walk[Math.floor(p.phase * FRAMES) % FRAMES];
      ellipse(S, p.x, p.y, 10, 2.5, kind === 'park' ? 50 : 52, true); blit(S, f, p.x - 17, p.y - 51, p.flip);
    }
    if (o.mark != null) { const y = 48 + (still ? 0 : Math.sin(t * 4) * 3), x = Math.round(o.mark - cam); poly(S, [[x - 6, y], [x + 6, y], [x, y + 8]], 1); poly(S, [[x - 4, y + 1], [x + 4, y + 1], [x, y + 6]], 12); }
  }
  // ---- The courtyard, week 2
  let yard;
  function patio() {
    const s = surface(320, 224), r = rng(17);
    rect(s, 0, 30, 320, 128, 32); rect(s, 0, 26, 320, 5, 37); rect(s, 0, 31, 320, 2, 33);
    for (let i = 0; i < 46; i++) { const x = r() * 320, y = 38 + r() * 112, w = 6 + r() * 18; rect(s, x, y, w, 1, r() < .5 ? 33 : 34); }
    for (let y = 134; y < 158; y += 8) for (let x = (y / 8 % 2) * 9 - 9; x < 320; x += 18) { rect(s, x, y, 17, 7, 35); rect(s, x, y + 6, 17, 1, 36); }
    rect(s, 0, 132, 320, 2, 37);
    // door
    ellipse(s, 48, 92, 21, 20, 36); rect(s, 27, 92, 42, 66, 36); ellipse(s, 48, 93, 17, 17, 41); rect(s, 31, 93, 34, 65, 41); rect(s, 47, 78, 2, 80, 42);
    for (const x of [35, 52]) { rect(s, x, 98, 9, 22, 42); rect(s, x, 128, 9, 22, 42); }
    rect(s, 44, 122, 2, 4, 61);
    // floor tiles, larger towards us
    for (let j = 0, y = 158; y < 224; j++) { const h = 6 + j * 3, w = 26 + j * 9; for (let i = -9; i < 9; i++) rect(s, 160 + (i - .5) * w, y, w, h, (i + j) % 2 ? 48 : 49); rect(s, 0, y, 320, 1, 50); y += h; }
    rect(s, 0, 158, 320, 2, 51);
    // ivy on the right
    for (let i = 0; i < 260; i++) { const y = 30 + r() * 124, x = 322 - r() * (14 + (154 - y) * .28); ellipse(s, x, y, 3.4, 2.6, [54, 56, 54, 55][r() * 4 | 0]); }
    // pots
    for (const [x, y, k] of [[12, 172, 1], [84, 166, .8], [250, 166, .9], [300, 176, 1.2]]) {
      for (let i = 0; i < 26; i++) ellipse(s, x + (r() - .5) * 26 * k, y - 18 * k - r() * 20 * k, 3.4, 3.8, [54, 56, 55][r() * 3 | 0]);
      for (let i = 0; i < 4; i++) rect(s, x + (r() - .5) * 22 * k, y - 20 * k - r() * 16 * k, 3, 3, [43, 40, 44][r() * 3 | 0]);
      poly(s, [[x - 9 * k, y - 16 * k], [x + 9 * k, y - 16 * k], [x + 6 * k, y + 2], [x - 6 * k, y + 2]], 35); rect(s, x - 10 * k, y - 18 * k, 20 * k + 1, 4, 37);
    }
    return s;
  }
  // days: poems on the line. who: companions standing. pose: null seated on the cushion. flip: the other leg. both: Ada does it too
  function drawPatio({ b, t, still, days, pose, flip, scan, who = [], talk }) {
    const S = G.screen, k = Math.round(b * 3); yard ??= patio();
    G.sky(16, 8, 0, 34); blit(S, yard, 0, 0);
    for (const x of [100, 156, 212]) {                             // upstairs windows; the middle one opens on day 3
      const open = x === 156 && days >= 3;
      rect(S, x - 2, 42, 32, 30, 37); rect(S, x, 44, 28, 26, open ? 39 : 38); rect(S, x + 13, 44, 2, 26, 41); rect(S, x - 4, 71, 36, 3, 34);
      if (open) { rect(S, x - 12, 44, 9, 26, 43); rect(S, x + 31, 44, 9, 26, 43); if (!who.includes(3)) { ellipse(S, x + 14, 58, 5, 6, 2); ellipse(S, x + 14, 53, 6, 4, 9); ellipse(S, x + 14, 48, 3, 2.4, 9); rect(S, x + 7, 64, 15, 6, 15); } }
      else for (let y = 46; y < 69; y += 3) { rect(S, x + 1, y, 11, 1, 46); rect(S, x + 16, y, 11, 1, 46); }
    }
    const sag = x => 88 + (1 - ((x - 160) / 150) ** 2) * 12;       // the clothesline
    for (let x = 72; x < 312; x++) pset(S, x, sag(x), 47);
    for (let i = 0; i < Math.min(14, days * 2 - (days > 0 ? 1 : 0)); i++) {
      const x = 88 + i * 16, y = sag(x), c = [44, 40, 58, 46][i % 4], sway = j => still ? 0 : Math.sin(t * 1.3 + i * .9) * j * .1;
      for (let j = 0; j < 14; j++) rect(S, x - 5 + sway(j), y + j, 10, 1, c);
      for (let j = 4; j < 12; j += 3) rect(S, x - 3 + sway(j), y + j, j === 10 ? 4 : 6, 1, 47);
      rect(S, x - 1, y - 2, 2, 5, 42);
    }
    for (const i of who) { const x = { 1: 258, 2: 286, 3: 34 }[i]; ellipse(S, x, 196, 10, 2.5, 50, true); blit(S, walkers[i].stand, x - 17, 145, x > 160); }
    const g = who.includes(1), R = 30 + b * 34;
    ellipse(S, 160, 201, R + 8, (R + 8) * .17, 58, true); ellipse(S, 160, 201, R, R * .17, 58, true);
    const f = figure(0, pose || 'cushion', k), y = pose === 'pigeon' ? 120 : 138;
    blit(S, f, 124, y, flip);
    if (scan != null) glow(S, f, 124, y, scan, still ? 1 : t);
    return g;
  }

  // ---- The table at the market, weeks 3 and 4
  const plates = {};
  function plate(kind, left) {                                     // left 0..4: how much is still there
    if (plates[[kind, left]]) return plates[[kind, left]];
    const s = surface(44, 34), m = 22;
    if (kind === 0) { rect(s, m - 9, 13, 18, 15, 44); rect(s, m + 9, 16, 5, 2, 44); rect(s, m + 12, 17, 2, 7, 44); rect(s, m + 9, 23, 5, 2, 44); rect(s, m + 5, 14, 3, 14, 34); ellipse(s, m, 13, 8.6, 2.6, left ? 57 : 34); }
    if (kind === 1) { ellipse(s, m, 20, 10, 9.5, 43); ellipse(s, m - 4, 16, 3, 3, 44); rect(s, m, 6, 2, 6, 57); ellipse(s, m + 5, 8, 4, 2, 54); }
    if (kind === 2) { ellipse(s, m, 21, 16, 8, 57); ellipse(s, m, 19, 15.5, 7.5, 35); for (const x of [-8, -1, 6]) limb(s, m + x, 15, m + x + 3, 20, 1, 34); }
    if (kind === 3) { rect(s, m - 14, 14, 28, 14, 42); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) rect(s, m - 13 + i * 7, 15 + j * 6.6, 6, 5, 57); }
    if (kind === 4) { ellipse(s, m, 22, 15, 6.5, 45); ellipse(s, m, 19, 14.5, 3.6, 46); if (left) { ellipse(s, m, 18.5, 12, 2.6, 58); rect(s, m - 5, 17, 2, 2, 54); rect(s, m + 3, 18, 2, 2, 43); } }
    if (kind > 0 && kind < 4) for (let i = 0; i < 4 - left; i++) ellipse(s, m + 17 - i * 9, 17 + (i % 2) * 4, 6.5, 11, 0);   // bites
    if (kind > 0 && kind < 4 && !left) { rect(s, m - 9, 26, 2, 1, 57); rect(s, m + 3, 27, 2, 1, 57); rect(s, m - 2, 25, 1, 1, 57); }
    ellipse(s, m, 30, 20, 3, 0);
    return plates[[kind, left]] = outline(s, 1);
  }
  // group: everyone is at the long table. who: companions standing behind when you eat on your own
  function drawTable({ b, t, still, group, food, left = 4, who = [], open }) {
    const S = G.screen, k = Math.round(b * 3);
    drawCity({ kind: 'market', cam: 300, things: [], people: [], t, still });
    for (const i of who) blit(S, walkers[i].stand, { 1: 22, 2: 54, 3: 86, 4: 214, 5: 262 }[i] - 17, 132, i > 3);
    const seats = group ? [[2, 32], [1, 83], [0, 134], [3, 185], [4, 236], [5, 287]] : [[0, 160]];
    for (const [i, x] of seats) blit(S, figure(i, 'table', i ? 1 : k, !!i && !!open), x - 36, 127);
    const x0 = group ? 0 : 84, w = group ? 320 : 152;
    rect(S, x0, 181, w, 1, 47); rect(S, x0, 182, w, 11, group ? 44 : 41); rect(S, x0, 192, w, 1, 47);
    if (group) { rect(S, 0, 193, 320, 24, 34); for (let x = 0; x < 320; x += 20) { poly(S, [[x, 193], [x + 20, 193], [x + 10, 203]], 43); rect(S, x + 10, 204, 1, 13, 33); } rect(S, 0, 217, 320, 1, 47); }
    else { rect(S, x0, 193, w, 4, 42); for (const x of [x0 + 6, x0 + w - 12]) { rect(S, x, 197, 6, 27, 42); rect(S, x, 197, 2, 27, 41); } }
    if (group) for (const [i, x] of seats) { ellipse(S, x, 187, 12, 3.4, 45); ellipse(S, x, 186.4, 11, 2.8, 46); if (left) { rect(S, x - 2, 183, 5, 4, i % 2 ? 57 : 43); pset(S, x - 1, 184, 44); } }
    else if (food != null) {
      const f = plate(food, left); blit(S, f, 138, 160);
      if ((food === 0 || food === 4) && left) for (let i = 0; i < 20; i++) if ((i + (still ? 0 : t * 6) | 0) % 5) for (const q of [-4, 4]) pset(S, 160 + q + Math.sin(i * .4 + (still ? 0 : t * 1.6) + q) * (1 + i * .12), 170 - i, 44);
    }
  }
  return { paint, paintRoom, drawRoom, drawCity, CAST, FOUND_IN, drawPatio, drawTable, LOOKS, HAUTE, BEINGS, dress, portrait, css, drawLook, STREETS: Object.keys(CITY).filter(k => FOUND_IN[k]), walkers, sitters };
})();
