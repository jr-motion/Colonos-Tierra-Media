/* Sonidos sintetizados con WebAudio (sin archivos): madera, dados, monedas, Nazgûl, Ojo de Sauron, fuegos artificiales */
(function (root) {
  let ctx = null, master = null, on = true, nb = null;
  function ac() {
    if (!ctx) {
      try { ctx = new (root.AudioContext || root.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); }
      catch (e) { return null; }
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => { });
    return ctx;
  }
  function noiseBuf() {
    if (!nb) { const c = ctx; nb = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return nb;
  }
  function gainEnv(t, a, d, peak) {
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    g.connect(master); return g;
  }
  function tone(f, type, dur, vol, when, f2) {
    const t = ctx.currentTime + (when || 0), o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    o.connect(gainEnv(t, 0.005, dur, vol)); o.start(t); o.stop(t + dur + 0.05); return o;
  }
  function noise(type, f, q, dur, vol, when, f2) {
    const t = ctx.currentTime + (when || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter();
    s.buffer = noiseBuf(); s.loop = true; fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    s.connect(fl); fl.connect(gainEnv(t, 0.004, dur, vol)); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const S = {
    press() { tone(420, 'triangle', 0.07, 0.12, 0, 260); noise('bandpass', 1800, 3, 0.04, 0.06); },
    tok(v) { v = v == null ? 1 : v; tone(150 + Math.random() * 40, 'sine', 0.14, 0.45 * v, 0, 90); noise('bandpass', 700, 1.5, 0.07, 0.25 * v); },
    clack(v) { v = Math.min(1, v || 0.5); noise('bandpass', 2600 + Math.random() * 1800, 9, 0.05, 0.5 * v); tone(1500 + Math.random() * 600, 'triangle', 0.03, 0.12 * v); },
    thud(v) { v = Math.min(1, v || 0.5); tone(110, 'sine', 0.1, 0.35 * v, 0, 70); noise('lowpass', 900, 1, 0.06, 0.25 * v); },
    coin() { tone(1320, 'sine', 0.12, 0.13); tone(1980, 'sine', 0.18, 0.09, 0.05); },
    card() { noise('highpass', 2500, 0.8, 0.13, 0.14, 0, 6000); },
    build() { this.tok(1); tone(660, 'sine', 0.2, 0.08, 0.06); tone(990, 'sine', 0.25, 0.06, 0.12); },
    whoosh() { noise('bandpass', 300, 1.2, 0.6, 0.35, 0, 2200); },
    shriek() {
      const t = ctx.currentTime, o = ctx.createOscillator(), o2 = ctx.createOscillator(), fl = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain();
      o.type = 'sawtooth'; o2.type = 'square'; fl.type = 'bandpass'; fl.Q.value = 6; fl.frequency.value = 1800;
      o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(1600, t + 0.35); o.frequency.exponentialRampToValueAtTime(900, t + 1.2);
      o2.frequency.setValueAtTime(733, t); o2.frequency.exponentialRampToValueAtTime(1690, t + 0.4); o2.frequency.exponentialRampToValueAtTime(860, t + 1.2);
      lfo.frequency.value = 23; lg.gain.value = 60; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
      const g = gainEnv(t, 0.08, 1.15, 0.16); o.connect(fl); o2.connect(fl); fl.connect(g);
      [o, o2, lfo].forEach(x => { x.start(t); x.stop(t + 1.35); });
      noise('bandpass', 3000, 2, 1.1, 0.1, 0, 1200);
    },
    rumble() { tone(46, 'sine', 2.2, 0.5, 0, 38); tone(69, 'sawtooth', 1.6, 0.06, 0.1, 50); noise('lowpass', 160, 0.7, 2.2, 0.45); },
    boom() { noise('lowpass', 1400, 0.7, 0.5, 0.4, 0, 120); for (let i = 0; i < 9; i++) noise('highpass', 4000, 1, 0.03, 0.12, 0.25 + Math.random() * 0.6); },
    launch() { noise('bandpass', 600, 2, 0.7, 0.12, 0, 3500); },
    horn() { [0, 0.004].forEach((d, k) => { const t = ctx.currentTime, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(k ? 147.5 : 146.8, t); fl.type = 'lowpass'; fl.frequency.setValueAtTime(400, t); fl.frequency.linearRampToValueAtTime(900, t + 0.25); fl.frequency.linearRampToValueAtTime(500, t + 1.1); o.connect(fl); fl.connect(gainEnv(t, 0.15, 1.0, 0.1)); o.start(t); o.stop(t + 1.3); }); },
    flip() { noise('bandpass', 1200, 2, 0.12, 0.12, 0, 3000); }
  };
  let lastClack = 0;
  root.Sfx = {
    track(buffer, offset) {
      if (!on || !ac() || ctx.state !== 'running' || offset >= buffer.duration) return;
      const node = ctx.createBufferSource();
      node.buffer = buffer;
      node.connect(master);
      node.start(0, offset);
      return () => { node.stop(); node.disconnect(); };
    },
    play(name, a) {
      if (!on) return;
      try {
        if (!ac()) return;
        if (name === 'clack') { const n = performance.now(); if (n - lastClack < 35) return; lastClack = n; }
        if (S[name]) S[name](a);
      } catch (e) { }
    },
    set(v) { on = !!v; },
    get on() { return on; },
    unlock() { if (on) ac(); }
  };
})(window);
