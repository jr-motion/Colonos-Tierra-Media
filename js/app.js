/* Controlador: menús, HUD, IA, personalización y juego online */
{
  const R = window.Rules, AI = window.AI, S = window.Scene3D, RES = R.RES;
  const $ = s => document.querySelector(s);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const DEVS = ['knight', 'road', 'plenty', 'monopoly', 'vp'];

  const A = { st: null, mode: null, me: 'local', mems: {}, build: null, aiTimer: null, art: {}, name: '', faction: 'gondor', rivals: 3, owner: false, paused: false, intro: false, holdUntil: 0, hudTimer: null, aim: -1, set: { fast: false, low: false, balanced: false, sound: true, music: true, weatherSound:true } };
  const SFX = (n, a) => window.Sfx && Sfx.play(n, a);
  const crest = id => `assets/ui/crest-${id}.webp`;

  /* ---------- almacenamiento (IndexedDB con respaldo en memoria) ---------- */
  const store = (() => {
    let dbp = null; const mem = {};
    try {
      dbp = new Promise((ok, ko) => { const r = indexedDB.open('tierra-media', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); }).catch(() => null);
    } catch (e) { dbp = Promise.resolve(null); }
    const tx = async (mode, fn) => { const db = await dbp; if (!db) return null; return new Promise(ok => { try { const t = db.transaction('kv', mode), q = fn(t.objectStore('kv')); q.onsuccess = () => ok(q.result); q.onerror = () => ok(null); } catch (e) { ok(null); } }); };
    return {
      get: async k => { const v = await tx('readonly', s => s.get(k)); return v == null ? mem[k] : v; },
      set: async (k, v) => { mem[k] = v; await tx('readwrite', s => s.put(v, k)); },
      del: async k => { delete mem[k]; await tx('readwrite', s => s.delete(k)); },
      keys: async () => { const k = await tx('readonly', s => s.getAllKeys()); return k || Object.keys(mem); }
    };
  })();
  /* ---------- partida guardada ----------
     Se guarda sola tras cada jugada (partidas contra la máquina). Copia en la nube por usuario (capacidad db, ruta privada
     data/users/<id>/partida) para que sobreviva aunque la app borre el almacenamiento local, y copia local de respaldo.
     Se usa la más reciente. Una sola ranura. */
  const Save = {
    db: null, uid: null, ready: null, timer: null, writing: false, again: false, cur: null,
    init() {
      this.ready = (async () => {
        try {
          if (!(window.claude && window.claude.use)) return;
          const [db, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
          if (!db || !u) return;
          const id = await u.id(); if (!id) return;
          this.db = db; this.uid = id;
        } catch (e) { }
      })();
      return this.ready;
    },
    doc() { return this.db.doc('data/users/' + this.uid + '/partida'); },
    rec(st) {
      const me = st.players.findIndex(p => p.owner === 'local');
      const session=(st.presagios||st.war)?{
        mems:structuredClone(A.mems), payment:A.payment, feast:A.modalKind==='feast',
        discard:A.discard?{...A.discard}:null,
        name:A.weather,surface:A.climate?.surface(),
        build:A.build,seaPick:A.seaPick,moveFrom:A.moveFrom,pickSource:A.pickSource
      }:undefined;
      return { st: JSON.stringify(st), session, at: Date.now(), turn: st.turn, vp: me >= 0 ? R.vp(st, me) : 0, n: st.players.length };
    },
    norm(r) { // acepta también el formato antiguo { st: objeto, name }
      if (!r || !r.st) return null;
      try { const st = typeof r.st === 'string' ? JSON.parse(r.st) : r.st; return { st, session:r.session, at: r.at || 0, turn: r.turn != null ? r.turn : st.turn, vp: r.vp || 0, n: r.n || st.players.length }; } catch (e) { return null; }
    },
    put(st) {
      return this.write(this.rec(st));
    },
    write(record) {
      this.cur = record;
      const ok = ls.set('tm-save', record);
      clearTimeout(this.timer); this.timer = setTimeout(() => this.flush(), 2000);
      return ok;
    },
    async flush() {
      clearTimeout(this.timer);
      if (!this.cur) return true;
      await this.ready;
      if (!this.db || !this.cur) return false;
      if (this.writing) { this.again = true; return this.writing; }
      const r = this.cur;
      this.writing = this.doc().set(r).then(() => true, () => false);
      const ok = await this.writing; this.writing = false;
      if (this.again) { this.again = false; return this.flush(); }
      if (ok && this.cur === r) this.cur = null;
      return ok;
    },
    async get() {
      const local = this.norm(ls.get('tm-save'));
      await Promise.race([this.ready, new Promise(r => setTimeout(r, 8000))]);
      let remote = null;
      if (this.db) {
        try { const snap = await Promise.race([this.doc().get(), new Promise((_, ko) => setTimeout(() => ko(), 8000))]); if (snap && snap.exists) remote = this.norm(snap.data()); } catch (e) { }
      }
      if (local && remote) return local.at >= remote.at ? local : remote;
      return local || remote;
    },
    async del() {
      clearTimeout(this.timer); this.cur = null; ls.del('tm-save');
      await this.ready;
      if (this.db) { try { if (this.writing) await this.writing; await this.doc().delete(); } catch (e) { } }
    }
  };

  const ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); } catch (e) { } } };

  /* ---------- personalización ---------- */
  const custom = { models: {}, tiles: {}, colors: {}, names: {}, cards: {} };
  async function loadCustom() {
    const keys = (await store.keys()) || [];
    custom.colors = (await store.get('colors')) || {};
    custom.names = (await store.get('names')) || {};
    for (const k of keys) {
      if (k.startsWith('card:')) custom.cards[k.slice(5)] = await store.get(k);
      else if (k.startsWith('tile:')) { const t = await texFrom(await store.get(k)); if (t) custom.tiles[k.slice(5)] = t; }
      else if (k.startsWith('model:')) { const m = await parseGLB(await store.get(k)).catch(() => null); if (m) custom.models[k.slice(6)] = m; }
    }
    applyNames();
  }
  function applyNames() {
    S.FACTIONS.forEach(f => {
      if (!f.orig) f.orig = { name: f.name, city: f.city, town: f.town };
      const n = custom.names[f.id] || {};
      f.name = n.name || f.orig.name; f.city = n.city || f.orig.city; f.town = n.town || f.orig.town;
    });
  }
  function texFrom(url) {
    return new Promise(ok => {
      if (!url) return ok(null);
      const img = new Image(); img.onload = () => { const t = new THREE.Texture(img); t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; ok(t); }; img.onerror = () => ok(null); img.src = url;
    });
  }
  function parseGLB(buf) {
    return new Promise((ok, ko) => { if (!buf) return ko(); try { new THREE.GLTFLoader().parse(buf, '', g => ok(g.scene), ko); } catch (e) { ko(e); } });
  }
  function readImage(file, w, h) {
    return new Promise((ok, ko) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
        const s = Math.max(w / img.width, h / img.height), dw = img.width * s, dh = img.height * s;
        g.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh); URL.revokeObjectURL(url); ok(c.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => ko(new Error('Imagen no válida')); img.src = url;
    });
  }
  function cardArt(t) { if(R.GOODS.includes(t))return 'assets/cards/'+t+'.webp'; return custom.cards[t] || A.art[t]; }
  function pushCustom() { S.setCustom({ models: custom.models, tiles: custom.tiles, colors: custom.colors }); }

  /* ---------- utilidades de UI ---------- */
  const fac = id => S.FACTIONS.find(f => f.id === id) || S.FACTIONS[0];
  const pcol = p => { const c = S.colorOf(A.st.players[p].faction); return c === '#2b2c31' ? '#9aa3b0' : c; }; // el negro de Isengard no se lee sobre el panel oscuro
  let toastT = null;
  function toast(m, duration = 2600) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), duration); }
  function modal(html, onClick, framed = true) {
    const sheet = $('#sheet'), overlay = $('#modal');
    sheet.innerHTML = framed ? `<section class="ventana">${html}</section>` : html;
    overlay.classList.add('on');
    if (!sheet.querySelector('.local')) overlay.scrollTop = 0;
    $('#sheet').onclick = e => { const b = e.target.closest('[data-a]'); if (b && onClick) onClick(b.dataset.a, b, e); };
  }
  function closeModal() {
    if (A.paused) {
      if (A.modalKind !== 'war' && A.modalKind !== 'pause' && A.modalKind !== 'omen') return showPause();
      resumeGame();
    }
    if(A.payment||A.modalKind==='feast'){
      A.payment=null;
      if(A.st?.presagios&&A.mode==='local'){
        A.modalKind=null;
        Save.put(A.st);
      }
    }
    S.endFinale();
    $('#modal').classList.remove('on'); $('#sheet').innerHTML = ''; A.modalKind = null;
  }
  const costDots = c => `<span class="cost">${Object.keys(c).map(r => Array(c[r]).fill(`<i style="background:${S.RES_COLOR[r]}"></i>`).join('')).join('')}</span>`;
  /* fichas de la barra de acciones (arte del usuario: icono, nombre y coste ya dibujados) */
  const TILE = { roll: 'dados', road: 'camino', settlement: 'poblado', city: 'ciudad', dev: 'carta', trade: 'comercio', end: 'fin' };
  const tileUrl = k => `assets/ui/juego/${TILE[k]}.webp`;

  function mySeat() { return A.st ? A.st.players.findIndex(p => p.owner === A.me) : -1; }

  /* ---------- flujo de acciones ---------- */
  // Solo se detienen los tiempos de la partida. El menú y el almacenamiento siguen disponibles.
  const delays = new Set();
  let pausedAt = 0, pausedAnimations = [], previousSave = null;
  function arm(job) {
    job.until = performance.now() + job.ms;
    job.id = setTimeout(() => {
      if (!A.paused && delays.delete(job)) job.fn();
    }, job.ms);
  }
  function gameDelay(fn, ms) {
    const job = { fn, ms };
    delays.add(job);
    if (!A.paused) arm(job);
    return job;
  }
  function cancelDelay(job) {
    if (delays.delete(job)) clearTimeout(job.id);
  }
  function updateAudio() {
    if (!window.Sfx) return;
    Sfx.session(!!A.st && !A.paused && !A.intro && !document.hidden, A.set.music,A.set.weatherSound&&A.st?.presagios&&A.st.phase!=='over'?A.weather:null);
  }
  function pauseGame() {
    if (A.paused) return;
    A.paused = true;
    pausedAt = performance.now();
    S.freeze(true);
    updateAudio();
    for (const job of delays) {
      clearTimeout(job.id);
      job.ms = Math.max(0, job.until - pausedAt);
    }
    pausedAnimations = ['#hud', '#fx', '#banner', '#eye'].flatMap(id =>
      $(id).getAnimations({ subtree: true }).filter(a => a.playState === 'running'));
    pausedAnimations.forEach(a => a.pause());
  }
  function resumeGame() {
    A.paused = false;
    if (A.holdUntil) A.holdUntil += performance.now() - pausedAt;
    pausedAnimations.forEach(a => a.play());
    pausedAnimations = [];
    delays.forEach(arm);
    S.freeze(false);
    updateAudio();
  }
  function dispatch(a) {
    if (A.paused||A.revealing) return;
    const p = mySeat(); if (p < 0) return;
    if (A.mode === 'guest') { Net.send('act', { a }); return; }
    const err = R.apply(A.st, p, a);
    if (err) { toast(err); render(false); return; } // render vuelve a abrir el modal obligatorio (descarte, robo…) si se cerró
    changed(a.t === 'respond' && !a.accept ? p : undefined);
  }
  let observe, voiceTimer;
  function narrate(rejectedBy) {
    const line = observe(A.st, mySeat(), performance.now(), rejectedBy);
    if (!line) return;
    const fid = A.st.players[line.p].faction;
    const name = fac(fid).name;
    if (line.kind === 'refuse' && A.modalKind === 'trade' && $('#tresp')) {
      $('#tresp').textContent = 'Nadie acepta. ' + name + ' · «' + line.phrase + '»';
      return;
    }
    const box = $('#voz');
    box.querySelector('img').src = crest(fid);
    box.querySelector('b').textContent = name;
    box.querySelector('span').textContent = '«' + line.phrase + '»';
    box.hidden = false;
    cancelDelay(voiceTimer);
    voiceTimer = gameDelay(() => { box.hidden = true; }, 4000);
  }
  function changed(rejectedBy) {
    if((A.st.presagios||A.st.war)&&A.build&&A.moveFrom==null&&!A.pickSource&&
       (!canBuild(A.st,mySeat(),A.build)||A.st.phase!=='main'||A.st.trade)){
      A.build=null;A.seaPick=null;
    }
    if (A.mode === 'local') Save.put(A.st);
    if (A.mode === 'host') Net.broadcast();
    render(true);
    scheduleAI();
    narrate(rejectedBy);
  }

  function scheduleAI() {
    if (A.mode === 'guest' || !A.st || A.st.phase === 'over') return;
    cancelDelay(A.aiTimer);
    const w = R.waiting(A.st).filter(p => A.st.players[p].ai);
    if (!w.length) return;
    const last = A.st.ev[A.st.ev.length - 1];
    const fresh = last && last.n === A.st.evn && last.k === 'roll';
    const p = w[0], resp = A.st.trade && p !== A.st.cur;
    const k = A.set.fast ? 0.45 : 1, busy = Math.max(0, S.busyUntil() - performance.now(), A.holdUntil - performance.now());
    A.aiTimer = gameDelay(aiStep, Math.max((fresh ? 900 : resp ? 650 : A.st.phase === 'setup' ? 800 : 750) * k, busy + 350 * k));
  }
  function aiStep() {
    if (A.paused) return;
    const st = A.st; if (!st || A.mode === 'guest') return;
    if (A.intro || A.revealing || A.holding || A.dealing || S.rolling()) return scheduleAI();
    const w = R.waiting(st).filter(p => st.players[p].ai);
    if (!w.length) return;
    const p = w[0];
    const a = AI.act(st, p, A.mems[p] || (A.mems[p] = {}));
    if (!a) return;
    let refused = a.t === 'respond' && !a.accept;
    let err = R.apply(st, p, a);
    if (err) {
      if (a.t === 'respond') { refused = true; err = R.apply(st, p, { t: 'respond', accept: false }); }
      else if (st.cur === p && st.phase === 'main') err = R.apply(st, p, { t: 'end' });
      if (err) { console.warn('IA', err, a); return; }
    }
    changed(refused ? p : undefined);
    // La IA resuelve el poder en el mismo turno, sin abrir el visor ni pausar el tablero.
    if(a.t==='ally' && st.players[p].ally?.turn===st.turn){
      const [,name,skill]=Allies.forRealm(st.players[p].faction)[a.k];
      toast(name+' · '+skill, 1500);
    }
  }

  /* Cifras de la partida en texto */
  function numHtml(n, cls, alt) {
    n = Math.max(0, n | 0);
    return `<i class="${cls || 'num'}" aria-label="${alt || n}">${n}</i>`;
  }

  /* ---------- render del HUD ---------- */
  // La galería y la ayuda se abren encima del menú, sin desmontar el formulario.
  function allyDialog(kind, title) {
    const dlg = document.createElement('dialog');
    dlg.className = 'allyDialog ' + kind;
    dlg.setAttribute('aria-label',title);
    document.body.append(dlg);
    const token = 'allies-' + Date.now();
    history.pushState({allyLayer:token},'');
    function pop() {
      if(history.state?.allyLayer !== token) dlg.close();
    }
    function dismiss() {
      if (history.state?.allyLayer === token) history.back();
      else dlg.close();
    }
    window.addEventListener('popstate',pop);
    dlg.addEventListener('cancel',e=>{ e.preventDefault(); dismiss(); });
    dlg.addEventListener('close',()=>{
      window.removeEventListener('popstate',pop);
      dlg.remove();
    },{once:true});
    return {dlg,dismiss};
  }
  function openGallery(url) {
    const {dlg,dismiss}=allyDialog('galleryLayer','Galería de aliados');
    const frame=document.createElement('iframe');
    frame.title='Galería de aliados';
    const src = new URL(url,location.href);
    src.searchParams.set('desde','juego');
    frame.src=src.href;
    const back=document.createElement('button');
    back.textContent='Volver'; back.className='galleryExit';
    back.onclick=dismiss;
    // Durante la presentación el toque en esta esquina también debe saltarla.
    function onPreview(e) {
      if(e.source!==frame.contentWindow || e.origin!==location.origin)return;
      if(e.data==='ally-preview-start')back.hidden=true;
      if(e.data==='ally-preview-end')back.hidden=false;
    }
    window.addEventListener('message',onPreview);
    dlg.addEventListener('close',()=>window.removeEventListener('message',onPreview),{once:true});
    dlg.append(frame,back);
    dlg.showModal();
  }
  function seaGuide() {
    const {dlg,dismiss} = allyDialog('guideLayer','Cómo jugar en las costas de Lindon');
    dlg.innerHTML = `<section class="ventana">
      <h2>Los Puertos Grises</h2>
      <p class="guideIntro">Las costas de Lindon · Partida local a 14 puntos</p>
      <div class="guidePowers">
        <p><b>1 · Elige un embarcadero</b>Empieza en la isla central. Busca los puntos dorados del mar y coloca un poblado donde empieza una línea.</p>
        <p><b>2 · Traza tu ruta</b>Cada barco cuesta una madera y una lana. Toca Barco y elige una silueta dorada. El aro verde muestra el destino antes de confirmar. Puedes construir ambos en el mismo turno.</p>
        <p><b>3 · Despeja la niebla</b>En las costas de Lindon, el segundo barco revela las tres losetas. En el paso de Umbar, cada camino o barco descubre las losetas que toca. El Nazgûl solo puede ir a regiones visibles.</p>
        <p><b>4 · Funda un poblado</b>Al llegar, paga el coste habitual. El primer poblado que fundes en cada isla te da un punto extra.</p>
        <p><b>5 · Explota el mithril</b>Hay una mina azul en cada isla. Cuando salga su número, elige una materia del banco por poblado vecino o dos por ciudad.</p>
      </div>
      <p class="guideNote">En Umbar, una de las seis losetas es mar. Descubrir tierra te da una materia. Barco permite mover una nave libre por turno. Con un 7 o un caballero puedes bloquear un sector y robar. La Gran Ruta une mar y tierra en tus poblados.</p>
      <button class="btn" autofocus>Entendido</button>
    </section>`;
    dlg.querySelector('button').onclick=()=>{ls.set('tm-lindon-guide-v4',true);dismiss();};
    dlg.showModal();
  }
  function allyGuide(fid) {
    const {dlg,dismiss}=allyDialog('guideLayer','Cómo jugar con Aliados');
    const names=Allies.forRealm(fid).map(([,name])=>name);
    dlg.innerHTML=`<section class="ventana">
      <h2>Aliados de la Tierra Media</h2>
      <p class="guideIntro">Tras la colocación inicial, tira los dados y resuelve la tirada. Toca <b>Aliados</b> junto al resultado y elige un poder antes de terminar tu turno.</p>
      <div class="guidePowers">
      <p><b>${names[0]} · Construcción</b>Tu próximo camino de pago cuesta solo una arcilla.</p>
      <p><b>${names[1]} · Comercio</b>Entrega una carta al banco y recibe otra distinta que esté disponible.</p>
      <p><b>${names[2]} · Defensa</b>Evita el próximo robo del Nazgûl. La región sigue bloqueada.</p>
      </div>
      <p class="guideNote">Puedes usar <b>un poder por turno</b>. Para repetir un aliado, usa antes a otro. El descuento y la protección duran hasta que se gasten.</p>
      <button class="btn" autofocus>Entendido</button>
    </section>`;
    dlg.querySelector('button').onclick=()=>{
      ls.set('tm-allies-guide-v1',true); dismiss();
    };
    dlg.showModal();
  }
  document.addEventListener('click',e=>{
    const link=e.target.closest('a[data-gallery]');
    if(!link||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault(); openGallery(link.href);
  });


  // Only local games created with the expansion have allies.
  function allyPanel(st,p,preview=false){
    const pl=st.players[p], roster=Allies.forRealm(pl.faction), active=pl.ally;
    const pending=[active.road?'Camino por una arcilla':'',active.shield?'Protección contra un robo':''].filter(Boolean);
    let chosen=-1;
    const list=()=>{
      A.modalKind='allies';
      modal(`<h2>Aliados de ${esc(fac(pl.faction).name)}</h2>
      <p class="mut">${preview?'Ensayo sin gastar recursos. ':''}Un poder por turno. Alterna entre tus aliados.</p>
      ${pending.length?'<p>'+pending.join(' · ')+'</p>':''}
      <div class="allyList">${roster.map(([id,name,skill],k)=>{
        const why=active.turn===st.turn?'Ya has usado un poder':active.last===k?'Elige otro aliado primero':k===0&&active.road?'Descuento pendiente':k===2&&active.shield?'Protección activa':k===1?'Sin intercambio posible':'Sin caminos disponibles';
        const ok=R.canAlly(st,p,k);
        return `<button data-a="${k}" ${ok?'':'disabled'}><b>${name} · ${skill}</b><span>${Allies.effects[k]}</span>${ok?'':'<small>'+why+'</small>'}</button>`
      }).join('')}</div>
      <div class="row end"><button class="btn alt" data-a="guide">Cómo jugar</button><button class="btn alt" data-a="back">Volver</button></div>`,a=>{
        if(a==='guide')return allyGuide(pl.faction);
        if(a==='back')return exit();
        chosen=Number(a); confirm();
      });
    };
    function exit(){closeModal();if(preview)showLocalSetup(true)}
    function confirm(){
      const [id,name,skill]=roster[chosen];
      // Adelantar la descarga mientras se confirma el poder.
      const href='assets/aliados/'+id+'.glb'+(id==='brujo'?'?v=tripo2':'');
      if(!document.querySelector('link[data-ally="'+id+'"]')){
        const link=document.createElement('link');
        link.dataset.ally=id;
        Object.assign(link,{rel:'preload',as:'fetch',crossOrigin:'anonymous',href});
        document.head.append(link);
      }
      const options=bank=>RES.filter(r=>bank[r]).map(r=>`<option value="${r}">${R.RES_NAME[r]} (${bank[r]})</option>`).join('');
      modal(`<h2>${name}</h2><p>${skill}</p><p class="mut">${Allies.effects[chosen]}</p>
      ${chosen===1?`<div class="allyTrade"><label>Entregas<select id="agive">${options(pl.res)}</select></label><label>Recibes<select id="aget">${options(st.bank)}</select></label></div>`:''}
      <div class="row end"><button class="btn alt" data-a="back">Volver</button><button class="btn" data-a="use">${preview?'Probar':'Usar poder'}</button></div>`,a=>{
        if(a==='back')return list();
        const action={t:'ally',k:chosen,give:$('#agive')?.value,get:$('#aget')?.value};
        if(chosen===1&&action.give===action.get)return toast('Elige recursos distintos.');
        if(!preview){
          const error=R.apply(st,p,action);
          if(error)return toast(error);
        }
        closeModal();
        if(!preview)changed();
        presentAlly(id,preview?list:null);
      });
      if(chosen===1){
        const sync=()=>{
          const get=$('#aget'),give=$('#agive');
          for(const o of get.options)o.disabled=o.value===give.value;
          if(get.value===give.value)get.selectedIndex=[...get.options].findIndex(o=>!o.disabled);
          $('#sheet [data-a=use]').disabled=!get.value;
        };
        $('#agive').onchange=sync;sync();
      }
    }
    list();
  }

  // Mantener la escena y el audio activos. Solo la capa superior captura el toque.
  function presentAlly(id,after){
    const overlay=document.createElement('div'),frame=document.createElement('iframe'),skip=document.createElement('button');
    overlay.className='allyCinema';
    overlay.setAttribute('role','dialog');
    overlay.setAttribute('aria-modal','true');
    const info=Allies.groups.flatMap(g=>g.slice(2)).find(s=>s.startsWith(id+'|'));
    overlay.setAttribute('aria-label',info.split('|').slice(1).join(' · '));
    skip.type='button';
    skip.textContent='Toca para saltar';
    frame.tabIndex=-1;
    frame.setAttribute('aria-hidden','true');
    frame.src='aliados.html?poder=1&v=velo20#'+id;
    overlay.append(frame,skip);
    const previous=document.activeElement;
    let closing=false;
    const timer=setTimeout(end,8500);
    function end(){
      if(closing)return;
      closing=true;
      clearTimeout(timer);
      window.removeEventListener('message',onMessage);
      overlay.classList.add('leaving');
      setTimeout(()=>{
        overlay.remove();
        if(previous?.isConnected)previous.focus({preventScroll:true});
        after?.();
      },matchMedia('(prefers-reduced-motion: reduce)').matches?90:280);
    }
    function onMessage(e){
      if(e.source!==frame.contentWindow || e.origin!==location.origin)return;
      if(e.data==='ally-ready')overlay.classList.add('ready');
      if(e.data==='ally-finished')end();
    }
    window.addEventListener('message',onMessage);
    skip.onclick=e=>{e.preventDefault();e.stopPropagation();end()};
    skip.onkeydown=e=>{
      if(e.key==='Escape')end();
      if(e.key==='Tab')e.preventDefault();
    };
    frame.onerror=end;
    document.body.append(overlay);
    skip.focus({preventScroll:true});
  }

  function raidPanel(){
    const st=A.st,p=mySeat();
    A.modalKind='raid';
    const rows=R.waters.map((name,zone)=>{
      const victims=R.victims(st,p,zone);
      const ships=R.graph(st).E.filter(e=>e.zone===zone&&st.r[e.id]!=null).length;
      if(zone===st.pirate)return '<button disabled><b>'+name+' · Bloqueado</b></button>';
      return (victims.length?victims:[null]).map(q=>
        '<button data-a="'+zone+'" data-player="'+(q??'')+'"><b>'+name+'</b><span>'+
        (q==null?'Bloquear · '+ships+' barcos':'Robar a '+esc(st.players[q].name))+'</span></button>').join('');
    });
    modal('<h2>Corsario de Umbar</h2><p>Bloquea la construcción y el traslado de barcos en un sector. Los puntos rojos señalan el bloqueo. Si hay rivales con cartas, elige a quién robar.</p><div class="allyList">'+rows.join('')+'</div><div class="row end"><button class="btn alt" data-a="back">Volver</button></div>',(a,b)=>{
      closeModal();
      if(a!=='back')dispatch({t:'pirate',zone:Number(a),from:b.dataset.player===''?null:Number(b.dataset.player)});
    });
  }
  // Una miniatura en el hueco bajo el menú. El tablero sigue recibiendo los gestos
  // a ambos lados de la cartela y la botonera conserva sus siete u ocho acciones.
  const O=window.PresagioUI;
  const omenArt=id=>'assets/cards/presagios/'+(id||'reverso')+'.webp';
  let artwork;
  function loadOmenArt(){
    // No se descargan el visor ni el motor gráfico de clima en una partida normal.
    if(!artwork)artwork=Promise.all(['mazo.css','js/mazo.js','js/clima.js'].map(path=>new Promise((resolve,reject)=>{
      const css=path.endsWith('.css'), node=document.createElement(css?'link':'script');
      const url=path+(path==='js/clima.js'?'?v=volumen7':'?v=presagios5');
      if(css){node.rel='stylesheet';node.href=url;}else node.src=url;
      const timeout=setTimeout(()=>node.onerror(),15000);
      node.onload=()=>{clearTimeout(timeout);resolve();};
      node.onerror=()=>{clearTimeout(timeout);node.remove();artwork=null;reject(new Error(path));};
      document.head.append(node);
    })));
    return artwork;
  }
  function warGuide(){
    const {dlg,dismiss}=allyDialog('guideLayer warGuide','La Guerra del Anillo');
    const pages=[
      ['Tu primera ciudad',`<p>Ganas al llegar a 10 puntos, o a 14 si navegas. Mordor es el enemigo común y queda fuera del reparto. Cada ciudad te da más cartas, pero también refuerza su ejército.</p>
        <p><b>1 · Elige dónde crecer</b>Funda un poblado junto a un bosque, un pasto o una montaña. Cuando tengas 2 de trigo y 3 de mineral, conviértelo en ciudad.</p>
        <p><b>2 · Abre Mejoras</b>Toca la torre bajo el martillo, a la derecha. Puedes consultar el panel desde el inicio. Para invertir necesitas una ciudad y haber tirado los dados en tu turno.</p>
        <p><b>3 · Vigila el escudo</b>A la izquierda verás el avance de Mordor. Tócalo para reclutar y activar Guardianes antes del asalto.</p>`],
      ['Qué produce tu ciudad',`<p>Si sale el número de la loseta y el Nazgûl no la bloquea, tu poblado recibe una materia. Tu ciudad recibe dos cartas.</p>
        ${[['paper','Lothlórien','Madera + pergamino','Saber de Rivendel'],['cloth','La Comarca','Lana + tela','Comercio'],['coin','Erebor','Mineral + monedas','Consejo Blanco']].map(([g,region,pair,name])=>`<p class="warPair"><img src="${cardArt(g)}" alt=""><span><b>${region}</b>${pair}<br>Mejora · ${name}</span></p>`).join('')}
        <p>Trigo y arcilla siguen dando dos materias. También puedes negociar mercancías con otros reinos o con el banco. Cuentan para el descarte del siete y pueden robarse.</p>`],
      ['Cómo invertir',`<p><b>Ejemplo · Sale un 8</b>Tu ciudad toca un 8 de La Comarca. Cobras una lana y una tela. Tras tirar en tu turno, abre Mejoras y gasta la tela en Comercio I.</p>
        <p><b>Comercio</b>Ahora puedes dar 3 mercancías iguales al banco por 1 carta. El nivel II baja la tarifa de la tela a 2 por 1 y el III la de todas las mercancías.</p>
        <p><b>Consejo Blanco</b>Una moneda sustituye al trigo para activar un Guardián de nivel igual o inferior al del Consejo.</p>
        <p><b>Saber de Rivendel</b>Cambia un pergamino por madera o arcilla una vez por turno. El nivel II añade lana y trigo. El III añade mineral.</p>
        <p>Paga con la mercancía de tu rama. Los tres primeros niveles cuestan 1, 2 y 2 cartas. Conservas estas mejoras aunque pierdas una ciudad.</p>`],
      ['Protege tu mano',`<p class="warPair"><img src="${cardArt('brick')}" alt=""><span><b>2 arcillas → 1 muralla</b>En Mejoras, elige una ciudad por los números de sus losetas. Una muralla por ciudad, hasta tres por reino.</span></p>
        <p><b>Sin murallas → 7 cartas<br>♜ → 9 · ♜♜ → 11 · ♜♜♜ → 13</b>Con una muralla y 9 cartas, si sale un 7 las conservas. Con 10 descartas 5. Con La sombra de Mordor, al tener justo 9 descartarías una, una vez por presagio.</p>
        <p>La muralla no frena al ejército. Si tu ciudad vuelve a poblado, pierdes la muralla y el límite baja antes de resolver el siete.</p>`],
      ['La carrera por la metrópolis',`<p class="warPair"><img src="${cardArt('cloth')}" alt=""><span><b>Comercio III → IV</b>Paga 2 telas y elige una ciudad libre. Si eres el primero, vale 4 PV en total. Hay una metrópolis por rama y solo cabe una en cada ciudad.</span></p>
        <p><b>Gondor IV · Rohan IV</b>Si Gondor llegó primero, el empate no cambia nada. Rohan puede pagar 2 telas para llegar a V y arrebatarle los 2 PV extra. Gondor conserva su ciudad y su muralla.</p>
        <p><b>El nivel V es definitivo</b>Gondor puede asegurar su título antes por 3 telas. La metrópolis cuenta para la fuerza de Mordor, pero nunca vuelve a poblado.</p>`],
      ['El asalto de Mordor',`<p>En cada tirada, el dado adicional avanza la marcha con 1, 2 o 3. Con 4, 5 o 6 se detiene. Al llegar a 7 ataca antes del reparto.</p>
        <p><b>Antes del ataque</b>En el escudo, paga 1 lana y 1 mineral para reclutar o subir de nivel. Puedes tener dos Guardianes. Cada uno entrena una vez por turno, hasta III. Actívalo con 1 trigo para que aporte su nivel en fuerza.</p>
        <p><b>Ejemplo · 3 ciudades en el tablero</b>Mordor tiene fuerza 3. Tu Guardián II y el I de un rival, ambos activos, suman 3. Basta para vencer. Tú ganas 1 punto por aportar más. Si empatáis en cabeza, nadie puntúa.</p>
        <p><b>Si falta defensa</b>Entre los reinos con ciudades sin metrópolis, quienes menos aporten pierden una ciudad cada uno. Vuelve a poblado. Si era la última, tus mejoras esperan hasta que reconstruyas.</p>
        <p>Después, la marcha vuelve a cero y todos los Guardianes descansan. Recuerda activarlos otra vez.</p>`]
    ];
    function draw(i){
      dlg.innerHTML=`<section class="ventana">
        <small>La Guerra del Anillo · ${i+1} / ${pages.length}</small>
        <h2 tabindex="-1">${pages[i][0]}</h2>
        <div class="guidePowers">${pages[i][1]}</div>
        <div class="row">${i?'<button class="btn alt" data-step="-1">Atrás</button>':''}
        <button class="btn" data-step="1">${i===pages.length-1?'Entendido':'Siguiente'}</button></div>
        <button class="guideExit" data-exit>Cerrar guía</button></section>`;
      dlg.scrollTop=0;
      dlg.querySelector('h2').focus({preventScroll:true});
      dlg.querySelector('[data-exit]').onclick=dismiss;
      dlg.querySelectorAll('[data-step]').forEach(button=>button.onclick=()=>{
        const next=i+Number(button.dataset.step);
        if(next===pages.length){ls.set('tm-war-guide-4',true);dismiss();}
        else draw(next);
      });
    }
    draw(0);
    dlg.showModal();
  }
  const stages=['Barad-dûr','La Puerta Negra','Paso de ceniza','Desfiladero','Valle de lava','Última curva','A las puertas','Asalto'];
  function cityReady(st,p){
    return p>=0 && (R.wallSites(st,p).length>0 || R.cityOptions(st,p).some(o=>o.enabled) || R.studyChoices(st,p).length>0);
  }
  function cityPanel(){
    const st=A.st,p=mySeat(),res=st.players[p].res;
    const benefits={
      cloth:['Mercancías a 3:1','Tela a 2:1','Todas las mercancías a 2:1'],
      coin:['Una moneda activa al Guardián I','Hasta nivel II','Hasta nivel III'],
      paper:['Madera o arcilla','Añade lana y trigo','Añade mineral']
    };
    const source={paper:'Lothlórien',cloth:'La Comarca',coin:'Erebor'};
    const choices=R.studyChoices(st,p);
    const hint=!R.defense(st).cities[p].length?'Convierte un poblado en ciudad con 2 de trigo y 3 de mineral para usar las mejoras.':
      st.cur!==p?'Podrás invertir en tu turno.':st.phase!=='main'?'Primero tira y termina las acciones pendientes.':
      st.trade?'Termina el intercambio para invertir.':'Cada nivel se paga con la mercancía de su rama.';
    const cities=R.defense(st).cities[p], walls=R.wallSites(st,p);
    const label=v=>R.graph(st).V[v].hexes.map(h=>st.hexes[h].n||'–').join(' · ');
    const options=R.cityOptions(st,p);
    const destination=(v,action)=>`<button data-a="${action}-${v}">N.º ${cities.indexOf(v)+1} · ${label(v)}${st.b[v].wall?' ♜':''}</button>`;
    const rows=options.map(({g,name,level,cost,enabled,owner,rank,claim,sites})=>{
      const control=owner==null?'Libre · Llega a IV':(owner===p?'Tu reino':esc(st.players[owner].name))+
        (rank===5?' · V protegida':owner===p?' · Asegura en V':' · Supera IV con V');
      const price=cost+' '+({coin:'moneda',cloth:'tela',paper:'pergamino'})[g]+(cost>1?'s':'');
      const locked=rank===5 && owner!==p && level>=3;
      return `<article><div><img src="${cardArt(g)}" alt=""><b>${R.RES_NAME[g]} ×${res[g]}</b></div>
      <div><h3>${name}</h3><small>${source[g]} · Banco ${st.bank[g]}</small>
      ${benefits[g].map((line,i)=>`<p class="${level>i?'lit':''}">${['I','II','III'][i]} · ${line}</p>`).join('')}
      <p class="metroTrack">${['I','II','III','IV','V'].map((l,i)=>`<span class="${level>i?'owned':''}">${l}</span>`).join('')}</p>
      <b>+2 PV · ${control}</b>
      ${level===5?'<p>Nivel máximo</p>':locked?'<p>Título cerrado</p>':claim && !sites.length?'<p>Necesitas una ciudad libre.</p>':
        `<button data-a="upgrade-${g}" ${enabled?'':'disabled'}>${claim?'Conquistar':level===4?'Asegurar':'Mejorar'} · ${price}</button>`}</div></article>`;
    }).join('');
    const count=R.wallCount(st,p);
    const fort=`<section class="fort"><b>Murallas ${count}/3 · Mano ${R.cards(st.players[p])}/${R.handLimit(st,p)}</b>
      <p>2 arcillas · +2 al límite por muralla</p>
      ${cities.map((v,i)=>`<p>N.º ${i+1} · ${label(v)} · ${options.find(o=>o.seat===v)?.name||'Ciudad'}${st.b[v].wall?' · ♜ Amurallada':''}</p>`).join('')}
      ${count<3 && cities.length>count?`<button data-a="wall" ${walls.length?'':'disabled'}>Amurallar · ${res.brick}/2 arcillas</button>`:''}</section>`;
    function choose(action,sites,title){
      modal(`<div class="cityPanel"><h2>${title}</h2><p>Elige una ciudad por los números de sus losetas.</p>
        ${sites.map(v=>destination(v,action)).join(' ')}
        <p><button class="btn alt" data-a="cancel">Volver</button></p></div>`,key=>{
        if(key==='cancel')return cityPanel();
        const [type,g,v]=key.split('-');
        commit(type==='wall'?{t:type,v:g}:{t:type,g,v});
      });
    }
    function commit(action){
      closeModal();
      dispatch(action);
      if(st.phase==='main' && A.mode!=='guest')cityPanel();
    }
    pauseGame();A.modalKind='war';
    modal(`<div class="cityPanel"><h2>Mejoras de ciudad</h2><button class="cityHelp" data-a="close">Volver al tablero</button> · <button class="cityHelp" data-a="help">Cómo jugar</button>
      <p>${hint}</p>${fort}<p>IV · Metrópolis inmune a Mordor<br>V · Nadie puede arrebatártela</p>
      ${rows}<p>Un pergamino por una materia, una vez por turno.</p>
      ${choices.map(r=>`<button data-a="study-${r}">${R.RES_NAME[r]}</button>`).join(' ')}
      <div class="row"><button class="btn alt" data-a="back">Guardianes</button><button class="btn" data-a="close">Tablero</button></div></div>`,a=>{
        if(a==='help')return warGuide();
        if(a==='back'){closeModal();return warPanel();}
        if(a==='close')return closeModal();
        if(a==='wall')return choose(a,walls,'Construir muralla');
        const [t,k]=a.split('-');
        const option=options.find(o=>o.g===k);
        if(t==='upgrade' && option.claim)return choose(a,option.sites,option.name);
        commit(t==='upgrade'?{t,g:k}:{t,r:k});
      });
  }
  function warHud(st,p){
    const button=$('#bWar'), w=st.war;
    const cities=$('#bCities');
    cities.hidden=button.hidden=!w;
    if(w){
      cities.classList.toggle('ready',cityReady(st,p));
      cities.onclick=()=>{
        if(A.intro || A.revealing || A.holding || A.dealing)return toast('Espera a que termine el reparto.');
        if(A.paused || A.modalKind || mySeat()<0)return;
        cityPanel();
      };
    }
    if(!w)return;
    const d=R.defense(st);
    button.classList.toggle('danger',w.step>=5 && d.attack>d.strength);
    button.classList.toggle('ready',(R.guardOptions(st,p).some(o=>o.enabled)||cityReady(st,p)));
    textIfChanged(button.querySelector('b'),w.step+'/7');
    textIfChanged(button.querySelector('small'),w.die?'⚀⚁⚂⚃⚄⚅'[w.die-1]:'⚔');
    button.setAttribute('aria-label','Guardianes · '+stages[w.step]+' · '+w.step+' de 7 · Defensa '+d.strength+' contra '+d.attack);
    button.onclick=warPanel;
  }
  function warPanel(){
    const st=A.st,p=mySeat(),w=st?.war;
    if(!w || p<0 || A.intro || A.revealing || A.holding || A.dealing || A.paused)return;
    const d=R.defense(st), realm=w.realms[p], opts=R.guardOptions(st,p);
    const rows=st.players.map((pl,i)=>{
      const r=w.realms[i];
      return `<div class="score"><span><img src="${crest(pl.faction)}" alt="">${esc(pl.name)}</span><b>${d.forces[i]} ⚔ · ${d.cities[i].length} ♜ · ${r.points} PV</b></div>`;
    }).join('');
    const units=[0,1].map(i=>{
      const u=realm.units[i];
      return `<div class="guardRow"><b>${u?'Guardián '+['','I','II','III'][u.level]+(u.active?' · Activo':' · En reposo'):'Puesto libre'}</b>
      ${opts.map((o,k)=>o.i!==i?'':`<button data-a="order-${k}" ${o.enabled?'':'disabled'}>${o.op==='fund'?'Activar · 1 moneda':o.op==='activate'?'Activar · 1 trigo':(o.op==='recruit'?'Reclutar':'Mejorar')+' · 1 lana + 1 mineral'}</button>`).join('')}</div>`;
    }).join('');
    const risk=st.phase==='main'&&st.cur===p&&!st.trade;
    const exposed=d.cities[p].filter(v=>!st.b[v].metro);
    const choice=risk && exposed.length ? 'Ciudad en riesgo '+exposed.map(v=>{
      const nums=R.graph(st).V[v].hexes.map(h=>st.hexes[h].n||'–').join(' · ');
      return `<button class="btn alt" data-a="risk-${v}">${(realm.risk||exposed[0])===v?'✓ ':''}${nums}</button>`;
    }).join(' '):'';
    pauseGame();A.modalKind='war';
    modal(`<div class="warPanel"><h2>Guardianes</h2>
      <button class="btn alt" data-a="cities">Mejoras de ciudad · ${R.GOODS.reduce((n,g)=>n+st.players[p].res[g],0)} ${cityReady(st,p)?'✦':'›'}</button>
      <p class="omenGold">${stages[w.step]} · ${w.step}/7 ${w.die?' · Dado '+w.die:''}</p>
      <div class="warTrack">${stages.slice(1).map((_,i)=>'<i class="'+(i<w.step?'lit':'')+'"></i>').join('')}</div>
      <p>Defensa ${d.strength} · Mordor ${d.attack}</p>
      <small>Fuerza · Ciudades · PV de Defensor</small>${rows}
      ${units}${choice}
      ${risk?'':'<p class="mut">Da órdenes tras tirar en tu turno.</p>'}
      ${w.last?'<p class="mut">'+esc(w.last)+'</p>':''}
      <div class="row"><button class="btn alt" data-a="help">Reglas</button><button class="btn alt" data-a="view">Ver marcha</button></div>
      <button class="btn" data-a="close">Volver al tablero</button></div>`,a=>{
        if(a==='cities')return cityPanel();
        if(a==='help')return warGuide();
        closeModal();
        if(a==='view'){
          if(!S.warFocus())return toast("No se pudo cargar el camino de Mordor.");
          $('#backWar').hidden=false;return;
        }
        if(a==='close')return;
        const [type,id]=a.split('-'),o=opts[id];
        A.build=null;A.pickSource=false;A.moveFrom=null;A.seaPick=null;
        dispatch(type==='risk'?{t:'risk',v:id}:{t:'guard',op:o.op,i:o.i});
        if(st.phase==='main')warPanel();
      });
  }
  function omenGuide(){
    const {dlg,dismiss}=allyDialog('guideLayer','El Mazo de Presagios');
    dlg.innerHTML=`<section class="ventana">
      <img class="omenFace" alt="" src="${omenArt()}">
      <h2>El Mazo de Presagios</h2>
      <div class="guidePowers">
        <p><b>Una carta cada tres rondas</b>Tras colocar los poblados, juega tres rondas normales. Antes de tirar en la 4, la 7, la 10 y las siguientes se revela una carta para todos. Toca para saltar el giro.</p>
        <p><b>El clima permanece</b>El paisaje se mantiene hasta el siguiente clima, aunque el efecto ya haya terminado. Los dados siguen siendo independientes.</p>
        <p><b>Una vez por reino</b>Toca la carta bajo el menú para ver el plazo y los usos. Una marca indica que ya se ha aplicado. Elige el pago al construir y busca la Fiesta en Comercio.</p>
      </div>
      <button class="btn" autofocus>Entendido</button></section>`;
    dlg.querySelector('button').onclick=()=>{ls.set('tm-omens-guide-v1',true);dismiss();};
    dlg.showModal();
  }
  function inspectOmen(){
    const st=A.st, m=st?.presagios;
    if(!m||A.paused||A.revealing||A.intro)return;
    const c=Augurios.byId[m.last], {left,next,turns}=O.period(m,mySeat(),st.cur);
    const now=st.phase==='setup'?'Colocación inicial':'Ronda '+m.round;
    const time=!c?'Primera carta en la ronda 4':!c.rounds?'Efecto inmediato resuelto':
      !left?'Efecto terminado':left===1?'Última ronda':'Quedan '+left+' rondas, incluida esta';
    const seats=c?.rounds?st.players.map((pl,p)=>{
      const used=m.used.includes(p);
      const ownTurn=['rohan','erebor','ents','umbar','fiesta','valle','belegaer'].includes(c.id);
      const gone=!left||(ownTurn&&!O.period(m,p,st.cur).turns);
      const state=used?(c.id==='orcos'?'Arcilla recibida':'Ya aplicado'):gone?'Caducado':'Disponible';
      return `<div class="score"><span><img src="${crest(pl.faction)}" alt="">${esc(pl.name)}${p===mySeat()?' · tú':''}</span><b>${state}</b></div>`;
    }).join(''):'';
    const passed=left&&!turns&&['rohan','erebor','ents','umbar','fiesta','valle'].includes(m.active)&&!m.used.includes(mySeat());
    if(A.mode==='local')pauseGame();
    A.modalKind='omen';
    modal(`<div class="omenSheet"><img class="omenFace" src="${omenArt(m.last)}" alt="">
      <h2>${c?.title||'El Mazo de Presagios'}</h2>
      <p class="omenGold">${now} · ${time}</p>
      <p>${c?.text||'Se revela una carta antes de la tirada cada tres rondas. Cada uso es individual.'}</p>
      ${passed?'<p>Ya ha pasado tu último turno para usarla.</p>':''}
      ${seats}<p class="mut">Clima · ${Augurios.byId[m.climate].title}<br>Próxima carta · Ronda ${next}</p>
      <button class="btn" data-a="close">Volver al tablero</button></div>`,closeModal);
  }
  function updateOmen(st,p){
    const b=$('#bOmen'),m=st.presagios;
    b.hidden=!m;
    if(!m)return;
    const {left,next}=O.period(m,p,st.cur), used=m.used.includes(p);
    if(m.round%3===0 && m.order.length && A.prepared!==m.order[0]){
      A.prepared=m.order[0];
      const img=A.face=new Image();
      img.src=omenArt(A.prepared);
      img.decode?.().catch(()=>{});
    }
    const status=left&&used?'Ya aplicado':left?left+(left===1?' ronda':' rondas'):'Próxima carta en la ronda '+next;
    const title=Augurios.byId[m.last]?.title||'Mazo de Presagios';
    attr(b,'aria-label',title+' · '+status);
    attr(b,'title',title+' · '+status);
    attr(b.querySelector('img'),'src',omenArt(m.last));
    textIfChanged(b.querySelector('b'),left&&used?'✓':left||'');
    b.classList.toggle('spent',!left||used);
    if(A.omenId===m.last && !A.spent && used){
      const reward={primavera:'+1 lana',pelennor:'+1 trigo',lothlorien:'+1 madera',orcos:'+1 arcilla',caradhras:'−1 mineral'};
      toast(title+' · '+(reward[m.last]||'Efecto aplicado'));
    }
    A.spent=used;A.omenId=m.last;
  }
  function revealOmen(id){
    const st=A.st, c=Mazo.card(id), m=st.presagios;
    const change=weather=>{
      A.weather=weather;
      A.climate?.select(weather);
      updateAudio();
    };
    const effect=Augurios.byId[id];
    const message=id==='orcos'&&m.used.includes(mySeat())?'Recibes 1 arcilla por tu Montaraz':effect.text;
    const announce=()=>toast(message,4200);
    // Solo el comienzo de ronda genera el evento. Al continuar, lastEv ya
    // apunta al último evento guardado. Nunca se vuelve a resolver la carta.
    if(st.cur!==mySeat()){
      if(c.weather)change(c.weather);
      return toast(c.title+' · '+message,3900);
    }
    const paint=$('#painting');
    paint.src=omenArt(id);
    $('#omenText').textContent=message;
    A.face=A.prepared=null;
    A.revealing=true;
    const finish=(skipped=true)=>{
      if(A.st!==st||!A.revealing)return;
      A.revealing=false;A.stopCard=null;
      if(c.weather&&A.weather!==c.weather)change(c.weather);
      if(skipped&&!document.hidden)announce();
      scheduleAI();
    };
    try{
      A.stopCard=Mazo.animateCard(c,change,finish);
    }catch(error){
      console.warn('Revelación',error);
      $('#vision').close();document.body.classList.remove('revealing');
      finish();
    }
  }
  function inspectPrices(){
    const st=A.st,p=mySeat();
    if(!st?.presagios)return viewCard('costs');
    const rows=Object.keys(O.names).filter(k=>k!=='ship'||st.lindon);
    const rates=RES.map(r=>R.RES_NAME[r]+' '+R.rate(st,p,r)+':1').join(' · ');
    pauseGame();
    A.modalKind='omen';
    modal(`<h2>Costes de tu reino</h2>
      <dl class="omenCosts">${rows.map(k=>`<dt>${O.names[k]}</dt><dd>${O.label(st,p,k)}</dd>`).join('')}
      <dt>Comercio</dt><dd>${rates}</dd></dl>
      ${O.feast(st,p).length?'<p>Fiesta · 1 lana y 1 trigo por dos materias distintas.</p>':''}
      <div class="row end"><button class="btn" data-a="close">Cerrar</button></div>`,closeModal);
  }
  function canBuild(st,p,kind){
    return st.presagios?O.payments(st,p,kind).some(q=>q.enabled):
      R.afford(st.players[p],kind==='road'?R.roadCost(st.players[p]):R.COST[kind]);
  }
  // El dock, la recomendación de fin de turno y Tu flota comparten la misma decisión.
  function fleetActions(st,p){
    if(!st.lindon || st.cur!==p || st.phase!=='main' || st.trade)
      return {enabled:false,build:false,move:false,route:false};
    const route=R.legalShips(st,p).length>0;
    const build=route && canBuild(st,p,'ship');
    const move=R.moves(st,p).length>0;
    return {enabled:build||move,build,move,route};
  }
  function payForBuild(kind,id){
    const st=A.st,p=mySeat();
    if(!st.presagios)return dispatch({t:'build',kind,id});
    const options=O.payments(st,p,kind);
    if(options.length===1)return dispatch({t:'build',kind,id});
    const escort=options.length>2;
    renderHud();
    A.modalKind='payment';
    A.payment={kind,id};
    Save.put(st);
    modal(`<h2>${escort?'Elige la escolta':O.names[kind]}</h2>
      <p class="mut">${escort?'Añade una materia al coste de la obra.':'El pago habitual conserva el presagio.'}</p>
      <div class="allyList">${options.map(({option,cost,enabled},i)=>`
        <button data-a="pay-${i}" ${enabled?'':'disabled'}><b>${escort?'Escolta de '+R.RES_NAME[option].toLowerCase():option?Augurios.byId[option].title:'Pago habitual'}</b>
        <span>${O.costText(cost)}</span></button>`).join('')}</div>
      <div class="row end"><button class="btn alt" data-a="cancel">Cancelar</button></div>`,a=>{
      const choice=options[+a.slice(4)];
      closeModal();
      if(a!=='cancel'&&choice?.enabled)dispatch({t:'build',kind,id,presagio:choice.option});
      else render(false);
    });
  }
  function dockPrice(b,row,st,p){
    const key=row.key, m=st.presagios;
    let price='', label=row.label;
    if(m&&O.names[key]){
      const options=O.payments(st,p,key);
      const escort=options.length>2;
      if(options.length>1||key==='road'&&st.players[p].ally?.road){
        const best=options.find(q=>q.enabled)||options[0];
        const cost=escort?(key==='road'?R.roadCost(st.players[p]):R.COST.ship):best.cost;
        price=costDots(cost)+(escort?'<b>+1</b>':options.length>1?'<b>✧</b>':'');
        label=O.names[key]+' · '+O.label(st,p,key);
      }
    }else if(m&&key==='trade'&&['fiesta','valle','belegaer'].includes(m.active)&&!m.used.includes(p)){
      const rates=[...new Set(RES.map(r=>R.rate(st,p,r)))].sort();
      const offer=m.active==='fiesta'?'2×2':rates.join('/')+':1';
      label+=' · '+offer;
      price='<b>'+offer+'</b>';
    }
    let el=b.querySelector('.variableCost');
    if(price){
      if(!el){el=document.createElement('span');el.className='variableCost';b.append(el);}
      if(el.lastPrice!==price){el.innerHTML=price;el.lastPrice=price;}
    }else el?.remove();
    attr(b,'aria-label',label);attr(b,'title',label);
  }
  function feastPanel(){
    const st=A.st,p=mySeat(),options=O.feast(st,p);
    A.modalKind='feast';
    Save.put(st);
    modal(`<h2>La fiesta de la Comarca</h2><p>Entrega 1 lana y 1 trigo. Elige dos materias distintas del banco.</p>
      <div class="allyList">${options.map(({get,enabled},i)=>`
        <button data-a="pair-${i}" ${enabled?'':'disabled'}><b>${get.map(r=>R.RES_NAME[r]).join(' + ')}</b></button>`).join('')}</div>
      <div class="row end"><button class="btn alt" data-a="back">Volver</button></div>`,a=>{
      closeModal();
      if(a==='back')return showTrade();
      const choice=options[+a.slice(5)];
      if(choice?.enabled)dispatch({t:'fiesta',get:choice.get});
    });
  }

  function fleetTargets(st,p){
    if(A.pickSource)return R.moves(st,p).map(m=>m.id);
    if(A.moveFrom!=null)return R.moves(st,p).find(m=>m.id===A.moveFrom)?.to||[];
    return R.legalShips(st,p);
  }
  function fleetPrompt(st,p){
    const moving=A.moveFrom!=null,chosen=A.seaPick!=null;
    const ids=fleetTargets(st,p);
    const price=st.presagios?O.label(st,p,'ship'):'1 madera y 1 lana';
    const heading=A.pickSource?'1 · Toca un barco con aro azul':
      chosen?(moving?'3 · Mover gratis':'2 · Construir · '+price):
      (moving?'2 · Toca un destino dorado':'1 · Toca una silueta dorada');
    const edge=chosen?R.graph(st).E[A.seaPick]:null;
    const action=chosen?'<button data-x="launch">'+(moving?'Mover aquí':'Construir aquí')+'</button>':'';
    const detail=edge?R.waters[edge.zone]+' · '+(ids.indexOf(edge.id)+1)+' de '+ids.length:
      A.pickSource?'Solo se marcan tus barcos disponibles':moving?'El aro azul marca el origen':'Coste · '+price;
    return `<div class="fleetSteps"><b>${heading}</b><small>${detail}</small>
      <div>${moving||chosen?'<button data-x="seaBack">Atrás</button>':''}
      ${!A.pickSource&&ids.length>1?'<button data-x="seaNext">'+(chosen?'Siguiente':'Ver opciones')+'</button>':''}
      ${action}<button data-x="cancel" aria-label="Cancelar maniobra">✕</button></div></div>`;
  }
  function statusText() {
    const st = A.st, me = mySeat(), cur = st.players[st.cur];
    if (st.phase === 'over') return st.winner === me ? '¡Gobiernas la Tierra Media!' : `${esc(st.players[st.winner].name)} gobierna la Tierra Media`;
    if (st.phase === 'setup') {
      const sp = st.order[st.setup.i];
      if (st.lindon && sp === me && st.setup.need === 'settlement')
        return 'Coloca un poblado · Las líneas doradas marcan las salidas al mar';
      const what = st.setup.need === 'settlement' ? 'un poblado' : 'un camino junto a él';
      return sp === me ? `Coloca ${what}` : `${esc(st.players[sp].name)} coloca ${what}…`;
    }
    if (st.phase === 'mithril') return R.waiting(st)[0]===me ? 'Elige tu recompensa de mithril' : 'Repartiendo el mithril…';
    if (st.phase === 'discard') return st.disc[me] ? `Descarta ${st.disc[me]} cartas` : 'Esperando descartes…';
    if (st.cur !== me) {
      if (st.trade && st.trade.from !== me && R.waiting(st).includes(me)) return `${esc(st.players[st.trade.from].name)} te ofrece un trato`;
      return `Turno de ${esc(cur.name)} (${esc(fac(cur.faction).name)})…`;
    }
    switch (st.phase) {
      case 'roll': return 'Tu turno: tira los dados <button class="tirar" data-x="roll" aria-label="Tirar los dados">Tirar</button>';
      case 'robber': {
        const h = A.aim >= 0 && st.hexes[A.aim];
        const sea=st.navigation?'<button data-x="raid">Corsario de Umbar</button>':'';
        if (!h) return sea?'Mueve el Ojo o envía al '+sea:'Arrastra la luz del Ojo hasta la región que quieres vigilar';
        const blocked = st.hexes[A.aim].n ? ` (${st.hexes[A.aim].n})` : '';
        return `El Ojo vigila ${esc(S.TERRAIN[h.t].name)}${blocked} <button data-x="robber-ok">Enviar al Nazgûl</button> ${sea}`;
      }
      case 'steal': return 'Elige a quién robar';
      case 'roads':
        if(st.navigation)return (A.freeShip?'Barco':'Camino')+' gratis · '+st.free+' <button data-x="free">'+(A.freeShip?'Camino':'Barco')+'</button> <button data-x="skip">Saltar</button>';
        return `Coloca ${st.free} camino${st.free > 1 ? 's' : ''} gratis <button data-x="skip">Saltar</button>`;
      case 'main':
        if (A.build === 'ship') {
          if(st.navigation)return fleetPrompt(st,me);
          const dest = A.seaPick == null ? 0 : R.island(R.graph(st).E[A.seaPick].b);
          const action = !dest ? 'Zarpar' : R.exploration(st,dest)<2 ? 'Descubrir isla' : 'Desembarcar';
          const label = A.seaPick == null ? 'Toca un barco dorado' : `<button class="tirar" data-x="launch">${action}</button>`;
          return `<span>${st.presagios?O.label(st,me,'ship'):'1 madera + 1 lana'}</span> ${label} <button data-x="cancel">Cancelar</button>`;
        }
        if (A.build) return `Toca dónde construir ${({ road: 'el camino', settlement: 'el poblado', city: 'la ciudad' })[A.build]} <button data-x="cancel">Cancelar</button>`;
        if (st.trade) return 'Esperando respuestas a tu oferta… <button data-x="canceltr">Retirar</button>';
        if (A.holding) return 'Los dados ruedan…';
        if (A.dealing) return 'Repartiendo cartas…';
        if(cur.ally){
          const used=cur.ally.turn===st.turn;
          const state=[cur.ally.road?'Camino por 1 arcilla':'',cur.ally.shield?'Protección activa':''].filter(Boolean).join(' · ');
          return `<span>${state||('Tirada · '+(st.dice?st.dice[0]+st.dice[1]:'—'))}</span><button class="allyAction" data-x="allies">${used?'Poder usado':'Aliados'}</button>`;
        }
        return `Sacaste ${st.dice ? numHtml(st.dice[0] + st.dice[1], 'num') : ''}. Construye, comercia o termina`;
    }
    return '';
  }

  function render(animate) {
    const st = A.st; if (!st) return;
    // En un asalto, mantener la ciudad en pie hasta que se detengan los dados.
    const assault=st.war && animate && st.war.assaultSeq===st.seq;
    if(!assault)S.sync(st, animate);
    if (A.intro) return;
    const hold = fxEvents(S.playEvents(st));
    if (hold) A.holdUntil = Math.max(A.holdUntil, performance.now() + hold);
    cancelDelay(A.hudTimer);
    if (A.holding) {
      const roll = $('#actions [data-act="roll"]');
      if (roll) { roll.disabled=true; roll.classList.remove('hot'); }
      renderStatusOnly(); return;
    }
    const wait = A.holdUntil - performance.now();
    if (wait > 0) { A.dealing = true; renderStatusOnly(); A.hudTimer = gameDelay(() => renderHud(), wait); return; }
    renderHud();
  }
  // Una misma ficha, carta o acción conserva su nodo y sus animaciones.
  function syncRows(parent, rows, create, update) {
    const current = new Map(Array.from(parent.children, el => [el.dataset.slot, el]));
    const needed = new Set(rows.map(row => row.key));
    for (const [key, el] of current) if (!needed.has(key)) el.remove();
    rows.forEach((row, i) => {
      const el = current.get(row.key) || create(row);
      if (!current.has(row.key)) el.dataset.slot = row.key;
      update(el, row);
      if (parent.children[i] !== el) parent.insertBefore(el, parent.children[i] || null);
    });
  }
  function textIfChanged(el, value) {
    const str = String(value);
    if (el.textContent !== str) el.textContent = str;
  }
  function attr(el, key, value) {
    if (el.getAttribute(key) !== String(value)) el.setAttribute(key, value);
  }
  function renderStatusOnly() {
    if (!A.st) return;
    const el = $('#status'), next = statusText();
    if (el.lastNotice !== next) {
      el.innerHTML = next;
      el.lastNotice = next;
    }
  }
  function updateChips(st, me) {
    const turn = st.phase === 'setup' ? st.order[st.setup.i] : st.cur;
    syncRows($('#chips'), st.players.map((pl, i) => ({key:String(i), pl, i})), ({i}) => {
      const el = document.createElement('div');
      el.className = 'chip'; el.dataset.p = i;
      el.innerHTML = '<b><img><em></em></b><span class="cc"><i class="pv"></i><img alt="Recursos"><span></span><img alt="Desarrollo"><span></span></span><span class="awards"></span>';
      return el;
    }, (el, {pl,i}) => {
      const f = fac(pl.faction), vp = R.vp(st, i, i === me);
      const role = pl.ai ? 'IA' : (i === me ? 'Tú' : 'Amigo');
      el.classList.toggle('on', i === turn);
      const c = pcol(i);
      if (el.style.getPropertyValue('--c') !== c) el.style.setProperty('--c', c);
      const [title, counts, badges] = el.children;
      attr(title,'title',pl.name+' · '+f.name+' · '+role+' · '+pl.knights+' caballeros');
      attr(title.firstChild,'src',crest(pl.faction)); attr(title.firstChild,'alt',f.name);
      title.lastChild.classList.toggle('long', pl.name.length > 10);
      textIfChanged(title.lastChild,pl.name);
      const [score,back,res,devBack,dev] = counts.children;
      attr(score,'aria-label',vp+' puntos de victoria'); textIfChanged(score,vp);
      attr(back,'src',cardArt('back')); attr(devBack,'src',cardArt('back-dev'));
      textIfChanged(res,R.cards(pl)); textIfChanged(dev,pl.dev.length);
      const awards = [];
      if (st.lr.p === i) awards.push({key:'longest', name:'Gran Ruta', label:'Gran Ruta Comercial'});
      if (st.la.p === i) awards.push({key:'army', name:'Ejército', label:'Gran Ejército de Caballería'});
      syncRows(badges,awards,()=>document.createElement('button'),(b,row)=>{
        attr(b,'class','award'); attr(b,'data-award',row.key);
        attr(b,'aria-label',row.label); textIfChanged(b,row.name);
      });
    });
  }
  function updateHand(st, me) {
    const pl = st.players[me], rows = [];
    if (pl) {
      for (const key of RES) rows.push({key, label:R.RES_NAME[key], n:pl.res[key]});
      const counts = {}, fresh = {};
      for (const d of pl.dev) {
        counts[d.k] = (counts[d.k] || 0) + 1;
        if (d.t >= st.turn) fresh[d.k] = (fresh[d.k] || 0) + 1;
      }
      if (pl.dev.length) rows.push({key:'sep-dev',sep:true});
      for (const key of DEVS) if (counts[key]) rows.push({
        key,dev:true,label:R.DEV_NAME[key],n:counts[key],fresh:key!=='vp' && counts[key]===fresh[key]
      });
      if (st.lr.p===me || st.la.p===me) rows.push({key:'sep-awards',sep:true});
      if (st.lr.p===me) rows.push({key:'longest',label:'Gran Ruta Comercial'});
      if (st.la.p===me) rows.push({key:'army',label:'Gran Ejército de Caballería'});
    }
    syncRows($('#hand'), rows, row => {
      const el = document.createElement(row.sep?'span':'button');
      if (row.sep) { el.className='sep'; return el; }
      el.className = row.dev ? 'card dev' : 'card';
      el.dataset[row.dev?'dev':'view'] = row.key;
      el.append(document.createElement('img'));
      if (row.n != null) el.append(document.createElement('b'));
      return el;
    }, (el,row) => {
      if (row.sep) return;
      attr(el,'title',row.label); attr(el.firstChild,'src',cardArt(row.key));
      attr(el.firstChild,'alt',row.label);
      el.classList.toggle('z',row.n===0); el.classList.toggle('new',!!row.fresh);
      if(row.n!=null) textIfChanged(el.lastChild,row.n);
    });
  }
  function renderHud() {
    const st = A.st; if (!st || A.intro) return;
    const me = mySeat();
    A.dealing = false;
    updateChips(st, me);
    updateOmen(st,me);warHud(st,me);
    renderStatusOnly();
    updateHand(st, me);
    // acciones
    const my = st.cur === me && st.phase === 'main', pl = st.players[me] || { res: {} };
    const fleet=fleetActions(st,me);
    const acts = [
      ['roll', 'Tirar los dados', st.cur === me && st.phase === 'roll', st.cur === me && st.phase === 'roll'],
      ['road', pl.ally?.road?'Camino: una arcilla':'Camino: madera y arcilla', my && canBuild(st,me,'road') && R.legalRoads(st, me).length > 0],
      ['settlement', 'Poblado: madera, arcilla, lana y trigo', my && canBuild(st,me,'settlement') && R.legalSettlements(st, me).length > 0],
      ['city', 'Ciudad: 2 trigo y 3 mineral', my && canBuild(st,me,'city') && R.legalCities(st, me).length > 0],
      ['dev', 'Carta de desarrollo: lana, trigo y mineral', my && R.afford(pl, R.COST.dev) && st.deck.length > 0],
      ['trade', 'Comercio', my && !st.trade],
      ['end', 'Terminar el turno', my && !st.trade, my && !canDoAnything(st, me, fleet)]
    ];
    if (st.lindon) acts.splice(2,0,['ship',st.navigation?'Tu flota · Construir o mover':'Barco · 1 madera y 1 lana',
      fleet.enabled]);
    $('#actions').classList.toggle('maritime',!!st.lindon);
    syncRows($('#actions'), acts.map(([key,label,enabled,hot])=>({key,label,enabled,hot})), row=>{
      const b = document.createElement('button');
      b.className='act'; b.dataset.act=row.key;
      if (row.key === 'ship') {
        b.innerHTML=`<svg viewBox="0 0 100 100" aria-hidden="true">
          <g fill="none" stroke="#e0b862" stroke-width="2" stroke-linejoin="round">
            <path d="M50 7V42M50 8l17 4-17 4M46 15Q30 34 24 36H46ZM54 18Q71 22 74 37L54 35Z"/>
            <path d="M17 39Q32 47 81 40L71 51H28Z" fill="#80602c"/>
          </g>
          <text x="50" y="71" text-anchor="middle" fill="#f3e7d0" font-family="Georgia,serif" font-size="21">Barco</text>
          <g stroke="#c3a475" stroke-width="1"><rect x="34" y="81" width="13" height="12" rx="2" fill="#1d5135"/><rect x="53" y="81" width="13" height="12" rx="2" fill="#a2c864"/></g>
        </svg>`;
      } else b.style.backgroundImage='url('+tileUrl(row.key)+')';
      return b;
    }, (b,row)=>{
      dockPrice(b,row,st,me);
      b.classList.toggle('hot', !!row.hot); b.classList.toggle('sel', A.build===row.key);
      if (b.disabled !== !row.enabled) b.disabled = !row.enabled;
    });
    const log = $('#logp'), entries = st.log.slice(-25);
    const signature = JSON.stringify(entries);
    if (log.lastEntries !== signature) {
      log.lastEntries = signature;
      syncRows(log,entries.map((line,i)=>({key:String(i),line})),()=>document.createElement('p'),
        (el,row)=>textIfChanged(el,row.line));
      log.scrollTop = log.scrollHeight;
    }
    spots();
    prompts();
  }
  /* ---------- efectos de interfaz ligados a los eventos de la partida ----------
     Devuelve cuánto hay que esperar (ms) para actualizar la mano y los marcadores: así no cambian antes de que paren los dados y lleguen las cartas. */
  function fxEvents(evs) {
    const st = A.st, me = mySeat(); let hold = 0;
    const roll = evs.find(x => x.e.k === 'roll'), land = roll ? roll.land || 0 : 0;
    /* tras una tirada, todo lo demás espera a que los dados se paren de verdad */
    const later = (ms, fn) => roll ? S.onLand(() => gameDelay(fn, Math.max(0, ms - land))) : gameDelay(fn, Math.max(0, ms));
    evs.forEach(({ e, delay }) => {
      if (e.k === 'roll') {
        if(st.war)later(land,()=>{
          if(evs.some(x=>x.e.k==='assault'))S.sync(st,true);
          S.warSync(st.war);
          warHud(st,me);
          if(!evs.some(x=>x.e.k==='assault'))toast('Dado '+st.war.die+' · '+(st.war.die<=3?stages[st.war.step]+' · '+st.war.step+'/7':'Mordor espera'),1500);
        });
        if (e.d[0] + e.d[1] === 7) later(land, () => eye());
      } else if (e.k === 'prod') {
        const items = e.items.filter(it => it.h !== st.robber);
        items.forEach((it, k) => {
          for (let q = 0; q < it.q; q++) later(delay + k * 110 + q * 140, () => flyCard(cardArt(it.r), S.hexScreen(it.h), () => target(it.p, it.r), 0, () => { SFX('coin'); bump(it.p, it.r); }));
        });
        if (items.length) hold = Math.max(hold, delay + items.length * 110 + 1000);
      } else if (e.k === 'steal') {
        const seen = e.p === me || e.from === me;
        flyCard(cardArt(seen ? e.r : 'back'), center(chipEl(e.from)), () => target(e.p, e.r), delay + 200, () => { SFX('card'); bump(e.p, e.r); });
        hold = Math.max(hold, delay + 1200);
      } else if (e.k === 'dev') {
        flyCard(cardArt('back-dev'), { x: innerWidth / 2, y: innerHeight * 0.45 }, () => e.p === me ? center(document.querySelector('#hand .card.dev:last-of-type') || document.querySelector('#hand')) : center(chipEl(e.p)), delay, () => { SFX('card'); bump(e.p); });
      } else if (e.k === 'play' && e.card !== 'vp') {
        showPlayed(e.card, e.p);
      } else if(e.k==='assault'){
        later(land,()=>{toast(e.result,3900);SFX('horn')});
        hold=Math.max(hold,land+2100);
      } else if(e.k==='presagio'&&st.phase!=='over'){
        revealOmen(e.id);
      } else if (e.k === 'turn' && e.p === me && st.phase !== 'over'&&!A.revealing) {
        gameDelay(() => banner(st.players[me].faction, 'Tu turno'), Math.max(0, S.busyUntil() - performance.now()));
      } else if (e.k === 'badge') {
        gameDelay(() => { banner(st.players[e.p].faction, e.b === 'lr' ? 'Gran Ruta Comercial' : 'Gran Ejército', st.players[e.p].name); SFX('horn'); }, 900);
      } else if (e.k === 'discover') {
        const who=e.p===me?'Has descubierto':st.players[e.p].name+' ha descubierto';
        if(e.prize){toast(who+' · '+e.prize,2300);return;}
        toast(who+' la isla del '+(e.island===1?'norte':'sur')+'.',2300);
      } else if (e.k === 'build' && e.kind === 'c') SFX('build');
    });
    if (roll) {
      A.holding = true; const rest = Math.max(0, hold - land);
      S.onLand(() => { A.holding = false;
        A.holdUntil = Math.max(A.holdUntil, performance.now() + rest);
        cancelDelay(A.hudTimer);
        if (rest > 0) { A.dealing = true; renderStatusOnly(); }
        A.hudTimer = gameDelay(renderHud, rest); });
      return 0;
    }
    return hold;
  }
  function chipEl(p) { return document.querySelector(`#chips .chip[data-p="${p}"]`); }
  function center(el) { if (!el) return { x: innerWidth / 2, y: 60 }; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }
  function target(p, r) {
    if (p === mySeat() && r) { const c = document.querySelector(`#hand [data-view="${r}"]`); if (c) return center(c); }
    return center(chipEl(p));
  }
  function bump(p, r) {
    const el = p === mySeat() && r ? document.querySelector(`#hand [data-view="${r}"]`) : chipEl(p);
    if (!el || el.classList.contains('bump') || $('#hud').classList.contains('enter')) return;
    el.classList.add('bump');
    const clear = () => {
      el.classList.remove('bump');
      el.removeEventListener('animationend', clear);
      el.removeEventListener('animationcancel', clear);
    };
    el.addEventListener('animationend', clear);
    el.addEventListener('animationcancel', clear);
  }
  function flyCard(src, from, toFn, delay, done) {
    const fx = $('#fx'); if (!fx) return;
    gameDelay(() => {
      const to = toFn(), el = document.createElement('img'); el.className = 'fly'; el.src = src; el.alt = ''; fx.appendChild(el);
      const mx = (from.x + to.x) / 2, my = Math.min(from.y, to.y) - 70;
      const a = el.animate([
        { transform: `translate(${from.x - 17}px,${from.y - 26}px) scale(.2) rotate(-25deg)`, opacity: 0 },
        { transform: `translate(${from.x - 17}px,${from.y - 70}px) scale(1.05) rotate(0deg)`, opacity: 1, offset: 0.28 },
        { transform: `translate(${mx - 17}px,${my - 26}px) scale(.95) rotate(10deg)`, opacity: 1, offset: 0.62 },
        { transform: `translate(${to.x - 17}px,${to.y - 26}px) scale(.5) rotate(0deg)`, opacity: 0.85 }
      ], { duration: 950, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' });
      a.onfinish = () => { el.remove(); if (done) done(); };
    }, Math.max(0, delay));
  }
  function banner(fid, text, sub) {
    if (A.st?.phase === 'over') return;
    const b = $('#banner');
    b.innerHTML = `<div class="aviso"><img src="${crest(fid)}" alt=""><span>${esc(text)}
      ${sub ? `<small>${esc(sub)}</small>` : ''}</span></div>`;
    b.classList.remove('on'); void b.offsetWidth; b.classList.add('on');
    if (text === 'Tu turno') SFX('horn');
    cancelDelay(b._t); b._t = gameDelay(() => b.classList.remove('on'), 2000);
  }
  function eye() {
    const el = $('#eye'), canvas = el.querySelector('canvas');
    const g = canvas.getContext('2d');
    g.clearRect(0,0,800,400);
    window.dibujarOjoAtlas(g, performance.now()/1000, 1, {x:400,y:200}, 395, 0);
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
    cancelDelay(el._t); el._t = gameDelay(() => el.classList.remove('on'), 2300);
  }
  function showPlayed(card, p) {
    const fx = $('#fx'), el = document.createElement('div');
    el.style.cssText = 'position:absolute;left:50%;top:42%;width:min(44vw,200px);transform:translate(-50%,-50%);text-align:center';
    el.innerHTML = `<img src="${cardArt(card)}" alt="" style="width:100%;border-radius:12px;box-shadow:0 0 40px rgba(255,200,90,.6),0 10px 30px rgba(0,0,0,.7)"><div class="aviso jugada">${esc(A.st.players[p].name)} juega ${esc(R.DEV_NAME[card])}</div>`;
    fx.appendChild(el); SFX('card');
    el.animate([{ transform: 'translate(-50%,-50%) perspective(600px) rotateY(90deg) scale(.6)', opacity: 0 }, { transform: 'translate(-50%,-50%) perspective(600px) rotateY(0) scale(1)', opacity: 1, offset: 0.2 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 }, { transform: 'translate(-50%,-60%) scale(.9)', opacity: 0 }], { duration: 1900, easing: 'ease-out', fill: 'both' }).onfinish = () => el.remove();
  }
  function canDoAnything(st, p, fleet) {
    const pl = st.players[p];
    if(fleet.enabled || (st.war && (R.guardOptions(st,p).some(o=>o.enabled)||cityReady(st,p))))return true;
    if(st.presagios&&O.feast(st,p).some(q=>q.enabled))return true;
    if(pl.ally && [0,1,2].some(k=>R.canAlly(st,p,k)))return true;
    return (canBuild(st,p,'road') && R.legalRoads(st, p).length) || (canBuild(st,p,'settlement') && R.legalSettlements(st, p).length) ||
      (canBuild(st,p,'city') && R.legalCities(st, p).length) || (R.afford(pl, R.COST.dev) && st.deck.length);
  }

  function spots() {
    const st = A.st, me = mySeat();
    if (st.phase === 'setup' && st.order[st.setup.i] === me) {
      if (st.setup.need === 'settlement') return S.showSpots('v', R.legalSettlements(st, me));
      return S.showSpots('e', R.legalRoads(st, me));
    }
    if (st.cur === me && st.phase === 'robber') {
      S.showSpots(null, []);
      S.aimEye(st.hexes.map((_, i) => i).filter(i => i !== st.robber && !R.hidden(st,i) && st.hexes[i].t!=='sea'));
      return;
    }
    A.aim = -1; S.aimEye(null);
    if(st.phase!=='roads')A.freeShip=false;
    if(st.cur===me && st.phase==='roads' && st.navigation && A.freeShip)return S.showSpots('ship',R.legalShips(st,me));
    if (st.cur === me && st.phase === 'roads') return S.showSpots('e', R.legalRoads(st, me));
    if (st.cur === me && st.phase === 'main' && A.build) {
      if(A.build==='ship')return S.showSpots('ship',fleetTargets(st,me),{
        source:A.pickSource,from:A.moveFrom,selected:A.seaPick
      });
      if (A.build === 'road') return S.showSpots('e', R.legalRoads(st, me));
      if (A.build === 'settlement') return S.showSpots('v', R.legalSettlements(st, me));
      if (A.build === 'city') return S.showSpots('c', R.legalCities(st, me));
    }
    S.showSpots(null, []);
  }

  function onPick(kind, id) {
    const st = A.st; if (!st) return;
    if (st.phase === 'setup') return dispatch({ t: 'place', kind: kind === 'v' ? 'settlement' : 'road', id });
    if (kind === 'aim') { A.aim = id; renderStatusOnly(); return; }
    if (kind === 'h') return dispatch({ t: 'robber', hex: id });
    if (st.phase === 'roads') return dispatch({ t: 'build', kind: kind==='ship'?'ship':'road', id });
    if (A.build === 'ship' && kind === 'ship') {
      if(A.pickSource){A.moveFrom=id;A.pickSource=false;render(false);return;}
      A.seaPick = id;
      renderStatusOnly();
      spots();
      return;
    }
    if (A.build) { const k = A.build; A.build = null; payForBuild(k,id); }
  }

  /* modales que dependen del estado */
  function prompts() {
    const st = A.st, me = mySeat();
    if (st.phase === 'over') { if (A.modalKind !== 'over') showOver(); return; }
    if (st.phase === 'mithril' && R.waiting(st)[0] === me) {
      if (A.modalKind !== 'mithril') showMithril();
      return;
    }
    if (st.phase === 'discard' && st.disc[me]) { if (A.modalKind !== 'discard') showDiscard(); return; }
    if (st.phase === 'steal' && st.cur === me) { if (A.modalKind !== 'steal') showSteal(); return; }
    if (st.trade && st.trade.from !== me && R.waiting(st).includes(me) && me >= 0) { if (A.modalKind !== 'offer') showIncoming(); return; }
    if (st.trade && st.trade.from === me && A.modalKind === 'trade') { A.myOffer = true; updateTradeResp(); return; }
    if (!st.trade && A.myOffer) { A.myOffer = false; tradeResolved(); }
    if (['mithril', 'discard', 'steal', 'offer'].includes(A.modalKind)) closeModal();
  }

  /* contador grande: + arriba, la carta (un toque también suma) y − abajo */
  function stepper(prefix, max, vals) {
    return `<div class="stp">${R.handTypes(A.st).map(r => `<div class="sr ${vals[r] ? '' : 'z'}" id="${prefix}-sr-${r}">
      <button class="pm up" data-a="${prefix}+${r}+1" aria-label="Uno más de ${R.RES_NAME[r]}" ${max && !max[r] ? 'disabled' : ''}>+</button>
      <button class="cp" data-a="${prefix}+${r}+1" aria-label="${R.RES_NAME[r]}"><img src="${cardArt(r)}" alt=""><b id="${prefix}-${r}">${vals[r] || 0}</b></button>
      <small>${R.RES_NAME[r]}${max ? ' · ' + max[r] : ''}</small>
      <button class="pm dn" data-a="${prefix}-${r}-1" aria-label="Uno menos de ${R.RES_NAME[r]}">−</button></div>`).join('')}</div>`;
  }
  function stepHandler(prefix, vals, max) {
    return (a) => {
      const m = a.match(/^(\w+)([+-])(\w+)[+-]1$/); if (!m || m[1] !== prefix) return false;
      const r = m[3]; let v = (vals[r] || 0) + (m[2] === '+' ? 1 : -1);
      v = Math.max(0, Math.min(max ? max[r] : 19, v)); vals[r] = v;
      const el = document.getElementById(m[1] + '-' + r); if (el) el.textContent = v;
      const sr = document.getElementById(m[1] + '-sr-' + r); if (sr) { sr.classList.toggle('z', !v); if (m[2] === '+') { sr.classList.remove('bump'); void sr.offsetWidth; sr.classList.add('bump'); } }
      return true;
    };
  }

  function showDiscard() {
    A.modalKind = 'discard';
    const st = A.st, me = mySeat(), need = st.disc[me], pl = st.players[me], vals = A.discard||{};
    if(st.presagios||st.war)A.discard=vals;
    const sum = () => R.handTypes(st).reduce((s, r) => s + (vals[r] || 0), 0);
    modal(`<h2>El Nazgûl acecha</h2><p class="mut">${need===1&&st.presagios?.active==='mordor'?'La sombra de Mordor · Has alcanzado tu límite. Elige una para descartar.':'Tienes demasiadas cartas: descarta '+need+'.'}</p>${stepper('d', pl.res, vals)}
      <div class="row end"><span id="dsum" class="mut">${sum()} / ${need}</span><button class="btn" data-a="ok" ${sum()===need?"":"disabled"}>Descartar</button></div>`, a => {
      if (a.startsWith('d+') && sum() >= need) return; // no pasar del total
      if (stepHandler('d', vals, pl.res)(a)) {
        if(st.presagios||st.war)Save.put(st);
        const n = sum(); $('#dsum').textContent = n + ' / ' + need;
        const b = document.querySelector('[data-a="ok"]'); if (b) b.disabled = n !== need; return;
      }
      if (a === 'ok') { if (sum() !== need) return; A.discard=null; closeModal(); dispatch({ t: 'discard', res: Object.assign({}, vals) }); }
    });
  }
  function showMithril() {
    A.modalKind = 'mithril';
    const st = A.st, left = st.claims.filter(p => p === mySeat()).length;
    const cards = RES.map(r => `<button data-a="${r}" ${st.bank[r] ? '' : 'disabled'}>
      <img src="${cardArt(r)}" alt="">${R.RES_NAME[r]} · ${st.bank[r]}</button>`).join('');
    modal(`<h2>Mina de mithril</h2><p>Elige una materia del banco. ${left>1 ? 'Te quedan '+left+' elecciones.' : ''}</p>
      <div class="pick">${cards}</div>`, r => {
      if (!RES.includes(r) || !st.bank[r]) return;
      closeModal();
      dispatch({t:'mithril',r});
    });
  }
  function showSteal() {
    A.modalKind = 'steal';
    const st = A.st, me = mySeat();
    modal(`<h2>Robar una carta</h2><p class="mut">Elige a quién roba el Nazgûl.</p><div class="grid">${R.stealTargets(st, me).map(p =>
      `<button class="fac" style="--c:${pcol(p)}" data-a="${p}"><b><img src="${crest(st.players[p].faction)}" alt="">${esc(st.players[p].name)}</b><span><img src="${cardArt('back')}" alt="" style="width:26px;vertical-align:middle;margin-right:6px;border-radius:3px">${R.cards(st.players[p])} cartas</span></button>`).join('')}</div>`, a => {
      closeModal(); dispatch({ t: 'steal', from: +a });
    });
  }
  const resList = o => R.handTypes(A.st).filter(r => o[r]).map(r => `${o[r]} ${R.RES_NAME[r]}`).join(', ');
  function showIncoming() {
    A.modalKind = 'offer';
    const tr = A.st.trade;
    modal(`<h2>Oferta de ${esc(A.st.players[tr.from].name)}</h2><p class="mut">Te da <b>${resList(tr.give)}</b> a cambio de <b>${resList(tr.get)}</b>.</p>
      <div class="row end"><button class="btn alt" data-a="no">Rechazar</button><button class="btn" data-a="yes" ${R.afford(A.st.players[mySeat()], tr.get) ? '' : 'disabled'}>Aceptar</button></div>`, a => {
      closeModal(); dispatch({ t: 'respond', accept: a === 'yes' });
    });
  }

  function showTrade() {
    A.modalKind = 'trade';
    const st = A.st, me = mySeat(), pl = st.players[me];
    const give = {}, get = {}; let bg = null, bw = null;
    const feast=st.presagios?O.feast(st,me):[];
    const special=['belegaer','valle'].includes(st.presagios?.active)&&!st.presagios.used.includes(me);
    const note=special?(st.presagios.active==='valle'?'Valle · El 3:1 solo se gasta si mejora tu tarifa.':'Tempestad · Se aplica el recargo del primer puerto. El banco sigue a 4:1.'):'Entrega la cantidad indicada y recibe una carta.';
    const draw = () => `<section class="ventana mercado"><h2>Comercio</h2>
      <div class="tabs"><button class="on" data-a="tab-bank">Banco y puertos</button><button data-a="tab-pl">Con jugadores</button></div>
      <div id="tb-bank">${feast.length?`<div class="allyList"><button data-a="feast" ${feast.some(q=>q.enabled)?'':'disabled'}><b>Fiesta de la Comarca</b><span>1 lana + 1 trigo por dos materias distintas</span></button></div>`:`<p class="mut">${note}</p>`}
      <h3 class="cz">Entregas</h3><div class="pick">${R.handTypes(st).map(r => `<button data-a="bg-${r}" ${pl.res[r] >= R.rate(st, me, r) ? '' : 'disabled'} class="${bg === r ? 'on' : ''}"><img src="${cardArt(r)}" alt="${R.RES_NAME[r]}"><b>${R.rate(st, me, r)}:1</b></button>`).join('')}</div>
      <h3 class="cz">Recibes</h3><div class="pick">${R.handTypes(st).map(r => `<button data-a="bw-${r}" ${st.bank[r] ? "" : "disabled"} class="${bw === r ? 'on' : ''}"><img src="${cardArt(r)}" alt="">${R.RES_NAME[r]}</button>`).join('')}</div>
      <div class="row end"><button data-a="close">Cerrar</button><button data-a="bank" aria-label="Cambiar" ${bg && bw && bg !== bw ? '' : 'disabled'}>Cambiar</button></div></div>
      <div id="tb-pl" hidden><p class="mut">La oferta llega a todos. El primero que acepte cierra el trato.</p>
      <h3 class="cz">Das</h3>${stepper('g', pl.res, give)}
      <h3 class="cz">Pides</h3>${stepper('w', null, get)}
      <div id="tresp" class="mut"></div>
      <div class="row end"><button data-a="close">Cerrar</button><button data-a="offer" disabled>Enviar oferta</button></div></div></section>`;
    modal(draw(), (a) => {
      if(a==='feast')return feastPanel();
      if (a === 'tab-bank' || a === 'tab-pl') {
        $('#tb-bank').hidden = a !== 'tab-bank'; $('#tb-pl').hidden = a !== 'tab-pl';
        document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', b.dataset.a === a)); return;
      }
      if (stepHandler('g', give, pl.res)(a) || stepHandler('w', get, null)(a)) {
        $('#tb-pl [data-a="offer"]').disabled = !R.handTypes(st).some(r => give[r]) || !R.handTypes(st).some(r => get[r]);
        return;
      }
      if (a.startsWith('bg-') || a.startsWith('bw-')) {
        if (a.startsWith('bg-')) bg = a.slice(3); else bw = a.slice(3);
        document.querySelectorAll('[data-a^="bg-"],[data-a^="bw-"]').forEach(b => b.classList.toggle('on', b.dataset.a === 'bg-' + bg || b.dataset.a === 'bw-' + bw));
        document.querySelector('[data-a="bank"]').disabled = !(bg && bw && bg !== bw); return;
      }
      if (a === 'bank') { dispatch({ t: 'bank', give: bg, get: bw }); closeModal(); return; }
      if (a === 'offer') { A.offerEv = A.st.evn; dispatch({ t: 'offer', give: Object.assign({}, give), get: Object.assign({}, get) }); $('#tresp').textContent = 'Oferta enviada…'; return; }
      if (a === 'close') { A.myOffer = false; if (A.st.trade && A.st.trade.from === me) dispatch({ t: 'cancelTrade' }); closeModal(); }
    }, false);
  }

  /* La oferta propia se cerró (alguien aceptó o todos rechazaron): antes el texto se quedaba en «pensando…» */
  function tradeResolved() {
    const st = A.st, me = mySeat();
    const done = st.ev.slice().reverse().find(e => e.k === 'trade' && e.a === me && e.n > (A.offerEv || 0));
    if (done) {
      toast(`${st.players[done.b].name} acepta el trato`);
      if (A.modalKind === 'trade') closeModal();
      return;
    }
    const el = $('#tresp');
    if (el && A.modalKind === 'trade') el.textContent = 'Nadie acepta tu oferta. Cámbiala o cierra.';
    else toast('Nadie acepta tu oferta');
  }
  function updateTradeResp() {
    const el = $('#tresp'); if (!el || !A.st.trade) return;
    const tr = A.st.trade;
    el.textContent = A.st.players.map((p, i) => i === tr.from ? '' : `${p.name}: ${tr.resp[i] === false ? 'rechaza' : 'pensando…'}`).filter(Boolean).join(' · ');
  }

  function showDev(k) {
    const st = A.st, me = mySeat(), pl = st.players[me];
    const ready = pl.dev.some(d => d.k === k && d.t < st.turn);
    const can = ready && k !== 'vp' && st.cur === me && ['roll', 'main'].includes(st.phase) && !st.devPlayed;
    const sel = []; let mono = null;
    const desc = { knight: 'Caballero. Mueve al Nazgûl a otra región y roba una carta a un jugador de allí. Cuenta para el Gran Ejército de Caballería.', road: 'Construcción de carreteras: 2 caminos sin pagar.', plenty: 'Año de abundancia: toma del banco 2 materias primas a tu elección.', monopoly: 'Monopolio: todos te entregan sus cartas de la materia prima que elijas.', vp: 'Vale 1 punto de victoria. Permanece oculta hasta el final.' }[k];
    const picker = k === 'plenty' || k === 'monopoly' ? `<div class="pick" style="margin-top:10px">${RES.map(r => `<button data-a="r-${r}"><img src="${cardArt(r)}" alt="">${R.RES_NAME[r]}</button>`).join('')}</div>` : '';
    modal(`<div class="row" style="align-items:flex-start;gap:14px"><img src="${cardArt(k)}" alt="" style="width:96px;border-radius:8px"><div style="flex:1"><h2>${R.DEV_NAME[k]}</h2><p class="mut">${desc}</p>
      ${!ready && k !== 'vp' ? '<p class="mut">Comprada este turno: podrás jugarla en el siguiente.</p>' : ''}${st.devPlayed && k !== 'vp' ? '<p class="mut">Ya jugaste una carta este turno.</p>' : ''}</div></div>${can ? picker : ''}
      <div class="row end"><button class="btn alt" data-a="close">Cerrar</button>${can ? '<button class="btn" data-a="play" id="bplay">Jugar</button>' : ''}</div>`, a => {
      if (a === 'close') return closeModal();
      if (a.startsWith('r-')) {
        const r = a.slice(2);
        if (k === 'monopoly') mono = r; else { sel.push(r); if (sel.length > 2) sel.shift(); }
        document.querySelectorAll('[data-a^="r-"]').forEach(b => b.classList.toggle('on', k === 'monopoly' ? b.dataset.a === 'r-' + mono : sel.includes(b.dataset.a.slice(2))));
        return;
      }
      if (a === 'play') {
        const act = { t: 'playDev', card: k };
        if (k === 'monopoly') { if (!mono) return toast('Elige un recurso'); act.res = mono; }
        if (k === 'plenty') { if (sel.length === 0) return toast('Elige dos recursos'); act.res = sel.length === 1 ? [sel[0], sel[0]] : sel.slice(); }
        closeModal(); dispatch(act);
      }
    });
  }

  // El mismo panel funciona sobre la escena y en el ensayo 2D sin WebGL.
  function victory(fid, body, onClick, demo = false) {
    const view = S.startFinale();
    modal(`<div class="victoria${view ? ' pelicula' : ''}">
      <div class="cielo" aria-hidden="true"><canvas></canvas><img src="${crest(fid)}" alt=""></div>
      <section class="ventana">${body}</section></div>`, onClick, false);
    Victoria.celebrate($('.cielo canvas'), $('.cielo img'), fid, S.colorOf(fid), A.set.low, demo ? () => {} : SFX, view);
  }

  function showOver(demo = false) {
    A.modalKind = 'over';
    const st = A.st, winner = st.players[st.winner];
    const rows = st.players.map((p, i) => ({ p, i, v: R.vp(st, i, true) })).sort((a, b) => b.v - a.v);
    if (!demo && A.mode === 'local') {Save.del();updateAudio();}
    victory(winner.faction, `<h2>${st.winner === mySeat() ? '¡Gobiernas la Tierra Media!' : esc(winner.name) + ' gobierna la Tierra Media'}</h2>
      <p class="mut">${esc(fac(winner.faction).name)} alcanza ${R.vp(st, st.winner, true)} puntos.</p>
      ${rows.map(r => `<div class="score ${r.i === st.winner ? 'winner' : ''}"><span><img src="${crest(r.p.faction)}" alt="">${esc(r.p.name)} · ${esc(fac(r.p.faction).name)}</span><b>${r.v} PV</b></div>`).join('')}
      <div class="row end"><button class="btn alt" data-a="board">Ver tablero</button><button class="btn" data-a="menu">Menú principal</button></div>`, a => {
      if (a === 'board') {
        closeModal(); A.modalKind = 'over';
        if (demo) $('#repeatFinal').hidden=false;
      } else if (demo) location.assign(location.pathname);
      else { closeModal(); toTitle(); }
    }, demo);
  }

  // Ensayo aislado. Reproduce el evento normal de tirada sin iniciar turnos ni abrir el guardado.
  async function diceDemo(ally=false) {
    const seats = ['gondor','rohan','enanos'].map(faction=>({faction,name:AI_NAMES[faction],ai:true}));
    const st = R.newGame(seats,{lindon:true});
    try {
      await S.init($('#stage'),()=>{},k=>progress(10+55*k));
      loadSettings();
      progress(75);
      await S.build(st,{resume:true});
      S.pause(false);
    } catch(err) {
      if(!ally)throw err;
      // El visor de figuras tiene su propio renderizador por software.
      console.warn('Ensayo sin tablero WebGL',err);
      $('#stage').style.display='none';
      document.body.style.background='center / cover url(assets/ui/inicio/vertical.webp)';
      toast('WebGL no disponible. Ensayo de figuras sin tablero.');
    }
    const panel = document.createElement('div');
    panel.id = 'diceDemo';
    panel.innerHTML = '<a href="./">Menú</a><button type="button">Tirar dados</button>';
    const button = panel.querySelector('button');
    button.onclick = ()=>{
      if (S.rolling()) return;
      button.disabled = true;
      const die = ()=>1+Math.floor(Math.random()*6);
      S.playEvents({evn:++st.evn, ev:[{n:st.evn,k:'roll',d:[die(),die()]}]});
      S.onLand(()=>{button.disabled=false;});
    };
    if(ally){
      let current=0;
      const roster=Allies.groups.flatMap(g=>g.slice(2).map(s=>s.split('|')));
      const label=()=>{button.textContent=roster[current][1]};
      label();
      button.onclick=()=>{
        if(button.disabled)return;
        button.disabled=true;
        presentAlly(roster[current][0],()=>{
          current=(current+3)%roster.length;
          if(current<3)current=(current+1)%3;
          label();
          button.disabled=false;
        });
      };
    }
    document.body.appendChild(panel);
    $('#loading').remove();
  }

  // Ensayo sin guardado. Dos flotas rivales y una ruta de exploración propia.
  async function umbarDemo(){
    const seats=['elfos','rohan','gondor'].map(faction=>({faction,name:AI_NAMES[faction]}));
    const st=R.newGame(seats,{lindon:true,navigation:true});
    const [west,,east,,home,,south]=R.graph(st).crossings;
    st.cur=0;st.phase='robber';st.after='main';st.pirate=3;
    for(const [p,lane] of [[0,west],[1,east],[2,south]]){
      st.b[lane.a]={p,k:'s'};
      if(p)st.r[lane.legs[0]]=p;
      for(const r of R.RES){st.players[p].res[r]=3;st.bank[r]-=3;}
    }
    // Barco abierto que ya estaba en el tablero al comenzar el turno.
    const from=home.legs[0];
    st.b[home.a]={p:0,k:'s'};st.r[from]=0;
    let i=0,selected=null;
    await S.init($('#stage'),(kind,id)=>{
      if(kind!=='ship'||button.disabled)return;
      if(i===1&&id===from){i++;next();return;}
      if((i===2||i===3)&&id===west.legs[i-2]){selected=id;next();}
    },k=>progress(10+55*k));
    loadSettings();await S.build(st,{resume:true});S.pause(false);
    const panel=document.createElement('div');
    panel.id='seaDemo';
    panel.innerHTML='<header><b>El paso de Umbar</b><span role="status"></span></header><nav><button></button><a href="?lindon=jugar">Jugar partida</a></nav>';
    document.body.appendChild(panel);
    const button=panel.querySelector('button'),note=panel.querySelector('span');
    const steps=[
      ['Enviar corsario','Bloquea el noreste y roba una carta',{t:'pirate',zone:1,from:1}],
      ['Elegir barco','1 · Toca tu barco con aro azul al suroeste.',null],
      ['Ver destino','2 · Toca la silueta dorada al noroeste.',{t:'moveShip',from,id:west.legs[0]}],
      ['Ver destino','Construye el segundo tramo hacia la playa dorada.',{t:'build',kind:'ship',id:west.legs[1]}],
      ['Elegir mineral','El mithril permite elegir una materia',{t:'mithril',r:'ore'}],
      ['Repetir','El barco se ha movido y la nueva ruta ha descubierto la costa.',null]
    ];
    function next(){
      if(i===4&&st.phase!=='mithril')i++;
      button.textContent=steps[i][0];note.textContent=steps[i][1];button.disabled=false;
      if(i===1)return S.showSpots('ship',[from],{source:true});
      if(i===2||i===3){
        if(selected!=null){
          button.textContent=i===2?'Mover aquí':'Construir aquí';
          note.textContent=i===2?'El aro verde marca el destino. Mover es gratis.':'Confirma por 1 madera y 1 lana.';
        }
        return S.showSpots('ship',[west.legs[i-2]],{from:i===2?from:null,selected});
      }
      S.showSpots(null,[]);
    }
    button.onclick=()=>{
      if(i===1){i++;next();return;}
      if((i===2||i===3)&&selected==null){selected=west.legs[i-2];next();return;}
      if(!steps[i][2])return location.reload();
      const err=R.apply(st,0,steps[i][2]);if(err)return toast(err);
      selected=null;button.disabled=true;S.showSpots(null,[]);S.sync(st,true);S.playEvents(st);i++;
      setTimeout(next,1050);
    };
    $('#loading').remove();next();
  }

  // Travesía guiada con la construcción, los costes y la puntuación reales.
  // El estado vive solo en este ensayo. Nunca pasa por begin(), Save ni la IA.
  async function lindonDemo() {
    const seats=['elfos','rohan','gondor'].map(faction=>({faction,name:AI_NAMES[faction]}));
    const st=R.newGame(seats,{lindon:true});
    const lanes=R.graph(st).crossings;
    const routes=[lanes[0],lanes[6]];
    // Solo en el ensayo, las dos playas muestran el yacimiento al desembarcar.
    routes.forEach(({b},i)=>{
      const beach=R.graph(st).V[b].hexes[0], start=19+i*3;
      const mine=st.hexes.findIndex((h,j)=>j>=start && j<start+3 && h.t==='mithril');
      [st.hexes[beach],st.hexes[mine]]=[st.hexes[mine],st.hexes[beach]];
    });
    st.phase='main';
    for (const route of routes) st.b[route.a]={p:0,k:'s'};
    for (const [r,n] of Object.entries({wood:6,sheep:6,wheat:2,brick:2})) {
      st.players[0].res[r]=n;
      st.bank[r]-=n;
    }
    let next=[],locked=false;
    await S.init($('#stage'),(kind,id)=>{
      const move=next.find(m=>m.id===id && (m.kind==='ship'?'ship':'v')===kind);
      if(move) play(move);
    },k=>progress(10+55*k));
    loadSettings();
    progress(75);
    await S.build(st,{resume:true});
    S.pause(false);
    const panel=document.createElement('div');
    panel.id='seaDemo';
    panel.innerHTML='<header><b></b><span role="status"></span></header><nav></nav>';
    document.body.appendChild(panel);
    const nav=panel.querySelector('nav');
    function prompt(){
      const progress=routes.map(({b,legs})=>st.b[b]?3:st.r[legs[1]]!=null?2:st.r[legs[0]]!=null?1:0);
      const step=Math.max(...progress.filter(x=>x<3),-1);
      panel.querySelector('b').textContent='Las costas de Lindon · '+R.vp(st,0)+' puntos';
      panel.querySelector('span').textContent=step<0?'Dos colonias fundadas · Dos puntos extra':
        step===0?'Elige una travesía · 1 madera y 1 lana por barco':
        step===1?'Ya se ve la playa. El segundo barco descubre la isla.':
        '¡Mithril a la vista! Funda un poblado junto a la mina.';
      next=[];
      nav.replaceChildren();
      for (const [i,{legs,b}] of routes.entries()){
        if (progress[i]!==step) continue;
        const move={t:'build',kind:step===2?'settlement':'ship',id:step===2?b:legs[step]};
        next.push(move);
        const button=document.createElement('button');
        button.textContent=step===2?'Fundar poblado':step===1?'Segundo barco':i?'Zarpar al sur':'Zarpar al norte';
        button.onclick=()=>play(move);
        nav.appendChild(button);
      }
      if(step<0) nav.innerHTML='<button>Repetir</button>';
      if(step<0) nav.firstChild.onclick=()=>location.reload();
      if(step<0 || next.length===1) nav.insertAdjacentHTML('beforeend','<a href="?lindon=jugar">Jugar partida</a>');
      S.showSpots(step===2?'v':'ship',next.map(m=>m.id));
    }
    function play(move){
      if(locked || !next.includes(move))return;
      const err=R.apply(st,0,move);
      if(err)return toast(err);
      locked=true;
      nav.querySelectorAll('button').forEach(b=>b.disabled=true);
      S.showSpots(null,[]);
      S.sync(st,true);
      S.playEvents(st);
      setTimeout(()=>{locked=false;prompt();}, move.kind==='ship'?1020:620);
    }
    $('#loading').remove();
    prompt();
  }

  // Ensayo del plano final. Simulación aislada sin pasar por begin, Save ni la red de salas.
  async function finalDemo(id) {
    const winner=fac(id).id;
    const seats=[winner,...['enanos','rohan','gondor'].filter(k=>k!==winner).slice(0,2)];
    const st=R.newGame(seats.map((faction,i)=>({faction,name:i ? AI_NAMES[faction] : 'Tú',ai:true})));
    const memory=seats.map(()=>({}));
    for(let i=0;i<5000 && st.winner<0;i++){
      const p=R.waiting(st)[0], action=AI.act(st,p,memory[p]);
      if(!action || R.apply(st,p,action)) throw Error('Simulación interrumpida');
      if(i%40===0) { progress(Math.min(32,5+i/12)); await new Promise(requestAnimationFrame); }
    }
    if(st.winner<0) throw Error('Simulación incompleta');
    // Repartir los blasones del ensayo sin alterar las construcciones ni los puntos.
    st.players.forEach((pl,i)=>{
      const index=(i-st.winner+seats.length)%seats.length;
      pl.faction=seats[index];
      pl.name=index ? AI_NAMES[pl.faction] : 'Tú';
      if(!index) pl.owner=A.me;
    });
    progress(35);
    await S.init($('#stage'),()=>{},k=>progress(35+32*k));
    A.set.low=!!ls.get('tm-settings')?.low;
    S.setQuality(A.set.low);
    progress(70);
    A.st=st;
    await S.build(st,{resume:true});
    S.pause(false);
    const replay=document.createElement('button');
    replay.id='repeatFinal';
    replay.hidden=true;
    replay.textContent='Repetir victoria';
    replay.onclick=()=>{replay.hidden=true;showOver(true);};
    document.body.appendChild(replay);
    $('#loading').remove();
    showOver(true);
  }

  // Ensayo sin partida, almacenamiento de partidas ni WebGL.
  function victoryDemo(fid) {
    const f = fac(fid);
    victory(f.id, `<h2>${esc(f.name)}</h2>
      <p class="mut">Elige un reino para ver sus fuegos artificiales.</p>
      <div class="muestras">${S.FACTIONS.map(k => `<button data-a="${k.id}" aria-pressed="${k.id === f.id}">
        <img src="${crest(k.id)}" alt="">${esc(k.name)}</button>`).join('')}</div>
      <div class="row end"><button class="btn alt" data-a="menu">Menú principal</button><button class="btn" data-a="${f.id}">Repetir</button></div>`,
      a => a === 'menu' ? location.assign(location.pathname) : victoryDemo(a), true);
  }

  /* ---------- menús ---------- */
  // Ambos selectores usan las dos caras precargadas y admiten nombres personalizados.
  function factionGrid() {
    return `<div class="kingdoms" role="group" aria-label="Tu reino">${S.FACTIONS.map(f =>
      `<button data-a="f-${f.id}" aria-pressed="${A.faction === f.id}" aria-label="${esc(f.name)}, ciudad ${esc(f.city)}"><strong>${esc(f.name)}</strong><span>Ciudad: ${esc(f.city)}</span></button>`
    ).join('')}</div>`;
  }
  function applyPlates() {
    document.querySelectorAll('#sheet .kingdoms button').forEach(button => {
      const id = button.dataset.a.slice(2);
      if (plates.has(id) && !custom.names[id]?.name && !custom.names[id]?.city) button.replaceChildren(...plates.get(id));
    });
  }
  // Preparar las dos caras de cada placa antes de montar el selector.
  const plates = new Map();
  let preparing, opening = false;
  function prepareKingdoms() {
    async function decoded(file) {
      for (const suffix of ['', '&retry=1']) {
        const img = new Image();
        img.alt = '';
        img.src = 'assets/ui/partida/' + file + '.webp?v=2' + suffix;
        try { await img.decode(); if (img.naturalWidth) return img; } catch { /* Reintento único. */ }
      }
      return null;
    }
    return preparing ||= Promise.all([decoded('nombre'), ...S.FACTIONS.map(async ({id}) => {
      const pair = await Promise.all([decoded(id), decoded(id + '-oro')]);
      if (pair.every(Boolean)) plates.set(id, pair);
    })]);
  }
  async function showLocalSetup(designOnly = false) {
    if (opening) return;
    opening = true;
    const origin = $('#title');
    origin.inert = true;
    // Si la red se atasca, conservar el texto para toda esta apertura.
    try { await Promise.race([prepareKingdoms(), new Promise(ok => setTimeout(ok, 800))]); }
    finally { opening = false; origin.inert = false; }
    if (A.st || origin.hidden || $('#modal').classList.contains('on')) return;
    function updateWarSeats(war){
      const available=R.playableFaction(A.faction,war);
      const mordor=$('#sheet [data-a="f-mordor"]');
      mordor.disabled=!R.playableFaction('mordor',war);
      mordor.setAttribute('aria-pressed',String(available && A.faction==='mordor'));
      $('#sheet [data-a="go"]').disabled=!available;
      const note=$('#warSeats');
      note.hidden=!war;
      note.textContent=available?'Mordor lidera el ataque y no participa como reino.':'Mordor lidera el ataque. Elige otro reino para empezar.';
    }
    modal(`<section class="local">
      <header><div class="torre"></div><h2>Partida contra la<br> máquina</h2>
      <p class="dlcControls"><button type="button" class="dlcSwitch" aria-pressed="false" data-a="dlc">Aliados · Desactivado</button><a data-gallery style="color:#ffda8b" href="aliados.html#${({gondor:"aragorn",rohan:"theoden",elfos:"elrond",enanos:"thorin",mordor:"sauron",isengard:"saruman"})[A.faction]}">Ver galería</a><button type="button" class="guideLink" data-a="guide">Cómo jugar</button>
      <button type="button" class="dlcSwitch" aria-pressed="false" data-a="lindon">Los Puertos Grises · Desactivado</button>
      <button type="button" class="guideLink" data-a="seaGuide">Cómo navegar</button>
      <button type="button" class="dlcSwitch" aria-pressed="false" data-a="omens">Mazo de Presagios · Desactivado</button>
      <button type="button" class="guideLink" data-a="omenGuide">Cómo funciona el mazo</button>
      <button type="button" class="dlcSwitch" aria-pressed="false" data-a="war">La Guerra del Anillo · Desactivada</button>
      <button type="button" class="guideLink" data-a="warGuide">Cómo jugar a La Guerra del Anillo</button></p></header>
      <div class="options">
        <input id="iname" value="${esc(A.name)}" placeholder="Tu nombre" maxlength="16" aria-label="Tu nombre" enterkeyhint="done" autocomplete="off">
        ${factionGrid()}
        <small id="warSeats" role="status" hidden></small>
        <div class="rivals" role="group" aria-label="Rivales IA">Rivales IA
          ${[2,3].map(n => `<button data-a="r${n}" aria-pressed="${A.rivals === n}">${n}</button>`).join('')}
        </div>
        ${A.saved ? '<small>Si sales sin guardar, recuperarás la partida anterior.</small>' : ''}
        <div class="actions"><button data-a="close">Volver</button><button data-a="go">Empezar</button></div>
      </div>
    </section>`, (a, button) => {
      if(a==='guide')return allyGuide(A.faction);
      if(a==='seaGuide')return seaGuide();
      if(a==='warGuide')return warGuide();
      if(a==='war'){
        const enabled=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(enabled));
        button.textContent='La Guerra del Anillo · '+(enabled?'Activada':'Desactivada');
        updateWarSeats(enabled);
        if(enabled&&!ls.get('tm-war-guide-4'))warGuide();
        return;
      }
      if(a==='omenGuide')return omenGuide();
      if(a==='omens'){
        const enabled=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(enabled));
        button.textContent='Mazo de Presagios · '+(enabled?'Activado':'Desactivado');
        if(enabled&&!ls.get('tm-omens-guide-v1'))omenGuide();
        return;
      }
      if(a==='lindon'){
        const enabled=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(enabled));
        button.textContent='Los Puertos Grises · '+(enabled?'Activado':'Desactivado');
        if(enabled&&!ls.get('tm-lindon-guide-v4'))seaGuide();
        return;
      }
      if(a==='dlc'){
        const enabled=button.getAttribute('aria-pressed')!=='true';
        button.setAttribute('aria-pressed',String(enabled));
        button.textContent='Aliados · '+(enabled?'Activado':'Desactivado');
        if(enabled&&!ls.get('tm-allies-guide-v1'))allyGuide(A.faction);
        return;
      }
      A.name = $('#iname').value.trim();
      if (a === 'close') return closeModal();
      if (a === 'go') {
        const war=$('[data-a="war"]').getAttribute('aria-pressed')==='true';
        if(!R.playableFaction(A.faction,war))return;
        const presagios=$('[data-a="omens"]').getAttribute('aria-pressed')==='true';
        const lindon=$('[data-a="lindon"]').getAttribute('aria-pressed')==='true';
        const allies=$('[data-a="dlc"]').getAttribute('aria-pressed')==='true';
        if(designOnly&&allies){
          const sample=R.newGame([{name:'Tú',faction:A.faction},...aiSeats(2,[A.faction],war)],{allies:true});
          sample.phase='main';sample.players[0].res.wood=1;sample.bank.wood--;
          return allyPanel(sample,0,true);
        }
        if (designOnly) return toast('Vista de diseño. Abre el juego con WebGL para empezar.');
        ls.set('tm-prefs', { name: A.name, faction: A.faction });
        closeModal();
        if(lindon){
          A.modalKind='chart';
          return modal(`<h2>Los Puertos Grises</h2><p>Elige tu travesía · 14 puntos</p>
            <div class="allyList"><button data-a="umbar"><b>El paso de Umbar</b><span>Rutas libres, niebla por loseta y corsarios</span></button>
            <button data-a="coast"><b>Las costas de Lindon</b><span>Dos islas y travesías de dos barcos</span></button></div>
            <div class="row end"><button class="btn alt" data-a="back">Volver</button></div>`,a=>{
              closeModal();
              if(a==='back')return showLocalSetup();
              startLocal(allies,true,a==='umbar',presagios,war);
            });
        }
        return startLocal(allies,lindon,false,presagios,war);
      }
      if (a.startsWith('f-')) {
        const war=$('[data-a="war"]').getAttribute('aria-pressed')==='true';
        if(!R.playableFaction(a.slice(2),war))return;
        A.faction = a.slice(2);
        updateWarSeats(war);
        $('#sheet .local a').hash = ({gondor:'aragorn',rohan:'theoden',elfos:'elrond',enanos:'thorin',mordor:'sauron',isengard:'saruman'})[A.faction];
      }
      else A.rivals = Number(a.slice(1));
      button.parentElement.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b === button));
    }, false);
    applyPlates();
    $('#sheet').scrollTop = 0;
    $('#iname').onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) e.target.blur(); };
  }
  const AI_NAMES = { gondor: 'Denethor', rohan: 'Théoden', mordor: 'Boca de Sauron', elfos: 'Galadriel', isengard: 'Saruman', enanos: 'Dáin' };
  function aiSeats(n, used, war=false) {
    const free = S.FACTIONS.map(f => f.id).filter(f => !used.includes(f) && R.playableFaction(f,war)).sort(() => Math.random() - 0.5);
    return free.slice(0, n).map(f => ({ name: AI_NAMES[f], faction: f, ai: true }));
  }
  function startLocal(allies=false,lindon=false,navigation=false,presagios=false,war=false) {
    const me = { name: A.name || 'Tú', faction: A.faction, owner: 'local' };
    const seats = [me].concat(aiSeats(A.rivals, [A.faction], war));
    A.mode = 'local'; A.me = 'local'; A.mems = {};
    begin(R.newGame(seats, { balanced: A.set.balanced, allies, lindon, navigation, presagios, war }));
  }
  /* La interfaz aparece al terminar o saltar la entrada. Continuar abre el tablero directamente. */
  async function begin(st, resume = false, session = null) {
    if (A.intro) return;
    // Copia independiente: al continuar, el motor modifica el estado recibido.
    previousSave = A.mode === 'local' ? (A.saved ? { ...A.saved, st: JSON.stringify(A.saved.st) } : ls.get('tm-save')) : null;
    R.restoreCities(st);
    A.discard=st.phase==='discard'&&session?.discard?{...session.discard}:null;
    A.omenId=st.presagios?.last;
    A.spent=st.presagios?.used.includes(st.players.findIndex(pl=>pl.owner===A.me));
    A.myOffer=false;
    if(st.war&&session?.mems)A.mems=structuredClone(session.mems);
    observe = Voces.create(R, st);
    $('#voz').hidden = true;
    A.st = st; A.build = null; A.seaPick=null; A.freeShip=false; A.moveFrom=null; A.pickSource=false; A.intro = true; A.holdUntil = 0; A.holding = false; A.dealing = false;
    $('#title').hidden = true; $('#hud').classList.remove('on'); closeModal();
    const cover = $('#preparing');
    cover.hidden = false;
    S.pause(true);
    try {
      let climate;
      if(st.presagios){
        await loadOmenArt();
        if(!$('#vision'))document.body.append($('#omenTemplate').content.cloneNode(true));
        A.weather=Mazo.card(st.presagios.climate).weather;
        climate=view=>A.climate=Presagios.create(view,st,A.weather,session);
        if(session){
          A.mems=structuredClone(session.mems||{});
          if(st.phase==='main'&&st.cur===mySeat()&&!st.trade){
            A.build=session.build||null;A.moveFrom=session.moveFrom??null;
            A.seaPick=session.seaPick??null;A.pickSource=!!session.pickSource;
          }
        }
      }
      await S.build(st, { intro: !resume, resume, climate, onDone: () => {
        A.intro = false;
        enterHud();
        if(st.presagios&&st.phase==='main'&&st.cur===mySeat()&&!st.trade){
          if(session?.payment)payForBuild(session.payment.kind,session.payment.id);
          else if(session?.feast&&O.feast(st,mySeat()).length)feastPanel();
        }
      } });
      if (!A.st || A.st.gid !== st.gid) return;
      S.pause(false);
    } catch (err) {
      console.error(err);
      toTitle();
      toast('No se pudo preparar el tablero. Vuelve a intentarlo.');
      return;
    } finally { cover.hidden = true; }
    if (A.mode === 'local') Save.put(st);
  }
  /* al terminar la entrada, la interfaz llega por partes (marcadores, barra de estado, cartas y acciones, uno tras otro) y la IA espera a que acabe */
  function enterHud() {
    updateAudio();
    const h = $('#hud'); cancelDelay(A.enterT);
    h.classList.add('on', 'enter'); render(false);
    A.enterT = gameDelay(() => { h.classList.remove('enter'); if (A.st && !A.intro) scheduleAI(); }, 1500);
  }
  function toTitle() {
    A.paused=false;
    A.revealing=false;
    A.stopCard?.();A.stopCard=null;
    $('#vision')?.remove();
    $('#bCities').hidden=$('#backWar').hidden=$('#bWar').hidden=true;
    $('#bOmen').hidden=true;
    $('#bOmen img').removeAttribute('src');
    S.releaseClimate();
    A.face=A.prepared=A.weather=A.climate=null;
    clearTimeout(toastT);$('#toast').classList.remove('on');
    previousSave = null;
    delays.forEach(cancelDelay);
    pausedAnimations.forEach(a => a.cancel());
    pausedAnimations = [];
    $('#fx').replaceChildren();
    $('#banner').classList.remove('on');
    $('#eye').classList.remove('on');
    closeModal();
    if (A.mode === 'host' || A.mode === 'guest') Net.leave();
    A.st = null; A.mode = null; A.aim = -1; S.showSpots(null, []); S.aimEye(null);
    $('#hud').classList.remove('on', 'enter'); $('#logp').classList.remove('on'); $('#title').hidden = false;
    A.intro = false; A.holding = false;
    S.pause(true);
    updateAudio();
    refreshResume();
  }
  async function refreshResume() {
    const b = $('#bResume');
    b.hidden = true; A.saved = null;
    const r = await Save.get();
    if (A.st) return; // ya se está jugando
    A.saved = r;
    b.hidden = !r;
    if (r) {
      const d = new Date(r.at), hoy = new Date().toDateString() === d.toDateString();
      const cuando = r.at ? (hoy ? 'hoy ' : d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) + ' ') + d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }) : 'guardada';
      b.querySelector('small').textContent = (r.turn ? 'turno ' + r.turn + ' · ' : '') + (r.vp ? r.vp + ' PV · ' : '') + cuando;
    }
  }

  function showPause() {
    if (!A.st || A.intro) return;
    const host = A.mode === 'host', local = A.mode === 'local';
    if (local) pauseGame();
    A.modalKind = 'pause';
    modal(`<h2>${local ? 'Partida en pausa' : 'Menú'}</h2>
      <div class="cz-list" style="margin-top:12px">
      ${A.st.war?'<button class="btn alt" data-a="cities">Mejoras de ciudad</button><button class="btn alt" data-a="warHelp">La Guerra del Anillo · Guía</button>':''}
      <button class="btn alt" data-a="cam">Centrar la cámara</button>
      <button class="btn alt" data-a="rules">Reglas</button>
      <button class="btn alt" data-a="settings">Ajustes</button>
      ${host ? '<button class="btn alt" data-a="ai">Pasar a IA a los jugadores desconectados</button>' : ''}
      ${A.mode !== 'local' && Net.code ? `<p class="mut">Sala: <b class="cz" style="color:var(--gold)">${esc(Net.code)}</b></p>` : ''}
      <button class="btn alt" data-a="quit">Salir al menú principal</button>
      </div><div class="row end"><button class="btn" data-a="close">Seguir jugando</button></div>`, a => {
      if(a==='warHelp')return warGuide();
      if(a==='cities')return cityPanel();
      if (a === 'cam') { S.recenter(); closeModal(); }
      else if (a === 'rules') { A.modalKind = 'rules'; showRules(); }
      else if (a === 'settings') { A.modalKind = 'settings'; showSettings(); }
      else if (a === 'ai') { Net.aiTakeover(); closeModal(); }
      else if (a === 'quit') {
        if (local && A.st.phase !== 'over') confirmExit();
        else toTitle();
      }
      else closeModal();
    });
  }

  function confirmExit() {
    A.modalKind = 'exit';
    const note = previousSave ? 'Si sales sin guardar, recuperarás la partida tal como estaba antes de entrar.' : 'Si sales sin guardar, perderás esta partida.';
    modal(`<h2>¿Guardar la partida?</h2>
      <p class="mut">${note}</p>
      <div class="cz-list">
        <button class="btn" data-a="save">Guardar y salir</button>
        <button class="btn alt" data-a="discard">Salir sin guardar</button>
        <button class="btn alt" data-a="cancel">Cancelar</button>
      </div>`, a => {
      if (a === 'cancel') return showPause();
      if (a === 'save') {
        if (!Save.put(A.st)) return toast('No se pudo guardar la partida en este dispositivo.');
        Save.flush();
      } else if (a === 'discard') {
        if (previousSave) {
          if (!Save.write(previousSave)) return toast('No se pudo recuperar el guardado anterior.');
          Save.flush();
        } else {
          Save.del();
          if (ls.get('tm-save')) return toast('No se pudo eliminar el autoguardado.');
        }
      } else return;
      toTitle();
      if (a === 'save') toast('Partida guardada en este dispositivo');
    });
  }

  function viewCard(k) {
    modal(`<div style="display:grid;place-items:center"><img src="${cardArt(k)}" alt="" style="width:min(320px,100%,45svh);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.6)"></div>
      <div class="row end"><button class="btn" data-a="close">Cerrar</button></div>`, () => closeModal());
  }
  function loadSettings() { const s = ls.get('tm-settings'); if (s) for (const k of Object.keys(A.set)) if (typeof s[k] === 'boolean') A.set[k] = s[k]; if (A.set.sound === undefined) A.set.sound = true; S.setQuality(A.set.low); if (window.Sfx) Sfx.set(A.set.sound); }
  function showSettings() {
    const opt = (k, on) => `<div class="opt"><span>${on}</span><button class="btn ${A.set[k] ? '' : 'alt'}" data-a="t-${k}">${A.set[k] ? 'Sí' : 'No'}</button></div>`;
    modal(`<h2>Ajustes</h2>
      ${opt('sound', 'Sonido general')}${opt('music', 'Música ambiente')}
      ${A.st?.presagios?opt('weatherSound','Ambiente del clima'):''}
      ${opt('fast', 'IA rápida')}${opt('low', 'Gráficos ligeros (sin sombras ni humo, para móviles lentos)')}
      ${opt('balanced', 'Tablero equilibrado (variante): nunca hay dos losetas iguales juntas')}
      ${A.owner ? '<h3 class="cz" style="font-size:15px;margin-top:16px;color:var(--gold)">Solo propietario</h3><p class="mut">Pruebas de diseño en este dispositivo. Los diseños definitivos se incluyen en el juego desde el chat.</p><button class="btn alt" data-a="custom">Personalizar cartas, losetas y figuras</button>' : ''}
      <div class="row end"><button class="btn" data-a="close">Hecho</button></div>`, a => {
      if (a.startsWith('t-')) { const k = a.slice(2); A.set[k] = !A.set[k]; ls.set('tm-settings', A.set); if (k === 'low') S.setQuality(A.set.low); if (k === 'sound' && window.Sfx) Sfx.set(A.set.sound); updateAudio(); showSettings(); }
      else if (a === 'custom' && A.owner) showCustom();
      else closeModal();
    });
  }

  function showRules() {
    modal(`<h2>Reglas</h2><div class="rules">
      <h3>Objetivo</h3><p>Ser el primero en alcanzar la meta durante tu turno. Son 14 puntos en las nuevas partidas de Lindon y 10 en las demás.</p>
      <h3>Los Puertos Grises</h3><p>En las costas de Lindon, dos barcos revelan una isla. En el paso de Umbar, sigue la red marítima en cualquier dirección. Al tocar una loseta oculta con un barco o camino, todos la ven. Quien descubre tierra cobra una materia del banco si está disponible. El mar no da recursos. Puedes mover una vez por turno un barco de un turno anterior con un extremo libre. Límite de 15 barcos. Los caminos gratuitos también permiten colocar barcos. Con un 7 o caballero puedes elegir al corsario en lugar del Nazgûl. Bloquea nuevas construcciones navales y traslados en un sector y roba una carta a un rival con barco allí. El bloqueo dura hasta el siguiente desplazamiento del corsario. El primer poblado de cada reino en cada isla vale un punto extra. Al producir una mina de mithril, tras el reparto normal, cada reino vecino elige por orden de turno una materia disponible por poblado y dos por ciudad. El Nazgûl bloquea la mina.</p>
      <button class="btn alt" data-a="seaGuide">Cómo navegar</button>
      <h3>Expansión opcional · Aliados</h3><p>Actívala al crear una partida contra la máquina. Cada reino tiene tres personajes con los mismos tipos de poder.</p>
      <button class="btn alt" data-a="guide">Cómo jugar con Aliados</button>
      <h3>Recursos</h3><ul><li>Bosques de Lothlórien → Madera</li><li>Colinas de Hierro → Arcilla</li><li>Pastos de la Comarca → Lana</li><li>Campos del Pelennor → Trigo</li><li>Minas de Erebor → Mineral</li><li>Mithril de Lindon → Materia a elegir</li><li>Minas Morgul → no produce; de allí sale el Nazgûl.</li></ul>
      <h3>Preparación</h3><p>En orden y luego en orden inverso, cada jugador coloca un poblado y un camino. El segundo poblado da un recurso de cada región vecina.</p>
      <h3>Tu turno</h3><ul><li>Tira los dados: cada región con ese número produce para los poblados (1) y ciudades (2) que la tocan.</li><li>Construye: camino (madera + arcilla), poblado (madera + arcilla + lana + trigo), ciudad (2 trigo + 3 mineral), carta de desarrollo (lana + trigo + mineral).</li><li>Comercia con el banco a 4:1, en puertos 3:1 o 2:1, o con otros jugadores.</li></ul>
      <h3>Regla de distancia</h3><p>Ningún poblado puede estar junto a otro: siempre una intersección libre entre medias. Los poblados nuevos deben tocar un camino tuyo.</p>
      <h3>El 7 y el Nazgûl</h3><p>Con un 7 nadie produce; quien supere el límite descarta la mitad (7 cartas de límite más 2 por muralla). Mueves al Nazgûl a otra región (deja de producir) y robas una carta a un jugador que tenga allí construcciones.</p>
      <h3>Cartas de desarrollo</h3><ul><li>Caballero · Montaraz del Norte (14): mueve al Nazgûl y roba.</li><li>Construcción de carreteras · Caminos de la Tierra Media (2): 2 caminos gratis.</li><li>Año de abundancia · Banquete en Rivendel (2): 2 materias primas del banco.</li><li>Monopolio · Tesoro de Erebor (2): todos te dan una materia prima.</li><li>Punto de victoria · Minas Tirith (5): 1 punto oculto.</li></ul><p>Solo una por turno y no la que acabas de comprar.</p>
      <h3>Bonificaciones</h3><p>La Gran Ruta Comercial (camino continuo de 5 o más, el más largo) y el Gran Ejército de Caballería (3 o más caballeros jugados, el mayor) valen 2 puntos cada una. Cambian de manos si alguien te supera.</p>
      <h3>Límites</h3><p>15 caminos, 5 poblados y 4 ciudades por jugador.</p></div>
      <div class="row end"><button class="btn" data-a="close">Entendido</button></div>`, a => {
        if(a==='seaGuide')return seaGuide();
        if(a==='guide')return allyGuide(A.st?.players[mySeat()]?.faction || A.faction);
        closeModal();
      });
  }

  /* ---------- pantalla de personalización ---------- */
  function showCustom(tab) {
    if (!A.owner) return;
    tab = tab || 'cards';
    const tabs = `<div class="tabs"><button data-a="t-cards" class="${tab === 'cards' ? 'on' : ''}">Cartas</button><button data-a="t-figs" class="${tab === 'figs' ? 'on' : ''}">Figuras 3D</button><button data-a="t-tiles" class="${tab === 'tiles' ? 'on' : ''}">Losetas</button></div>`;
    let body = '';
    if (tab === 'cards') {
      body = `<p class="mut">Sube una imagen para cada carta, incluido el reverso (se recorta a 13:20). Se guarda en este dispositivo.</p><div class="cz-list">${RES.concat(DEVS, ['back', 'back-dev', 'longest', 'army', 'costs']).map(k => {
        const d = Cards.CARD_DEFS[k];
        return `<div class="ci"><img src="${cardArt(k)}" alt=""><div class="tx"><b>${d.title}</b><span>${d.sub}</span></div><div class="bt">
          <label class="btn" style="text-align:center">Subir<input type="file" accept="image/*" data-up="card:${k}" hidden></label>
          ${custom.cards[k] ? `<button class="btn alt" data-a="rm-card:${k}">Original</button>` : ''}</div></div>`;
      }).join('')}</div>`;
    } else if (tab === 'figs') {
      body = `<p class="mut">Sube modelos 3D en formato .glb (exporta desde Blender: Archivo → Exportar → glTF 2.0 binario). Se escalan solos al tamaño de la pieza. También puedes cambiar colores y nombres.</p><div class="cz-list">
        ${S.FACTIONS.map(f => `<div class="ci" style="display:block"><div class="row" style="justify-content:space-between"><b class="cz">${esc(f.name)}</b>
          <input type="color" value="${S.colorOf(f.id)}" data-col="${f.id}" style="width:54px;padding:2px"></div>
          <div class="row" style="margin-top:8px"><input data-nm="${f.id}:name" value="${esc(f.name)}" placeholder="Reino" style="flex:1"><input data-nm="${f.id}:city" value="${esc(f.city)}" placeholder="Ciudad" style="flex:1"></div>
          <div class="mrow">${[['s', 'Poblado'], ['c', 'Ciudad'], ['r', 'Camino']].map(([k, l]) => `<label class="${custom.models[f.id + ':' + k] ? 'has' : ''}">${l}<br><small>${custom.models[f.id + ':' + k] ? 'propio · quitar' : 'subir .glb'}</small>
            ${custom.models[f.id + ':' + k] ? `<button data-a="rm-model:${f.id}:${k}" hidden></button>` : `<input type="file" accept=".glb,.gltf,model/gltf-binary" data-up="model:${f.id}:${k}">`}</label>`).join('')}</div></div>`).join('')}
        <div class="ci" style="display:block"><b class="cz">El Nazgûl (ladrón)</b><div class="mrow"><label class="${custom.models.robber ? 'has' : ''}">Figura<br><small>${custom.models.robber ? 'propia · quitar' : 'subir .glb'}</small>
          ${custom.models.robber ? '<button data-a="rm-model:robber" hidden></button>' : '<input type="file" accept=".glb,.gltf,model/gltf-binary" data-up="model:robber">'}</label></div></div></div>`;
    } else {
      body = `<p class="mut">Una imagen por tipo de región, centrada en un hexágono con vértices a izquierda y derecha. Sustituye a la ilustración actual.</p><div class="cz-list">${Object.keys(S.TERRAIN).filter(type => type !== 'mithril').map(t => `<div class="ci"><span style="width:60px;height:60px;border-radius:8px;flex:none;background:${S.TERRAIN[t].top}"></span>
        <div class="tx"><b>${S.TERRAIN[t].name}</b><span>${custom.tiles[t] ? 'Imagen propia' : 'Ilustración del juego'}</span></div><div class="bt">
        <label class="btn" style="text-align:center">Subir<input type="file" accept="image/*" data-up="tile:${t}" hidden></label>${custom.tiles[t] ? `<button class="btn alt" data-a="rm-tile:${t}">Original</button>` : ''}</div></div>`).join('')}</div>`;
    }
    modal(`<h2>Personalizar</h2>${tabs}${body}<div class="row end"><button class="btn" data-a="close">Hecho</button></div>`, async (a, el, e) => {
      if (a.startsWith('t-')) return showCustom(a.slice(2));
      if (a === 'close') return closeModal();
      if (a.startsWith('rm-')) {
        const key = a.slice(3); await store.del(key);
        if (key.startsWith('card:')) delete custom.cards[key.slice(5)];
        if (key.startsWith('tile:')) delete custom.tiles[key.slice(5)];
        if (key.startsWith('model:')) delete custom.models[key.slice(6)];
        pushCustom(); if (A.st) render(false); showCustom(tab);
      }
    });
    $('#sheet').querySelectorAll('label.has').forEach(l => l.addEventListener('click', e => { e.preventDefault(); const b = l.querySelector('[data-a]'); if (b) b.click(); }));
    $('#sheet').querySelectorAll('input[type=file]').forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files[0], key = inp.dataset.up; if (!f) return;
      try {
        if (key.startsWith('card:')) { const url = await readImage(f, 360, 554); await store.set(key, url); custom.cards[key.slice(5)] = url; }
        else if (key.startsWith('tile:')) { const url = await readImage(f, 512, 512); await store.set(key, url); custom.tiles[key.slice(5)] = await texFrom(url); }
        else { const buf = await f.arrayBuffer(); const m = await parseGLB(buf); await store.set(key, buf); custom.models[key.slice(6)] = m; }
        pushCustom(); if (A.st) render(false); toast('Guardado'); showCustom(tab);
      } catch (err) { toast('No se pudo leer el archivo. Usa imagen JPG/PNG o modelo .glb.'); }
    }));
    $('#sheet').querySelectorAll('[data-col]').forEach(inp => inp.addEventListener('change', async () => {
      custom.colors[inp.dataset.col] = inp.value; await store.set('colors', custom.colors); pushCustom(); if (A.st) render(false);
    }));
    $('#sheet').querySelectorAll('[data-nm]').forEach(inp => inp.addEventListener('change', async () => {
      const [id, f] = inp.dataset.nm.split(':'); custom.names[id] = custom.names[id] || {}; custom.names[id][f] = inp.value.trim().slice(0, 24);
      await store.set('names', custom.names); applyNames(); if (A.st) render(false);
    }));
  }

  /* ---------- juego online (capacidad room) ---------- */
  const Net = {
    room: null, nr: null, code: null, peers: [], chunks: {}, timer: null, hostPeer: null,
    async ready() {
      if (this.room !== null) return this.room;
      try { this.room = window.claude && window.claude.use ? await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(() => r(null), 15000))]) : null; } catch (e) { this.room = null; }
      return this.room;
    },
    async open(code, host) {
      const room = await this.ready();
      if (!room) throw new Error('no-room');
      this.nr = await room.join('tm-' + code); this.code = code;
      A.mode = host ? 'host' : 'guest';
      const nr = this.nr;
      nr.onPeers(ch => {
        this.peers = ch.peers;
        const mine = ch.peers.find(p => p.sameTab); if (mine) A.me = mine.peer;
        if (A.mode === 'host' && A.st) {
          ch.joined.forEach(j => {
            const n = j.presence && j.presence.n;
            const seat = A.st.players.findIndex(p => p.owner && !this.peers.some(q => q.peer === p.owner) && p.name === n);
            if (seat >= 0) { A.st.players[seat].owner = j.peer; A.st.players[seat].ai = false; }
          });
          if (ch.joined.length) this.broadcast();
        }
        if (A.modalKind === 'lobby') drawLobby();
      });
      nr.on('st', m => {
        if (A.mode !== 'guest') return;
        const d = m.data || {}; if (!d.id) return;
        const c = this.chunks[d.id] || (this.chunks[d.id] = []); c[d.i] = d.c;
        if (c.filter(x => x !== undefined).length === d.n) {
          delete this.chunks[d.id];
          let st; try { st = JSON.parse(c.join('')); } catch (e) { return; }
          this.hostPeer = m.peer; receive(st);
        }
      });
      nr.on('act', m => {
        if (A.mode !== 'host' || !A.st) return;
        const seat = A.st.players.findIndex(p => p.owner === m.peer);
        if (seat < 0 || !m.data || !m.data.a) return;
        const err = R.apply(A.st, seat, m.data.a);
        if (err) nr.emit('err', { to: m.peer, e: err }).catch(() => { });
        else changed(m.data.a.t === 'respond' && !m.data.a.accept ? seat : undefined);
      });
      nr.on('req', () => { if (A.mode === 'host') this.broadcast(); });
      nr.on('err', m => { if (m.data && m.data.to === A.me) toast(m.data.e); });
      nr.on('bye', m => { if (A.mode === 'guest' && m.peer === this.hostPeer) { toast('El anfitrión cerró la sala'); } });
      await nr.presence({ n: A.name || 'Viajero', f: A.faction, h: host ? 1 : 0 });
      clearInterval(this.timer);
      this.timer = setInterval(() => { if (A.mode === 'host' && A.st) this.broadcast(); if (A.mode === 'guest' && !A.st) this.send('req', {}); }, 4000);
      if (!host) setTimeout(() => this.send('req', {}), 800);
    },
    send(topic, data) { if (this.nr) this.nr.emit(topic, data).catch(e => { if (e && e.code === 'not_permitted') toast('Necesitas permiso de Colaborador o Editor en este juego para jugar online.'); }); },
    broadcast() {
      if (!this.nr || A.mode !== 'host' || !A.st) return;
      const s = JSON.stringify(A.st), id = Math.random().toString(36).slice(2, 8), size = 1400, n = Math.ceil(s.length / size);
      for (let i = 0; i < n; i++) this.send('st', { id, i, n, c: s.slice(i * size, (i + 1) * size) });
    },
    aiTakeover() {
      if (!A.st) return;
      A.st.players.forEach(p => { if (p.owner && p.owner !== A.me && !this.peers.some(q => q.peer === p.owner)) p.ai = true; });
      changed();
    },
    leave() {
      clearInterval(this.timer);
      if (this.nr) { if (A.mode === 'host') this.send('bye', {}); const nr = this.nr; setTimeout(() => nr.leave().catch(() => { }), 300); }
      this.nr = null; this.code = null; this.peers = []; this.chunks = {};
    }
  };
  function receive(st) {
    const first = !A.st || A.st.gid !== st.gid;
    if (!first && st.seq < A.st.seq) return;
    if (first) { closeModal(); begin(st, st.seq > 0); }
    else { A.st = st; if (!A.intro) { render(true); narrate(); } }
  }

  async function showOnline() {
    modal(`<h2>Jugar online</h2><p class="mut">Conectando con la sala…</p>`, () => { });
    const room = await Net.ready();
    if (!room) {
      modal(`<h2>Jugar online</h2><p class="mut">El modo online necesita abrir el juego desde su página en claude.ai con sesión iniciada. Tus amigos deben tener acceso al juego como Colaborador o Editor (botón Compartir).</p>
        <div class="row end"><button class="btn" data-a="close">Entendido</button></div>`, () => closeModal());
      return;
    }
    const draw = () => `<h2>Jugar online</h2><p class="mut">Crea una sala y pasa el código a tus amigos, o únete con el suyo. Para invitarles, comparte este juego con ellos como Colaborador o Editor.</p>
      <div class="row" style="margin-bottom:10px"><claude-share></claude-share></div>
      <div class="nmf"><input id="iname" value="${esc(A.name)}" placeholder="Tu nombre" maxlength="16" aria-label="Tu nombre"></div>
      ${factionGrid()}
      <div class="row" style="margin-top:14px"><button class="btn" data-a="create">Crear sala</button>
      <input id="icode" placeholder="Código" maxlength="4" style="width:110px;text-transform:uppercase"><button class="btn alt" data-a="join">Unirme</button></div>
      <div class="row end"><button class="btn alt" data-a="close">Volver</button></div>`;
    const h = async a => {
      A.name = ($('#iname') || {}).value || A.name;
      if (a.startsWith('f-')) {
        A.faction = a.slice(2);
        document.querySelectorAll('#sheet .kingdoms button').forEach(b => b.setAttribute('aria-pressed', b.dataset.a === a));
        return;
      }
      if (a === 'close') return closeModal();
      ls.set('tm-prefs', { name: A.name, faction: A.faction });
      try {
        if (a === 'create') {
          const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz'[Math.floor(Math.random() * 23)]).join('');
          await Net.open(code, true); A.rivals = 3; drawLobby();
        } else if (a === 'join') {
          const code = (($('#icode') || {}).value || '').trim().toLowerCase();
          if (!/^[a-z]{4}$/.test(code)) return toast('El código tiene 4 letras');
          await Net.open(code, false);
          A.modalKind = 'wait';
          modal(`<h2>Sala ${esc(code.toUpperCase())}</h2><p class="mut">Conectado. Esperando a que el anfitrión empiece la partida…</p><div class="row end"><button class="btn alt" data-a="close">Salir</button></div>`, () => { Net.leave(); A.mode = null; closeModal(); });
        }
      } catch (e) { toast('No se pudo conectar a la sala'); }
    };
    modal(draw(), h);
    applyPlates();
  }
  function drawLobby() {
    A.modalKind = 'lobby';
    const humans = Net.peers.filter(p => p.kind === 'viewer' && p.presence && p.presence.n);
    const total = Math.max(3, Math.min(4, humans.length + 0));
    modal(`<h2>Sala <span class="code">${esc(Net.code.toUpperCase())}</span></h2><p class="mut">Pasa este código a tus amigos. Los huecos libres los ocupa la IA.</p>
      ${humans.map(p => `<div class="peer"><img src="${crest(fac(p.presence.f).id)}" alt=""><span>${esc(p.presence.n)}${p.sameTab ? ' (tú)' : ''}</span><span style="color:${S.colorOf(p.presence.f)}">${esc(fac(p.presence.f).name)}</span></div>`).join('') || '<p class="mut">Conectando…</p>'}
      <div class="sqrow">Jugadores en total <button class="sq ${A.rivals === 2 ? 'on' : ''}" data-a="n3">3</button><button class="sq ${A.rivals === 3 ? 'on' : ''}" data-a="n4">4</button></div>
      <div class="row" style="margin-top:8px"><claude-share></claude-share></div>
      <div class="row end"><button class="btn alt" data-a="close">Cerrar sala</button><button class="btn" data-a="start" ${humans.length ? '' : 'disabled'}>Empezar partida</button></div>`, a => {
      if (a === 'n3' || a === 'n4') { A.rivals = a === 'n3' ? 2 : 3; drawLobby(); return; }
      if (a === 'close') { Net.leave(); A.mode = null; closeModal(); return; }
      if (a === 'start') startOnline(humans);
    });
  }
  function startOnline(humans) {
    const n = Math.max(A.rivals + 1, Math.min(4, humans.length));
    const used = [], seats = [];
    const me = humans.find(p => p.sameTab);
    const order = me ? [me].concat(humans.filter(p => p !== me)) : humans;
    order.slice(0, 4).forEach(p => {
      let f = p.presence.f; if (!S.FACTIONS.some(x => x.id === f) || used.includes(f)) f = S.FACTIONS.map(x => x.id).find(x => !used.includes(x));
      used.push(f); seats.push({ name: String(p.presence.n).slice(0, 16), faction: f, owner: p.peer });
    });
    const st = R.newGame(seats.concat(aiSeats(Math.max(0, n - seats.length), used)), { balanced: A.set.balanced });
    st.gid = Math.random().toString(36).slice(2, 10);
    A.mems = {}; closeModal(); begin(st); Net.broadcast();
  }

  /* ---------- eventos ---------- */
  /* botones: se hunden al pulsar (clase .down), suenan y vibran un poco; rebotan al soltar */
  function pressFx() {
    const sel = 'button, label.btn, .press';
    const up = () => document.querySelectorAll('.down').forEach(b => { b.classList.remove('down'); });
    document.addEventListener('pointerdown', e => {
      if (window.Sfx) Sfx.unlock();
      const b = e.target.closest(sel); if (!b || b.disabled) return;
      b.classList.add('down'); SFX('press');
      if (navigator.vibrate) try { navigator.vibrate(6); } catch (er) { }
    }, { passive: true });
    ['pointerup', 'pointercancel', 'dragstart'].forEach(t => document.addEventListener(t, up, { passive: true }));
    document.addEventListener('pointerleave', up, { passive: true });
  }
  function bind() {
    pressFx();
    $('#backWar').onclick=()=>{S.recenter();$('#backWar').hidden=true};
    $('#bLocal').onclick = () => showLocalSetup();
    $('#bOnline').onclick = showOnline;
    $('#bSettings').onclick = showSettings;
    $('#bRules').onclick = showRules;
    $('#bResume').onclick = () => { const s = A.saved; if (!s) return; A.mode = 'local'; A.me = 'local'; A.mems = {}; begin(s.st, true,s.session); };
    $('#bMenu').onclick = showPause;
    $('#bOmen').onclick=inspectOmen;
    $('#bLog').onclick = () => $('#logp').classList.toggle('on');
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !['mithril', 'discard', 'steal', 'offer', 'over', 'lobby', 'wait'].includes(A.modalKind)) closeModal(); });
    $('#actions').onclick = e => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      const k = b.dataset.act;
      if(A.st.presagios&&k!=='ship'){
        A.seaPick=A.moveFrom=null;A.pickSource=false;
        if(A.build&&(k==='trade'||k==='dev')){A.build=null;render(false);}
      }
      if (k === 'roll') dispatch({ t: 'roll' });
      else if (k === 'ship') {
        A.seaPick=null; A.moveFrom=null; A.pickSource=false;
        if(A.build!=='ship'&&A.st.navigation){
          const st=A.st,p=mySeat();
          const fleet=fleetActions(st,p);
          if(!fleet.enabled)return render(false);
          const hasShip=R.graph(st).E.some(e=>e.sea&&st.r[e.id]===p);
          const buildHint=!fleet.route?'Necesitas un poblado costero o una ruta con salida libre.':
            st.presagios?O.label(st,p,'ship')+(!fleet.build?' · Faltan materias':''):
            !fleet.build?'Necesitas 1 madera y 1 lana.':'1 madera + 1 lana · Toca una silueta dorada';
          const moveHint=fleet.move?'Gratis · Elige un barco con aro azul y luego un destino dorado.':
            !hasShip?'Primero construye un barco.':st.moved===st.turn?'Ya has movido un barco este turno.':
            'Solo barcos de turnos anteriores con un extremo abierto y destino libre fuera del bloqueo.';
          A.modalKind='fleet';
          return modal(`<h2>Tu flota</h2><p>${st.pirate>=0?'Corsario en el '+R.waters[st.pirate].toLowerCase()+'. Las rutas rojas están bloqueadas.':'Los barcos de los puertos comerciales no se pueden mover.'}</p>
            <div class="allyList"><button data-a="new" ${fleet.build?'':'disabled'}><b>Construir barco</b><span>${buildHint}</span></button>
            <button data-a="move" ${fleet.move?'':'disabled'}><b>Mover barco</b><span>${moveHint}</span></button></div>
            <div class="row end"><button class="btn alt" data-a="back">Volver</button></div>`,a=>{
            closeModal();
            if(a==='back')return;
            A.build='ship';A.pickSource=a==='move';render(false);
          });
        }
        A.build = A.build === 'ship' ? null : 'ship';
        render(false);
      }
      else if (k === 'road' || k === 'settlement' || k === 'city') { A.build = A.build === k ? null : k; render(false); }
      else if (k === 'dev') dispatch({ t: 'buyDev' });
      else if (k === 'trade') showTrade();
      else if (k === 'end') { A.build = null; dispatch({ t: 'end' }); }
    };
    $('#hand').onclick = e => { const b = e.target.closest('[data-dev]'); if (b) return showDev(b.dataset.dev); const v = e.target.closest('[data-view]'); if (v) viewCard(v.dataset.view); };
    $('#chips').onclick = e => {
      const badge = e.target.closest('[data-award]');
      if (badge && !A.paused && !A.intro) viewCard(badge.dataset.award);
    };
    $('#bCost').onclick = inspectPrices;
    $('#status').onclick = e => {
      const b = e.target.closest('[data-x]'); if (!b) return;
      if(b.dataset.x==='allies'&&!A.paused&&A.mode==='local')return allyPanel(A.st,mySeat());
      if (b.dataset.x === 'roll') dispatch({ t: 'roll' });
      if(b.dataset.x==='raid')return raidPanel();
      if(b.dataset.x==='free'){A.freeShip=!A.freeShip;return render(false);}
      if(b.dataset.x==='seaNext'){
        const ids=fleetTargets(A.st,mySeat());
        if(ids.length)A.seaPick=ids[(ids.indexOf(A.seaPick)+1)%ids.length];
        renderStatusOnly();spots();return;
      }
      if(b.dataset.x==='seaBack'){
        if(A.seaPick!=null)A.seaPick=null;
        else {A.moveFrom=null;A.pickSource=true;}
        renderStatusOnly();spots();return;
      }
      if (b.dataset.x === 'launch' && !A.paused && A.build==='ship' && A.seaPick != null) {
        const id=A.seaPick;
        A.build=null; A.seaPick=null;
        if(A.moveFrom!=null){const from=A.moveFrom;A.moveFrom=null;return dispatch({t:'moveShip',from,id});}
        return payForBuild('ship',id);
      }
      if (b.dataset.x === 'cancel') { A.moveFrom=A.seaPick=null; A.pickSource=false; A.build = null; render(false); }
      if (b.dataset.x === 'skip') dispatch({ t: 'skip' });
      if (b.dataset.x === 'robber-ok' && A.aim >= 0) { const h = A.aim; A.aim = -1; dispatch({ t: 'robber', hex: h }); }
      if (b.dataset.x === 'canceltr') { A.myOffer = false; dispatch({ t: 'cancelTrade' }); }
    };
  }

  /* ---------- arranque ---------- */
  function progress(p) {
    p = Math.max(0, Math.min(100, p));
    $('.riel').setAttribute('aria-valuenow', Math.round(p));
    $('#lbar').style.width = $('#lglow').style.left = p + '%';
  }
  const UI_ART = ['inicio/maquina', 'inicio/online', 'inicio/ajustes', 'inicio/reglas', 'inicio/oro', 'inicio/oscuro', 'inicio/corto', 'comercio/marco', 'comercio/emblema', 'comercio/titulo', 'juego/menu', 'juego/costes', 'juego/cronica']
    .concat(Object.values(TILE).map(t => 'juego/' + t), ['juego/estado','juego/turno','juego/jugador','juego/dock','juego/oro'], ['gondor', 'rohan', 'mordor', 'elfos', 'isengard', 'enanos'].map(f => 'crest-' + f));
  async function boot() {
    const terrainJobs = Object.keys(S.TERRAIN).filter(type => type !== 'mithril').flatMap(type =>
      Terrenos.hasLevels(type) ? [[type,'far'],[type,'near']] : [[type]]);
    let done = 0; const total = UI_ART.length + 17 + terrainJobs.length;
    const tick = () => progress(8 + 80 * (++done / total));
    progress(6);
    const prefs = ls.get('tm-prefs'); if (prefs) { A.name = prefs.name || ''; A.faction = prefs.faction || 'gondor'; }
    try { await Promise.race([document.fonts.ready, new Promise(r => setTimeout(r, 2500))]); } catch (e) { }
    const uiArt = Promise.all(UI_ART.map(k => 'assets/ui/' + k + '.webp').map(src => new Promise(ok => { const im = new Image(); im.onload = im.onerror = () => { tick(); ok(); }; im.src = src; })));
    await Promise.all(RES.concat(DEVS, ['back', 'back-dev', 'longest', 'army', 'costs']).map(k => new Promise(ok => {
      const img = new Image(); img.onload = () => { A.art[k] = img.src; tick(); ok(); }; img.onerror = () => { A.art[k] = Cards.draw(k); tick(); ok(); }; img.src = 'assets/cards/' + k + '.webp';
    })));
    await uiArt;
    await S.init($('#stage'), onPick);
    // Una maqueta por fotograma, antes de la animación de entrada.
    for (const [t,level] of terrainJobs) {
      await new Promise(resolve => requestAnimationFrame(resolve));
      Terrenos.prepare(t,level);
      tick();
    }
    Save.init();
    document.addEventListener('visibilitychange', () => { updateAudio(); if (document.visibilityState === 'hidden') {
      if(A.mode==='local'&&A.st?.presagios&&!A.intro&&A.st.phase!=='over')Save.put(A.st);
      Save.flush();
    } });
    await loadCustom().catch(() => { });
    pushCustom();
    progress(100);
    bind();
    loadSettings();
    (async () => { try { const u = window.claude && window.claude.use ? await window.claude.use('user') : null; A.owner = !!(u && await u.isOwner()); } catch (e) { A.owner = false; } })();
    toTitle();
    await finishLoading(500);
    if(query.get('lindon')==='jugar'){
      await showLocalSetup();
      const toggle=$('#modal [data-a="lindon"]');
      if(toggle?.getAttribute('aria-pressed')==='false')toggle.click();
    }
  }

  // La torre se usa como máscara CSS. Esperamos también su decodificación
  // sin bloquear el menú si falla una imagen o la conexión es lenta.
  async function finishLoading(delay) {
    const loading = $('#loading');
    const tower = new Image();
    tower.src = 'assets/ui/inicio/barad-dur.webp';
    const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
    const ready = Promise.allSettled([tower, loading.querySelector('.marca img')].map(img => img.decode?.()));
    await Promise.race([ready, wait(1500)]);
    await wait(delay);
    loading.style.opacity = 0;
    setTimeout(() => loading.remove(), 700);
  }
  window.__tm = { get A() { return A; }, dispatch, render, begin, toTitle }; // depuración y pruebas automáticas
  prepareKingdoms();
  const lerr = m => { const p = $('#lmsg'); p.textContent = m; p.hidden = false; };
  const query = new URLSearchParams(location.search);
  if(query.get('umbar')==='1' && S){
    umbarDemo().catch(err=>{console.error(err);lerr('No se pudo preparar el paso de Umbar.');});
  } else if (query.get('lindon')==='1' && S) {
    lindonDemo().catch(err=>{console.error(err);lerr('No se pudo preparar la travesía.');});
  } else if (query.get('aliados')==='1' && S) {
    diceDemo(true).catch(err=>{console.error(err);lerr('No se pudo preparar el ensayo de Aliados.');});
  } else if (query.get('dados')==='1' && S) {
    diceDemo().catch(err=>{console.error(err);lerr('No se pudo iniciar el ensayo de dados.');});
  } else if (query.has('final') && S) {
    finalDemo(query.get('final')).catch(err=>{
      console.warn('Ensayo 3D no disponible',err);
      S.pause(true);
      $('#loading')?.remove();
      $('#modal').classList.add('ensayo');
      victoryDemo(query.get('final'));
    });
  } else if (query.has('victoria') && S) {
    $('#loading').remove();
    $('#modal').classList.add('ensayo');
    victoryDemo(query.get('victoria'));
  } else if (query.get('diseno') === '1') {
    progress(100);
    finishLoading(1000);
    $('#title').hidden = false;
    $('#bLocal').onclick = () => showLocalSetup(true);
    $('#bRules').onclick = showRules;
    for (const id of ['#bOnline', '#bSettings']) {
      $(id).onclick = () => toast('Vista de diseño del menú contra la máquina');
    }
  } else if (!window.THREE || !THREE.OrbitControls) lerr('No se pudo cargar el motor 3D. Revisa la conexión y recarga.');
  else boot().catch(e => { console.error(e); lerr('Error al iniciar: ' + e.message); });
}
