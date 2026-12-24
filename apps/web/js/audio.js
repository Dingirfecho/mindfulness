// FM synthesis: one sine bends the pitch of another, the trick behind the sound of 16-bit consoles.
const AUDIO = (() => {
  let ac, out, music, on = true;
  function wake() {
    if (!ac) {
      try { navigator.audioSession.type = 'playback'; } catch { /* only Safari: ring even with the mute switch on */ }
      try { ac = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
      out = ac.createGain(); out.gain.value = on ? .5 : 0;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200;
      out.connect(lp).connect(ac.destination);
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  function note(f, { at = 0, dur = 2, gain = .2, ratio = 2, index = 2, attack = .01, to, bus } = {}) {
    if (!ac || !on && !bus) return;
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
  function alarm(secs) {
    if (!ac) return { stop() {}, now() {} };
    let bus, due;
    const set = s => {
      bus = ac.createGain(); bus.connect(out); due = ac.currentTime + s;
      for (let r = 0; r < 6; r++) [523, 659, 784].forEach((f, i) => {
        const at = s + r * 10 + i * 1.6;
        note(f, { at, dur: 5, gain: .3, ratio: 3.5, index: 1.6, bus }); note(f / 2, { at, dur: 5, gain: .14, ratio: 1.4, index: .8, bus });
      });
    };
    const stop = () => { bus?.disconnect(); bus = null; };
    set(secs);
    return { stop, now() { if (due - ac.currentTime > .7) { stop(); set(0); } } };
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
  return { wake, bell, alarm, cue, blip, step, play, toggle };
})();
