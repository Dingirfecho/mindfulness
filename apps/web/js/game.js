// The journey. Each screen is a step of an async script; leaving a practice cancels the script.
{
  const $ = id => document.getElementById(id);
  const LANGS = ['en', 'es', 'pt', 'fr', 'el', 'hi'];
  const KEY = 'mindfulness.v1';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = Math.max(1, Math.min(60, +new URLSearchParams(location.search).get('fast') || 1));   // ?fast=20 to test quickly

  // ---- saved data, only in this browser
  let canSave = true;
  let store = { lang: null, sound: true, seen: false, draft: '', journal: [], week: [], today: null, prefs: {} };
  try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { canSave = false; }
  if (!Array.isArray(store.journal)) store.journal = [];
  if (!Array.isArray(store.week)) store.week = [];
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(store)); return canSave = true; } catch { return canSave = false; } };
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
        clear(title && el('h2', '', title()), p, extra?.(), box);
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
  $('sound').onclick = () => { store.sound = !store.sound; AUDIO.wake(); AUDIO.toggle(store.sound); persist(); chrome(); again?.(); };
  $('leave').onclick = () => start(home);

  let lock, ring = null;
  document.addEventListener('visibilitychange', async () => { if (!document.hidden && document.body.classList.contains('quiet')) try { lock = await navigator.wakeLock?.request('screen'); } catch { /* not available */ } });
  async function quiet(on) {                                     // keeps the phone awake during a practice
    document.body.classList.toggle('quiet', on);
    try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not available */ }
  }
  function start(flow, ...args) {
    run++; timers = []; tick = null; keys = null; count = null; tint = null; paused = false; again = null; quiet(false); ring?.stop(); ring = null;
    $('leave').hidden = flow === home || flow === title;
    flow(...args);
  }

  // ---- scenes
  let breath = 0, count = null;
  const quietTint = low => (i, r, g, b) => { const k = i < 16 ? .72 + .28 * breath : low + (1 - low) * breath; return [r * k, g * k, b * (k + .06)]; };
  function numberOnScreen(x, y) { if (count != null) GFX.text(GFX.screen, String(count), x - GFX.textWidth(String(count), 4) / 2, y, 4, [9, 9, 9, 12, 12], 1); }
  const room = { p: 0, days: 0, ada: 0, scan: null };
  const dayLight = done => Math.min(1, done / 6);                 // each day of the week starts a little later in the dawn
  function showRoom() {
    painted = ''; Object.assign(room, { p: dayLight(store.week.length), days: store.week.length, ada: store.week.length >= 7 ? 1 : 0, scan: null });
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

  // ---- what the person can change. The book's value is where each one starts, and their choice is remembered.
  const RANGE = { cycles: [1, 16], stand: [1, 16], breath: [1, 60], scan: [3, 60] };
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
    await sit(secs, { kids: [line], body: () => { line.textContent = T[words]; }, each: () => { breath = .35; } });
    AUDIO.bell(392);
  }
  async function bodyScan(secs) {
    const name = el('p', 'big'), hint = el('p', 'soft'); let part = 0; room.scan = 0; AUDIO.bell(523, .16);
    await sit(secs, { kids: [name, hint], body: () => { name.textContent = T.parts[part]; hint.textContent = T.scan_h; },
      each: u => { breath = .45; const n = Math.min(8, u * 9 | 0); if (n !== part) { part = room.scan = n; AUDIO.bell(523, .16); again?.(); } } });
    room.scan = null; AUDIO.bell(392);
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
  function writeNote(entry, title, text, extra, skip) {
    return new Promise(ok => {
      const id = run, show = () => {
        const f = el('label', 'field', T.note), a = el('textarea'), box = el('div', 'opts'); a.id = 'note'; a.placeholder = T.note_ph; a.value = store.draft; a.maxLength = 4000;
        a.oninput = () => { store.draft = a.value; persist(); };
        f.append(a); box.append(button(T.save, () => {
          if (id !== run) return;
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
    }
    start(home);
  }
  const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
  const daysSince = d => Math.round((Date.parse(today()) - Date.parse(d)) / 864e5);
  const dayName = n => T.day_n.replace('{n}', n), scanBook = n => n > 5 ? 15 : 10;

  async function home() {
    AUDIO.play('room'); breath = 0; count = null;
    await scene(() => { breath = .5; showRoom(); });
    const done = store.week.length, n = done + 1, resumed = store.today?.n === n && store.today.date === today();
    const go = await ask({
      title: () => T.room_t, text: () => done >= 7 ? T.week : done ? T.week_n.replace('{n}', done) : T.room, menu: true, opts: () => [
        done >= 7 ? { v: 'redo', label: T.week_redo, small: T.week_redo_s }
          : { v: 'day', label: dayName(n), small: resumed ? T.day_resume : store.week.at(-1) === today() ? T.day_more : T.day_s.replace('{m}', pref('breath', 5) + pref('scan', scanBook(n))), main: true },
        { v: 'free', label: T.free, small: T.free_s }, { v: 'b478', label: T.b478, small: T.b478_s },
        { v: 'derive', label: T.derive, small: T.derive_s }, { v: 'journal', label: T.journal + (store.journal.length ? ` (${store.journal.length})` : '') }],
    });
    if (go === 'redo') { store.week = []; store.today = null; persist(); return start(home); }
    start({ day, free, b478: quick, derive, journal }[go]);
  }

  // One day of week 1, as the book's timetable sets it: 5 minutes of breath, 10 or 15 of body scan, then the journal.
  async function day() {
    const last = store.week.at(-1);
    if (last && daysSince(last) >= 3 && store.today?.date !== today()) {   // more than one day skipped
      const again1 = await ask({ title: () => T.gap_t, text: () => T.gap, opts: () => [{ v: true, label: T.gap_again }, { v: false, label: T.gap_go.replace('{n}', store.week.length + 1) }] });
      if (again1) { store.week = []; persist(); await scene(showRoom); breath = .5; }
    }
    const n = store.week.length + 1;
    if (store.today?.n !== n || store.today.date !== today()) {
      await say(() => dayName(n), () => T.days[n - 1][0]);
      store.today = { n, date: today(), before: await pic(false) }; persist();
    }
    const e = { k: 'day', n, before: store.today.before };
    if (!store.today.breath) {
      const holds = n > 2;
      await ask({ title: () => holds ? T.b478 : T.natural, text: () => holds ? T.sit : T.sit_natural, extra: () => holds ? stack(el('p', 'soft', T.ears), adjust(['cycles', T.adj_cycles, 4], ['breath', T.adj_breath, 5])) : adjust(['breath', T.adj_mins, 5]), opts: () => [{ v: 1, label: T.begin, main: true }] });
      AUDIO.play(null); breath = 0; tint = quietTint(.55); await wait(1.5 * speed);
      const total = pref('breath', 5) * 60, cycles = pref('cycles', 4), rest = total - cycles * 19;
      if (!holds) await natural(total, 'notice');
      else if (!await breathe(cycles) && rest > 15) await natural(rest, 'own_rhythm');   // what is left of the time, without holding
      tint = null; breath = .5; store.today.breath = true; persist();
    }
    await ask({ title: () => T.scan_t, text: () => T.scan_d.replace('{list}', T.parts.join(', ').toLocaleLowerCase(lang)), extra: () => adjust(['scan', T.adj_mins, scanBook(n)]), opts: () => [{ v: 1, label: T.begin, main: true }] });
    AUDIO.play(null); tint = quietTint(.55); await bodyScan(pref('scan', scanBook(n)) * 60); tint = null; breath = .5; AUDIO.play('room');
    e.after = await pic(true);
    await writeNote(e, () => T.compare_t, () => T.compare, () => comparison(e));
    store.week.push(today()); store.today = null; persist();
    await scene(() => { showRoom(); room.ada = 0; });
    await say(() => dayName(n), () => T.days[n - 1][1]);
    if (n === 7) {
      AUDIO.bell(587); await scene(() => { room.ada = 2; });
      for (let i = 0; i < 3; i++) await say(null, () => T.ada[i], undefined, () => 'Ada');
      await say(() => T.week_t, () => T.week, () => T.home);
    }
    start(home);
  }

  async function quick() {
    const e = { k: 'b478', before: await pic(false) };
    await ask({ title: () => T.b478, text: () => T.sit, extra: () => stack(el('p', 'soft', T.ears), adjust(['cycles', T.adj_cycles, 4])), opts: () => [{ v: 1, label: T.begin, main: true }] });
    AUDIO.play(null); breath = 0; tint = quietTint(.38);
    await wait(1.5 * speed); await breathe(pref('cycles', 4)); await wait(1);
    tint = null; breath = .5; AUDIO.play('room');
    e.after = await pic(true);
    await writeNote(e, () => T.compare_t, () => T.compare, () => comparison(e));
    await say(null, savedLine, () => T.home);
    start(home);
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
    await scene(() => { room.p = 0; });
    AUDIO.bell(392);
    let left = secs; ring = AUDIO.alarm(secs / speed);
    const s = await sit(secs, { real: true, kids: [line, mute], body: () => { line.textContent = T.free_on; mute.textContent = store.sound ? '' : T.muted; },
      each: u => { room.p = u; breath = .35; left = secs * (1 - u); },
      onPause: p => { ring.stop(); if (!p) ring = AUDIO.alarm(left / speed); } });
    breath = .5;
    if (s.cut) { ring.stop(); AUDIO.bell(392); }
    else {
      ring.now(); navigator.vibrate?.([400, 300, 400, 300, 400]);
      await say(() => T.rang_t, () => T.rang, () => T.hush);
    }
    ring?.stop(); ring = null; AUDIO.play('room');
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
    await say(null, savedLine, () => T.home);
    start(home);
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
  function entryName(e) { return e.k === 'day' ? dayName(e.n) : e.k === 'free' ? `${T.free}, ${T.mins.replace('{n}', e.m)}` : T[e.k]; }
  const when = d => new Date(d).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  function lines(e) {
    const out = [];
    if (e.before && e.after) PIC.forEach((q, i) => { const a = T[q][e.before[i]], b = T[q][e.after[i]]; out.push(`${T[q + '_l']}: ${a === b ? a : a + ' → ' + b}`); });
    if (e.seen?.length) out.push(`${T.noticed}: ${[...new Set(seenThings(e))].join(', ')}`);
    if (e.word) out.push(`${T.word_l}: ${e.word}`);
    return out;
  }
  // A copy is a small file with the entries and the days done. Reading one back adds what is missing.
  let downloads = null;
  self.claude?.use?.('downloads').then(d => { downloads = d; }).catch(() => {});
  async function backup() {
    const data = new Blob([JSON.stringify({ app: 'scientific-mindfulness', v: 1, week: store.week, journal: store.journal }, null, 1)], { type: 'application/json' });
    const filename = `mindfulness-${today()}.json`;
    if (downloads) return void await downloads.save({ filename, data });
    if (self.claude) throw 0;
    const a = el('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function restore(txt) {
    const f = JSON.parse(txt); if (f?.app !== 'scientific-mindfulness' || !Array.isArray(f.journal)) throw 0;
    const idx = a => Array.isArray(a) && a.length === 3 && a.every((v, i) => Number.isInteger(v) && T[PIC[i]][v] != null) ? a : undefined;
    const have = new Set(store.journal.map(e => e.d)), str = (s, n) => typeof s === 'string' ? s.slice(0, n) : undefined;
    const add = f.journal.filter(e => e && ['day', 'free', 'b478', 'natural', 'derive'].includes(e.k) && !isNaN(Date.parse(e.d)) && !have.has(e.d)).map(e => ({
      k: e.k, d: e.d, n: Math.max(1, Math.min(7, e.n | 0)), m: Math.max(1, Math.min(180, e.m | 0)), note: str(e.note, 4000) || '', word: str(e.word, 40), before: idx(e.before), after: idx(e.after),
      seen: Array.isArray(e.seen) ? e.seen.filter(k => typeof k === 'string' && T.names[k.replace('*', '')]) : undefined }));
    store.journal = [...store.journal, ...add].sort((a, b) => Date.parse(b.d) - Date.parse(a.d));
    if (Array.isArray(f.week) && f.week.length > store.week.length && f.week.every(d => /^\d{4}-\d\d-\d\d$/.test(d))) store.week = f.week.slice(0, 7);
    persist(); return add.length;
  }
  function journal() {
    showRoom(); breath = .5; let news = '';
    const show = () => {
      const list = el('div', 'entries'), box = el('div', 'opts');
      for (const e of store.journal) {
        const a = el('article', 'entry'), del = el('button', '', T.del); del.type = 'button';
        a.append(el('strong', '', entryName(e)), el('span', 'soft', when(e.d)));
        if (e.note) a.append(el('p', 'note', e.note));
        for (const l of lines(e)) a.append(el('span', 'soft', l));
        del.onclick = () => { if (del.dataset.sure) { store.journal = store.journal.filter(x => x !== e); persist(); show(); } else { del.dataset.sure = 1; del.textContent = T.sure; } };
        a.append(del); list.append(a);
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
