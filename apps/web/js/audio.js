// FM synthesis: one sine bends the pitch of another, the trick behind the sound of 16-bit consoles.
const AUDIO = (() => {
  let ac, out, music, ring, on = true, stuck = false, busy = false, rebuilt = 0;
  const sleep = ms => new Promise(ok => setTimeout(ok, ms));
  const within = p => Promise.race([Promise.resolve(p).catch(() => {}), sleep(500)]);
  function build() {
    try { navigator.audioSession.type = 'playback'; } catch { /* only Safari: ring even with the mute switch on */ }
    try { ac = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
    out = ac.createGain(); out.gain.value = on ? .5 : 0;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
    out.connect(lp).connect(ac.destination);
  }
  // Call it from a tap: browsers only let sound start there.
  function wake() {
    if (!ac) build();
    if (!ac) return;
    if (ac.state !== 'running') ac.resume().catch(() => {});      // 'suspended', or 'interrupted' on the iPhone
    check(true);
  }
  // A new engine, started inside the same tap.
  function rebuild() {
    const old = ac; ac = null; build(); if (!ac) { ac = old; return; }
    old?.close().catch(() => {});
    rebuilt = Date.now(); stuck = false;
    if (ac.state !== 'running') ac.resume().catch(() => {});
    ring?.sync(true);
  }
  // After a call, a lock or another app's sound, the iPhone can leave the engine interrupted, or "running"
  // with its clock stopped. Both are silent and give no error, so the only proof of life is that the clock moves.
  async function alive() {
    const c = ac, t = c.currentTime;
    for (let i = 0; i < 8; i++) { await sleep(100); if (c !== ac || c.state === 'running' && c.currentTime > t) return true; }
    return false;
  }
  const bounce = async () => { const c = ac; await within(c.suspend()); await within(c.resume()); };
  async function check(tapped) {
    if (!ac || busy || document.hidden) return;
    busy = true;
    try {
      if (!await alive()) {
        stuck = true; await bounce();
        // Without a tap only the apps may start a new engine. Not more than one every 10 seconds: a phone call can be long.
        if (!await alive()) { if ((tapped || self.NATIVE) && Date.now() - rebuilt > 10000) rebuild(); return; }
      }
      stuck = false; ring?.sync();
    } finally { busy = false; }
  }
  setInterval(check, 2000);
  document.addEventListener('visibilitychange', async () => {     // back from another app: it can look alive and be mute
    if (document.hidden || !ac || busy) return;
    busy = true; try { await bounce(); } finally { busy = false; }
    check();
  });
  function note(f, { at = 0, dur = 2, gain = .2, ratio = 2, index = 2, attack = .01, to, bus } = {}) {
    if (!ac || !bus && (!on || stuck)) return;   // when stuck, notes would pile up and sound all together later
    const t = ac.currentTime + at, c = ac.createOscillator(), m = ac.createOscillator(), d = ac.createGain(), g = ac.createGain();
    c.frequency.setValueAtTime(f, t); m.frequency.setValueAtTime(f * ratio, t);
    if (to) { c.frequency.exponentialRampToValueAtTime(to, t + dur * .9); m.frequency.exponentialRampToValueAtTime(to * ratio, t + dur * .9); }
    d.gain.setValueAtTime(f * index, t); d.gain.exponentialRampToValueAtTime(Math.max(1, f * index * .05), t + dur);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    m.connect(d).connect(c.frequency); c.connect(g).connect(bus || out);
    c.start(t); m.start(t); c.stop(t + dur + .05); m.stop(t + dur + .05);
  }
  const bell = (f = 523, gain = .22) => { note(f, { dur: 4.5, gain, ratio: 3.5, index: 1.6 }); note(f / 2, { dur: 5, gain: gain * .5, ratio: 1.4, index: .8 }); };
  // The closing bells are handed to the audio clock when the session starts, so they ring on time
  // even if the page is in the background. Three strikes, repeated for a minute.
  // The audio clock stops when the phone interrupts the sound, so sync() sets them again by the real clock.
  function alarm(secs) {
    let bus, due, at;                                             // due: by the audio clock. at: by the real one
    const left = () => (at - Date.now()) / 1000;
    const set = s => {
      bus?.disconnect(); bus = null; at = Date.now() + s * 1000; if (!ac) return;
      bus = ac.createGain(); bus.connect(out); due = ac.currentTime + s;
      for (let r = 0; r < 6; r++) [523, 659, 784].forEach((f, i) => {
        const at = s + r * 10 + i * 1.6; if (at < 0) return;
        note(f, { at, dur: 5, gain: .3, ratio: 3.5, index: 1.6, bus }); note(f / 2, { at, dur: 5, gain: .14, ratio: 1.4, index: .8, bus });
      });
    };
    const drift = () => !ac || !bus || Math.abs(due - ac.currentTime - left()) > .7;
    const me = {
      stop() { bus?.disconnect(); bus = null; if (ring === me) ring = null; },
      now() { if (drift() || Math.abs(left()) > .7) set(0); },
      sync(force) { if ((force || drift()) && left() > -55) set(left()); },
    };
    set(secs);
    return ring = me;
  }
  const cue = {
    in: (s, gain = .13) => note(196, { dur: s, to: 294, gain, ratio: 1, index: .7, attack: s * .5 }),
    hold: () => bell(587, .13),
    out: (s, gain = .13) => note(294, { dur: s, to: 147, gain, ratio: 1, index: .7, attack: s * .25 }),
  };
  const blip = () => note(660, { dur: .09, gain: .06, ratio: 1, index: 3 });
  const step = i => note(i % 2 ? 92 : 82, { dur: .1, gain: .09, ratio: 1.7, index: 4 });
  const TUNES = {
    room: { bpm: 52, scale: [0, 2, 4, 7, 9, 12, 14, 16], root: 220, bass: [0, -3, -7, -5], odds: .45, ratio: 2, index: 1.2 },
    walk: { bpm: 66, scale: [0, 2, 4, 7, 9, 12, 14], root: 196, bass: [0, -5, -3, -7], odds: .5, ratio: 3, index: .9 },
    dream: { bpm: 54, scale: [0, 2, 4, 6, 8, 10, 12, 14], root: 233, bass: [0, -4, -8, -2], odds: .55, ratio: 1.41, index: 1.6 },
  };
  function play(name) {
    if (music?.name === name) return;
    clearInterval(music?.id); music = null;
    const T = TUNES[name]; if (!T) return;
    let n = 0, last = 3;
    const tick = () => {
      if (!ac || !on || document.hidden) return;
      const f = st => T.root * 2 ** (st / 12);
      if (n % 8 === 0) { const b = T.bass[(n / 8 | 0) % 4]; note(f(b - 12), { dur: 7, gain: .1, ratio: 1, index: .8, attack: .5 }); note(f(b - 5), { dur: 7, gain: .045, ratio: 1, index: .5, attack: 1 }); }
      if (Math.random() < T.odds) { last = Math.max(0, Math.min(T.scale.length - 1, last + Math.round(Math.random() * 4 - 2))); note(f(T.scale[last]), { dur: 2.4, gain: .06, ratio: T.ratio, index: T.index }); }
      n++;
    };
    music = { name, id: setInterval(tick, 60000 / T.bpm) };
  }
  function toggle(v) { on = v; if (out) out.gain.setTargetAtTime(on ? .5 : 0, ac.currentTime, .05); }
  // Turning the sound on starts a new engine and rings once, so the person knows it works.
  function turnOn() { on = true; rebuild(); bell(523, .16); }
  return { wake, bell, alarm, cue, blip, step, play, toggle, turnOn };
})();
