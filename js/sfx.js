/* Sonidos sintetizados con WebAudio (sin archivos): madera, dados, monedas, Nazgûl, Ojo de Sauron, fuegos artificiales */
(function (root) {
  let ctx = null, master = null, on = true, nb = null;
  function ac() {
    if (!ctx) {
      try { ctx = new (root.AudioContext || root.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); ctx.onstatechange=mix; }
      catch (e) { return null; }
    }
    if (ctx.state === 'suspended' || ctx.state === 'interrupted') ctx.resume().catch(() => { });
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
    build() { tone(660, 'sine', 0.2, 0.08, 0.06); tone(990, 'sine', 0.25, 0.06, 0.12); },
    whoosh() { noise('bandpass', 300, 1.2, 0.6, 0.35, 0, 2200); },
    // Impacto, caja de resonancia y segundo contacto del rebote.
    place(kind) {
      const base = {r:308,s:204,c:145}[kind] * (.97 + .06*Math.random());
      const mass = kind === 'r' ? .74 : 1;
      for (const [at,v] of [[0,mass],[.265,.23*mass]]) {
        noise('bandpass',base*6,1.3,.049,.35*v,at,base*2);
        tone(base,'sine',.17,.39*v,at,base*.69);
        tone(base*2.36,'sine',.095,.13*v,at+.004,base*2.1);
        tone(base*3.71,'sine',.072,.07*v,at+.009);
      }
    },
    shriek() {
      // Dos silbidos que se separan en el ascenso y caen sobre el aire grave.
      const t=ctx.currentTime;
      for (const [ratio,delay,peak] of [[1,0,.129],[1.49,.062,.047],[2.013,.11,.027]]) {
        const osc=ctx.createOscillator(), at=t+delay;
        osc.type='sine';
        osc.frequency.setValueAtTime(268*ratio,at);
        for (const [s,hz] of [[.28,543],[.44,781],[.54,714],[.61,744],[.94,418],[1.36,171]])
          osc.frequency.exponentialRampToValueAtTime(hz*ratio,at+s);
        const env=ctx.createGain();
        env.gain.setValueAtTime(0,at);
        env.gain.linearRampToValueAtTime(peak,at+.38);
        env.gain.exponentialRampToValueAtTime(.0001,at+1.43);
        osc.connect(env);env.connect(master);osc.start(at);osc.stop(at+1.46);
      }
      noise('lowpass',570,.8,1.5,.4,0,94);
      noise('bandpass',1700,1.4,1.2,.23,.27,490);
    },
    thunder() {
      noise('lowpass',480,.72,.95,.20,0,118);
      noise('bandpass',188,.8,2.1,.29,.09,74);
      noise('lowpass',245,.74,2.4,.21,.38,68);
    },
    rumble() { tone(46, 'sine', 2.2, 0.5, 0, 38); tone(69, 'sawtooth', 1.6, 0.06, 0.1, 50); noise('lowpass', 160, 0.7, 2.2, 0.45); },
    boom() { noise('lowpass', 1400, 0.7, 0.5, 0.4, 0, 120); for (let i = 0; i < 9; i++) noise('highpass', 4000, 1, 0.03, 0.12, 0.25 + Math.random() * 0.6); },
    launch() { noise('bandpass', 600, 2, 0.7, 0.12, 0, 3500); },
    horn() { [0, 0.004].forEach((d, k) => { const t = ctx.currentTime, o = ctx.createOscillator(), fl = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.setValueAtTime(k ? 147.5 : 146.8, t); fl.type = 'lowpass'; fl.frequency.setValueAtTime(400, t); fl.frequency.linearRampToValueAtTime(900, t + 0.25); fl.frequency.linearRampToValueAtTime(500, t + 1.1); o.connect(fl); fl.connect(gainEnv(t, 0.15, 1.0, 0.1)); o.start(t); o.stop(t + 1.3); }); },
    flip() { noise('bandpass', 1200, 2, 0.12, 0.12, 0, 3000); }
  };
  let lastClack = 0;
  // Sobre un pedal de re. Cada compás tiene seis pulsos y sólo se programa el siguiente.
  const bars = [
    [38,45,53, [62,69,72,76]], [36,43,52,[74,67,64]], [31,43,50,[59,62,69,67]],
    [38,45,53,[65,64,62]], [34,41,50,[62,65,69]], [36,43,52,[67,62,64,67]],
    [33,45,52,[69,71,72,67]], [38,45,50,[65,64,62]]
  ];
  let active=false, music=false, bus=null, timer=0, step=0, next=0;
  function phrase() {
    if (!bus) return;
    if (next < ctx.currentTime) next=ctx.currentTime+.06;
    if (next < ctx.currentTime+1) {
      const [bass,fifth,third,melody]=bars[step%bars.length];
      const beat=.92, pass=Math.floor(step/bars.length)%3;
      function note(key,offset,attack,length,volume,wave='sine',detune=0) {
        const t=next+beat*offset, end=t+length;
        const o=ctx.createOscillator(), env=ctx.createGain();
        o.type=wave; o.frequency.value=440*2**((key-69)/12);
        o.detune.value=detune;
        env.gain.setValueAtTime(0,t);
        env.gain.linearRampToValueAtTime(volume,t+attack);
        env.gain.exponentialRampToValueAtTime(.0001,end);
        o.connect(env); env.connect(bus); o.start(t); o.stop(end+.03);
      }
      note(bass,0,1.72,8.6,.096,'triangle');
      note(fifth,.07,2.4,9,.063);
      note(third,.42,2.1,7.8,.051);
      note(third,.45,2.5,8.1,.035,'sine',-6);
      if (pass!==1 || step%2) melody.forEach((key,i)=>{
        const at=[.35,1.85,3.35,4.1][i];
        note(key,at,.026,3.2,.064/(1+i*.24));
        note(key+12,at,.009,1.14,.017);
        note(key,at+.54,.11,2.7,.013);
      });
      if (pass && step%2===0) note(melody[0]-12,1,1.3,5.7,.047,'triangle');
      step++; next+=6*beat;
    }
    timer=setTimeout(phrase,Math.max(250,1000*(next-ctx.currentTime-.7)));
  }
  // Dos bandas de ruido, con velocidades y ráfagas independientes.
  // El trueno sigue ligado al relámpago de la escena.
  const air={
    primavera:[480,.030,3100,.008], verano:[360,.020,5100,.006],
    otono:[290,.058,1700,.021], invierno:[190,.056,920,.010],
    tormenta:[260,.088,2400,.052], mordor:[130,.075,590,.013],
    valinor:[710,.022,4200,.007]
  };
  let weather=null, layers=null;
  function atmosphere(){
    const profile=active && on && ctx.state==='running' && air[weather];
    if(!profile){
      if(layers)for(const {source,gain,wind} of layers){
        const t=ctx.currentTime;
        gain.gain.setTargetAtTime(0,t,.024);
        source.onended=()=>{source.disconnect();gain.disconnect();wind.disconnect();};
        source.stop(t+.14);wind.stop(t+.14);
      }
      layers=null;
      return;
    }
    if(!layers)layers=[0,1].map(i=>{
      const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
      source.buffer=noiseBuf();source.loop=true;
      source.playbackRate.value=i?.893:.617;
      filter.type='bandpass';filter.Q.value=i?.48:.76;
      gain.gain.value=0;
      source.connect(filter);filter.connect(gain);gain.connect(master);
      const wind=ctx.createOscillator(),depth=ctx.createGain();
      wind.frequency.value=(i?.14:.053)+Math.random()*.025;
      depth.gain.value=i?108:282;
      wind.connect(depth);depth.connect(filter.detune);
      wind.start();source.start(0,Math.random());
      return {source,filter,gain,wind};
    });
    layers.forEach(({filter,gain},i)=>{
      filter.frequency.setTargetAtTime(profile[2*i],ctx.currentTime,.86);
      gain.gain.setTargetAtTime(profile[2*i+1],ctx.currentTime,.78);
    });
  }
  function mix() {
    if (!ctx) return;
    atmosphere();
    const play=on && active && music;
    if (play && !bus && ctx.state==='running') {
      bus=ctx.createGain(); bus.gain.value=.68;
      bus.connect(master); next=0; phrase();
    } else if (!play && bus) {
      clearTimeout(timer);
      const old=bus;bus=null;
      old.gain.setTargetAtTime(0,ctx.currentTime,.045);
      setTimeout(()=>old.disconnect(),250);
    }
  }
  root.Sfx = {
    session(playing, ambient, climate=null) {
      weather=climate;
      active=playing; music=ambient;
      mix();
    },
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
    set(v) {
      on=!!v;
      if (master) master.gain.setTargetAtTime(on ? .55 : 0,ctx.currentTime,.025);
      mix();
    },
    get on() { return on; },
    unlock() { if (on && ac()) mix(); }
  };
})(window);
