// The journey. Each screen is a step of an async script; leaving a practice cancels the script.
{
  const $ = id => document.getElementById(id);
  const LANGS = ['en', 'es', 'pt', 'fr', 'el', 'hi'];
  const KEY = 'mindfulness.v1';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = Math.max(1, Math.min(60, +new URLSearchParams(location.search).get('fast') || 1));   // ?fast=20 to test quickly

  // ---- saved data, only in this browser
  let canSave = true;
  let store = { lang: null, sound: true, seen: false, draft: '', journal: [], w: 1, weeks: [], today: null, prefs: {}, me: null };
  try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { canSave = false; }
  if (!Array.isArray(store.journal)) store.journal = [];
  if (!store.weeks.length && Array.isArray(store.week)) store.weeks = [store.week];   // saved before there were four weeks
  store.weeks = [0, 1, 2, 3].map(i => Array.isArray(store.weeks[i]) ? store.weeks[i] : []); delete store.week;
  if (![1, 2, 3, 4].includes(store.w)) store.w = 1;
  // The player's character: one being and an index into ART.LOOKS for each thing that can change.
  const PLAIN = { kin: 'human', form: 2, skin: 0, hair: 0, tone: 1, beard: 0, top: 0, topc: 0, legs: 0, legc: 0, shoe: 0, sole: 0, extra: 0 };
  const OUTFIT = [{ top: 5, legs: 2 }, { top: 1, legs: 0 }, { top: 0, legs: 0 }];      // what each form starts in: feminine, masculine, non-binary
  const tidy = m => Object.fromEntries(Object.entries(PLAIN).map(([k, v]) => [k, k === 'kin' ? Object.hasOwn(ART.BEINGS, m?.kin) ? m.kin : v : ART.LOOKS[k][m?.[k]] === undefined ? v : m[k]]));
  ART.dress(tidy(store.me));
  const week = () => store.weeks[store.w - 1];                    // the dates of the days done in the current week
  const persist = () => { try { const json = JSON.stringify(store); localStorage.setItem(KEY, json); self.NATIVE?.keep(json); return canSave = true; } catch { return canSave = false; } };
  const wanted = store.lang || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => LANGS.includes(l)) || 'en';
  let T = I18N[LANGS.includes(wanted) ? wanted : 'en'], lang = LANGS.includes(wanted) ? wanted : 'en';

  // ---- clock: stops when paused or when the page is hidden
  let clock = 0, prev = 0, paused = false, run = 0, timers = [], draw = () => {}, tick = null, fade = 1, fadeTo = 1, tint = null, painted = '';
  const wait = s => { const id = run; return new Promise(ok => timers.push({ id, at: clock + s, ok })); };
  function paint(kind, dream) { const k = kind + !!dream; if (k !== painted) { ART.paint(kind, dream); painted = k; } }
  function frame(now) {
    const raw = Math.min(.1, (now - prev) / 1000 || 0); prev = now;
    const dt = paused || document.hidden ? 0 : raw * speed;
    clock += dt;
    const due = timers.filter(t => t.at <= clock); timers = timers.filter(t => t.at > clock);
    tick?.(dt);
    fade += Math.sign(fadeTo - fade) * Math.min(Math.abs(fadeTo - fade), raw * 2.2);
    draw(clock);
    GFX.flush((i, r, g, b) => { if (tint) [r, g, b] = tint(i, r, g, b); return [r * fade, g * fade, b * fade]; });
    for (const t of due) if (t.id === run) t.ok();
    requestAnimationFrame(frame);
  }
  async function scene(fn) { fadeTo = 0; await wait(.5 * speed); fn(); fadeTo = 1; }

  // ---- panel
  const panel = $('panel');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clear = (...kids) => { panel.replaceChildren(...kids.filter(Boolean)); panel.scrollTop = 0; };
  function button(label, fn, cls = '', small) { const b = el('button', 'btn ' + cls, label); b.type = 'button'; if (small) b.append(el('small', '', small)); b.onclick = () => { AUDIO.wake(); AUDIO.blip(); fn(b); }; return b; }
  let keys = null;                                               // what the keyboard does while walking
  let again = null;                                              // redraws the current panel when the language changes
  // options: function returning [{v, label, small, main}] so that labels follow the language
  function ask({ title, text, who, extra, opts, two, menu }) {
    const id = run;
    return new Promise(ok => {
      const show = () => {
        const box = el('div', 'opts' + (two ? ' two' : menu ? ' menu' : ''));
        for (const o of opts()) box.append(button(o.label, () => { if (id === run) { again = null; ok(o.v); } }, o.main ? 'main' : two ? 'center' : '', o.small));
        const p = text && el('p', 'lead');
        if (p) { if (who) p.append(el('span', 'who', who() + ': ')); p.append(text()); }
        const h = title?.(); clear(h && el('h2', '', h), p, extra?.(), box);
        (box.querySelector('.btn'))?.focus({ preventScroll: true });
      };
      again = show; show();
    });
  }
  const say = (title, text, label = () => T.next, who) => ask({ title, text, who, opts: () => [{ v: 1, label: label(), main: true }] });

  function chrome() {
    document.documentElement.lang = lang;
    $('leave').textContent = T.leave; $('lang-label').textContent = T.language;
    $('sound').textContent = store.sound ? T.sound_on : T.sound_off; $('sound').setAttribute('aria-pressed', store.sound);
  }
  for (const l of LANGS) $('lang').append(new Option(I18N[l].name, l));
  $('lang').value = lang;
  $('lang').onchange = e => { lang = store.lang = e.target.value; T = I18N[lang]; persist(); chrome(); again?.(); };
  $('sound').onclick = () => { store.sound = !store.sound; if (store.sound) AUDIO.turnOn(); else AUDIO.toggle(false); persist(); chrome(); again?.(); };
  $('leave').onclick = () => start(home);
  self.goBack = () => { if ($('leave').hidden) return false; start(home); return true; };   // Android's back button

  let lock, ring = null;
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && document.body.classList.contains('quiet')) try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not available */ } });
  async function quiet(on) {                                     // keeps the phone awake during a practice
    document.body.classList.toggle('quiet', on); self.NATIVE?.awake(on);
    try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not available */ }
  }
  function start(flow, ...args) {
    run++; timers = []; tick = null; keys = null; count = null; tint = null; paused = false; again = null; quiet(false); ring?.stop(); if (ring) self.NATIVE?.alarm(0); ring = null;
    $('leave').hidden = flow === home || flow === title; document.body.classList.remove('dressing'); ART.dress(tidy(store.me));
    flow(...args);
  }

  // ---- scenes
  let breath = 0, count = null;
  const quietTint = low => (i, r, g, b) => { const k = i < 16 ? .72 + .28 * breath : low + (1 - low) * breath; return [r * k, g * k, b * (k + .06)]; };
  function numberOnScreen(x, y) { if (count != null) GFX.text(GFX.screen, String(count), x - GFX.textWidth(String(count), 4) / 2, y, 4, [9, 9, 9, 12, 12], 1); }
  const room = { p: 0, days: 0, ada: 0, scan: null };
  const dayLight = done => Math.min(1, done / 6);                 // each day of the week starts a little later in the dawn
  function showRoom() {
    painted = ''; Object.assign(room, { p: dayLight(store.weeks[0].length), days: store.weeks[0].length, ada: store.weeks[0].length >= 7 ? 1 : 0, scan: null });
    draw = t => { ART.paintRoom(room.p); ART.drawRoom({ ...room, b: breath, t, still: still.matches }); numberOnScreen(30, 178); };
  }
  function showCity(state) {
    draw = t => {
      paint(state.kind, state.dream);
      ART.drawCity({ ...state, t, still: still.matches });
      if (state.step != null) for (let i = 0; i < 5; i++) {       // two steps in, three out
        const on = state.step === i, x = 124 + i * 16 + (i > 1 ? 8 : 0), y = on ? 210 : 212, c = on ? 12 : i < 2 ? 46 : 44;
        GFX.rect(GFX.screen, x - 1, y - 1, 9, 6, 1); GFX.rect(GFX.screen, x, y, 5, 4, c); GFX.rect(GFX.screen, x + 6, y, 1, 4, c);
      }
      numberOnScreen(160, 10);
    };
  }
  const circle = () => [[0, 118, 194], [1, 96, 180], [2, 122, 170], [3, 204, 194], [4, 226, 180], [5, 200, 170]].map(([i, x, y]) => ({ i, x, y, phase: null, flip: x > 160 }));
  const GROUP = [[0, 158, 190], [1, 118, 180], [2, 90, 194], [3, 196, 178], [4, 60, 182], [5, 230, 192]];

  // Weeks 2 to 4. The companions arrive as the days go by.
  const yard = {}, meal = {}, park = {};
  function showPatio(more) {
    const d = store.weeks[1].length;
    Object.assign(yard, { days: d, who: [1, ...(d >= 4 ? [3] : []), ...(d >= 5 ? [2] : [])], pose: null, flip: false, scan: null }, more);
    draw = t => { paint('patio'); ART.drawPatio({ ...yard, b: breath, t, still: still.matches }); numberOnScreen(24, 184); };
  }
  function showMeal(more) {
    const d = store.weeks[2].length;
    Object.assign(meal, { who: [4, ...(d >= 3 ? [5] : []), ...(d >= 5 ? [2] : []), ...(d >= 6 ? [3] : [])], group: false, open: false, food: null, left: 4 }, more); if (meal.group) meal.who = [];
    draw = t => { paint('market'); ART.drawTable({ ...meal, b: breath, t, still: still.matches }); numberOnScreen(160, 10); };
  }
  // the slow walk: n steps done, u how far into this one, back when returning along the path
  function showPark(more) {
    const d = store.weeks[3].length, who = [0, ...(d >= 2 ? [1] : []), ...(d >= 3 ? [3] : []), ...(d >= 5 ? [4] : []), ...(d >= 6 ? [5, 2] : [])];
    Object.assign(park, { n: 0, u: null, x: 260, back: false }, more);
    const st = { kind: 'park', things: [{ type: 'tree', x: 330 }, { type: 'lamp', x: 520 }] };
    draw = t => {
      paint('park');
      const people = who.map((i, k) => ({ i, x: 160 - (park.back ? -1 : 1) * k * 30, y: [192, 180, 196, 178, 194, 182][k], flip: park.back, phase: park.u == null ? null : ((park.n + park.u) / 2 + (k > 1 ? .5 : 0)) % 1 }));
      ART.drawCity({ ...st, people, cam: Math.max(0, Math.min(720, park.x - 160)), t, still: still.matches });
    };
  }
  const showHome = () => [showRoom, showPatio, showMeal, showPark][store.w - 1]();

  // ---- what the person can change. The book's value is where each one starts, and their choice is remembered.
  const RANGE = { cycles: [1, 16], stand: [1, 16], breath: [1, 60], scan: [3, 60], pose: [1, 10], eat: [2, 40], walk: [1, 60], steps: [4, 40], pace: [2, 10], bite: [10, 120] };
  const pref = (key, book) => { const v = store.prefs?.[key]; return Number.isInteger(v) && v >= RANGE[key][0] && v <= RANGE[key][1] ? v : book; };
  function adjust(...rows) {                                      // rows: [key, label, starting value, true when it is not the book's]
    const box = el('div', 'adjust');
    for (const [key, label, book, plain] of rows) {
      const line = el('div', 'step'), out = el('output'), info = el('span', 'soft'), [lo, hi] = RANGE[key];
      const set = v => {
        store.prefs = { ...store.prefs, [key]: v }; if (v === book) delete store.prefs[key]; persist(); sync();
      };
      const less = button('−', () => set(Math.max(lo, pref(key, book) - 1)), 'center'), more = button('+', () => set(Math.min(hi, pref(key, book) + 1)), 'center');
      less.setAttribute('aria-label', `${T.less}: ${label}`); more.setAttribute('aria-label', `${T.more}: ${label}`); out.setAttribute('aria-live', 'polite');
      const sync = () => { const v = pref(key, book); out.textContent = v; less.disabled = v <= lo; more.disabled = v >= hi; info.textContent = plain ? '' : T.in_book.replace('{n}', book); };
      const name = el('span', 'name', label); name.append(info); line.append(name, less, out, more); sync(); box.append(line);
    }
    return box;
  }
  const stack = (...kids) => { const d = el('div', 'stack'); d.append(...kids.filter(Boolean)); return d; };

  // ---- timed practices. Each has Pause and End here, and resolves when it is over.
  // body(): keeps the words of the panel up to date
  function controls(kids, body, onPause) {
    let end; const over = new Promise(ok => end = ok);
    const mid = el('div', 'mid'), box = el('div', 'opts two'); mid.append(...kids);
    const p = button('', () => { paused = !paused; onPause?.(paused); again(); }, 'center'), e = button('', () => { paused = false; end(true); }, 'center');
    box.append(p, e); clear(mid, box);
    again = () => { p.textContent = paused ? T.resume : T.pause; e.textContent = T.end_here; body(); };
    again();
    return over;
  }
  function settle() { tick = null; count = null; breath = 0; again = null; paused = false; }

  async function breathe(cycles) {                               // 4-7-8
    await quiet(true); const id = run;
    const phase = el('p', 'big'), num = el('p', 'soft'); phase.setAttribute('aria-hidden', 'true');
    let part = 'in', n = 1, ended = false;
    const over = controls([phase, num], () => { phase.textContent = T[part]; num.textContent = T.cycle.replace('{n}', n).replace('{m}', cycles); }).then(() => ended = true);
    for (n = 1; n <= cycles && !ended; n++)
      for (const [name, secs] of [['in', 4], ['hold', 7], ['out', 8]]) {
        part = name; again(); AUDIO.cue[name](secs / speed);
        const t0 = clock;
        tick = () => { const u = Math.min(1, (clock - t0) / secs), e = u * u * (3 - 2 * u); breath = name === 'in' ? e : name === 'hold' ? 1 : 1 - e; count = Math.min(secs, Math.floor(clock - t0) + 1); };
        await Promise.race([wait(secs), over]); if (id !== run) return;
        if (ended) break;
      }
    settle(); AUDIO.bell(392); quiet(false);
    return ended;
  }
  // secs of silence. each(u) gets 0..1. real: keep counting by the real clock while the page is hidden
  async function sit(secs, { kids, body, each, real, onPause }) {
    await quiet(true);
    const over = controls(kids, body, onPause);
    let gone = 0, last = Date.now();
    const time = new Promise(ok => { tick = dt => {
      const now = Date.now(); if (!paused) gone += real ? (now - last) / 1000 * speed : dt; last = now;
      each?.(Math.min(1, gone / secs)); if (gone >= secs) { tick = null; ok(false); }
    }; });
    const cut = await Promise.race([time, over]);
    settle(); quiet(false);
    return { cut, secs: Math.min(secs, gone) };
  }
  async function natural(secs, words) {
    const line = el('p', 'lead'); AUDIO.bell(523); breath = .35;
    const { cut } = await sit(secs, { kids: [line], body: () => { line.textContent = T[words]; }, each: () => { breath = .35; } });
    AUDIO.bell(392); return cut;
  }
  // a session made of parts, each announced by a bell. lengths: relative; show(i) writes the words of part i
  async function parts(secs, lengths, { kids, show, onPart }) {
    const all = lengths.reduce((a, b) => a + b, 0); let i = 0; onPart?.(0); AUDIO.bell(523, .16);
    const { cut } = await sit(secs, { kids, body: () => show(i), each: u => {
      breath = .45; let n = 0, sum = lengths[0] / all; while (u >= sum && n < lengths.length - 1) sum += lengths[++n] / all;
      if (n !== i) { i = n; onPart?.(n); AUDIO.bell(523, .16); again?.(); }
    } });
    AUDIO.bell(392); return cut;
  }
  async function bodyScan(secs, place = room) {
    const name = el('p', 'big'), hint = el('p', 'soft');
    await parts(secs, Array(9).fill(1), { kids: [name, hint], show: i => { name.textContent = T.parts[i]; hint.textContent = T.scan_h; }, onPart: i => { place.scan = i; } });
    place.scan = null;
  }
  const hush = low => { AUDIO.play(null); breath = 0; tint = quietTint(low); }, unhush = () => { tint = null; breath = .5; AUDIO.play(TUNE()); };
  const TUNE = () => store.w === 1 ? 'room' : 'walk';

  async function scan(book, place) {
    await ask({ title: () => T.scan_t, text: () => T.scan_d.replace('{list}', T.parts.join(', ').toLocaleLowerCase(lang)), extra: () => adjust(['scan', T.adj_mins, book]), opts: () => [{ v: 1, label: T.begin, main: true }] });
    hush(.55); await bodyScan(pref('scan', book) * 60, place); unhush();
  }
  // Week 2: six minutes of breath, two in each position. The pigeon changes legs halfway.
  async function positions() {
    const how = await ask({ title: () => T.poses, text: () => T.poses_d, extra: () => adjust(['pose', T.adj_pose, 2]), opts: () => [{ v: 1, label: T.p478, small: T.b478_s, main: true }, { v: 2, label: T.pnat }, { v: 3, label: T.pseat }] });
    const mins = pref('pose', 2) * 60;
    const go = secs => how === 1 ? breathe(Math.max(1, Math.round(secs / 19))) : natural(secs, 'notice');
    if (how === 3) {
      const n = Math.min(pref('cycles', 4), Math.floor(mins * 3 / 19)), rest = mins * 3 - n * 19;
      hush(.55); await wait(1.5 * speed); if (!await breathe(n) && rest > 15) await natural(rest, 'own_rhythm'); return unhush();
    }
    for (const [i, pose] of ['pigeon', 'squat', 'seiza'].entries()) {
      await scene(() => showPatio({ pose })); breath = .3;
      if (await ask({ title: () => T.pose[i][0], text: () => T.pose[i][1], opts: () => [{ v: 0, label: T.begin, main: true }, { v: 1, label: T.skip }] })) continue;
      hush(.55); await wait(1.5 * speed);
      if (i) await go(mins);
      else if (!await go(mins / 2)) {
        const line = el('p', 'lead'); yard.flip = true;
        await sit(8, { kids: [line], body: () => { line.textContent = T.swap; }, each: () => { breath = .2; } });
        hush(.55); await go(mins / 2);
      }
      unhush();
    }
    await scene(showPatio);
  }
  // Week 3: taste, observe, swallow, and a pause twice as long. Four rounds in ten minutes.
  async function eating(e) {
    if (await ask({ title: () => T.eat, text: () => T.eat_d, extra: () => stack(el('p', 'soft', T.eat_c), adjust(['eat', T.adj_mins, 10])), opts: () => [{ v: 0, label: T.begin, main: true }, { v: 1, label: T.eat_scan }] })) {
      await scene(showPatio); await scan(10, yard); return scene(showMeal);
    }
    e.food = await ask({ title: () => T.food_q, two: true, opts: () => T.foods.map((label, v) => ({ v, label })) });
    meal.food = e.food; meal.left = 4;
    const secs = pref('eat', 10) * 60, rounds = Math.max(1, Math.round(secs / 150)), name = el('p', 'big'), line = el('p', 'lead'), count = el('p', 'soft');
    hush(.6);
    await parts(secs, Array.from({ length: rounds * 4 }, (_, i) => i % 4 === 3 ? 2 : 1), { kids: [name, line, count],
      show: i => { [name.textContent, line.textContent] = T.eat_steps[i % 4]; count.textContent = T.bite.replace('{n}', (i / 4 | 0) + 1).replace('{m}', rounds); },
      onPart: i => { meal.left = Math.round(4 * (1 - Math.floor((i + 3) / 4) / rounds)); } });
    meal.left = 0; unhush();
  }
  // Week 4: in as the foot lifts, out as it lands; at the end of the path, stop and turn.
  async function walking() {
    await ask({ title: () => T.walkp, text: () => T.walk_d, extra: () => adjust(['walk', T.adj_mins, 10], ['steps', T.adj_steps, 10, true], ['pace', T.adj_pace, 4, true]), opts: () => [{ v: 1, label: T.begin, main: true }] });
    const secs = pref('walk', 10) * 60, steps = pref('steps', 10), pace = pref('pace', 4), lap = steps * pace + 8;
    const name = el('p', 'big'), line = el('p', 'soft'); let part = 'lift', laps = 0, last = '';
    hush(.7); breath = 1; AUDIO.bell(523); showPark({ x: 200 });
    await sit(secs, { kids: [name, line], body: () => { name.textContent = T[part]; line.textContent = T.senses[laps % T.senses.length]; }, each: u => {
      const g = u * secs, l = Math.floor(g / lap), x = g - l * lap, turning = x >= steps * pace, n = Math.min(steps - 1, Math.floor(x / pace)), f = turning ? 0 : x / pace - n;
      const now = turning ? 'turn' : f < .5 ? 'lift' : 'set', id = l + now + n;
      breath = turning ? 1 : .55 + .45 * Math.sin(f * Math.PI);
      park.back = (l + (x > steps * pace + 4 ? 1 : 0)) % 2 === 1; park.n = n; park.u = turning ? null : f;
      const along = (turning ? steps : n + f) * Math.min(12, 480 / steps); park.x = 200 + (l % 2 ? steps * Math.min(12, 480 / steps) - along : along);
      if (id !== last) {
        last = id; part = now; laps = l; again?.();
        if (now === 'turn') AUDIO.bell(587, .16); else if (now === 'lift') AUDIO.cue.in(pace / 2 / speed, .06); else { AUDIO.cue.out(pace / 2 / speed, .06); AUDIO.step(n); }
      }
    } });
    AUDIO.bell(392); unhush(); showPark({ x: park.x, back: park.back });
  }
  // A short verse to start with: the book's way in from week 2 on. The person's own poems join in.
  async function gatha(w, n) {
    const own = store.journal.filter(e => e.k === 'day' && e.w > 1 && e.note && e.note.length < 220).slice(0, 3).map(e => e.note);
    for (let i = n - 1; ; i++) {
      const at = () => { const all = [...T.gathas[w - 2], ...own], k = i % all.length; return { verse: all[k], mine: k >= T.gathas[w - 2].length }; };
      if (await ask({ title: () => T.gatha_t, text: () => T.gatha_d, extra: () => stack(el('p', 'verse', at().verse), at().mine && el('p', 'soft', T.gatha_own)), opts: () => [{ v: 1, label: T.gatha_go, main: true }, { v: 0, label: T.gatha_other }] })) return;
    }
  }

  // ---- The Pic
  const PIC = ['body', 'emotion', 'thought'];
  async function pic(after) {
    const got = [];
    for (const q of PIC) got.push(await ask({ title: () => T.pic_t, text: () => (q === 'body' ? T[after ? 'pic_after' : 'pic_before'] + ' ' : '') + T['q_' + q], two: true, opts: () => T[q].map((label, v) => ({ v, label })) }));
    return got;
  }
  function comparison(e) {
    const t = el('table'), row = (cells, th) => { const r = el('tr'); cells.forEach((c, i) => { const x = el(i && !th ? 'td' : 'th', '', c); if (i === 2 && !th && cells[1] !== c) x.className = 'new'; r.append(x); }); t.append(r); };
    row(['', T.before, T.after], true);
    PIC.forEach((q, i) => row([T[q + '_l'], T[q][e.before[i]], T[q][e.after[i]]]));
    return t;
  }
  function writeNote(entry, title, text, extra, skip, poem) {
    return new Promise(ok => {
      const id = run, show = () => {
        const f = el('label', 'field', poem ? T.poem_t : T.note), a = el('textarea'), box = el('div', 'opts'); a.id = 'note'; a.placeholder = poem ? T.poem_ph : T.note_ph; a.value = store.draft; a.maxLength = 4000;
        a.oninput = () => { store.draft = a.value; persist(); };
        f.append(a); box.append(button(T.save, () => {
          if (id !== run || entry.d) return;                       // a double tap saves once
          entry.note = a.value.trim(); entry.d = new Date().toISOString(); store.draft = ''; store.journal.unshift(entry); persist(); again = null; ok(true);
        }, 'main'));
        if (skip) box.append(button(T.no_note, () => { if (id === run) { again = null; ok(false); } }, 'center'));
        clear(el('h2', '', title()), el('p', 'lead', text()), extra?.(), f, box);
      };
      again = show; show();
    });
  }
  const savedLine = () => canSave ? T.saved : T.nosave;

  // ---- flows
  async function title() {
    AUDIO.play('room');
    const st = { kind: 'park', cam: 0, things: [], people: [] };
    draw = t => {
      paint('park', true);
      st.cam = still.matches ? 100 : t * 17 % 700; st.t = t; st.dream = true; st.still = still.matches;
      st.people = GROUP.map(([i, x, y]) => ({ i, x, y, phase: still.matches ? null : (t / 1.8 + i * .17) % 1 }));
      ART.drawCity(st);
      const S = GFX.screen, k = 3, w = GFX.textWidth('MINDFULNESS', 4);
      GFX.text(S, 'SCIENTIFIC', (320 - GFX.textWidth('SCIENTIFIC', k)) / 2, 10, k, [44, 40, 40, 12, 12, 13], 1);
      GFX.text(S, 'MINDFULNESS', (320 - w) / 2, 38, 4, [44, 44, 12, 12, 43, 43, 14, 15], 1);
    };
    fade = 0;
    await ask({ text: () => T.tagline, opts: () => [{ v: 1, label: T.start, main: true }] });
    if (!store.seen) {
      await say(() => T.caution_t, () => T.caution);
      await say(() => T.caution_t, () => T.caution2, () => T.understood);
      store.seen = true; persist();
      await character();
    }
    start(home);
  }
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const daysSince = d => Math.round((Date.parse(today()) - Date.parse(d)) / 864e5);
  const label = (key, w, n) => T[key].replace('{w}', w).replace('{n}', n);
  const dayName = (w, n) => label('wday', w, n), scanBook = n => n > 5 ? 15 : 10;
  // minutes of practice in a day of each week, with this person's choices
  const minutes = (w, n) => w === 1 ? pref('breath', 5) + pref('scan', scanBook(n)) : pref('pose', 2) * 3 + (w === 2 ? pref('scan', scanBook(n)) : w === 3 ? pref('eat', 10) : pref('walk', 10));

  async function home() {
    AUDIO.play(TUNE()); breath = 0; count = null;
    await scene(() => { breath = .5; showHome(); });
    const w = store.w, done = week().length, n = done + 1, resumed = store.today?.n === n && (store.today.w || 1) === w && store.today.date === today();
    const go = await ask({
      title: () => T.places[w - 1], text: () => done >= 7 ? T.wends[w - 1] : w === 1 && !done ? T.room : label('week_n', w, done), menu: true, opts: () => [
        ...done < 7 ? [{ v: 'day', label: dayName(w, n), small: resumed ? T.day_resume : week().at(-1) === today() ? T.day_more : T.day_s[w - 1].replace('{m}', minutes(w, n)), main: true }]
          : [w < 4 ? { v: 'on', label: label('next_week', w + 1), small: T.places[w], main: true } : { v: 'fin', label: T.fin_t, main: true }, { v: 'redo', label: T.week_redo, small: T.week_redo_s }],
        { v: 'free', label: T.free, small: T.free_s }, { v: 'practices', label: T.practices, small: T.practices_s }, { v: 'group', label: T.group, small: T.group_s },
        { v: 'weeks', label: T.weeks_t, small: T.weeks_s }, { v: 'journal', label: T.journal + (store.journal.length ? ` (${store.journal.length})` : '') }, { v: 'look', label: T.look_t, small: T.look_s }, { v: 'about', label: T.about, small: T.about_s }],
    });
    if (go === 'on') { store.w++; persist(); return start(home); }
    if (go === 'redo') { store.weeks[w - 1] = []; store.today = null; persist(); return start(home); }
    start({ day, free, practices, group, weeks, journal, about, look: () => character().then(() => start(home)), fin: () => finale().then(() => start(home)) }[go]);
  }
  const backTo = () => ({ v: null, label: T.back });
  // Who you are in the city. Everything is drawn at once and saved when the person is happy with it.
  async function character() {
    let me = tidy(store.me), tab = 0;
    const id = run, TABS = [null, ['skin', 'hair', 'tone', 'beard'], ['top', 'topc', 'legs', 'legc'], ['sole', 'shoe', 'extra']], L = ART.LOOKS;
    await scene(() => { ART.dress(me); draw = t => { paint('look'); ART.drawLook(t, still.matches); }; });
    document.body.classList.add('dressing');
    await new Promise(ok => {
      const set = more => { me = { ...me, ...more }; ART.dress(me); };
      const be = (kin, form = me.form) => { const b = ART.BEINGS[kin], [skin, tone] = b.is; return { kin, form, skin, tone, hair: b.hair[form], beard: b.beard?.[form] ?? 0 }; };
      const nameOf = kin => { const n = T.beings[kin][0]; return Array.isArray(n) ? n[me.form] : n; };
      // Clothes change with the form only while the person has not chosen their own.
      const turnInto = form => { const o = OUTFIT[me.form]; set({ ...be(me.kin, form), ...(me.top === o.top && me.legs === o.legs ? OUTFIT[form] : {}) }); };
      const row = k => {
        const line = el('div', 'step pick'), out = el('output'), n = L[k].length, names = T.look_names[k];
        const sync = () => {
          const v = L[k][me[k]]; out.replaceChildren();
          if (names) { out.textContent = names[me[k]]; if (me[k] >= ART.HAUTE[k]) out.append(el('small', '', T.haute)); }
          else { const c = el('span', 'swatch'); c.style.background = ART.css(Array.isArray(v) ? v[0] : v); out.append(c, el('span', 'sr', `${me[k] + 1} / ${n}`)); }
        };
        const turn = d => { set({ [k]: (me[k] + d + n) % n }); sync(); }, less = button('◀', () => turn(-1), 'center'), more = button('▶', () => turn(1), 'center');
        less.setAttribute('aria-label', `${T.look_rows[k]}: ◀`); more.setAttribute('aria-label', `${T.look_rows[k]}: ▶`); out.setAttribute('aria-live', 'polite');
        line.append(el('span', 'name', T.look_rows[k]), less, out, more); sync(); return line;
      };
      const beings = () => {
        const box = el('div', 'stack'), about = el('p', 'lead'); about.setAttribute('aria-live', 'polite');
        const tell = () => { about.replaceChildren(el('span', 'who', nameOf(me.kin) + '. '), T.beings[me.kin][1]); };
        T.kinds.forEach((name, g) => {
          const grid = el('div', 'beings');
          for (const [kin, b] of Object.entries(ART.BEINGS)) if (b.group === g) {
            const it = button('', () => { set(be(kin)); tell(); for (const x of box.querySelectorAll('.being')) x.setAttribute('aria-pressed', x === it); }, 'being');
            it.append(ART.portrait({ ...PLAIN, ...be(kin), ...OUTFIT[me.form] }), el('span', '', nameOf(kin))); it.setAttribute('aria-pressed', kin === me.kin); grid.append(it);
          }
          box.append(el('h3', '', name), grid);
        });
        const forms = el('div', 'tabs three'); forms.setAttribute('role', 'group'); forms.setAttribute('aria-label', T.look_form);
        T.look_forms.forEach((name, i) => { const b = button(name, () => { turnInto(i); show(); panel.querySelectorAll('.three .btn')[i].focus({ preventScroll: true }); }, 'center'); b.setAttribute('aria-pressed', i === me.form); forms.append(b); });
        tell(); about.className = 'lead tell'; box.prepend(forms, about); return box;
      };
      const show = () => {
        const tabs = el('div', 'tabs'), acts = el('div', 'opts two');
        T.look_tabs.forEach((name, i) => { const b = button(name, () => { tab = i; show(); }, 'center'); b.setAttribute('aria-pressed', i === tab); tabs.append(b); });
        const any = n => Math.floor(Math.random() * n), kins = Object.keys(ART.BEINGS);
        acts.append(button(T.look_random, () => { set({ ...be(kins[any(kins.length)], any(3)), ...Object.fromEntries(['top', 'topc', 'legs', 'legc', 'shoe', 'sole', 'extra'].map(k => [k, any(L[k].length)])) }); show(); }, 'center'),
          button(T.look_done, () => { if (id !== run) return; again = null; store.me = me; persist(); ok(); }, 'main'));
        const body = tab ? el('div', 'adjust') : beings(); if (tab) body.append(...TABS[tab].map(row));
        clear(el('h2', '', T.look_t), store.me ? null : el('p', 'soft', T.look_d), tabs, body, acts);
      };
      again = show; show();
    });
    document.body.classList.remove('dressing');
  }
  // The book, in its two editions, and the site. They open outside the game.
  function links() {
    const box = el('div', 'opts');
    for (const [url, name, small] of [['https://www.amazon.com/dp/B0FQXXMVN5', T.book_en, 'Scientific Mindfulness, Amazon'], ['https://www.amazon.com/dp/B0FR9LVCL3', T.book_es, 'Mindfulness científica, Amazon'], ['https://www.vajrakula.com', 'vajrakula.com', T.site_s], ['https://mindfulness.vajrakula.com/store/privacy.html', T.privacy, T.privacy_s]]) {
      const a = el('a', 'btn', name); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.append(el('small', '', small)); box.append(a);
    }
    return box;
  }
  async function about() {
    await ask({ title: () => T.about, text: () => T.credit, extra: links, opts: () => [{ v: 1, label: T.back, main: true }] });
    start(home);
  }
  async function weeks() {
    const w = await ask({ title: () => T.weeks_t, text: () => T.weeks_d, menu: true, opts: () => [...T.places.map((p, i) => ({ v: i + 1, label: `${label('week_l', i + 1)}: ${p}`, small: label('days_done', 0, store.weeks[i].length), main: i + 1 === store.w })), backTo()] });
    if (w) { store.w = w; persist(); }
    start(home);
  }
  async function practices() {
    const k = await ask({ title: () => T.practices, menu: true, opts: () => [{ v: 'b478', label: T.b478, small: T.b478_s }, { v: 'scan', label: T.scan_t, small: T.scan_s }, { v: 'poses', label: T.poses, small: T.poses_s }, { v: 'eat', label: T.eat, small: T.eat_s }, { v: 'walk', label: T.walkp, small: T.walkp_s }, backTo()] });
    k ? start(single, k) : start(home);
  }
  async function group() {
    const k = await ask({ title: () => T.group, menu: true, opts: () => [{ v: 'table', label: T.table, small: T.table_s }, { v: 'derive', label: T.derive, small: T.derive_s }, { v: 'guide_table', label: T.guide_table[0], small: T.guide_s }, { v: 'guide_derive', label: T.guide_derive[0], small: T.guide_s }, backTo()] });
    if (!k) return start(home);
    if (k === 'table') return start(async () => { await table(); start(home); });
    if (k === 'derive') return start(async () => { await derive(); start(home); });
    await ask({ title: () => T.guide, text: () => T[k][0], extra: () => { const l = el('ol', 'steps'); for (const s of T[k][1]) l.append(el('li', '', s)); return l; }, opts: () => [{ v: 1, label: T.back, main: true }] });
    start(group);
  }

  // One day, as the book's timetables set it.
  // Week 1: breath and body scan. Week 2: positions and body scan. Week 3: positions and eating. Week 4: positions and walking.
  async function day() {
    const w = store.w, last = week().at(-1);
    if (last && daysSince(last) >= 3 && store.today?.date !== today()) {   // more than one day skipped
      const again1 = await ask({ title: () => T.gap_t, text: () => T.gap, opts: () => [{ v: true, label: T.gap_again }, { v: false, label: T.gap_go.replace('{n}', week().length + 1) }] });
      if (again1) { store.weeks[w - 1] = []; persist(); await scene(showHome); breath = .5; }
    }
    const n = week().length + 1, words = () => T['days' + (w > 1 ? w : '')][n - 1];
    if (store.today?.n !== n || (store.today.w || 1) !== w || store.today.date !== today()) {
      await say(() => dayName(w, n), () => words()[0]);
      store.today = { w, n, date: today(), before: await pic(false) }; persist();
    }
    const e = { k: 'day', w, n, before: store.today.before };
    if (!store.today.breath) {
      if (w > 1) { await gatha(w, n); await positions(); }
      else {
        const holds = n > 2;
        await ask({ title: () => holds ? T.b478 : T.natural, text: () => holds ? T.sit : T.sit_natural, extra: () => holds ? stack(el('p', 'soft', T.ears), adjust(['cycles', T.adj_cycles, 4], ['breath', T.adj_breath, 5])) : adjust(['breath', T.adj_mins, 5]), opts: () => [{ v: 1, label: T.begin, main: true }] });
        hush(.55); await wait(1.5 * speed);
        const total = pref('breath', 5) * 60, cycles = pref('cycles', 4), rest = total - cycles * 19;
        if (!holds) await natural(total, 'notice');
        else if (!await breathe(cycles) && rest > 15) await natural(rest, 'own_rhythm');   // what is left of the time, without holding
        unhush();
      }
      store.today.breath = true; persist();
    }
    if (w > 2) await scene(showHome);
    if (w === 1) await scan(scanBook(n), room); else if (w === 2) await scan(scanBook(n), yard); else if (w === 3) await eating(e); else await walking();
    e.after = await pic(true);
    if (w === 2) await writeNote(e, () => T.poem_t, () => T.poem_d, () => comparison(e), false, true);
    else await writeNote(e, () => T.compare_t, () => T.compare, () => comparison(e));
    week().push(today()); store.today = null; persist();
    await scene(() => { showHome(); if (w === 1) room.ada = 0; });
    await say(() => dayName(w, n), () => words()[1]);
    if (n === 7) await weekEnd(w);
    start(home);
  }
  const talk = async (lines, who) => { for (const i of lines().keys()) await say(null, () => who ? lines()[i] : lines()[i][1], undefined, who || (() => lines()[i][0])); };
  async function weekEnd(w) {
    AUDIO.bell(587);
    if (w === 1) { await scene(() => { room.ada = 2; }); await talk(() => T.ada, () => 'Ada'); }
    if (w === 2) await talk(() => T.talk2);
    if (w > 2 && await ask({ text: () => w === 3 ? T.invite_table : T.invite_derive, opts: () => [{ v: 1, label: T.go_now, main: true }, { v: 0, label: T.later, small: T.later_s }] })) { if (w === 3) await table(); else await derive(); }
    if (w === 3) { await scene(() => showMeal({ group: true, open: true, left: 0 })); await talk(() => T.talk3); }
    if (w === 4) return finale();
    await say(() => label('week_t', w), () => T.wends[w - 1], () => T.home);
  }
  async function finale() {
    AUDIO.play('walk');
    await scene(() => showCity({ kind: 'plaza', cam: 420, things: [{ type: 'fountain', x: 580 }], people: circle() }));
    for (const i of T.fin.keys()) await say(() => i ? null : T.fin_t, () => T.fin[i]);
    await ask({ title: () => T.wends[3], extra: () => stack(el('p', 'soft', T.credit), links()), opts: () => [{ v: 1, label: T.home, main: true }] });
  }

  // one practice on its own, with the Pic before and after
  async function single(k) {
    const e = { k }, home1 = { b478: showRoom, scan: showRoom, poses: showPatio, eat: showMeal, walk: showPark }[k];
    await scene(home1); breath = .5; e.before = await pic(false);
    if (k === 'b478') {
      await ask({ title: () => T.b478, text: () => T.sit, extra: () => stack(el('p', 'soft', T.ears), adjust(['cycles', T.adj_cycles, 4])), opts: () => [{ v: 1, label: T.begin, main: true }] });
      hush(.38); await wait(1.5 * speed); await breathe(pref('cycles', 4)); await wait(1); unhush();
    }
    if (k === 'scan') await scan(10, room);
    if (k === 'poses') await positions();
    if (k === 'eat') await eating(e);
    if (k === 'walk') await walking();
    e.after = await pic(true);
    await writeNote(e, () => T.compare_t, () => T.compare, () => comparison(e));
    await say(null, savedLine, () => T.home);
    start(home);
  }
  // Week 3 challenge: something small, eaten together, and a poem with a line from each person.
  async function table() {
    const e = { k: 'table' };
    AUDIO.play('walk'); await scene(() => showMeal({ group: true })); breath = .5;
    await ask({ title: () => T.table, text: () => T.table_in, extra: () => stack(el('p', 'soft', T.eat_c), adjust(['bite', T.adj_secs, 30])), opts: () => [{ v: 1, label: T.begin, main: true }] });
    hush(.55); await breathe(1); hush(.65);
    const name = el('p', 'big'), line = el('p', 'lead');
    await parts(pref('bite', 30) * 5, [1, 1, 1, 1, 1], { kids: [name, line], show: i => { [name.textContent, line.textContent] = T.table_steps[i]; }, onPart: i => { meal.left = i < 2 ? 4 : 0; } });
    meal.left = 0; meal.open = true; unhush(); AUDIO.play('walk');
    await talk(() => T.table_say);
    e.said = await ask({ title: () => T.table_q, two: true, opts: () => T.table_a.map((label, v) => ({ v, label })) });
    const so = () => T.tpoem.map(l => l[1]).join('\n');
    const mine = await writeLine(() => T.tpoem_t, () => stack(el('p', 'lead', T.tpoem_d), el('p', 'verse', so())), () => T.tpoem_ph);
    e.note = so() + '\n' + mine; e.d = new Date().toISOString(); store.journal.unshift(e); persist();
    await ask({ title: () => T.tpoem_t, text: () => T.table_end, extra: () => stack(el('p', 'verse', e.note), el('p', 'soft', savedLine())), opts: () => [{ v: 1, label: T.next, main: true }] });
  }
  function writeLine(title, extra, ph) {
    return new Promise(ok => {
      const id = run, done = v => { if (id === run && v) { again = null; ok(v); } }; let typed = '';
      again = () => {
        const f = el('form', 'row'), i = el('input'); i.type = 'text'; i.id = 'line'; i.maxLength = 120; i.value = typed; i.placeholder = ph(); i.setAttribute('aria-label', ph()); i.style.flex = '1 1 180px'; i.oninput = () => { typed = i.value; };
        f.append(i, button(T.done, () => done(i.value.trim()), 'main')); f.onsubmit = ev => { ev.preventDefault(); done(i.value.trim()); };
        clear(el('h2', '', title()), extra(), f);
      };
      again();
    });
  }

  // Free meditation: no clock on screen. The sky in the window goes from night to day, then bells.
  function howLong() {
    return new Promise(ok => {
      const id = run, done = v => { if (id === run && v >= 1) { again = null; ok(Math.min(180, v)); } };
      let typed = '';
      const show = () => {
        const box = el('div', 'opts two'), f = el('form', 'row'), i = el('input'), lab = el('label', 'field', T.other);
        for (const m of [5, 10, 15, 20, 30, 45]) box.append(button(T.mins.replace('{n}', m), () => done(m), 'center'));
        i.type = 'text'; i.inputMode = 'numeric'; i.id = 'minutes'; i.maxLength = 3; i.value = typed; i.oninput = () => { typed = i.value = i.value.replace(/\D/g, ''); };
        lab.style.flex = '1 1 160px'; lab.append(i); f.style.alignItems = 'end';
        f.append(lab, button(T.go, () => done(+typed), 'main')); f.onsubmit = ev => { ev.preventDefault(); AUDIO.wake(); done(+typed); };
        clear(el('h2', '', T.free_q), el('p', 'lead', T.free_d), store.sound ? null : el('p', 'who', T.muted), box, f);
      };
      again = show; show();
    });
  }
  async function free() {
    const mins = await howLong(), secs = mins * 60, line = el('p', 'lead'), mute = el('p', 'soft');
    AUDIO.play(null); breath = .35; fadeTo = 1;
    await scene(() => { showRoom(); room.p = 0; });
    AUDIO.bell(392);
    let left = secs; ring = AUDIO.alarm(secs / speed);
    const native = s => self.NATIVE?.alarm(s, T.rang_t, T.rang); native(secs + 2);   // in the apps: a notification, if the phone sleeps
    const s = await sit(secs, { real: true, kids: [line, mute], body: () => { line.textContent = T.free_on; mute.textContent = store.sound ? '' : T.muted; },
      each: u => { room.p = u; breath = .35; left = secs * (1 - u); },
      onPause: p => { ring.stop(); native(p ? 0 : left + 2); if (!p) ring = AUDIO.alarm(left / speed); } });
    native(0);
    breath = .5;
    if (s.cut) { ring.stop(); AUDIO.bell(392); }
    else {
      ring.now(); navigator.vibrate?.([400, 300, 400, 300, 400]);
      await say(() => T.rang_t, () => T.rang, () => T.hush);
    }
    ring?.stop(); ring = null; AUDIO.play(TUNE());
    const e = { k: 'free', m: Math.max(1, Math.round(s.secs / 60)) };
    if (await writeNote(e, () => entryName(e), () => T.empty_free, null, true)) await say(null, savedLine, () => T.home);
    start(home);
  }

  const seenThings = e => e.seen.map(k => T.names[k.replace('*', '')]);
  function walk(kind, dream, entry) {
    const id = run, things = ART.FOUND_IN[kind].map((type, i) => ({ type, x: 340 + i * 262, seen: false }));
    const st = { kind, dream, cam: 0, things, people: [], step: 0, mark: null };
    let gone = 0, moving = true, near = null, lastStep = -1, looking = false;
    return new Promise(async ok => {
      await scene(() => showCity(st)); if (id !== run) return;
      const cue = el('p', 'big mid'), hint = el('p', 'soft', T.walk_hint), box = el('div', 'opts two');
      cue.setAttribute('aria-live', 'off');
      const go = button(T.stop, () => { moving = !moving; label(); }, 'center'), look = button(T.look, () => see(), 'center'); box.append(go, look);
      const label = () => { hint.textContent = T.walk_hint; go.textContent = moving ? T.stop : T.walk; look.textContent = T.look; look.disabled = !near; look.classList.toggle('ready', !!near); cue.textContent = (st.step ?? 0) < 2 ? T.in2 : T.out3; };
      const back = () => { clear(hint, cue, box); again = label; label(); go.focus({ preventScroll: true }); };
      async function see() {
        const q = near; if (!q) return; const was = moving; moving = false; looking = true; q.seen = true; near = null; st.mark = null;
        const k = q.type + (dream ? '*' : ''); if (!entry.seen.includes(k)) entry.seen.push(k);
        AUDIO.bell(dream ? 466 : 587, .12);
        await say(null, () => T[dream ? 'dream' : 'real'][q.type], () => T.go_on);
        looking = false; moving = was || true; back();
      }
      keys = { go: () => !looking && go.click(), look: () => !looking && near && look.click() };
      back();
      tick = dt => {
        if (moving) gone += dt;
        st.cam = Math.min(720, gone * 17);
        st.people = GROUP.map(([i, x, y]) => ({ i, x, y, phase: moving && !still.matches ? (gone / 1.8 + i * .17) % 1 : null }));
        const n = Math.floor(gone / .9), was = st.step; st.step = n % 5;
        if (n !== lastStep && moving) { lastStep = n; if (speed === 1) AUDIO.step(n); }
        const hit = things.find(q => !q.seen && Math.abs(q.x - st.cam - 170) < 72) || null;
        if (!looking && (hit !== near || st.step !== was)) { near = hit; label(); }
        st.mark = !looking && near ? near.x : null;
        if (st.cam >= 720 && !looking) { tick = null; keys = null; again = null; st.mark = null; st.step = null; st.people.forEach(p => p.phase = null); ok(st); }
      };
    });
  }
  async function corner(kind) {
    const pool = ART.STREETS.filter(k => k !== kind).sort(() => Math.random() - .5).slice(0, 3);
    return ask({ title: () => T.corner_q, opts: () => pool.map(v => ({ v, label: T.lures[v] })) });
  }
  async function derive() {
    const e = { k: 'derive', seen: [] };
    const plaza = (cam, dream) => ({ kind: 'plaza', dream, cam, things: [{ type: 'fountain', x: cam + 160 }], people: circle() });
    AUDIO.play('walk');
    await scene(() => showCity(plaza(120)));
    await say(() => T.derive_t, () => T.circle);
    e.intent = await ask({ title: () => T.intent_q, opts: () => T.intents.map((label, v) => ({ v, label })) });
    await ask({ text: () => T.stand, extra: () => adjust(['stand', T.adj_cycles, 2, true]), opts: () => [{ v: 1, label: T.begin, main: true }] });
    AUDIO.play(null); breath = 0; tint = quietTint(.5); await breathe(pref('stand', 2)); tint = null; AUDIO.play('walk');
    let at = 'plaza';
    for (let i = 0; i < 2; i++) { at = await corner(at); await walk(at, false, e); }

    await scene(() => showCity({ kind: at, cam: 720, things: [], people: circle() }));
    await say(() => T.pause_t, () => T.pause_d);
    for (let i = 0; i < 3; i++) await say(null, () => T.share[i][1], undefined, () => T.share[i][0]);
    if (e.seen.length) {
      const pick = await ask({ title: () => T.your_turn, two: true, opts: () => [...e.seen.map((k, i) => ({ v: k, label: seenThings(e)[i] })), { v: null, label: T.silence }] });
      if (pick) e.kept = pick;
    }
    AUDIO.play('dream'); AUDIO.bell(466);
    await scene(() => showCity({ kind: at, dream: true, cam: 720, things: [], people: circle() }));
    await say(() => T.dream_t, () => T.dream_in);
    for (let i = 0; i < 2; i++) { await say(null, () => T.dsay[i][1], undefined, () => T.dsay[i][0]); at = await corner(at); await walk(at, true, e); }

    AUDIO.play('walk');
    await scene(() => showCity(plaza(420)));
    await say(() => T.close_t, () => T.close);
    AUDIO.play(null); tint = quietTint(.5); await breathe(1); tint = null; AUDIO.play('walk');
    for (let i = 0; i < 5; i++) await say(null, () => T.cwords[i][1], undefined, () => T.cwords[i][0]);
    e.word = await oneWord();
    await writeNote(e, () => T.derive_t, () => T.end, () => e.seen.length ? el('p', 'soft', T.noticed + ': ' + [...new Set(seenThings(e))].join(', ')) : null);
    await say(null, savedLine, () => T.next);
  }
  function oneWord() {
    return new Promise(ok => {
      const id = run, done = v => { if (id === run && v) { again = null; ok(v); } };
      const show = () => {
        const box = el('div', 'opts two'), f = el('form', 'row'), i = el('input'); i.type = 'text'; i.id = 'word'; i.maxLength = 40; i.placeholder = T.word_ph; i.setAttribute('aria-label', T.word_ph); i.style.flex = '1 1 180px';
        for (const w of T.words) box.append(button(w, () => done(w), 'center'));
        const b = button(T.done, () => done(i.value.trim()), 'main'); f.append(i, b); f.onsubmit = ev => { ev.preventDefault(); done(i.value.trim()); };
        clear(el('h2', '', T.word_q), box, f);
      };
      again = show; show();
    });
  }

  // ---- journal
  const KINDS = { day: 'day', free: 'free', b478: 'b478', natural: 'natural', scan: 'scan_t', poses: 'poses', eat: 'eat', walk: 'walkp', table: 'table', derive: 'derive' };
  function entryName(e) { return e.k === 'day' ? dayName(e.w || 1, e.n) : e.k === 'free' ? `${T.free}, ${T.mins.replace('{n}', e.m)}` : T[KINDS[e.k]]; }
  const when = d => new Date(d).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  function lines(e) {
    const out = [];
    if (e.before && e.after) PIC.forEach((q, i) => { const a = T[q][e.before[i]], b = T[q][e.after[i]]; out.push(`${T[q + '_l']}: ${a === b ? a : a + ' → ' + b}`); });
    if (e.seen?.length) out.push(`${T.noticed}: ${[...new Set(seenThings(e))].join(', ')}`);
    if (e.food != null) out.push(`${T.food_l}: ${T.foods[e.food]}`);
    if (e.said != null) out.push(`${T.noticed}: ${T.table_a[e.said]}`);
    if (e.word) out.push(`${T.word_l}: ${e.word}`);
    return out;
  }
  // A copy is a small file with the entries and the days done. Reading one back adds what is missing.
  let downloads = null;
  self.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
  async function backup() {
    const data = new Blob([JSON.stringify({ app: 'scientific-mindfulness', v: 2, w: store.w, weeks: store.weeks, me: store.me, journal: store.journal }, null, 1)], { type: 'application/json' });
    const filename = `mindfulness-${today()}.json`;
    if (self.NATIVE) return NATIVE.save(filename, await data.text());
    if (downloads) return void await downloads.save({ filename, data });
    if (self.claude) throw 0;
    const a = el('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function restore(txt) {
    const f = JSON.parse(txt); if (f?.app !== 'scientific-mindfulness' || !Array.isArray(f.journal)) throw 0;
    const idx = a => Array.isArray(a) && a.length === 3 && a.every((v, i) => Number.isInteger(v) && T[PIC[i]][v] != null) ? a : undefined;
    const pick = (v, list) => Number.isInteger(v) && list[v] != null ? v : undefined;
    const have = new Set(store.journal.map(e => e.d)), str = (s, n) => typeof s === 'string' ? s.slice(0, n) : undefined;
    const add = f.journal.filter(e => e && Object.hasOwn(KINDS, e.k) && !isNaN(Date.parse(e.d)) && !have.has(e.d)).map(e => ({
      k: e.k, d: e.d, w: Math.max(1, Math.min(4, e.w | 0)), food: pick(e.food, T.foods), said: pick(e.said, T.table_a), n: Math.max(1, Math.min(7, e.n | 0)), m: Math.max(1, Math.min(180, e.m | 0)), note: str(e.note, 4000) || '', word: str(e.word, 40), before: idx(e.before), after: idx(e.after),
      seen: Array.isArray(e.seen) ? e.seen.filter(k => typeof k === 'string' && T.names[k.replace('*', '')]) : undefined }));
    store.journal = [...store.journal, ...add].sort((a, b) => Date.parse(b.d) - Date.parse(a.d));
    const fresh = !store.weeks.flat().length;
    (Array.isArray(f.weeks) ? f.weeks : [f.week]).slice(0, 4).forEach((d, i) => { if (Array.isArray(d) && d.length > store.weeks[i].length && d.every(x => /^\d{4}-\d\d-\d\d$/.test(x))) store.weeks[i] = d.slice(0, 7); });
    if (fresh && [1, 2, 3, 4].includes(f.w)) store.w = f.w;
    if (f.me && !store.me) { store.me = tidy(f.me); ART.dress(store.me); }
    persist(); return add.length;
  }
  function journal() {
    breath = .5; let news = '';
    const show = () => {
      const list = el('div', 'entries'), box = el('div', 'opts');
      for (const e of store.journal) {
        const a = el('article', 'entry'), acts = el('div', 'row'), del = el('button', '', T.del); del.type = 'button';
        a.append(el('strong', '', entryName(e)), el('span', 'soft', when(e.d)));
        if (e.note) a.append(el('p', 'note', e.note));
        for (const l of lines(e)) a.append(el('span', 'soft', l));
        del.onclick = () => { if (del.dataset.sure) { store.journal = store.journal.filter(x => x !== e); persist(); show(); } else { del.dataset.sure = 1; del.textContent = T.sure; } };
        if (e.note) {
          const share = el('button', '', T.share); share.type = 'button';
          share.onclick = async () => {
            try { if (self.NATIVE) return void await NATIVE.share(e.note); if (navigator.share) return void await navigator.share({ text: e.note }); } catch (err) { if (err?.name === 'AbortError') return; }
            try { await navigator.clipboard.writeText(e.note); share.textContent = T.share_copied; } catch { share.textContent = T.copy_fail; }
          };
          acts.append(share);
        }
        acts.append(del); a.append(acts); list.append(a);
      }
      if (store.journal.length) box.append(button(T.copy, async b => {
        const txt = store.journal.map(e => [entryName(e) + ', ' + when(e.d), e.note, ...lines(e)].filter(Boolean).join('\n')).join('\n\n');
        try { await navigator.clipboard.writeText(txt); b.textContent = T.copied; } catch { b.textContent = T.copy_fail; }
      }, 'center'));
      if (store.journal.length) box.append(button(T.backup, async b => { try { await backup(); b.textContent = T.backed; } catch { b.textContent = T.back_fail; } }, 'center'));
      const pick = el('input'); pick.type = 'file'; pick.accept = '.json,application/json'; pick.hidden = true;
      pick.onchange = async () => { try { news = T.restored.replace('{n}', restore(await pick.files[0].text())); } catch { news = T.restore_bad; } show(); };
      box.append(pick, button(T.restore, () => pick.click(), 'center'), button(T.back, () => start(home), 'main'));
      const status = news && el('p', 'who', news); if (status) status.setAttribute('role', 'status');
      clear(el('h2', '', T.journal), el('p', 'soft', canSave ? T.where : T.nosave), status, store.journal.length ? list : el('p', 'lead', T.empty), box);
    };
    again = show; show();
  }

  for (const [ev, on] of [['keydown', true], ['pointerdown', false]]) addEventListener(ev, () => document.body.classList.toggle('kbd', on), true);
  // ---- keyboard: space or right arrow walks, up arrow or enter looks

  addEventListener('keydown', ev => {
    if (!keys || /INPUT|TEXTAREA|SELECT|BUTTON/.test(ev.target.tagName) && !ev.key.startsWith('Arrow')) return;
    if (ev.key === 'ArrowRight' || ev.key === ' ') { ev.preventDefault(); if (!ev.repeat) keys.go(); }
    if (ev.key === 'ArrowUp' || ev.key === 'Enter') { ev.preventDefault(); if (!ev.repeat) keys.look(); }
  });

  GFX.attach($('screen')); AUDIO.toggle(store.sound); chrome();
  requestAnimationFrame(frame);
  start(title);
}
