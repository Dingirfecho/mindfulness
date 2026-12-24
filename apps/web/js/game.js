// The journey. Each screen is a step of an async script; leaving a practice cancels the script.
{
  const $ = id => document.getElementById(id);
  const LANGS = ['en', 'es', 'pt', 'fr', 'el', 'hi'];
  const KEY = 'mindfulness.v1';
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const speed = Math.max(1, Math.min(60, +new URLSearchParams(location.search).get('fast') || 1));   // ?fast=20 to test quickly

  // ---- saved data, only in this browser
  let canSave = true;
  let store = { lang: null, sound: true, seen: false, draft: '', journal: [] };
  try { store = { ...store, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { canSave = false; }
  if (!Array.isArray(store.journal)) store.journal = [];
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
        panel.querySelector('.btn')?.focus({ preventScroll: true });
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
  $('sound').onclick = () => { store.sound = !store.sound; AUDIO.wake(); AUDIO.toggle(store.sound); persist(); chrome(); };
  $('leave').onclick = () => start(home);

  let lock;
  async function quiet(on) {                                     // keeps the phone awake during a practice
    document.body.classList.toggle('quiet', on);
    try { if (on) lock = await navigator.wakeLock?.request('screen'); else { await lock?.release(); lock = null; } } catch { /* not available */ }
  }
  function start(flow, ...args) {
    run++; timers = []; tick = null; keys = null; count = null; tint = null; paused = false; again = null; quiet(false);
    $('leave').hidden = flow === home || flow === title;
    flow(...args);
  }

  // ---- scenes
  let breath = 0, count = null;
  const quietTint = low => (i, r, g, b) => { const k = i < 16 ? .72 + .28 * breath : low + (1 - low) * breath; return [r * k, g * k, b * (k + .06)]; };
  function numberOnScreen(x, y) { if (count != null) GFX.text(GFX.screen, String(count), x - GFX.textWidth(String(count), 4) / 2, y, 4, [9, 9, 9, 12, 12], 1); }
  function showRoom() {
    paint('room');
    draw = t => { paint('room'); ART.drawRoom(breath, t, still.matches); numberOnScreen(30, 178); };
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

  // ---- breathing
  async function breathe(cycles) {
    await quiet(true); const id = run;
    const phase = el('p', 'big'), num = el('p', 'soft'), mid = el('div', 'mid'), box = el('div', 'opts');
    mid.append(phase, num); phase.setAttribute('aria-hidden', 'true');
    const p = button(T.pause, b => { paused = !paused; b.textContent = paused ? T.resume : T.pause; }, 'center'); box.append(p);
    clear(mid, box);
    let part = 'in', n = 1;
    again = () => { phase.textContent = T[part]; num.textContent = T.cycle.replace('{n}', n).replace('{m}', cycles); p.textContent = paused ? T.resume : T.pause; };
    for (n = 1; n <= cycles; n++)
      for (const [name, secs] of [['in', 4], ['hold', 7], ['out', 8]]) {
        part = name; again(); AUDIO.cue[name](secs / speed);
        const t0 = clock;
        tick = () => { const u = Math.min(1, (clock - t0) / secs), e = u * u * (3 - 2 * u); breath = name === 'in' ? e : name === 'hold' ? 1 : 1 - e; count = Math.min(secs, Math.floor(clock - t0) + 1); };
        await wait(secs); if (id !== run) return;
      }
    tick = null; count = null; breath = 0; again = null; AUDIO.bell(392); quiet(false);
  }
  async function breatheNaturally(secs) {
    await quiet(true); AUDIO.bell(523);
    const mid = el('div', 'mid'), line = el('p', 'lead'), box = el('div', 'opts'); mid.append(line);
    const p = button(T.pause, b => { paused = !paused; b.textContent = paused ? T.resume : T.pause; }, 'center'); box.append(p);
    clear(mid, box); again = () => { line.textContent = T.notice; p.textContent = paused ? T.resume : T.pause; }; again();
    breath = .35;                                                // no pacing: the breath is theirs
    await wait(secs); again = null; breath = 0; AUDIO.bell(392); quiet(false);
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
  function writeNote(entry, title, text, extra) {
    return new Promise(ok => {
      const id = run, show = () => {
        const f = el('label', 'field', T.note), a = el('textarea'), box = el('div', 'opts'); a.id = 'note'; a.placeholder = T.note_ph; a.value = store.draft; a.maxLength = 4000;
        a.oninput = () => { store.draft = a.value; persist(); };
        f.append(a); box.append(button(T.save, () => {
          if (id !== run) return;
          entry.note = a.value.trim(); entry.d = new Date().toISOString(); store.draft = ''; store.journal.unshift(entry); persist(); again = null; ok();
        }, 'main'));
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
  async function home() {
    AUDIO.play('room'); breath = 0; count = null;
    await scene(() => { breath = .5; showRoom(); });
    const go = await ask({
      title: () => T.room_t, text: () => T.room, menu: true, opts: () => [
        { v: 'b478', label: T.b478, small: T.b478_s }, { v: 'natural', label: T.natural, small: T.natural_s },
        { v: 'derive', label: T.derive, small: T.derive_s }, { v: 'journal', label: T.journal + (store.journal.length ? ` (${store.journal.length})` : '') }],
    });
    start({ derive, journal }[go] || practice, go);
  }
  async function practice(kind) {
    const e = { k: kind, before: await pic(false) };
    await ask({ title: () => T[kind], text: () => T[kind === 'b478' ? 'sit' : 'sit_natural'], extra: () => kind === 'b478' && el('p', 'soft', T.ears), opts: () => [{ v: 1, label: T.begin, main: true }] });
    AUDIO.play(null); breath = 0; tint = quietTint(.38);
    await wait(1.5 * speed);
    if (kind === 'b478') await breathe(4); else await breatheNaturally(120);
    await wait(1);
    tint = null; breath = .5; AUDIO.play('room');
    e.after = await pic(true);
    await writeNote(e, () => T.compare_t, () => T.compare, () => comparison(e));
    await say(null, savedLine, () => T.home);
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
    await say(null, () => T.stand, () => T.begin);
    AUDIO.play(null); breath = 0; tint = quietTint(.5); await breathe(2); tint = null; AUDIO.play('walk');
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
  const when = d => new Date(d).toLocaleString(lang, { dateStyle: 'medium', timeStyle: 'short' });
  function lines(e) {
    const out = [];
    if (e.before && e.after) PIC.forEach((q, i) => { const a = T[q][e.before[i]], b = T[q][e.after[i]]; out.push(`${T[q + '_l']}: ${a === b ? a : a + ' → ' + b}`); });
    if (e.seen?.length) out.push(`${T.noticed}: ${[...new Set(seenThings(e))].join(', ')}`);
    if (e.word) out.push(`${T.word_l}: ${e.word}`);
    return out;
  }
  function journal() {
    showRoom(); breath = .5;
    const show = () => {
      const list = el('div', 'entries'), box = el('div', 'opts');
      for (const e of store.journal) {
        const a = el('article', 'entry'), del = el('button', '', T.del); del.type = 'button';
        a.append(el('strong', '', T[e.k]), el('span', 'soft', when(e.d)));
        if (e.note) a.append(el('p', 'note', e.note));
        for (const l of lines(e)) a.append(el('span', 'soft', l));
        del.onclick = () => { if (del.dataset.sure) { store.journal = store.journal.filter(x => x !== e); persist(); show(); } else { del.dataset.sure = 1; del.textContent = T.sure; } };
        a.append(del); list.append(a);
      }
      if (store.journal.length) box.append(button(T.copy, async b => {
        const txt = store.journal.map(e => [T[e.k] + ', ' + when(e.d), e.note, ...lines(e)].filter(Boolean).join('\n')).join('\n\n');
        try { await navigator.clipboard.writeText(txt); b.textContent = T.copied; } catch { b.textContent = T.copy_fail; }
      }, 'center'));
      box.append(button(T.back, () => start(home), 'main'));
      clear(el('h2', '', T.journal), store.journal.length ? list : el('p', 'lead', T.empty), box);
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
