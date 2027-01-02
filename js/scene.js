/* Escena 3D: tablero de la Tierra Media, figuras por reino, dados con física, entrada animada del tablero y efectos */
(function (root) {
  const T = root.THREE, R = root.Rules;
  let G = R.G;
  const SFX = (n, a) => root.Sfx && root.Sfx.play(n, a);

  const FACTIONS = [
    { id: 'gondor', name: 'Gondor', city: 'Minas Tirith', town: 'Osgiliath', color: '#f2efe6' },
    { id: 'rohan', name: 'Rohan', city: 'Edoras', town: 'Aldburg', color: '#2f8f46' },
    { id: 'mordor', name: 'Mordor', city: 'Barad-dûr', town: 'Minas Morgul', color: '#c62828' },
    { id: 'elfos', name: 'Lothlórien', city: 'Caras Galadhon', town: 'Rivendel', color: '#2f7fe0' },
    { id: 'isengard', name: 'Isengard', city: 'Orthanc', town: 'Fuerte Uruk', color: '#2b2c31' },
    { id: 'enanos', name: 'Erebor', city: 'La Montaña Solitaria', town: 'Colinas de Hierro', color: '#e08a1e' }
  ];
  const TERRAIN = {
    mithril: { top:'#425570', side:'#132138', name:'Mina de mithril' },
    forest: { top: '#2e5a2b', side: '#3b2a1c', name: 'Bosques de Lothlórien' },
    hills: { top: '#b8693f', side: '#6b3a22', name: 'Colinas de Hierro' },
    pasture: { top: '#8cc152', side: '#4f6b2a', name: 'Pastos de la Comarca' },
    fields: { top: '#e0b94a', side: '#8a6a24', name: 'Campos del Pelennor' },
    mountains: { top: '#8a9099', side: '#4a4e55', name: 'Minas de Erebor' },
    desert: { top: '#2f3a36', side: '#1a201d', name: 'Minas Morgul' }
  };
  const RES_COLOR = { wood: '#2e6b33', brick: '#b8693f', sheep: '#9fd067', wheat: '#e6c24f', ore: '#9aa3ad' };

  let renderer, scene, camera, controls, clock, container, hemiL, rimL;
  let robberHex = -1, robberAnim = 0, robberFly = false, boardG, pieceG, spotG, fxG, robber, seaTime = { value: 0 }, sunL, shadowHex;
  const pieces = { v: {}, e: {} };
  const hexMeshes = [], hexCaps = [], hexGroups = [], tokens = [], portGroups = [];
  const anims = [], timers = [], smokers = [];
  const pulses = [];
  const levelTiles = [];
  const mistBanks = [];
  let ocean, sequence = null;
  let flock = null, fine = false, viewportHeight = 1, shortSide = 1;
  let reducedMotion;
  let morgul = null; // Minas Morgul: { i, g, f (destello 0-1), beams, u }
  let lastEv = 0, st0 = null, onPick = null, custom = { models: {}, tiles: {}, colors: {} };
  let spots = [], running = false, simTime = 0, busyT = 0, intro = null;
  const matCache = {};
  // Claves de custom.models y un único barco compartido por los nueve puertos.
  const DEFAULT_MODELS = {
    '*:s': 'casita', '*:r': 'puente',
    'gondor:c': 'minas-tirith', 'rohan:c': 'edoras', 'mordor:c': 'barad-dur',
    'elfos:c': 'caras-galadhon', 'isengard:c': 'orthanc', 'enanos:c': 'montana-solitaria',
    robber: 'nazgul', boat: 'barco'
  };
  const defModels = {};
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  const models = [];
  function loadGlb(loader, id, ok, fail) {
    // Una descarga atascada no debe bloquear el tablero ni cambiar figuras a mitad de la entrada.
    models.push(new Promise(resolve => {
      let pending = true;
      const finish = gl => {
        if (!pending) return;
        pending = false;
        clearTimeout(timeout);
        try { if (gl) ok(gl); else fail(); }
        finally { resolve(); }
      };
      const timeout = setTimeout(() => finish(null), 15000);
      loader.load('assets/models/' + id + '.glb', finish, undefined, () => finish(null));
    }));
  }
  function loadDefaultModels() {
    if (!T.GLTFLoader) return;
    const loader = new T.GLTFLoader(), files = {};
    Object.entries(DEFAULT_MODELS).forEach(([k, f]) => (files[f] = files[f] || []).push(k));
    Object.entries(files).forEach(([f, keys]) => loadGlb(loader, f, g => {
      keys.forEach(k => (defModels[k] = g.scene));
    }, () => console.warn('No se pudo cargar', f)));
  }

  function mat(c, o) {
    const k = c + JSON.stringify(o || {});
    if (!matCache[k]) matCache[k] = new T.MeshStandardMaterial(Object.assign({ color: c, roughness: 0.85, metalness: 0.05, flatShading: true }, o || {}));
    return matCache[k];
  }
  function mesh(geo, m, x, y, z) {
    const o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0);
    o.castShadow = true; o.receiveShadow = true; return o;
  }
  const factionOf = id => FACTIONS.find(f => f.id === id) || FACTIONS[0];
  const colorOf = id => custom.colors[id] || factionOf(id).color;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  /* temporizadores ligados al reloj de la escena (se paran con la pausa) */
  function after(sec, fn) { timers.push({ t: simTime + sec, fn }); }

  /* ---------- texturas comunes ---------- */
  const texLoader = new T.TextureLoader();
  const crestImg = {};
  let backTex = null, diceTex = null, smokeTex = null, sparkTex = null, envTex = null;
  function loadTextures() {
    backTex = texLoader.load('assets/cards/back.webp', t => { t.encoding = T.sRGBEncoding; });
    backTex.repeat.set(1, 360 / 554); backTex.offset.set(0, (1 - 360 / 554) / 2);
    /* reverso de las losetas (arte del usuario, normalizado al hexágono como las losetas) */

    diceTex = [];
    for (let i = 1; i <= 6; i++) { const t = texLoader.load('assets/dice/' + i + '.webp', () => { t.encoding = T.sRGBEncoding; t.needsUpdate = true; }, undefined, () => { diceTex[i] = null; }); t.anisotropy = 4; diceTex[i] = t; }
    FACTIONS.forEach(f => { const im = new Image(); im.onload = () => { crestImg[f.id] = im; redrawFlags(f.id); }; im.src = 'assets/ui/crest-' + f.id + '.webp'; });
    smokeTex = softTex(64, [[0, 'rgba(255,255,255,1)'], [0.45, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
    sparkTex = softTex(32, [[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,240,200,.9)'], [1, 'rgba(255,200,80,0)']]);
  }
  function softTex(n, stops) {
    const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, n, n);
    return new T.CanvasTexture(c);
  }

  /* ---------- inicio ---------- */
  const SUN_POWER = 1.02;
  async function init(el, pick, onCoast) {
    container = el; onPick = pick;
    reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    if (T.ColorManagement) T.ColorManagement.legacyMode = false;
    renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    const mobile = matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 700;
    prMax = mobile ? 1.5 : 1.75;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, prMax));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    el.appendChild(renderer.domElement);
    scene = new T.Scene();
    /* La niebla oscurece los objetos lejanos sobre el horizonte. */
    scene.background = new T.Color(HORIZON);
    scene.fog = new T.Fog(HORIZON, 27, 43);
    camera = new T.PerspectiveCamera(42, 1, 0.3, 70); // near/far ajustados: más precisión de profundidad
    camera.position.set(0, 26, 26);
    controls = new T.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08;
    controls.maxPolarAngle = 1.22; controls.minDistance = 4.5; controls.maxDistance = 22;
    controls.target.set(0, 0, 0.3);
    controls.enablePan = true; controls.screenSpacePanning = false;

    hemiL = new T.HemisphereLight('#e0edf8', '#91857c', 0.48); scene.add(hemiL);
    const sun = new T.DirectionalLight('#ffedce', SUN_POWER);
    sun.position.set(-10, 10, 7.5); sun.castShadow = true; sunL = sun;
    // Un único mapa para toda la isla. En móvil se reutiliza entre fotogramas.
    renderer.shadowMap.autoUpdate = !mobile;
    renderer.shadowMap.needsUpdate = true;
    const sm = Math.min(renderer.capabilities.maxTextureSize, mobile ? 1024 : 2048);
    sun.shadow.mapSize.set(sm, sm);
    Object.assign(sun.shadow.camera, { left: -5.6, right: 5.6, top: 5.6, bottom: -5.6, near: 4, far: 26 });
    sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; // sin normalBias las figuras pequeñas se llenan de manchas de sombra que parecen agujeros
    scene.add(sun);
    rimL = new T.DirectionalLight('#bdeaff', 0.37); rimL.position.set(2, 4, -8); scene.add(rimL);

    boardG = new T.Group(); pieceG = new T.Group(); spotG = new T.Group(); fxG = new T.Group();
    scene.add(boardG, pieceG, spotG, fxG);
    loadTextures();
    loadDefaultModels();
    ocean = await makeWater(onCoast);
    robber = makeRobber(); robber.visible = false; scene.add(robber);
    // La sombra se aplica en el material de la región, sin duplicar su relieve.
    shadowHex = { hex:-1, visible:false, opacity:0 };
    makeEyeBeam();
    loadNums();
    clock = new T.Clock();
    setupPick();
    window.addEventListener('resize', resize); resize();
  }
  /* en el menú principal no se dibuja nada (ahorra batería); el tablero aparece al empezar */
  // El menú de pausa conserva el último fotograma visible.
  let frozen = false;
  function freeze(on) {
    if (frozen === on) return;
    frozen = on;
    if (on) renderer.setAnimationLoop(null);
    else if (running) {
      const elapsed = clock.elapsedTime;
      const gap = clock.getDelta();
      clock.elapsedTime = elapsed;
      if (busyT) busyT += gap * 1000;
      renderer.setAnimationLoop(loop);
    }
  }
  function pause(on) {
    if (on) frozen = false;
    if (!renderer) return;
    container.classList.toggle('off', !!on);
    if (on) clearDice();
    if (on && running) { renderer.setAnimationLoop(null); running = false; }
    if (!on && !running) { clock.getDelta(); renderer.setAnimationLoop(loop); running = true; }
  }

  function skyTexture() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 256;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#1d2a44'); gr.addColorStop(0.55, '#53657f'); gr.addColorStop(0.85, '#c79a73'); gr.addColorStop(1, '#e7b98a');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }

  /* ---------- isla, costa y agua ----------
     El contorno de la isla sigue las 30 aristas de costa (zigzag de hexágonos), como el marco de mar del Catan.
     s = distancia con signo al contorno (negativa dentro). Con ella se modela el lecho (arena → fondo) y el color del agua. */
  const TILE_R = 0.978, HORIZON = '#060910';
  let nextShadow = 0;
  function islandOutline(first, end) {
    const ce = G.E.filter(e => e.hexes.length === 1 && e.hexes[0]>=first && e.hexes[0]<end), nb = {};
    ce.forEach(e => { (nb[e.a] = nb[e.a] || []).push(e.b); (nb[e.b] = nb[e.b] || []).push(e.a); });
    const start = ce[0].a, ids = [start];
    let prev = -1, cur = start;
    for (let k = 0; k < 200; k++) { const nx = nb[cur].find(v => v !== prev); if (nx === start) break; ids.push(nx); prev = cur; cur = nx; }
    const pts = ids.map(v => [G.V[v].x, G.V[v].z]);
    let a = 0; pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; a += p[0] * q[1] - q[0] * p[1]; });
    if (a < 0) pts.reverse();
    return pts;
  }
  function makeSdf(pts) {
    // Los extremos y las longitudes de la costa se repiten en cada píxel.
    const segments = pts.map(([x,z],i)=>{
      const [x2,z2] = pts[(i+1)%pts.length];
      const dx=x2-x, dz=z2-z;
      return {x,z,z2,dx,dz,length2:dx*dx+dz*dz};
    });
    return (x,z) => {
      let d=1e9, inside=false;
      for (let i=0;i<segments.length;i++) {
        const e=segments[i], wx=x-e.x, wz=z-e.z;
        if ((e.z > z) !== (e.z2 > z) && wx < e.dx*wz/e.dz) inside=!inside;
        const t=Math.max(0, Math.min(1,(wx*e.dx+wz*e.dz)/e.length2));
        const u=wx-e.dx*t, v=wz-e.dz*t;
        d=Math.min(d,u*u+v*v);
      }
      return (inside ? -1 : 1) * Math.sqrt(d);
    };
  }
  const sstep = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const wavy = (x, z) => 0.035 * Math.sin(x * 5.1 + z * 2.3) + 0.025 * Math.sin(z * 6.7 - x * 1.9) + 0.015 * Math.sin((x - z) * 11.3);
  const SHORE = 0.21; // anchura de playa seca desde el borde de las losetas

  async function waterNormalMap() {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    // suma de ondas con frecuencias enteras: textura que se repite sin costuras
    const W = [[2, 3, 0.55, 0.3], [5, -2, 0.42, 1.7], [-3, 5, 0.38, 2.9], [7, 4, 0.26, 0.8], [-6, -7, 0.22, 4.1], [9, -5, 0.18, 5.3], [3, 10, 0.16, 1.1],
      [-11, 4, 0.12, 2.2], [12, 7, 0.1, 3.6], [-8, 13, 0.09, 0.4], [15, -9, 0.07, 4.8], [-14, -12, 0.06, 1.9], [4, -17, 0.05, 5.9], [19, 3, 0.04, 3.1]];
    let slice = performance.now();
    for (let y = 0; y < N; y++) {
      if (performance.now() - slice > 7) { await nextFrame(); slice = performance.now(); }
      for (let x = 0; x < N; x++) {
        let dx = 0, dy = 0;
        W.forEach(([kx, ky, a, ph]) => { const f = Math.cos((kx * x + ky * y) / N * Math.PI * 2 + ph) * a; dx += f * kx; dy += f * ky; });
        const s = 0.045, nx = -dx * s, ny = -dy * s, l = Math.hypot(nx, ny, 1), o = (y * N + x) * 4;
        d[o] = (nx / l * 0.5 + 0.5) * 255; d[o + 1] = (ny / l * 0.5 + 0.5) * 255; d[o + 2] = (1 / l * 0.5 + 0.5) * 255; d[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; return t;
  }

  // Dejar al menos cuatro unidades de profundidad y margen para la playa
  // irregular después de la última loseta, incluso en los lados de Lindon.
  function bedSize() {
    const extent = axis => Math.max(...G.V.map(v=>Math.abs(v[axis])));
    const side = axis => Math.max(20, 2*Math.ceil(extent(axis)+4.15));
    return new T.Vector2(side('x'),side('z'));
  }

  async function bedTexture(shoreS,onCoast,size,openSea) {
    const channels = openSea ? 2 : 1;
    const encode = s => Math.round(255 * Math.min(1, Math.max(0, s / 4)));
    const N = 768, rows = Math.round(N*size.y/size.x);
    const farX = Math.max(...G.V.map(v=>Math.abs(v.x)))+4.15;
    const farZ = Math.max(...G.V.map(v=>Math.abs(v.z)))+4.15;
    const depths = new Uint8Array(N * rows * channels).fill(255), cv = document.createElement('canvas');
    cv.width = N; cv.height = rows;
    const g = cv.getContext('2d'), img = g.createImageData(N, rows), d = img.data;
    const IN = [75, 59, 41], SAND = [232, 214, 164], WET = [201, 173, 114], MID = [63, 140, 151], DEEP = [23, 63, 92];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    let slice = performance.now();
    for (let r = 0; r < rows; r++) {
      if (onCoast && r%32===0) onCoast(r/rows);
      if (performance.now() - slice > 7) { await nextFrame(); slice = performance.now(); }
      for (let q = 0; q < N; q++) {
        const x = size.x*((q+.5)/N-.5), z = size.y*((r+.5)/rows-.5);
        let col;
        // Fuera de la envolvente ya se ha alcanzado la profundidad máxima.
        if (Math.abs(x)>farX || Math.abs(z)>farZ) col = DEEP;
        else {
          const s = shoreS(x, z);
          const offset = (r*N+q)*channels;
          depths[offset] = encode(s);
          // La segunda distancia ignora las dos islas. Una sola lectura en GPU.
          if (openSea) depths[offset+1] = Math.abs(z)<3 ? depths[offset] : encode(openSea(x,z));
          if (s < 0) col = mix(IN, SAND, sstep(-0.05, 0, s));
          else if (s < SHORE) col = mix(SAND, WET, sstep(SHORE - 0.06, SHORE, s));
          else if (s < 1.2) col = mix(WET, MID, sstep(SHORE, 1.2, s));
          else col = mix(MID, DEEP, sstep(1.2, 3.5, s));
        }
        const k = (r * N + q) * 4; d[k] = col[0]; d[k + 1] = col[1]; d[k + 2] = col[2]; d[k + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    /* huecos grabados de las regiones: se ven durante la entrada, luego las losetas los tapan (la raya oscura queda en las juntas) */
    const P = (x, z) => [(x/size.x+.5)*N, (z/size.y+.5)*rows], sc = N/size.x;
    G.H.forEach((H,i) => {
      if(G.channel && i===G.channel)return;
      const path = rr => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, [px, py] = P(H.x + Math.cos(a) * rr, H.z + Math.sin(a) * rr); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
      path(TILE_R - 0.07); g.fillStyle = 'rgba(0,0,0,.18)'; g.fill();
      g.lineWidth = 0.035 * sc; g.strokeStyle = 'rgba(255,214,140,.22)'; g.stroke();
      path(1.0); g.lineWidth = 0.07 * sc; g.strokeStyle = '#21180f'; g.stroke();
    });
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    // Misma distancia que usa la arena. La fila cero corresponde a z = -size.y/2.
    const format = renderer.capabilities.isWebGL2
      ? (openSea ? T.RGFormat : T.RedFormat)
      : (openSea ? T.LuminanceAlphaFormat : T.LuminanceFormat);
    const coast = new T.DataTexture(depths, N, rows, format);
    coast.minFilter = coast.magFilter = T.LinearFilter;
    coast.needsUpdate = true;
    return { sand: t, coast };
  }

  // El radio plano deja fuera del arco incluso los puertos. Los anillos
  // exteriores dibujan una parábola suave, tangente al plano de la isla.
  const SHELF = 6.4, CURVE = .006;
  function seaGeometry() {
    // Reservar los anillos más densos al oleaje que vemos al acercar.
    const geometry = new T.RingGeometry(0, 52, 128, 60);
    const pos = geometry.attributes.position;
    for (let i=0; i<pos.count; i++) {
      const old = Math.hypot(pos.getX(i), pos.getY(i));
      const r = old*.375 + Math.max(0,old-52*2/3)*1.875;
      if (old) pos.setXY(i, pos.getX(i)*r/old, pos.getY(i)*r/old);
      pos.setZ(i, -CURVE * Math.max(0, r-SHELF)**2);
    }
    // El disco se gira sobre X al montarlo en la escena.
    return geometry;
  }

  // Ruido periódico compartido por los bancos de niebla.
  function seaMistTexture() {
    const n=128, pixels=new Uint8Array(n*n*4);
    let seed=1209;
    for (let cells=4;cells<=64;cells*=2) {
      const field=new Float32Array(cells*cells);
      for(let i=0;i<field.length;i++) {
        seed=(Math.imul(seed,1664525)+1013904223)>>>0;
        field[i]=seed/4294967296;
      }
      const at=(x,y)=>field[(x%cells)+(y%cells)*cells];
      const step=n/cells;
      for(let j=0;j<n;j++)for(let i=0;i<n;i++) {
        const x=Math.floor(i/step), y=Math.floor(j/step);
        const u=sstep(0,1,i/step-x), v=sstep(0,1,j/step-y);
        const a=at(x,y)*(1-u)+at(x+1,y)*u;
        const b=at(x,y+1)*(1-u)+at(x+1,y+1)*u;
        const k=(i+j*n)*4;
        pixels[k]+=Math.round((a*(1-v)+b*v)*512/cells);
        pixels[k+3]=255;
      }
    }
    const texture=new T.DataTexture(pixels,n,n);
    texture.wrapS=texture.wrapT=T.RepeatWrapping;
    texture.minFilter=texture.magFilter=T.LinearFilter;
    texture.needsUpdate=true;
    return texture;
  }

  // El cielo y la superficie comparten la misma luz en el horizonte.
  // Los jirones más próximos se calculan sobre el mar para que tengan paralaje.
  const seaMistGLSL = `
    uniform sampler2D veilMap;
    uniform float lindon, veilTime, skyline;
    vec3 nightHorizon(float screenY,float cinemaMix) {
      float haze=exp(-12.*max(0.,screenY-skyline));
      return vec3(.0018,.0028,.0052)+(vec3(.004,.012,.02)+cinemaMix*vec3(.008,.025,.037))*haze;
    }
    vec3 pearlSky(vec2 uv, float ratio, float cinemaMix) {
      float y=max(0.,uv.y-skyline);
      vec2 q=vec2((uv.x-.5)*ratio,uv.y-skyline);
      float haze=texture2D(veilMap,q*vec2(.73,3.8)+vec2(.004*veilTime,.21)).r;
      float band=exp(-5.4*y);
      vec3 pearl=mix(vec3(.036,.065,.09),vec3(.39,.481,.535),band);
      return pearl*(.77+.47*haze)*(1.-.56*cinemaMix);
    }
  `;

  function setSeaMist(on) {
    const light=ocean.lights;
    if (on && !light.veilMap.value) light.veilMap.value=seaMistTexture();
    light.lindon.value=on ? 1 : 0;
    if(on && !tower.lightning)tower.lightning=stormLight();
    if(tower.lightning)tower.lightning.visible=false;
    if(on && !tower.sheets)tower.sheets=cloudLights(light.veilMap.value.image);
    if(tower.sheets)for(const sheet of tower.sheets)sheet.visible=false;
    tower.sheetTime=-1.4;
    tower.pulseIndex=0;
    tower.stormTime=-5;
    tower.strike=0;
    tower.model.material.uniforms.mist.value.set(on ? '#aec3ce' : HORIZON);
    tower.clouds.forEach((sp,i)=>{
      if (!sp.userData.back) sp.material.color.set(on ? '#e2eff2' : i%3 ? HORIZON : '#1c202c');
    });
  }

  function nightSky(lights) {
    const sky = new T.Mesh(new T.PlaneGeometry(2,2), new T.ShaderMaterial({
      depthWrite:false, depthTest:false, toneMapped:false, uniforms:lights,
      vertexShader:`
        varying vec2 uvSky;
        void main(){ uvSky=uv; gl_Position=vec4(position.xy,1.,1.); }`,
      fragmentShader:`
        ${seaMistGLSL}
        uniform float cinema;
        uniform vec3 tint;
        uniform vec4 flash[2];
        uniform float aspect;
        varying vec2 uvSky;
        float scatter(vec4 f) {
          vec2 offset = (uvSky - f.xy)*vec2(aspect,1.);
          return f.z * exp(-dot(offset,offset)*82.);
        }
        void main(){
          vec3 sky=nightHorizon(uvSky.y,cinema);
          if (lindon>.5) sky=pearlSky(uvSky,aspect,cinema);
          if (cinema > 0.) sky += tint*(scatter(flash[0])+scatter(flash[1]))*.074;
          gl_FragColor=vec4(sky,1.);
          #include <encodings_fragment>
        }`
    }));
    sky.frustumCulled=false;
    sky.renderOrder=-100;
    scene.add(sky);
    return sky;
  }

  // La costa depende de la exploración, nunca de las ráfagas de viento.
  const tileFog={value:[new T.Vector3(),new T.Vector3()]};
  const shoreMaskGLSL = `
    uniform vec3 tileFog[2];
    uniform vec2 cover;
    float shoreMask(vec2 p) {
      if(abs(p.y)<4.75 || abs(p.y)>11. || abs(p.x)>4.8)return 0.;
      vec2 q=vec2(p.x,abs(p.y)-6.9282);
      float c=p.y<0.?cover.x:cover.y;
      if(c<0.){
        vec3 localFog=p.y<0.?tileFog[0]:tileFog[1];
        float side=mix(localFog.x,localFog.y,smoothstep(-.16,.16,q.x));
        c=mix(side,localFog.z,smoothstep(-.18,.18,q.y-1.732*abs(q.x)+.866));
      }
      float area=1.-smoothstep(1.48,2.1,length(vec2(max(0.,abs(q.x)-1.5),q.y-.08)));
      return area*smoothstep(.15,.43,c);
    }
  `;

  // Las tapas ya se ocultan por separado. Sumergir también la base y
  // su playa hasta la llegada, sin deformar las losetas ni cambiar materiales.
  function islandBed(bed,graph){
    const points=bed.attributes.position,parts=Array.from({length:6},()=>[]);
    for(let i=0;i<points.count;i++){
      const x=points.getX(i),z=points.getZ(i),y=points.getY(i);
      if(Math.abs(z)<5.35 || Math.abs(x)>3.4 || y<=-.46)continue;
      let nearest=-1,dist=Infinity;
      for(let h=z<0?19:22,end=h+3;h<end;h++){
        if(graph.channel===h)continue;
        const d=(graph.H[h].x-x)**2+(graph.H[h].z-z)**2;
        if(d<dist){dist=d;nearest=h-19}
      }
      parts[nearest].push(i,y);
    }
    const last=Array(6).fill(-1);
    return (id,cover)=>{
      const start=graph.channel?id:id*3,end=start+(graph.channel?1:3);
      const f=sstep(.15,.43,cover);
      for(let j=start;j<end;j++){
        if(last[j]===f)continue;
        last[j]=f;
        const part=parts[j];
        for(let k=0;k<part.length;k+=2){
          const y=part[k+1];
          points.setY(part[k],y+(-.46-y)*f);
        }
        points.needsUpdate=true;
      }
    };
  }

  async function makeBed(onCoast) {
    const main = makeSdf(islandOutline(0,19));
    const coastOf=first=>{
      if(G.channel!==first+2)return makeSdf(islandOutline(first,first+3));
      const parts=G.H.slice(first,first+2).map(h=>makeSdf(h.v.map(v=>[G.V[v].x,G.V[v].z])));
      return (x,z)=>Math.min(parts[0](x,z),parts[1](x,z));
    };
    const north = G.crossings.length && coastOf(19);
    const south = G.crossings.length && coastOf(22);
    const sdf = !north ? main : (x,z) => {
      if (Math.abs(z) < 3) return main(x,z);
      const satellite = (z < 0 ? north : south)(x,z);
      return Math.min(main(x,z),satellite);
    };
    nextShadow = 0;
    const size = bedSize();
    /* lecho: arena bajo las losetas, playa con borde irregular y fondo que se hunde */
    const bed = new T.PlaneGeometry(size.x, size.y, 160, size.y*8); bed.rotateX(-Math.PI / 2);
    const bp = bed.attributes.position;
    const roughen = distance => (x,z) => {
      const s0 = distance(x,z);
      return s0 + wavy(x,z) * sstep(.03,.12,s0);
    };
    const shoreS = roughen(sdf);
    const silhouette = north ? new Float32Array(bp.count) : null;
    let slice = performance.now();
    for (let i = 0; i < bp.count; i++) {
      if (!(i % 1024) && performance.now() - slice > 7) { await nextFrame(); slice = performance.now(); }
      const s = shoreS(bp.getX(i), bp.getZ(i));
      let y;
      /* junto a las losetas el lecho es llano (0,11): si la pendiente empezaba en el mismo borde, la pared del prisma cortaba los triángulos
         inclinados de la malla y la línea pared-arena salía en escalera (los «dientes de sierra» de la playa) */
      if (s < 0.11) y = 0.08;
      else if (s < 0.6) y = 0.08 - (s - 0.11) * 0.8;
      else y = Math.max(-0.75, -0.312 - (s - 0.6) * 0.25);
      if (north && Math.abs(bp.getZ(i))>5.45 && s<0) {
        // Lomas fijas bajo las tapas de las losetas (y < 0,25). No se
        // consulta el tipo de terreno y la sombra no anticipa su producción.
        const x=bp.getX(i), z=bp.getZ(i);
        const ridge=.59+.22*Math.sin(3.43*x+1.5*z)+.15*Math.sin(5.7*z-2.6*x);
        silhouette[i]=ridge*sstep(.01,.54,-s);
        y+=.16*silhouette[i];
      }
      bp.setY(i, y);
    }
    bed.computeVertexNormals();
    /* el color va en una textura (un píxel = 2,6 cm de tablero): con colores por vértice la orilla salía en dientes de sierra */
    const { sand, coast } = await bedTexture(shoreS,onCoast,size,north ? roughen(main) : null);
    const bedM = new T.Mesh(bed, new T.MeshStandardMaterial({ map: sand, roughness: 0.95 }));
    const cover = bedM.userData.cover = new T.Vector2();
    if(north)bedM.userData.explore=islandBed(bed,G);
    bedM.receiveShadow = true;
    return {bedM, coast, size};
  }

  async function selectBoard(st) {
    const next = R.graph(st);
    if (G === next) return;
    const previous = G;
    G = next;
    try {
      // Mantener el mar, el cielo y los sombreadores ya compilados.
      const {bedM, coast, size} = await makeBed();
      scene.remove(ocean.bed);
      ocean.bed.geometry.dispose();
      ocean.bed.material.map.dispose();
      ocean.bed.material.dispose();
      const depth = ocean.water.material.uniforms.coast;
      depth.value.dispose();
      depth.value = coast;
      ocean.water.material.uniforms.bedSize.value.copy(size);
      ocean.water.material.uniforms.cover.value=bedM.userData.cover;
      ocean.bed = bedM;
      scene.add(bedM);
      const span = st.lindon ? 8.6 : 5.6;
      Object.assign(sunL.shadow.camera,{left:-span,right:span,top:span,bottom:-span});
      sunL.shadow.camera.updateProjectionMatrix();
      resize();
    } catch (error) {
      G = previous;
      throw error;
    }
  }

  // Dos trenes de olas oblicuos. Las mismas fases animan los cascos y el mar.
  const seaWaves = [new T.Vector4(1.38,.86,1.56,.038),new T.Vector4(-1.04,2.18,1.94,.021)];
  function boatHeight(x,z,t) {
    const a=seaWaves[0], b=seaWaves[1];
    return a.w*Math.sin(a.x*x+a.y*z-a.z*t) + b.w*Math.sin(b.x*x+b.y*z-b.z*t);
  }
  // Integración del volumen de cada elipsoide en cortes de atrás hacia delante.
  // El búfer de profundidad corta cada muestra contra las fichas y las rocas.
  function makeMistVolume(lights) {
    const geom=new T.InstancedBufferGeometry();
    const quad=new T.PlaneGeometry(2,2);
    geom.setIndex(quad.index);
    geom.setAttribute('position',quad.attributes.position);
    const centers=[],radii=[],layers=[];
    function bank(x,y,z,rx,ry,rz,density,kind,n){
      const phase=centers.length*.227;
      for(let i=0;i<n;i++){
        centers.push(x,y,z,kind);
        radii.push(rx,ry,rz,density);
        layers.push((i+.5)*2/n-1,2/n,phase);
      }
    }
    const tau=Math.PI*2;
    // Dos coronas solapadas comparten densidad, ruido y luz con las islas.
    // La exploración abre claros en el volumen continuo.
    for(let i=0;i<18;i++){
      const a=i*tau/18, r=9.35+.19*Math.sin(i*7.9);
      bank(r*Math.cos(a),.55+.10*Math.sin(i*4),r*Math.sin(a),5.24,
        1.86+.25*Math.cos(3*i),5.24,2.18,0,7);
    }
    for(let i=0;i<14;i++){
      const a=(i+.5)*tau/14,r=14.55+.45*Math.sin(i*4.1);
      bank(r*Math.cos(a),.5+.24*Math.cos(i),r*Math.sin(a),6.2,
        2.45+.53*Math.sin(i*2),6.2,.72,0,6);
    }
    // Bruma baja que trepa por la roca del escenario opcional.
    for(let i=0;i<25;i++){
      const a=i*tau/25;
      bank(3.42*Math.cos(a)-.08,.21+.08*Math.cos(i*3),-10.16+4.89*Math.sin(a),
        1.52,.68+.23*Math.cos(i*4),1.66,1.15,4,7);
    }

    for(const [name,data,size] of [['bankCenter',centers,4],['bankSize',radii,4],['sliceInfo',layers,3]])
      geom.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(data),size));
    geom.instanceCount=layers.length/3;
    const uniforms={veilMap:lights.veilMap,veilTime:lights.veilTime,lindon:lights.lindon,
      tileFog,cover:{value:new T.Vector2()},offsetZ:{value:-1},weather:{value:0},
      weatherTint:{value:new T.Color()},weatherOn:{value:0},cinema:lights.cinema};
    const material=new T.ShaderMaterial({
      uniforms,transparent:true,depthWrite:false,depthTest:true,toneMapped:false,
      vertexShader:`
        attribute vec4 bankCenter,bankSize;
        attribute vec3 sliceInfo;
        uniform float offsetZ,veilTime,lindon,weather,cinema;
        varying vec3 airCoord,airLocal;
        varying float airWeight;
        void main(){
          vec3 center=bankCenter.xyz, radius=bankSize.xyz;
          float amount=bankSize.w;
          if(bankCenter.w<.5){
            // Acercar la corona interior al agua sin añadir bancos ni cortes.
            if(lindon>.5 && length(center.xz)<11.)center.xz*=.935;
            amount*=.88+.12*lindon+.45*weather;
            radius.y*=1.+.32*weather;
          }else{
            if(offsetZ<0.)amount=0.;
            center.z-=offsetZ;
          }
          if(amount<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
          float a=sliceInfo.z+veilTime*.19;
          center+=vec3(.17*sin(a),.07*cos(a*1.35),.12*cos(a));
          // La esfera unidad se deforma a escala del banco en espacio mundo.
          vec3 v=(cameraPosition-center)/radius;
          vec3 n=normalize(v+vec3(.00001));
          vec3 axis=abs(n.y)>.96?vec3(1.,0.,0.):vec3(0.,1.,0.);
          vec3 u=normalize(cross(axis,n)),w=cross(n,u);
          float h=sliceInfo.x;
          airLocal=h*n+sqrt(1.-h*h)*(u*position.x+w*position.y);
          airCoord=center+radius*airLocal;
          float stepLength=sliceInfo.y*length(radius*n);
          airWeight=amount*stepLength*(1.-.75*cinema);
          gl_Position=projectionMatrix*viewMatrix*vec4(airCoord,1.);
        }`,
      fragmentShader:`
        uniform sampler2D veilMap;
        uniform float veilTime,lindon,offsetZ,weatherOn;
        uniform vec3 weatherTint, tileFog[2];
        uniform vec2 cover;
        // En Umbar cada hexágono se despeja por separado.
        float clearing(vec2 p){
          float mask=p.y<0.?cover.x:cover.y;
          vec3 c=mask<0.?(p.y<0.?tileFog[0]:tileFog[1]):vec3(mask);
          vec2 q=vec2(p.x,abs(p.y)-6.9282);
          vec3 d=vec3(length(q+vec2(1.5,0.)),length(q-vec2(1.5,0.)),length(q-vec2(0.,.866)));
          vec3 openWater=(1.-smoothstep(vec3(.98),vec3(3.35),d))*(1.-smoothstep(vec3(0.),vec3(.46),c));
          float passage=(1.-smoothstep(.65,2.75,abs(q.x)))*(1.-smoothstep(.0,1.3,q.y));
          return clamp(max(passage*(1.-smoothstep(.0,.45,c.z)),max(openWater.x,max(openWater.y,openWater.z))),0.,1.);
        }
        varying vec3 airCoord,airLocal;
        varying float airWeight;
        void main(){
          float falloff=max(0.,1.-dot(airLocal,airLocal));
          float density=airWeight*falloff*falloff*smoothstep(-.26,.14,airCoord.y);
          vec2 sea=airCoord.xz;
          float r=length(sea);
          // La franja central reserva los puertos y las rutas de salida.
          if(r<mix(5.12,4.64,lindon) || density<.002) discard;
          vec3 p=airCoord*vec3(.097,.21,.103);
          vec2 wind=vec2(.006,-.002)*veilTime;
          float swirl=texture2D(veilMap,p.xz+p.y*vec2(.53,-.42)+wind).r;
          float edge=r+(swirl-.5)*1.13+.13*sin(sea.x*2.+sea.y);
          if(lindon>.5){
            // Transición única y ancha. La acumulación de capas ya acentúa la pendiente.
            float feather=smoothstep(4.65,9.25,mix(r,edge,.57));
            density*=feather;
            if(density<.002) discard;
            if(abs(sea.x)<4.9 && abs(sea.y)<11.2)
              density*=pow(1.-clearing(sea),1.52);
          }else{
            density*=smoothstep(5.12,6.2,r)*smoothstep(5.25,7.23,edge);
          }
          // A ras del agua, abrir el lado próximo a la cámara y conservar el horizonte opuesto.
          float facing=dot(sea,cameraPosition.xz)/max(.01,r*length(cameraPosition.xz));
          float foreground=smoothstep(.15,.83,facing)*(1.-smoothstep(3.,11.,cameraPosition.y));
          density*=1.-foreground;
          if(offsetZ>=0. && sea.y< -5.){
            float height=smoothstep(.08,.98,airCoord.y);
            float nearRoad=1.-smoothstep(1.3,4.2,abs(sea.x));
            float entrance=smoothstep(5.+3.4*lindon,7.5+3.1*lindon,-sea.y);
            density*=1.-entrance*nearRoad*(.32+.68*height);
          }
          if(offsetZ>=0. && abs(airCoord.x)<2.7 && abs(airCoord.z+offsetZ+8.)<4.){
            float z=airCoord.z+offsetZ;
            float a=(z+7.86)*1.12;
            float d=abs(airCoord.x+.12-.87*sin(a))/length(vec2(1.,.9744*cos(a)));
            float lane=smoothstep(-12.,-10.8,z)*(1.-smoothstep(-5.3,-4.75,z));
            density*=1.-lane*(1.-smoothstep(.38,1.37,d));
          }
          if(density<.002) discard;
          float detail=texture2D(veilMap,vec2(p.z+p.x,p.y-.57*p.x)*1.97+wind.yx).r;
          float cloud=smoothstep(.14,.81,.65*swirl+.35*detail);
          float opacity=1.-exp(-density*(.71+cloud*.77));
          vec3 dusk=mix(vec3(.017,.029,.044),vec3(.0058,.0148,.0252),smoothstep(7.,14.,r));
          vec3 tint=mix(dusk,vec3(.355,.445,.507),lindon);
          tint=mix(tint,weatherTint,weatherOn);
          tint*=.83+.18*cloud+.11*smoothstep(.0,1.6,airCoord.y);
          opacity*=1.-(1.-lindon)*(1.-weatherOn)*smoothstep(11.,17.,r);
          gl_FragColor=vec4(tint,opacity);
          #include <encodings_fragment>
        }`
    });
    const volume=new T.Mesh(geom,material);
    volume.name='Bruma volumétrica';
    volume.frustumCulled=false;
    volume.renderOrder=2;
    scene.add(volume);
    return uniforms;
  }

  async function makeWater(onCoast) {
    const {bedM, coast, size} = await makeBed(onCoast);
    scene.add(bedM);

    // Una sola superficie para costa y mar abierto. Las dos corrientes comparten textura.
    envTex = skyEnv();
    const lights = {
      lindon:{value:0}, veilMap:{value:seaMistTexture()}, veilTime:{value:0},
      skyline:{value:0}, cinema:{value:0}, aspect:{value:1}, tint:{value:new T.Color()},
      flash:{value:[new T.Vector4(0,0,0,0), new T.Vector4(0,0,0,0)]}
    };
    const sky = nightSky(lights);
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        ...lights, seaCurve:{value:1}, tileFog, uGaze:gaze, bedSize:{value:size}, cover:{value:bedM.userData.cover}, detail:{value:lowFx ? 0 : 1},
        swellA:{value:seaWaves[0]}, swellB:{value:seaWaves[1]},
        tide: seaTime, waves: { value: await waterNormalMap() }, coast: { value: coast },
        haze: { value: scene.fog.color }, lightDir: { value: sunL.position.clone().normalize() },
        beach: { value: SHORE }, towerXZ: { value: new T.Vector2(EYE_O.x, EYE_O.z) }
      },
      vertexShader: `
        varying vec3 world, wave;
        varying vec4 projected;
        uniform float lindon;
        ${shoreMaskGLSL}
        uniform vec4 swellA, swellB;
        uniform float tide;
        vec3 train(vec4 w, vec2 p) {
          float phase = dot(w.xy,p)-w.z*tide;
          return vec3(-w.xy*cos(phase),sin(phase))*w.w;
        }
        void main() {
          world = (modelMatrix * vec4(position, 1.)).xyz;
          wave = (train(swellA,world.xz)+train(swellB,world.xz)) *
                 (1.-smoothstep(10.,17.,length(world.xz)));
          if(lindon>.5)wave*=1.-shoreMask(world.xz);
          world.y += wave.z;
          projected = projectionMatrix * viewMatrix * vec4(world, 1.);
          // Reforzar ligeramente el arco lateral del agua lejana.
          // La tangente central y el plano de los puertos quedan intactos.
          float side=clamp(projected.x/max(.01,projected.w),-1.,1.);
          float distant=smoothstep(9.,16.,length(world.xz));
          projected.y-=.008*side*side*distant*projected.w;
          gl_Position = projected;
        }`,
      fragmentShader: `
        ${amberGLSL}
        ${seaMistGLSL}
        varying vec3 world, wave;
        uniform sampler2D waves, coast;
        uniform vec3 haze, lightDir;
        uniform float tide, beach, seaCurve;
        uniform vec2 towerXZ, bedSize;
        ${shoreMaskGLSL}
        uniform float detail;
        uniform vec4 flash[2];
        uniform vec3 tint;
        uniform float cinema, aspect;
        varying vec4 projected;
        // Dirección aparente de cada cohete y de su columna de luz.
        // Las normales de ambas corrientes rompen el reflejo en destellos.
        float reflection(vec4 f, vec2 uv, vec2 slope, float swell) {
          float delta = (uv.x-f.x)*aspect;
          float width = .009 + .045*clamp((f.w-uv.y)*6.,0.,1.);
          float stripe = (delta + width*slope.x*2.)/width;
          float ripples = smoothstep(-.18,.34,swell+.36*slope.y);
          float fine = smoothstep(.16,.42,slope.x-.6*slope.y);
          float core = exp(-stripe*stripe)*(.06+1.6*ripples*ripples+fine);
          float glow = .16*exp(-abs(delta)*22.);
          return f.z*(core+glow)*exp(-max(0.,f.w-uv.y)*9.);
        }
        void main() {
          vec2 p = world.xz;
          vec3 view = normalize(cameraPosition - world);
          vec4 depths = texture2D(coast, p / bedSize + .5);
          float d = depths.r * 4. - beach;
          float coastVeil=0.;
          if (lindon>.5) {
            coastVeil=shoreMask(p);
            float openDepth = depths.${renderer.capabilities.isWebGL2 ? 'g' : 'a'} * 4. - beach;
            d=mix(d,openDepth,coastVeil);
          }
          // Oleaje largo, con rizos transversales deformados por la corriente principal.
          vec2 a = texture2D(waves, mat2(.116,.052,-.057,.196)*p
                             + tide*vec2(.018,-.042)).rg-.5;
          vec2 b = texture2D(waves, mat2(.34,.19,-.18,.61)*p + a*.12
                             + wave.xy*.11 + tide*vec2(-.048,.063)).rg-.5;
          // La capa fina se desvanece con el zoom para evitar centelleos.
          float closeUp = 1.-smoothstep(7.,23.,length(cameraPosition-world));
          vec2 chop = vec2(0.);
          if (detail>.5) {
            chop = texture2D(waves, mat2(.96,-.54,.56,1.52)*p
                            + b*.16 + tide*vec2(.093,-.061)).rg-.5;
          }
          chop *= closeUp;
          float exposed = smoothstep(.1,1.9,d);
          vec2 slope = wave.xy + (a*1.08 + b*.79 + chop*.47)*mix(.77,1.13,exposed);
          vec3 n = normalize(vec3(slope.x, 1.04, slope.y));
          float swell = dot(slope, vec2(-.64,.77));
          float depth = d + swell*.51 - wave.z*2.;
          vec3 sea = mix(vec3(.038,.305,.278), vec3(.005,.074,.11), smoothstep(.02,1.36,depth));
          sea = mix(sea, vec3(.0015,.013,.031), smoothstep(.52,3.8,depth));
          sea *= max(.34, 1. + swell*1.5 + wave.z*3.);

          // Las facetas que miran al cielo recogen luz fría. El sol deja destellos cálidos.
          float sky = smoothstep(.12,.57,swell);
          float grazing = 1. - max(0., dot(n,view));
          float halfLight = max(0.,dot(n,normalize(view + lightDir)));
          float glint = pow(halfLight,104.) + .085*pow(halfLight,22.);
          sea += vec3(.086,.203,.26) * (sky * (.23 + .66 * grazing) + grazing * grazing * .62);
          sea += vec3(1.,.79,.49) * glint * .46;

          // Las rompientes avanzan hacia la playa y se disipan en grupos irregulares.
          float wash = d + .19*swell - wave.z*1.4 + .045*sin(tide*1.8+p.x*2.+p.y);
          float crest = abs(fract(2.15*wash+tide*.32+b.x*.28)-.5);
          float breakup = a.y + b.x + chop.y*.68;
          float foam = (1.-smoothstep(.026,.185,crest))*smoothstep(-.16,.27,breakup)
                     * (1.-smoothstep(.03,.81,d));
          foam += (1.-smoothstep(0.,.16,abs(wash-.06)))*(.48+b.y+chop.x*.46);
          // Borreguillos discontinuos sobre las crestas, lejos de los muelles.
          float whitecap = smoothstep(.29,.54,swell+wave.z*3.2)
                         * smoothstep(.02,.31,breakup+.6*b.y);
          foam += exposed*whitecap*(.28+.47*closeUp);
          foam*=1.-coastVeil;
          sea = mix(sea, vec3(.56,.82,.84), clamp(foam,0.,.88));
          sea=mix(sea,vec3(.007,.036,.055),coastVeil);

          // Bruma en coordenadas del mundo. La sombra de la torre no alcanza los puertos.
          float radius = length(p);
          // Una única capa sin umbral lateral. La transmisión se desvanece
          // antes del horizonte incluso a ras del agua y en salida sRGB.
          float facing = .5 + .5 * dot(p / max(radius,.01),normalize(towerXZ));
          float gloom = facing * facing;
          gloom *= gloom;
          float drift = (.28*a.y + .14*b.x)*(1.-coastVeil);
          float air = 1. - smoothstep(5.45,mix(18.,13.6,gloom),radius+drift);
          vec3 offshore = haze + vec3(.002,.006,.009)*(.8+.55*swell*(1.-coastVeil));
          // En la toma final se recupera el color del mar lejano.
          offshore += cinema*vec3(.003,.014,.021)*(.82+swell);
          sea = mix(offshore, sea, air*air);
          if (lindon>.5) {
            vec2 screenUV=projected.xy/projected.w*.5+.5;
            sea=mix(sea,pearlSky(screenUV,aspect,cinema),smoothstep(9.,19.,radius));
          }else if(radius>8.){
            float screenY=projected.y/projected.w*.5+.5;
            sea=mix(sea,nightHorizon(screenY,cinema),smoothstep(8.,13.8,radius)*(1.-cinema));
          }
          if (flash[0].z > 0. && radius > 5.) {
            vec2 uv = projected.xy/projected.w*.5+.5;
            float ray = reflection(flash[0],uv,slope,swell) + reflection(flash[1],uv,slope,swell);
            sea += ray*tint*smoothstep(5.,8.,radius)*cinema;
          }
          // Durante el barrido inicial o al arrastrar por el mar.
          if(uGaze.w>0.) sea+=vec3(.58,.235,.047)*amber(p);
          // Fundir la última parte del disco con el cielo real, también en la victoria.
          float alpha = min(1., .48+.52*smoothstep(.0,.79,d)+foam*.38);
          alpha=mix(alpha,1.,coastVeil);
          // Transparencia progresiva en la tangente de la superficie curva.
          float bend=.012*max(0.,radius-6.4)*seaCurve;
          float angle=view.y+bend*dot(view.xz,p/max(.01,radius));
          alpha*=mix(1.,smoothstep(.0,.105,angle),smoothstep(7.,10.,radius));
          gl_FragColor = vec4(sea, alpha*(1.-smoothstep(19.,40.,radius)));
          #include <encodings_fragment>
        }`
    });
    const water = new T.Mesh(seaGeometry(), material);
    water.rotation.x = -Math.PI / 2;
    water.renderOrder = 1;
    scene.add(water);
    return {water, sky, bed:bedM, lights, volume:makeMistVolume(lights)};
  }

  function skyEnv() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#2a4670'); gr.addColorStop(0.42, '#9fc3e0'); gr.addColorStop(0.5, '#f1d7b4'); gr.addColorStop(0.56, '#5a7f90'); gr.addColorStop(1, '#1b3442');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    const t = new T.CanvasTexture(c); t.mapping = T.EquirectangularReflectionMapping; t.encoding = T.sRGBEncoding;
    const pm = new T.PMREMGenerator(renderer), env = pm.fromEquirectangular(t).texture; pm.dispose();
    return env;
  }

  function resize() {
    if (!renderer) return;
    const oldAspect = camera.aspect;
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    viewportHeight = h; shortSide = Math.min(w,h);
    renderer.setSize(w, h); camera.aspect = w / h;
    if (dice.length) fitGlass();
    /* en vertical (móvil) un ángulo algo más abierto: el tablero cabe a lo ancho sin alejar tanto la cámara */
    camera.fov = camera.aspect < 0.8 ? 52 : 42; camera.updateProjectionMatrix();
    controls.maxDistance = Math.max(22, homeCam().length() * 1.2);
    if (G.crossings.length && !intro && !finale && (oldAspect >= 1.24) !== (camera.aspect >= 1.24)) {
      camera.position.copy(homeCam());
      controls.target.set(0,0,.3);
      controls.update();
      zoomDistance = 0;
    }
  }
  /* distancia para que la isla (con los puertos) quepa a lo ancho en vertical */
  function homeCam() {
    const a = camera.aspect;
    if (G.crossings.length) {
      // En horizontal se mira a lo largo de la costa para aprovechar el ancho.
      const f = Math.tan(camera.fov*Math.PI/360);
      if (a >= 1.24) return new T.Vector3(.49,.872,0).multiplyScalar(Math.max(7.7,10/a)/f + 1);
      return new T.Vector3(0,.866,.5).multiplyScalar(Math.max(13.9,(G.channel?5.85:5.25)/a)/f + 2.4);
    }
    if (a < 1) {
      const hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * a), d = Math.min(30, 4.75 / Math.tan(hf));
      return new T.Vector3(0, 0.906, 0.423).multiplyScalar(d);
    }
    return new T.Vector3(0, 12.5 * 0.78, 12.5 * 0.66);
  }

  /* ---------- tablero ---------- */
  let corsairReady, corsair, mineReady, laneDots;
  function fogStage(st,i){
    if(!st.navigation)return R.exploration(st,i+1);
    if(!R.hidden(st,19+i))return 2;
    return R.exploration(st,i<3?1:2)>0?1:0;
  }
  function positionCorsair(zone,animate){
    if(corsair && corsair.userData.zone===zone)return;
    if(!corsair){
      corsair=new T.Group();
      const boat=defModels.umbar?.clone() || fleetShip('mordor',true);
      boat.scale.setScalar(1.48);
      boat.position.y=-.065;
      boat.userData.bob=2;
      corsair.add(boat);
      pieceG.add(corsair);
      pulses.push({boat,anchor:corsair});
    }
    // Fondeaderos alejados de todas las rutas y de los nueve puertos, incluso antes del primer bloqueo.
    const x=zone<0?-4.15:(zone%2?1:-1)*4.15;
    const z=zone<0?-7.15:(zone<2?-1:1)*5.75;
    corsair.userData.zone=zone;
    if(laneDots){
      const red=new T.Color('#ff4732'),gold=new T.Color('#fff3cb');
      laneDots.userData.zones.forEach((z,i)=>laneDots.setColorAt(i,z===zone?red:gold));
      laneDots.instanceColor.needsUpdate=true;
    }
    const turn=x<0?.35:Math.PI-.35;
    const revision=corsair.userData.revision=(corsair.userData.revision||0)+1;
    // Un fundido evita que el barco atraviese tierra al cambiar de costa.
    if(!animate||reducedMotion.matches){corsair.position.set(x,0,z);corsair.rotation.y=turn;corsair.scale.setScalar(1);return;}
    const hull=corsair;
    tween(.66,k=>{
      if(hull.userData.revision!==revision)return;
      if(k>=.5){hull.rotation.y=turn;hull.position.x=x;hull.position.z=z;}
      hull.scale.setScalar(Math.max(.001,easeInOut(Math.abs(2*k-1))));
    });
  }
  let warScene;
  function releaseClimate(){
    if(warScene){
      warScene.dispose();warScene=null;
      EYE_O.z=-10.2;tower.g.position.copy(EYE_O);
      ocean.water.material.uniforms.towerXZ.value.set(EYE_O.x,EYE_O.z);
      ocean.volume.offsetZ.value=-1;
    }
    if(!ocean?.climate)return;
    ocean.climate.dispose();
    ocean.climate=null;
    stormStep(0,false);
    setSeaMist(false);
  }
  async function build(st, opts) {
    if(st.navigation && T.GLTFLoader && !corsairReady){
      loadGlb(new T.GLTFLoader(),'umbar',g=>{defModels.umbar=g.scene},()=>{corsairReady=null});
      corsairReady=models[models.length-1];
    }
    if (st.mithril && T.GLTFLoader) {
      if (!mineReady) {
        loadGlb(new T.GLTFLoader(), 'mithril', g => { defModels.mithril=g.scene; },
          () => { mineReady=null; });
        mineReady=models[models.length-1];
      }
      await mineReady;
    }
    if(st.navigation)await corsairReady;
    if (opts === false) opts = { fly: false };
    opts = opts || {};
    if (opts.intro || opts.resume || opts.study || opts.sequence) {
      await nextFrame();
      await nextFrame();
      await Promise.all(models);
    }
    endFinale();
    zoomDistance = 0;
    finishIntro(true);
    releaseClimate();
    await selectBoard(st);
    setSeaMist(!!st.lindon);
    ocean.volume.cover.value=ocean.bed.userData.cover;
    ocean.volume.offsetZ.value=-1;
    timers.length = anims.length = 0;
    scene.remove(robber); robber = makeRobber(); scene.add(robber);
    st0 = st;
    if (flock) flock.dispose();
    flock = null;
    fine = false;
    levelTiles.length = 0;
    const lanes = boardG.getObjectByName('Travesías');
    if (lanes) {lanes.dispose(); lanes.geometry.dispose(); lanes.material.dispose();}
    for (const bank of mistBanks) bank.dispose();
    ocean.bed.userData.cover.set(0,0);
    mistBanks.length=0;
    corsair=null;laneDots=null;
    if(st.navigation)ocean.bed.userData.cover.set(-1,-1);
    clear(boardG); clear(pieceG); clear(spotG); clear(fxG);
    spots = []; spotSig = ''; introEnd = -9;
    morgul = null;
    pieces.v = {}; pieces.e = {}; hexMeshes.length = 0; hexCaps.length = 0; hexGroups.length = 0; tokens.length = 0; pulses.length = 0; portGroups.length = 0; smokers.length = 0;
    clearDice();
    if (st.exploration) for (let i=0;i<(st.navigation?6:2);i++) {
      const stage=fogStage(st,i);
      ocean.bed.userData.explore(i,1-stage*.5);
      if(st.navigation)tileFog.value[i<3?0:1].setComponent(i%3,1-stage*.5);
      else ocean.bed.userData.cover.setComponent(i,1-stage*.5);
      mistBanks.push(root.LindonMist.bank(boardG,stage));
    }
    st.hexes.forEach((h, i) => {
      const g = makeHex(h, i);
      hexGroups[i] = g;
      const bank = i>=19 && mistBanks[st.navigation ? i-19 : i<22 ? 0 : 1];
      (bank ? bank.land : boardG).add(g);
      if (h.t === 'desert') {
        smokers.push({ i, next: 0 });
        /* El haz nace en la corona, también en la variante ilustrada. */
        const crown = g.userData.relief ? new T.Vector3(0.002, 1.07, -0.104) : new T.Vector3(0.17, 0.32, -0.6);
        const eyeM = new T.SpriteMaterial({ map: sparkTex, color: '#6dffa8', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
        const eyeS = new T.Sprite(eyeM); eyeS.position.copy(crown); eyeS.scale.setScalar(0.45); g.add(eyeS);
        pulses.push({ sprite: eyeS, mat: eyeM, morgul: true });
        morgul = { i, g, crown, f: 0, beams: [], u: null };
        if (!lowFx) {
          /* v13: columna más ancha y alta, con halo exterior; uF (0→1) la enciende cuando el Nazgûl vuela y sube un pulso de luz */
          const u = { uT: flagTime, uF: { value: 0 } }; morgul.u = u;
          const bm = new T.ShaderMaterial({
            uniforms: u,
            vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
            fragmentShader: 'uniform float uT; uniform float uF; varying vec2 vU; void main(){ float e = 1.0 - abs(vU.x - 0.5) * 2.0; float core = pow(e, 2.4 - 0.9 * uF); float halo = pow(e, 1.1) * 0.3; float fade = pow(1.0 - vU.y, 1.15); float fl = 0.62 + 0.22 * sin(uT * 3.1 + vU.y * 9.0) + 0.1 * sin(uT * 11.0) + 0.06 * sin(uT * 1.3 - vU.y * 20.0); float band = exp(-pow((vU.y - (1.0 - uF) * 1.1) * 9.0, 2.0)) * uF * 1.6; float a = (core * fl + halo) * fade * (1.0 + uF * 0.9) + band * pow(e, 1.5); vec3 col = mix(vec3(0.34, 1.0, 0.56), vec3(0.62, 1.0, 0.74), clamp(core * uF, 0.0, 1.0)); gl_FragColor = vec4(col * a, a); }',
            transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
          });
          /* tres planos cruzados que siempre se ven: columna de luz verde */
          [0, Math.PI / 3, Math.PI * 2 / 3].forEach(ry => { const b = new T.Mesh(new T.PlaneGeometry(0.42, 3.8), bm); b.position.copy(crown); b.position.y += 1.9; b.rotation.y = ry; b.renderOrder = 6; b.frustumCulled = false; g.add(b); morgul.beams.push(b); });
        }
      }
    });
    if (st.lindon) shippingLanes();
    st.ports.forEach(pt => { const g = makePort(pt); portGroups.push(g); boardG.add(g); });
    lastEv = st.evn; robberHex = -1;
    sync(st, false);
    const meadows = hexGroups.filter((g,i) => st.hexes[i].t === 'pasture' && g.userData.relief);
    if (meadows.length) {
      flock = root.createFlock(meadows);
      boardG.add(flock.mesh);
      flock.update(0,fine);
    }
    // Elegir una sola vez el detalle del encuadre final durante la toma.
    if (opts.sequence || opts.intro) updateTerrain(homeCam().distanceTo(new T.Vector3(0,0,.3)));
    const view = {camera, controls, homeCam, ocean, sun:sunL, hemi:hemiL, warmMeshes:[],
      hexGroups, tokens, portGroups, robber, shadowHex, morgul, eye, fxG, flock, coneShape, lowFx};
    // Instalar antes de la entrada para precalentar cada programa una vez.
    if(st.war){
      try{
        warScene=await root.WarScene({...view,scene,renderer,tower,reducedMotion},st);
        EYE_O.z=tower.g.position.z;
      }catch(error){console.warn('Camino de Mordor no disponible',error);}
    }
    if (opts.climate) {
      if (!ocean.lights.veilMap.value) ocean.lights.veilMap.value=seaMistTexture();
      if (!tower.lightning) tower.lightning=stormLight();
      if (!tower.sheets) tower.sheets=cloudLights(ocean.lights.veilMap.value.image);
      ocean.climate=opts.climate({...view,scene,renderer,tower,reducedMotion,seaWaves,
        rim:rimL});
    }
    sequence = null;
    if (opts.sequence) {
      sequence = opts.sequence(view);
      await warm(st,view.warmMeshes);
      return;
    }
    if (opts.study) opts.study(hexGroups, pieces, (fid,kind) => makePiece(fid,kind,true));
    if (opts.intro || opts.resume) {
      camera.position.copy(homeCam());
      controls.target.set(0, 0, .3);
      controls.update();
      const animate = opts.intro && !reducedMotion.matches;
      const music = animate && root.Sfx?.on ? introMusic() : null;
      if (animate) {
        tower.fade = 1;
        const render = root.Despertar.create(view, st.hexes.map(h => h.t));
        intro = { done:opts.onDone, render, elapsed:0, shownAt:Infinity };
        sequence = (dt, detail, clockTime) => {
          intro.elapsed += dt;
          if (intro.elapsed >= root.Despertar.duration) finishIntro(false);
          else render(intro.elapsed,dt,detail,clockTime);
        };
      } else {
        introEnd = -9;
        eye.k = 1;
        eyeToHex(st.robber,0);
      }
      await warm(st,view.warmMeshes);
      // Preparar el primer plano con el reloj parado, incluso con GPU lenta.
      drawFrame(0, clock.elapsedTime);
      await nextFrame();
      drawFrame(0, clock.elapsedTime);
      if (intro) {
        intro.shownAt = performance.now();
        if (music) {
          const take = intro;
          music.then(buffer => {
            if (buffer && intro === take) take.stop = root.Sfx.track(buffer,take.elapsed);
          });
        }
      } else if (opts.onDone) opts.onDone();
    } else { if (opts.fly !== false) flyIn(); if (opts.onDone) opts.onDone(); }
  }
  function clear(g) { while (g.children.length) g.remove(g.children[0]); }

  // Three r147 compila de forma síncrona. Usar muestras con la misma niebla y
  // luces permite ceder entre programas sin mover ni ocultar objetos del tablero.
  async function compileMaterials() {
    const sample = new T.Scene(), objects = [];
    sample.fog = scene.fog;
    scene.traverse(o => {
      if (o.isLight) sample.add(o.clone(false));
      if (o.material) objects.push(o);
    });
    let slice = performance.now();
    for (const o of objects) {
      const item = o.isSprite ? new T.Sprite(o.material)
        : o.isPoints ? new T.Points(o.geometry, o.material)
        : new T.Mesh(o.geometry, o.material);
      sample.add(item);
      renderer.compile(sample, camera);
      sample.remove(item);
      if (performance.now() - slice > 6) { await nextFrame(); slice = performance.now(); }
    }
  }

  // El bucle está parado y la pantalla de preparación cubre los dibujos de prueba.
  async function warm(st, warmMeshes) {
    if (!renderer) return;
    const t0 = performance.now(), hidden = [], temp = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    const add = o => { o.position.y -= 40; fxG.add(o); temp.push(o); return o; };
    warmMeshes.forEach(add);
    const markers = spotBatch('v').mesh;
    markers.count = 1;
    fxG.add(markers);
    /* una muestra de cada efecto y de cada figura de los reinos de la partida */
    add(mesh(dustGeo, new T.MeshStandardMaterial({ color: '#e8dcc0', transparent: true, opacity: 0.8 })));
    add(new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, fog: false })));
    add(new T.Sprite(new T.SpriteMaterial({ map: smokeTex, transparent: true, opacity: 0.5, depthWrite: false, fog: true })));
    { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(3), 3)); add(new T.Points(g, new T.PointsMaterial({ map: sparkTex, size: 0.1, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false }))); }
    if (st && st.players) [...new Set(st.players.map(p => p.faction))].forEach(f => ['s', 'c', 'r'].forEach(k => { try { add(makePiece(f, k)); } catch (e) { } }));
    try {
      await nextFrame();
      await compileMaterials();
      await nextFrame();
      const seen = new Set();
      scene.traverse(o => [].concat(o.material || []).forEach(m => ['map', 'emissiveMap', 'normalMap', 'alphaMap', 'envMap'].forEach(k => {
        const tx = m[k]; if (!tx || seen.has(tx) || tx.isRenderTargetTexture) return; seen.add(tx);
      })));
      let slice = performance.now();
      for (const tx of seen) {
        const im = tx.image;
        if (im && (im.width || im.complete || im.data)) renderer.initTexture(tx);
        if (performance.now() - slice > 6) { await nextFrame(); slice = performance.now(); }
      }
      await nextFrame();
      const vp = renderer.getViewport(new T.Vector4()), sc = renderer.getScissor(new T.Vector4()), test = renderer.getScissorTest();
      try {
        renderer.setViewport(0, 0, 1, 1); renderer.setScissor(0, 0, 1, 1); renderer.setScissorTest(true);
        renderer.render(scene, camera);
        if (!ocean.climate || st.presagios) prepareGlass();
      } finally {
        renderer.setViewport(vp); renderer.setScissor(sc); renderer.setScissorTest(test);
      }
      await nextFrame();
    } catch (e) { console.warn('precalentado', e); }
    finally {
      markers.count = 0;
      fxG.remove(markers);
      temp.forEach(o => fxG.remove(o));
      hidden.forEach(o => (o.visible = false));
    }
    warm.ms = Math.round(performance.now() - t0);
  }
  /* calidad adaptativa: si los fotogramas van lentos de forma sostenida, baja la resolución interna (nunca por debajo de 1) */
  let prMax = 1.75, prCur = 0, slowT = 0, frameEma = 1 / 60;
  function adapt(real) {
    if (lowFx || document.hidden || real > 0.5) return;
    frameEma += (real - frameEma) * 0.05;
    if (!prCur) prCur = renderer.getPixelRatio();
    if (frameEma > 1 / 40 && prCur > 1) { slowT += real; if (slowT > 1.5) { prCur = Math.max(1, prCur - 0.25); renderer.setPixelRatio(prCur); slowT = 0; frameEma = 1 / 50; } }
    else slowT = Math.max(0, slowT - real * 0.5);
  }

  // Un único lote de halos por mina. Su posición procede del propio mineral.
  let mineMap;
  function mineGlow(gh, ore) {
    const points=[];
    if (ore) {
      const attr=ore.geometry.attributes.position;
      for(let j=0;j<attr.count && points.length<48;j++){
        const point=new T.Vector3().fromBufferAttribute(attr,j);
        point.y+=.18;
        if(!points.some(p=>p.distanceToSquared(point)<.0144))points.push(point);
      }
    } else {
      for(const x of [-.32,0,.32])points.push(new T.Vector3(x,.58,-.12));
    }
    if(!mineMap)mineMap=softTex(64,[[0,'white'],[.24,'rgba(255,255,255,.55)'],[1,'rgba(255,255,255,0)']]);
    const mat=new T.PointsMaterial({map:mineMap,size:.74,color:0x55caff,transparent:true,
      opacity:0,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false,fog:false});
    const halo=new T.Points(new T.BufferGeometry().setFromPoints(points),mat);
    halo.renderOrder=2;
    gh.add(halo);
    pulses.push({mine:gh,mat});
  }

  function makeHex(h, i) {
    const gh = new T.Group(), H = G.H[i], tdef = TERRAIN[h.t];
    if(h.t==='sea'){gh.position.set(H.x,0,H.z);return gh;}
    gh.position.set(H.x, 0, H.z);
    const art = h.t==="mithril" ? null : custom.tiles[h.t];
    if (h.t==='mithril' && defModels.mithril) {
      defModels.mithril.traverse(source=>{
        if(!source.isMesh)return;
        const m=source.material.clone(), mesh=new T.Mesh(source.geometry,m);
        mesh.position.y=.15;
        mesh.receiveShadow=mesh.castShadow=true;
        mesh.userData.hex=i;
        gh.add(mesh);
        if(m.name==='Terreno') hexCaps[i]=hexMeshes[i]=mesh;
        if(m.name==='Mithril'){
          m.emissiveIntensity=1.72;
          mineGlow(gh,mesh);
        }
      });
    } else {
      const top = mat(tdef.top), side = mat(tdef.side);
      /* con ilustración, el prisma va sin tapas: así no hay dos caras casi coplanares peleando de lejos (z-fighting) */
      const cyl = new T.Mesh(new T.CylinderGeometry(TILE_R, TILE_R, 0.3, 6, 1, !!art), art ? side : [side, top.clone(), side]);
      cyl.position.y = 0.1; cyl.rotation.y = Math.PI / 6; cyl.receiveShadow = true; cyl.castShadow = true;
      cyl.userData.hex = i; gh.add(cyl); hexMeshes[i] = cyl;
      if (art) {
        /* la textura ya viene normalizada: hexágono regular con los vértices tocando los bordes izquierdo y derecho */
        art.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
        const cap = new T.Mesh(new T.CircleGeometry(TILE_R, 6), new T.MeshStandardMaterial({ map: art, roughness: 0.9, emissive: '#000000' }));
        cap.rotation.x = -Math.PI / 2; cap.position.y = 0.2505; cap.receiveShadow = true; cap.castShadow = true; gh.add(cap); hexCaps[i] = cap;
      } else {
        const relief = root.Terrenos.playTile(h.t==='mithril'?'mountains':h.t);
        if (relief.setDetail) {
          levelTiles.push(relief);
          relief.setDetail(fine);
        }
        gh.add(relief);
        gh.userData.relief = relief;
        hexCaps[i] = relief.children[0];
      }
      if(h.t==='mithril')mineGlow(gh,null);
    }
    if (h.n) {
      const tk = makeToken(h.n);
      const meadow = !art && h.t === 'pasture';
      tk.userData.rest = art ? 0.27 : meadow ? 0.322 : 0.331;
      tk.position.set(meadow ? 0.20 : 0, tk.userData.rest, meadow ? 0.346 : 0); tk.rotation.y = Math.PI / 2; gh.add(tk); tokens[i] = tk;
      if(h.t==='mithril' && defModels.mithril){
        tk.userData.rest=.31;
        tk.position.set(.245,.31,.4);
      }
    }
    receiveGaze(hexCaps[i].material);
    return gh;
  }


  /* fichas de número: pizarra con aro de bronce y los números dorados del usuario; 6 y 8 brillan en rojo fuego */
  const numImg = {}, tokenPaint = [];
  function loadNums() {
    let left = 11;
    const fin = () => { if (--left === 0) tokenPaint.forEach(f => f()); };
    for (let i = 0; i <= 10; i++) { const im = new Image(); im.onload = () => { numImg[i] = im; fin(); }; im.onerror = fin; im.src = 'assets/num/' + i + '.webp'; }
  }
  function drawNum(g, n, cx, cy, h) {
    const ims = (n <= 10 ? [n] : String(n).split('').map(Number)).map(d => numImg[d]);
    if (ims.some(x => !x)) return false;
    const ws = ims.map(im => im.width * h / im.height), gap = -h * 0.12, W = ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1);
    let x = cx - W / 2; ims.forEach((im, i) => { g.drawImage(im, x, cy - h / 2, ws[i], h); x += ws[i] + gap; });
    return true;
  }
  function paintToken(c, n) {
    const g = c.getContext('2d'), hot = n === 6 || n === 8;
    g.clearRect(0, 0, 256, 256);
    let gr = g.createRadialGradient(118, 100, 10, 128, 128, 128); gr.addColorStop(0, '#3d484c'); gr.addColorStop(1, '#171c1f');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    const rg = g.createLinearGradient(0, 0, 0, 256); rg.addColorStop(0, '#f0cb78'); rg.addColorStop(0.5, '#8d5f22'); rg.addColorStop(1, '#e0b25a');
    g.lineWidth = 12; g.strokeStyle = rg; g.beginPath(); g.arc(128, 128, 119, 0, 7); g.stroke();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,220,150,.35)'; g.beginPath(); g.arc(128, 128, 104, 0, 7); g.stroke();
    if (hot) { const hg = g.createRadialGradient(128, 112, 0, 128, 112, 96); hg.addColorStop(0, 'rgba(255,100,20,.6)'); hg.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = hg; g.fillRect(0, 0, 256, 256); }
    const o = document.createElement('canvas'); o.width = o.height = 256; const og = o.getContext('2d');
    if (drawNum(og, n, 128, 110, n > 9 ? 118 : 132)) {
      if (hot) { og.globalCompositeOperation = 'source-atop'; og.fillStyle = 'rgba(235,60,20,.5)'; og.fillRect(0, 0, 256, 256); }
      g.save(); g.shadowColor = hot ? 'rgba(255,110,20,.95)' : 'rgba(0,0,0,.85)'; g.shadowBlur = hot ? 22 : 8; g.shadowOffsetY = hot ? 0 : 3; g.drawImage(o, 0, 0); g.restore();
    } else {
      g.fillStyle = hot ? '#ff7a4a' : '#f0cf6a'; g.font = `700 ${hot ? 112 : 100}px Cinzel, Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 128, 112);
    }
    const pp = R.PIPS(n); g.fillStyle = hot ? '#ff8a4a' : '#e7bd62';
    for (let k = 0; k < pp; k++) { g.beginPath(); g.arc(128 + (k - (pp - 1) / 2) * 20, 206, 7, 0, 7); g.fill(); }
  }
  function makeToken(n) {
    const c = document.createElement('canvas'); c.width = c.height = 256;
    paintToken(c, n);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    tokenPaint.push(() => { paintToken(c, n); tex.needsUpdate = true; });
    if (tokenPaint.length > 40) tokenPaint.splice(0, tokenPaint.length - 40);
    const top = new T.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1 });
    const m = new T.Mesh(new T.CylinderGeometry(0.27, 0.27, 0.05, 28), [mat('#8d6a34', { flatShading: false, metalness: 0.5, roughness: 0.45 }), top, top]);
    m.castShadow = true; m.receiveShadow = true;
    return m;
  }

  function labelSprite(text, sub, col) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,24,30,.82)'; roundRect(g, 8, 8, 240, 112, 22); g.fill();
    g.strokeStyle = col || '#d4a73a'; g.lineWidth = 5; g.stroke();
    g.fillStyle = '#f4e9cc'; g.textAlign = 'center';
    g.font = '700 50px Cinzel, Georgia, serif'; g.fillText(text, 128, 64);
    g.font = '600 26px Cinzel, Georgia, serif'; g.fillStyle = col || '#d4a73a'; g.fillText(sub, 128, 100);
    const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding;
    const s = new T.Sprite(new T.SpriteMaterial({ map: tex, depthWrite: false, depthTest: false, fog: false, transparent: true }));
    s.scale.set(0.8, 0.4, 1); s.renderOrder = 20; return s;
  }
  function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function fitBoat(boat) {
    const model = customModel('boat', 0.41);
    if (!model) return;
    clear(boat);
    model.position.y = -0.045; // sumergir la quilla incluso al subir la ola
    boat.add(model);
  }

  // Una malla para las ocho rutas. El extremo junto a la costa indica
  // desde qué vértice se puede zarpar durante la colocación inicial.
  function shippingLanes() {
    const primary=new Set(G.crossings.flatMap(c=>c.legs));
    const branches=G.channel?G.E.filter(e=>e.sea&&!primary.has(e.id)&&!e.hexes.includes(G.channel)):[];
    const dots = new T.InstancedMesh(new T.CircleGeometry(.039,8),
      new T.MeshBasicMaterial({color:0xffe6a8,transparent:true,opacity:.8,depthWrite:false}),
      G.crossings.length*12+branches.length*6);
    const pose = new T.Object3D();
    pose.rotation.x = -Math.PI/2;
    let n=0;
    dots.userData.zones=[];laneDots=dots;
    for (const lane of G.crossings) {
      for (let j=0;j<12;j++) {
        const edge=G.E[lane.legs[j<6 ? 0 : 1]];
        const a=G.V[edge.a], b=G.V[edge.b];
        const t=(j%6+.5)/6;
        pose.position.set(a.x+(b.x-a.x)*t, j===0 ? .29 : .075, a.z+(b.z-a.z)*t);
        pose.scale.setScalar(j===0 ? 2.3 : 1);
        pose.updateMatrix();
        dots.userData.zones.push(edge.zone);dots.setMatrixAt(n++,pose.matrix);
      }
    }
    for(const e of branches){
      const a=G.V[e.a],b=G.V[e.b];
      for(let j=0;j<6;j++){
        const t=(j+.5)/6;
        pose.position.set(a.x+(b.x-a.x)*t,.075,a.z+(b.z-a.z)*t);
        pose.scale.setScalar(.78);pose.updateMatrix();dots.userData.zones.push(e.zone);dots.setMatrixAt(n++,pose.matrix);
      }
    }
    dots.name='Travesías';
    dots.renderOrder=2;
    dots.frustumCulled=false;
    boardG.add(dots);
  }
  function fleetShip(fid, ghost=false) {
    const g = new T.Group(), boat = new T.Group();
    const model = customModel('boat',.49,ghost ? null : fid);
    if (model) {
      model.position.y=-.045;
      if (ghost) model.traverse(o=>{ if(o.isMesh) o.material=previewGold; });
      boat.add(model);
    } else {
      boat.add(mesh(new T.BoxGeometry(.2,.1,.48), ghost ? previewGold : mat(colorOf(fid)),0,.06,0));
    }
    g.add(boat);
    if (!ghost) {
      const flag=makeBanner(fid,.69);
      g.add(flag);
      g.userData.banner=flag;
      boat.userData.bob=Math.random()*6;
      pulses.push({boat, anchor:g});
    }
    return g;
  }
  const previewGold = new T.MeshBasicMaterial({color:0xffdc77,transparent:true,opacity:.68,depthWrite:false});
  function makePort(pt) {
    const e = G.E[pt.e], g = new T.Group();
    const len = Math.hypot(e.x, e.z), dx = e.x / len, dz = e.z / len;
    [e.a, e.b].forEach(v => {
      /* embarcadero: tablón desde el vértice hasta el agua, con un poste en la punta */
      const V = G.V[v], ox = V.x + dx * 0.05, oz = V.z + dz * 0.05, tx = e.x + dx * 0.6, tz = e.z + dz * 0.6;
      const L = Math.hypot(tx - ox, tz - oz);
      const plank = mesh(new T.BoxGeometry(L, 0.03, 0.07), mat('#8a6238'), (tx + ox) / 2, 0.085, (tz + oz) / 2);
      plank.rotation.y = -Math.atan2(tz - oz, tx - ox); g.add(plank);
      g.add(mesh(new T.CylinderGeometry(0.022, 0.022, 0.2, 6), mat('#5b3f22'), tx, 0.04, tz));
    });
    const boat = new T.Group();
    if (defModels.boat) fitBoat(boat);
    else {
      const hull = mesh(new T.CylinderGeometry(0.12, 0.12, 0.42, 8, 1, false, 0, Math.PI), mat('#e8e2d0'), 0, 0.06, 0);
      hull.rotation.z = Math.PI / 2; hull.rotation.y = Math.PI / 2; hull.scale.set(1, 1, 0.6);
      const mast = mesh(new T.CylinderGeometry(0.01, 0.01, 0.35, 4), mat('#6b4a2a'), 0, 0.22, 0);
      const sail = mesh(new T.ConeGeometry(0.11, 0.26, 3), mat(pt.type === 'any' ? '#f5f0e0' : RES_COLOR[pt.type]), 0.05, 0.24, 0);
      sail.scale.z = 0.15;
      boat.add(hull, mast, sail);
    }
    boat.position.set(e.x + dx * 1.05, 0, e.z + dz * 1.05); boat.rotation.y = -Math.atan2(dz, dx) + Math.PI / 2;
    boat.userData.bob = Math.random() * 6; g.add(boat);
    pulses.push({ boat });
    const lab = pt.type === 'any' ? labelSprite('3:1', 'Puerto', '#d4a73a') : labelSprite('2:1', R.RES_NAME[pt.type], RES_COLOR[pt.type]);
    lab.position.set(e.x + dx * 0.75, 0.55, e.z + dz * 0.75); g.add(lab);
    return g;
  }

  /* ---------- figuras ---------- */
  function basePlate(col) { return mesh(new T.CylinderGeometry(0.17, 0.19, 0.035, 16), mat(col, { metalness: 0.3, roughness: 0.5 }), 0, 0.017, 0); }

  function builtin(fid, kind, col) {
    const g = new T.Group();
    const W = '#f1ede2', S = '#c9c3b5', D = '#1a1a1d', GOLD = '#d9a73a';
    if (kind === 'r') {
      g.add(mesh(new T.BoxGeometry(0.6, 0.07, 0.1), mat(col, { roughness: 0.6 }), 0, 0.035, 0));
      g.add(mesh(new T.BoxGeometry(0.62, 0.02, 0.12), mat('#3b3024'), 0, 0.005, 0));
      return g;
    }
    g.add(basePlate(col));
    const add = (geo, c, x, y, z, o) => { const m = mesh(geo, mat(c, o), x, y, z); g.add(m); return m; };
    if (fid === 'gondor') {
      if (kind === 's') {
        add(new T.BoxGeometry(0.16, 0.12, 0.13), W, -0.03, 0.095, 0);
        add(new T.ConeGeometry(0.12, 0.1, 4), '#47607a', -0.03, 0.2, 0).rotation.y = Math.PI / 4;
        add(new T.CylinderGeometry(0.04, 0.045, 0.3, 8), W, 0.08, 0.18, 0);
        add(new T.ConeGeometry(0.05, 0.08, 8), '#47607a', 0.08, 0.37, 0);
      } else {
        const rs = [0.26, 0.22, 0.18, 0.14, 0.1];
        rs.forEach((rr, k) => {
          add(new T.CylinderGeometry(rr, rr + 0.012, 0.075, 18), k % 2 ? S : W, 0, 0.07 + k * 0.075, 0);
          add(new T.CylinderGeometry(rr + 0.006, rr + 0.006, 0.012, 18), '#9b968a', 0, 0.11 + k * 0.075, 0);
        });
        const prow = add(new T.BoxGeometry(0.04, 0.34, 0.3), '#d8d2c4', 0, 0.21, 0.1); prow.rotation.y = 0;
        add(new T.CylinderGeometry(0.028, 0.035, 0.34, 8), '#fbfaf5', 0, 0.58, 0);
        add(new T.ConeGeometry(0.035, 0.06, 8), '#cfd6de', 0, 0.78, 0);
        add(new T.BoxGeometry(0.002, 0.06, 0.05), '#fbfaf5', 0.01, 0.84, 0);
      }
    } else if (fid === 'rohan') {
      const roof = (w, d, y, c) => { const geo = new T.CylinderGeometry(w, w, d, 3); geo.rotateZ(Math.PI / 2); geo.rotateX(-Math.PI / 2); const m = add(geo, c, 0, y, 0); m.scale.set(1, 0.8, 1); return m; };
      if (kind === 's') {
        add(new T.BoxGeometry(0.2, 0.11, 0.14), '#6e4a2a', 0, 0.09, 0);
        roof(0.12, 0.24, 0.2, '#d6a73c');
      } else {
        add(new T.CylinderGeometry(0.17, 0.28, 0.16, 12), '#4f7a33', 0, 0.11, 0);
        for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; add(new T.CylinderGeometry(0.012, 0.012, 0.1, 4), '#5a3d22', Math.cos(a) * 0.26, 0.09, Math.sin(a) * 0.26); }
        add(new T.BoxGeometry(0.2, 0.09, 0.12), '#6e4a2a', 0, 0.235, 0);
        roof(0.1, 0.26, 0.32, '#e8b844').material = mat('#e8b844', { metalness: 0.5, roughness: 0.35, emissive: '#3a2600' });
        add(new T.BoxGeometry(0.012, 0.16, 0.012), '#5a3d22', 0.12, 0.38, 0);
        add(new T.BoxGeometry(0.06, 0.04, 0.004), '#2f8f46', 0.15, 0.44, 0);
      }
    } else if (fid === 'mordor') {
      if (kind === 's') {
        add(new T.CylinderGeometry(0.05, 0.08, 0.28, 6), D, 0, 0.17, 0);
        for (let k = 0; k < 3; k++) { const a = k / 3 * 6.28; const c = add(new T.ConeGeometry(0.025, 0.12, 4), '#3a1010', Math.cos(a) * 0.04, 0.35, Math.sin(a) * 0.04); c.rotation.z = Math.cos(a) * 0.3; c.rotation.x = -Math.sin(a) * 0.3; }
        add(new T.BoxGeometry(0.03, 0.03, 0.01), '#ff5a1a', 0, 0.22, 0.06, { emissive: '#ff3000', emissiveIntensity: 1.5 });
      } else {
        add(new T.CylinderGeometry(0.21, 0.26, 0.1, 7), '#2a2220', 0, 0.08, 0);
        add(new T.CylinderGeometry(0.08, 0.16, 0.55, 7), D, 0, 0.4, 0);
        [-1, 1].forEach(s => { const p = add(new T.ConeGeometry(0.035, 0.24, 4), D, s * 0.05, 0.78, 0); p.rotation.z = -s * 0.18; });
        const eye = add(new T.SphereGeometry(0.04, 12, 8), '#ff7a1a', 0, 0.76, 0, { emissive: '#ff4a00', emissiveIntensity: 2.2, flatShading: false });
        eye.scale.set(0.6, 1, 0.6);
        pulses.push({ o: eye.material, base: 1.8, amp: 1, sp: 3 });
      }
    } else if (fid === 'elfos') {
      if (kind === 's') {
        add(new T.CylinderGeometry(0.035, 0.05, 0.3, 8), '#dfe6ef', 0.03, 0.18, 0);
        add(new T.SphereGeometry(0.05, 10, 8), '#e7eef6', 0.03, 0.34, 0, { flatShading: false });
        add(new T.ConeGeometry(0.03, 0.12, 8), '#c9a84a', 0.03, 0.43, 0);
        add(new T.ConeGeometry(0.06, 0.18, 6), '#d7b54b', -0.08, 0.14, 0.02);
      } else {
        add(new T.CylinderGeometry(0.045, 0.085, 0.6, 8), '#cfd4d6', 0, 0.32, 0);
        [[0.62, 0.2], [0.5, 0.17], [0.38, 0.14]].forEach(([y, rr], k) => add(new T.CylinderGeometry(rr, rr, 0.015, 14), '#f3efe2', 0, y - 0.18 + k * 0.02, 0));
        [[0, 0.68, 0, 0.2], [0.12, 0.6, 0.05, 0.14], [-0.11, 0.62, -0.06, 0.14], [0.02, 0.56, -0.13, 0.12]].forEach(([x, y, z, rr]) => {
          const c = add(new T.SphereGeometry(rr, 9, 7), '#e3b53f', x, y, z, { emissive: '#5a3c00', emissiveIntensity: 0.5 }); c.scale.y = 0.6;
        });
      }
    } else if (fid === 'isengard') {
      if (kind === 's') {
        add(new T.BoxGeometry(0.18, 0.14, 0.16), '#2a2b30', 0, 0.1, 0);
        for (let k = 0; k < 4; k++) add(new T.BoxGeometry(0.04, 0.05, 0.04), '#2a2b30', k < 2 ? -0.07 : 0.07, 0.19, k % 2 ? -0.06 : 0.06);
        add(new T.BoxGeometry(0.01, 0.06, 0.04), '#fafafa', 0, 0.1, 0.081);
      } else {
        add(new T.CylinderGeometry(0.27, 0.27, 0.07, 20, 1, true), '#5c5f66', 0, 0.07, 0).material = mat('#5c5f66', { side: T.DoubleSide });
        [[0.03, 0.03], [-0.03, 0.03], [0.03, -0.03], [-0.03, -0.03]].forEach(([x, z]) => add(new T.BoxGeometry(0.07, 0.62, 0.07), '#141417', x, 0.34, z));
        [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([x, z]) => { const h = add(new T.ConeGeometry(0.02, 0.14, 4), '#141417', x * 0.06, 0.7, z * 0.06); h.rotation.z = -x * 0.4; h.rotation.x = z * 0.4; });
      }
    } else if (fid === 'enanos') {
      if (kind === 's') {
        const d = add(new T.SphereGeometry(0.14, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#7c7f86', 0, 0.035, 0);
        add(new T.BoxGeometry(0.06, 0.08, 0.02), '#2a1a10', 0, 0.075, 0.13);
        add(new T.BoxGeometry(0.08, 0.012, 0.022), GOLD, 0, 0.12, 0.13, { metalness: 0.7, roughness: 0.3 });
      } else {
        add(new T.ConeGeometry(0.3, 0.55, 7), '#6d7078', 0, 0.3, 0);
        add(new T.ConeGeometry(0.11, 0.2, 7), '#f1f3f6', 0, 0.48, 0);
        add(new T.BoxGeometry(0.1, 0.13, 0.03), GOLD, 0, 0.1, 0.25, { emissive: '#7a4a00', emissiveIntensity: 0.9, metalness: 0.7, roughness: 0.3 });
        add(new T.BoxGeometry(0.03, 0.18, 0.03), '#8a8d93', -0.08, 0.12, 0.24);
        add(new T.BoxGeometry(0.03, 0.18, 0.03), '#8a8d93', 0.08, 0.12, 0.24);
      }
    }
    return g;
  }

  /* El color del reino tiñe la figura entera (se conserva el sombreado del modelo) para distinguir los equipos de un vistazo */
  const tintCache = {};
  function tintColor(fid) { const c = colorOf(fid); return fid === 'isengard' && !custom.colors[fid] ? '#4c4f58' : c; }
  function tinted(src, fid, k) {
    const key = src.uuid + fid + k;
    if (tintCache[key]) return tintCache[key];
    const m = src.clone(), uT = { value: new T.Color(tintColor(fid)) }, uK = { value: k };
    m.onBeforeCompile = sh => {
      sh.uniforms.uTint = uT; sh.uniforms.uTintK = uK;
      sh.fragmentShader = 'uniform vec3 uTint;\nuniform float uTintK;\n' + sh.fragmentShader.replace('#include <map_fragment>',
        '#include <map_fragment>\n  float lumT = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));\n  diffuseColor.rgb = mix(diffuseColor.rgb, uTint * (0.22 + 1.35 * lumT), uTintK);');
    };
    m.customProgramCacheKey = () => 'tint1';
    return (tintCache[key] = m);
  }
  function customModel(key, h, fid) {
    const kind = key.split(':')[1];
    const tpl = custom.models[key] || defModels[key] || (kind && defModels['*:' + kind]); if (!tpl) return null;
    const o = tpl.clone(true);
    let box = new T.Box3().setFromObject(o), size = new T.Vector3(); box.getSize(size);
    if (h === 'road' && size.z > size.x) { o.rotation.y = Math.PI / 2; o.updateMatrixWorld(true); box = new T.Box3().setFromObject(o); box.getSize(size); }
    const span = Math.max(size.x, size.z, 0.0001);
    let sc;
    if (h === 'road') sc = 0.6 / span;
    else { const s = h / Math.max(size.y, 0.0001); sc = span * s > h * 1.4 ? (h * 1.4) / span : s; }
    o.scale.multiplyScalar(sc);
    const b2 = new T.Box3().setFromObject(o), c = new T.Vector3(); b2.getCenter(c);
    o.position.x -= c.x; o.position.z -= c.z; o.position.y -= b2.min.y;
    const k = h === 'road' ? 0.72 : fid === 'gondor' ? 0.5 : 0.62;
    o.traverse(m => {
      if (!m.isMesh) return;
      m.castShadow = true; m.receiveShadow = true;
      [].concat(m.material).forEach(x => { x.side = T.DoubleSide; }); // si la reducción deja alguna cara del revés, no se ve un agujero
      if (fid && !custom.models[key]) m.material = Array.isArray(m.material) ? m.material.map(x => tinted(x, fid, k)) : tinted(m.material, fid, k);
    });
    const g = new T.Group(); g.add(o); return g;
  }

  /* estandartes: tela con el color y el emblema del reino que ondea con el viento (sombreador) */
  const FW = 0.25; const flagGeo = new T.PlaneGeometry(FW, 0.16, 12, 1); flagGeo.translate(FW / 2, 0, 0);
  const flagTime = { value: 0 }, flagMats = {}, flagCanv = {};
  function drawFlag(fid) {
    const c = flagCanv[fid] || (flagCanv[fid] = document.createElement('canvas')); c.width = 160; c.height = 104;
    const g = c.getContext('2d'), col = colorOf(fid);
    g.clearRect(0, 0, 160, 104);
    g.beginPath(); g.moveTo(0, 0); g.lineTo(160, 0); g.lineTo(136, 52); g.lineTo(160, 104); g.lineTo(0, 104); g.closePath();
    g.fillStyle = col; g.fill();
    const gr = g.createLinearGradient(0, 0, 0, 104); gr.addColorStop(0, 'rgba(255,255,255,.18)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fill();
    g.lineWidth = 7; g.strokeStyle = '#d9a73a'; g.stroke();
    if (crestImg[fid]) g.drawImage(crestImg[fid], 26, 10, 84, 84);
    return c;
  }
  function flagMat(fid) {
    if (flagMats[fid]) return flagMats[fid];
    const t = new T.CanvasTexture(drawFlag(fid)); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    const m = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: 0.75, alphaTest: 0.5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.22 });
    m.onBeforeCompile = sh => {
      sh.uniforms.uTime = flagTime;
      sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  float wF = position.x / 0.25;\n  float phF = modelMatrix[3].x * 3.1 + modelMatrix[3].z * 2.3;\n  transformed.z += sin(uTime * 6.0 - position.x * 26.0 + phF) * 0.03 * wF;\n  transformed.y += sin(uTime * 4.3 - position.x * 21.0 + phF) * 0.006 * wF - 0.012 * wF * wF;');
    };
    m.customProgramCacheKey = () => 'flag1';
    return (flagMats[fid] = m);
  }
  function redrawFlags(fid) { if (flagMats[fid]) { drawFlag(fid); flagMats[fid].map.needsUpdate = true; } }
  function makeBanner(fid, h) {
    const g = new T.Group();
    g.add(mesh(new T.CylinderGeometry(0.009, 0.011, h, 5), mat('#3b2a1a'), 0, h / 2, 0));
    g.add(mesh(new T.SphereGeometry(0.018, 8, 6), mat('#e0b14a', { metalness: 0.8, roughness: 0.3, flatShading: false }), 0, h + 0.012, 0));
    const f = new T.Mesh(flagGeo, flagMat(fid)); f.position.set(0.008, h - 0.09, 0); f.castShadow = false;
    g.add(f); return g;
  }

  // Los GLB se conservan. Se cambia el soporte y se reserva el color para el propietario.
  const enamel = {mordor:0xdf4333, elfos:0x4c9fdd, rohan:0x44bc78, isengard:0xbcbccb};

  // Extremos biselados para que las franjas no se solapen al girar 120°.
  function paving(length,width,height) {
    const x = length/2, z = width/2, b = .052;
    const shape = new T.Shape([[-x+b,-z],[x-b,-z],[x,-z+b],[x,z-b],
      [x-b,z],[-x+b,z],[-x,z-b],[-x,-z+b]].map(([u,v]) => new T.Vector2(u,v)));
    return new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false})
      .rotateX(-Math.PI/2).translate(0,-height/2,0);
  }
  const roadBase = paving(.82,.292,.035);
  const roadBand = paving(.789,.261,.029);
  function support(g,fid,road,r) {
    const color = custom.colors[fid] || enamel[fid] || colorOf(fid);
    const ink = mat(0x231e21,{roughness:.82,metalness:0,flatShading:false});
    const paint = mat(color,{emissive:color,emissiveIntensity:.34,roughness:.62,metalness:0,flatShading:false});
    const base = road ? roadBase : new T.CylinderGeometry(r+.033,r+.043,.042,32);
    const band = road ? roadBand : new T.CylinderGeometry(r+.012,r+.018,.035,32);
    g.add(mesh(base,ink,0,road?.018:.021,0),mesh(band,paint,0,road?.049:.059,0));
  }
  function makePiece(fid, kind, classic = false) {
    const col = colorOf(fid);
    const H = { s: 0.36, c: 0.7, r: 'road' }[kind];
    let g = customModel(fid + ':' + kind, H, fid), r = 0.19;
    if (g) {
      if (kind !== 'r') {
        const sz = new T.Vector3(); new T.Box3().setFromObject(g).getSize(sz);
        r = Math.max(0.19, Math.max(sz.x, sz.z) * 0.5 + 0.03);
        g.children[0].position.y += classic ? .055 : .077;
        if (classic) g.add(mesh(new T.CylinderGeometry(r - 0.015, r + 0.005, 0.055, 28), mat(col, { metalness: 0.35, roughness: 0.45 }), 0, 0.027, 0));
      } else {
        if (classic) g.add(mesh(new T.BoxGeometry(0.66, 0.035, 0.27), mat(col, { roughness: 0.55, emissive: col, emissiveIntensity: 0.12 }), 0, 0.016, 0));
        g.children[0].position.y += classic ? .024 : .063;
      }
    } else {
      g = builtin(fid, kind, col);
      if (kind !== 'r') {
        const sz = new T.Vector3(); new T.Box3().setFromObject(g).getSize(sz); r = Math.max(0.19, Math.max(sz.x, sz.z) * 0.5 + 0.02);
        g.traverse(m => { if (m.isMesh && !Array.isArray(m.material) && !(m.material.emissive && m.material.emissive.getHex())) m.material = tinted(m.material, fid, 0.42); }); // figuras provisionales: también con el color del reino
      }
      if (!classic) for (const child of g.children) child.position.y += .06;
    }
    g.userData.radius=r;
    if (!classic) support(g,fid,kind === 'r',r);
    if (kind !== 'r') {
      if (classic) {
        /* aro brillante del color del reino: se ve desde lejos aunque la figura quede de espaldas */
        const rc = fid === 'isengard' && !custom.colors[fid] ? '#9aa3b0' : col;
        const ring = new T.Mesh(new T.TorusGeometry(r + 0.004, 0.014, 6, 36), mat(rc, { emissive: rc, emissiveIntensity: 0.5, roughness: 0.4, metalness: 0.4, flatShading: false }));
        ring.rotation.x = Math.PI / 2; ring.position.y = 0.05; g.add(ring);
      }
      const b = makeBanner(fid, kind === 'c' ? 0.98 : 0.66); b.position.set(r * 0.72, 0, -r * 0.62); g.add(b); g.userData.banner = b;
    }
    return g;
  }

  function makeRobber() {
    const cm = customModel('robber', 0.62);
    if (cm) {
      /* el modelo del Nazgûl es metálico: sin reflejos se veía negro/ocre bajo el foco naranja del Ojo. Con el entorno recupera los grises de su textura */
      cm.traverse(m => { if (m.isMesh) [].concat(m.material).forEach(x => { if (envTex && x.isMeshStandardMaterial) { x.envMap = envTex; x.envMapIntensity = 1.15; x.needsUpdate = true; } }); });
      return cm;
    }
    const g = new T.Group();
    g.add(mesh(new T.ConeGeometry(0.17, 0.5, 9, 1, true), mat('#101014', { side: T.DoubleSide }), 0, 0.25, 0));
    const hood = mesh(new T.SphereGeometry(0.1, 10, 8), mat('#0c0c10'), 0, 0.53, 0); hood.scale.set(1, 1.2, 1.05); g.add(hood);
    g.add(mesh(new T.SphereGeometry(0.07, 10, 8), mat('#000000', { emissive: '#000' }), 0, 0.52, 0.045));
    const crown = mesh(new T.CylinderGeometry(0.075, 0.085, 0.05, 8, 1, true), mat('#8a8f99', { metalness: 0.8, roughness: 0.3, side: T.DoubleSide }), 0, 0.63, 0);
    g.add(crown);
    [-1, 1].forEach(s => { const a = mesh(new T.ConeGeometry(0.05, 0.3, 6), mat('#121216'), s * 0.13, 0.33, 0.02); a.rotation.z = s * 0.5; g.add(a); });
    const sword = mesh(new T.BoxGeometry(0.015, 0.34, 0.03), mat('#b8c0cc', { metalness: 0.9, roughness: 0.2 }), 0.2, 0.25, 0.05); sword.rotation.z = -0.2; g.add(sword);
    g.traverse(m => { if (m.isMesh) m.castShadow = true; });
    return g;
  }

  /* ---------- sincronización con el estado ---------- */
  function sync(st, animate) {
    st0 = st;
    mistBanks.forEach((bank,i)=>bank.sync(fogStage(st,i),animate));
    if(st.navigation)positionCorsair(st.pirate,animate);
    const fac = p => st.players[p].faction;
    for (const v in st.b) {
      const b = st.b[v], cur = pieces.v[v];
      if (cur && cur.k === b.k && cur.p === b.p){
        if(cur.wall!==b.wall || cur.metro!==b.metro){
          cur.decor?.removeFromParent();
          decorateCity(cur,fac(b.p),b);
        }
        continue;
      }
      if (cur) pieceG.remove(cur.o);
      const o = makePiece(fac(b.p), b.k), V = G.V[v];
      o.position.set(V.x, 0.25, V.z);
      o.rotation.y = Math.atan2(V.x, V.z) + Math.PI;
      o.userData.ry = o.rotation.y;
      pieceG.add(o); pieces.v[v] = { k: b.k, p: b.p, o };
      if(b.wall || b.metro)decorateCity(pieces.v[v],fac(b.p),b);
      if (animate) { drop(o, 0.25, b.k); if (b.k === 'c') after(0.55, () => sparkle(V.x, V.z, '#ffd36a', 46)); }
    }
    for (const v in pieces.v) if (!st.b[v]) { pieceG.remove(pieces.v[v].o); delete pieces.v[v]; }
    for (const e in st.r) {
      if (pieces.e[e]) continue;
      const E = G.E[e], o = E.sea ? fleetShip(fac(st.r[e])) : makePiece(fac(st.r[e]), 'r');
      o.position.set(E.x, E.sea ? 0 : .25, E.z); o.rotation.y = (E.sea ? Math.PI/2 : 0)-E.ang; o.userData.ry = o.rotation.y;
      pieceG.add(o); pieces.e[e] = { o };
      if (animate && !E.sea) drop(o, 0.25, 'r');
      if (animate && E.sea && !reducedMotion.matches) tween(.36,k=>o.scale.setScalar(.3+.7*easeInOut(k)));
    }
    for (const e in pieces.e) if (st.r[e] === undefined) { const hull=pieces.e[e].o;
      const j=pulses.findIndex(p=>p.anchor===hull);
      if(j>=0)pulses.splice(j,1);
      pieceG.remove(hull); delete pieces.e[e]; }
    // El Nazgûl solo se mueve si cambia de región (antes comparaba la posición, y el balanceo en reposo la hacía distinta en cada sync)
    const tgt = landing(st.robber);
    if (!robber.visible || robberHex < 0) { if (!intro) robber.visible = true; robberAnim++; robberFly = false; robber.position.copy(tgt); robber.rotation.y = 0; placeShadow(st.robber, !intro); if (!aim) eyeToHex(st.robber, 0); }
    else if (robberHex !== st.robber) { if (!aim || aim.hex !== st.robber) eyeToHex(st.robber, animate ? 0.9 : 0); moveRobber(tgt, animate, st.robber); if (animate) morgulFlare(); }
    robberHex = st.robber;
    tokens.forEach(tk => { if (tk && !intro) tk.visible = true; });
  }
  function landing(i) {
    const H = G.H[i], type = st0.hexes[i].t;
    const [x,y,z] = type==='mithril' ? [.61,.29,.12]
      : !hexGroups[i].userData.relief ? [.42,.25,-.15]
      : type === 'desert' ? [.48,.39,.33]
      : type === 'pasture' ? [-.22,.31,.59] : [.372,.31,-.347];
    robber.userData.rest = y;
    return new T.Vector3(H.x+x,y,H.z+z);
  }
  function placeShadow(i, show) {
    const previous=hexCaps[shadowHex.hex];
    if(previous) previous.material.userData.shade.value=0;
    shadowHex.hex=i;
    shadowHex.visible=!!show;
    shadowHex.opacity=show ? .34 : 0;
  }

  /* ---------- animaciones ---------- */
  function tween(dur, fn, done, castsShadow = false) { anims.push({ t: 0, dur, fn, done, castsShadow }); }
  const easeOutBounce = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; };
  const easeInOut = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const easeOutBack = x => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  function drop(o, y0, kind) {
    o.position.y = y0 + 2.2; o.scale.setScalar(0.4);
    tween(0.75, k => { o.position.y = y0 + 2.2 * (1 - easeOutBounce(k)); o.scale.setScalar(0.4 + 0.6 * Math.min(1, k * 1.6)); }, null, true);
    after(0.273, () => SFX('place', kind));
    dust(o.position.x, o.position.z, 0.3);
  }
  const dustGeo = new T.SphereGeometry(0.03, 5, 4);
  // Se conservan geometrías y programas ya preparados entre efectos.
  const dustPool = [], smokePool = [];
  function recycleFx(obj, pool, limit) {
    fxG.remove(obj);
    if (pool.length < limit) pool.push(obj);
    else obj.material.dispose();
  }
  function dust(x, z, delay, n, col, y) {
    after(delay || 0, () => {
      n = n || 8;
      for (let i = 0; i < n; i++) {
        const p = dustPool.pop() || mesh(dustGeo, new T.MeshStandardMaterial({transparent:true}));
        p.position.set(x,y||0.28,z);
        p.material.color.set(col || '#e8dcc0'); p.material.opacity=0.8;
        p.castShadow = false; fxG.add(p);
        const a = i / n * Math.PI * 2 + Math.random() * 0.3, d = 0.3 + Math.random() * 0.15;
        tween(0.6, k => { p.position.set(x + Math.cos(a) * k * d, (y || 0.28) + Math.sin(k * 3) * 0.06, z + Math.sin(a) * k * d); p.material.opacity = 0.8 * (1 - k); }, () => recycleFx(p,dustPool,48));
      }
    });
  }
  /* humo (sprites suaves): Mordor, rastro del Nazgûl */
  function smoke(x, y, z, o) {
    o = o || {};
    const s = smokePool.pop() || new T.Sprite(new T.SpriteMaterial({map:smokeTex, transparent:true, depthWrite:false, fog:true}));
    const m = s.material;
    m.color.set(o.col || '#2a2a2e'); m.opacity=0;
    s.position.set(x, y, z); const s0 = o.size || 0.3; s.scale.setScalar(s0); fxG.add(s);
    const vx = o.vx || (Math.random() - 0.5) * 0.15, vy = o.vy == null ? 0.35 : o.vy, vz = o.vz || (Math.random() - 0.5) * 0.15, life = o.life || 2.6, op = o.op || 0.55, grow = o.grow || 2.2;
    tween(life, k => { s.position.set(x + vx * k * life, y + vy * k * life, z + vz * k * life); s.scale.setScalar(s0 * (1 + grow * k)); m.opacity = op * Math.sin(Math.min(1, k * 1.4) * Math.PI) * (1 - k * 0.3); }, () => recycleFx(s,smokePool,32));
  }
  /* chispas doradas (ciudad nueva) */
  function sparkle(x, z, col, n, y0, power, size) {
    n = n || 40; y0 = y0 == null ? 0.6 : y0; power = power || 1; size = size || 0.16;
    const geo = new T.BufferGeometry(), pos = new Float32Array(n * 3), vel = [];
    for (let i = 0; i < n; i++) {
      pos[i * 3] = x; pos[i * 3 + 1] = y0; pos[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2, e = Math.random() * 2 - 1, sp = (0.8 + Math.random() * 1.4) * power, c = Math.sqrt(1 - e * e);
      vel.push([Math.cos(a) * c * sp, e * sp * 0.8 + 0.9 * power, Math.sin(a) * c * sp]);
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    const m = new T.PointsMaterial({ map: sparkTex, color: col, size, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const p = new T.Points(geo, m); fxG.add(p);
    let last = 0;
    tween(1.6, k => {
      const dt = (k - last) * 1.6; last = k;
      for (let i = 0; i < n; i++) { const v = vel[i]; v[1] -= 2.2 * dt; v[0] *= 0.985; v[2] *= 0.985; pos[i * 3] += v[0] * dt; pos[i * 3 + 1] += v[1] * dt; pos[i * 3 + 2] += v[2] * dt; }
      geo.attributes.position.needsUpdate = true; m.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4; m.size = size * (1 - k * 0.5);
    }, () => { fxG.remove(p); geo.dispose(); });
  }
  /* los materiales de efectos no se liberan con dispose(): si se libera el último, three.js borra su programa y el siguiente efecto lo recompila (tirón) */
  const ringGeo = new T.RingGeometry(0.9, 1.0, 6, 1);
  function ringPulse(x, z, col, grow, dur) {
    if (lowFx) return;
    const m = new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const r = new T.Mesh(ringGeo, m); r.rotation.x = -Math.PI / 2; r.position.set(x, 0.27, z); fxG.add(r);
    tween(dur || 0.6, q => { r.scale.setScalar(1 + q * (grow || 0.25)); m.opacity = 0.8 * (1 - q); }, () => fxG.remove(r));
  }
  /* Minas Morgul responde cada vez que el Nazgûl vuela: el haz se ensancha, sube un pulso de luz, chispas y onda verdes */
  function morgulFlare() {
    if (!morgul) return;
    morgul.f = 1;
    const H = G.H[morgul.i], x = H.x + morgul.crown.x, z = H.z + morgul.crown.z;
    sparkle(x, z, '#7dffb0', lowFx ? 18 : 46, morgul.crown.y + 0.13, 0.8, 0.14);
    ringPulse(H.x, H.z, '#5dff9a', 0.6, 1.1);
    after(0.25, () => ringPulse(H.x, H.z, '#2fd87a', 0.9, 1.2));
    if (!lowFx) for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; smoke(x + Math.cos(a) * 0.12, 0.36, z + Math.sin(a) * 0.12, { col: '#3f8f62', size: 0.16, vx: Math.cos(a) * 0.25, vz: Math.sin(a) * 0.25, vy: 0.3, life: 1.6, op: 0.4, grow: 2 }); }
    SFX('rumble', 0.35);
  }
  function moveRobber(tgt, animate, hex) {
    const id = ++robberAnim; // un vuelo nuevo anula el anterior
    if (!animate) { robberFly = false; robber.position.copy(tgt); robber.rotation.y = 0; placeShadow(hex, true); return; }
    robberFly = true;
    const from = robber.position.clone();
    SFX('shriek');
    tween(0.4, k => { shadowHex.opacity = 0.34 * (1 - k); });
    let lastPuff = 0;
    tween(1.3, k => {
      if (id !== robberAnim) return;
      const e = sstep(0,1,k);
      robber.position.lerpVectors(from, tgt, e);
      robber.position.y += 1.8 * Math.sin(k * Math.PI) ** 2 + Math.sin(clock.elapsedTime * 2) * .03 * e;
      robber.rotation.y = e * Math.PI * 2;
      if (k - lastPuff > 0.05 && k < 0.95) { lastPuff = k; smoke(robber.position.x, robber.position.y + 0.3, robber.position.z, { col: '#16131a', size: 0.25, vy: 0.05, life: 1.4, op: 0.7, grow: 2 }); }
    }, () => {
      if (id !== robberAnim) return; robberFly = false;
      placeShadow(hex, true); shadowHex.opacity = 0;
      tween(0.6, k => { shadowHex.opacity = 0.34 * k; });
      for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; smoke(tgt.x + Math.cos(a) * 0.2, 0.35, tgt.z + Math.sin(a) * 0.2, { col: '#120f16', size: 0.3, vx: Math.cos(a) * 0.35, vz: Math.sin(a) * 0.35, vy: 0.08, life: 1.6, op: 0.75 }); }
      SFX('thud', 0.8); shake(0.06);
    });
  }
  let shakeAmp = 0;
  function shake(a) { shakeAmp = Math.max(shakeAmp, a); }

  function flyIn() {
    const from = new T.Vector3(0, 30, 30), to = homeCam();
    camera.position.copy(from);
    tween(2.4, k => { const e = easeInOut(k); camera.position.lerpVectors(from, to, e); camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), (1 - e) * 1.2); });
  }
  function recenter() {
    zoomDistance = 0;
    const from = camera.position.clone(), to = homeCam(), tf = controls.target.clone(), tt = new T.Vector3(0, 0, 0.3);
    tween(0.9, k => { zoomDistance = 0; const e = easeInOut(k); camera.position.lerpVectors(from, to, e); controls.target.lerpVectors(tf, tt, e); });
  }

  let musicPromise;
  function introMusic() {
    return musicPromise ||= Promise.resolve().then(root.Despertar.score).catch(() => null);
  }
  // Salto y final natural dejan exactamente la misma escena lista para jugar.
  function finishIntro(silent) {
    if (!intro) return;
    const take = intro;
    take.stop?.();
    take.render(root.Despertar.duration,0,fine,clock.elapsedTime);
    take.render.release();
    intro = sequence = null;
    introEnd = simTime;
    busyT = 0;
    placeShadow(st0.robber,true);
    eyeToHex(st0.robber,0);
    controls.update();
    if (!silent && take.done) take.done();
  }

  /* ---------- dados con física (cannon.js) ----------
     La tirada la decide el motor de reglas. Cannon resuelve los choques entre los dados, el cristal y sus cuatro bordes.
     al terminar se mira qué cara del cuerpo quedó arriba y se gira el dado visual dentro del cuerpo para que esa cara sea la del resultado.
     Como el giro es una simetría del cubo, la forma que choca es idéntica: la animación es física real y el número, el correcto. */
  const DIE = 0.44, ROUND = .06, GROUND = 0.25;
  let dice = [], diceAnim = null, faceMats = null;
  let glass = null, resultTime = 0;
  /* la interfaz espera a que paren los dados (en tiempo de escena: en un móvil lento la animación dura más que el reloj) */
  function onLand(fn) { if (diceAnim) diceAnim.cbs.push(fn); else setTimeout(fn, 0); }
  function rolling() { return !!diceAnim; }
  /* valor de la cara de arriba de cada dado (para pruebas) */
  function diceTop() {
    return dice.map(h => { const m = h.children[0], q = new T.Quaternion(); m.getWorldQuaternion(q); let best = -2, v = 0; AX.forEach((a, k) => { const d = a.clone().applyQuaternion(q).y; if (d > best) { best = d; v = ORDER[k]; } }); return v; });
  }
  const ORDER = [3, 4, 1, 6, 2, 5]; // +x,-x,+y,-y,+z,-z
  const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].map(a => new T.Vector3(...a));
  function dieFaceCanvas(v) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#efe4c8'; g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#b8862e'; g.lineWidth = 10; g.strokeRect(5, 5, 118, 118);
    g.fillStyle = '#b8862e';
    const P = { 1: [[64, 64]], 2: [[36, 36], [92, 92]], 3: [[34, 34], [64, 64], [94, 94]], 4: [[36, 36], [92, 36], [36, 92], [92, 92]], 5: [[34, 34], [94, 34], [64, 64], [34, 94], [94, 94]], 6: [[38, 30], [90, 30], [38, 64], [90, 64], [38, 98], [90, 98]] }[v];
    P.forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); });
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  function getFaceMats() {
    if (faceMats) return faceMats;
    faceMats = ORDER.map(v => new T.MeshStandardMaterial({ map: (diceTex && diceTex[v] && diceTex[v].image) ? diceTex[v] : dieFaceCanvas(v), roughness: 0.45, metalness: 0.12 }));
    return faceMats;
  }
  function roundedBox(s, r, seg) {
    const g = new T.BoxGeometry(s, s, s, seg, seg, seg), p = g.attributes.position, n = g.attributes.normal, h = s / 2 - r, v = new T.Vector3(), c = new T.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i); c.set(clamp(v.x, -h, h), clamp(v.y, -h, h), clamp(v.z, -h, h));
      v.sub(c).normalize(); n.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(r).add(c); p.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  }
  let dieGeo = null;
  // Capa reutilizable entre el HUD y los modales. Y es la altura sobre el cristal.
  function prepareGlass() {
    if (glass) return;
    const layer = new T.Scene(), lens = new T.OrthographicCamera(-1,1,1,-1,.1,20);
    lens.position.y = 8;
    lens.rotation.x = -Math.PI/2;
    const sun = new T.DirectionalLight(0xffeed3,1.08);
    sun.position.set(-4,8,-5);
    layer.add(sun,new T.HemisphereLight(0xfff8ea,0x9397ac,.92));
    let out;
    try {
      out = new T.WebGLRenderer({alpha:true,antialias:true});
      out.outputEncoding = T.sRGBEncoding;
      const el = out.domElement;
      el.id = 'diceGlass';
      el.setAttribute('aria-hidden','true');
      el.hidden = true;
      document.body.appendChild(el);
    } catch (e) {
      // Si Safari limita los contextos, dibujar sobre el lienzo principal.
      out = renderer;
    }
    const ink = softTex(64,[[0,'#000'],[.46,'#000b'],[1,'#0000']]);
    const shadows = [0,1].map(() => new T.Sprite(new T.SpriteMaterial({
      map:ink, transparent:true, depthWrite:false
    })));
    const label = new T.Sprite(new T.SpriteMaterial({transparent:true,depthTest:false,depthWrite:false}));
    label.renderOrder = 2;
    label.visible = false;
    layer.add(label,...shadows);
    glass = {layer,lens,out,shadows,label};
    // Compartir la malla y dar más segmentos a la curva de los cantos.
    dieGeo = roundedBox(DIE,ROUND,20);
    const sample = new T.Mesh(dieGeo,getFaceMats());
    layer.add(sample);
    out.compile(layer,lens);
    layer.remove(sample);
  }

  function fitGlass(start=false) {
    const {out,lens} = glass, el = out.domElement;
    if (out !== renderer) el.hidden = false;
    const w = el.clientWidth || innerWidth, h = el.clientHeight || innerHeight;
    if (out !== renderer) {
      // Más detalle en Retina sin aumentar el presupuesto de píxeles en tablet.
      const ratio = Math.min(devicePixelRatio || 1, lowFx ? 1 : 2, Math.sqrt(1600000/(w*h)));
      const rw = Math.round(w*ratio), rh = Math.round(h*ratio);
      if (el.width !== rw || el.height !== rh) out.setSize(rw,rh,false);
    }
    if (start) {
      const unit = Math.min(Math.min(w,h)/2.95,220);
      glass.tray = {width:w/unit,depth:h/unit};
    }
    const {width,depth} = glass.tray;
    // Si gira a mitad de tirada, girar la cámara sin reiniciar la física ni estirar los dados.
    const turn = (w>h) !== (width>depth);
    const scale = Math.min(w/(turn ? depth : width),h/(turn ? width : depth));
    lens.rotation.set(-Math.PI/2,0,0);
    if (turn) lens.rotateZ(Math.PI/2);
    lens.right = w/(2*scale); lens.left = -lens.right;
    lens.top = h/(2*scale); lens.bottom = -lens.top;
    lens.updateProjectionMatrix();
  }
  function clearDice() {
    if (glass) {
      dice.forEach(o=>glass.layer.remove(o));
      glass.label.visible = false;
      if (glass.out !== renderer) glass.out.domElement.hidden = true;
      container.classList.remove('throwing');
    }
    dice = [];
    diceAnim = null;
    resultTime = 0;
  }
  // Cannon admite una pequeña penetración entre pasos. Limitar solo el dibujo
  // a partir de la extensión del cubo redondeado según su orientación actual.
  const dieRotation = new T.Matrix4();
  function containDie(o) {
    const m = dieRotation.makeRotationFromQuaternion(o.quaternion).elements;
    const extent = i => ROUND+(DIE/2-ROUND)*(Math.abs(m[i])+Math.abs(m[i+4])+Math.abs(m[i+8]));
    const x = glass.tray.width/2-extent(0), z = glass.tray.depth/2-extent(2);
    o.position.x = clamp(o.position.x,-x,x);
    o.position.z = clamp(o.position.z,-z,z);
  }
  function drawGlass() {
    const {layer,lens,out,shadows} = glass;
    dice.forEach((o,i)=>{
      containDie(o);
      const lift = Math.max(0,o.position.y-GROUND-DIE/2);
      const shadow = shadows[i];
      shadow.position.set(o.position.x+.025+lift*.07,GROUND,o.position.z+.035+lift*.1);
      shadow.scale.setScalar((.89+lift*.45)*o.scale.x);
      shadow.material.opacity = .68/(1+lift*1.65);
    });
    if (out !== renderer) return out.render(layer,lens);
    const auto = out.autoClear;
    out.autoClear = false;
    try { out.clearDepth(); out.render(layer,lens); }
    finally { out.autoClear = auto; }
  }

  function physicsWorld({width,depth}) {
    const C = root.CANNON, w = new C.World();
    w.gravity.set(0, -30, 0); w.broadphase = new C.NaiveBroadphase(); w.solver.iterations = 14;
    const mG = new C.Material('g'), mD = new C.Material('d'), mP = new C.Material('p');
    w.addContactMaterial(new C.ContactMaterial(mG, mD, { friction: 0.32, restitution: 0.34 }));
    w.addContactMaterial(new C.ContactMaterial(mP, mD, { friction: 0.15, restitution: 0.5 }));
    w.addContactMaterial(new C.ContactMaterial(mD, mD, { friction: 0.15, restitution: 0.5 }));
    const ground = new C.Body({ mass: 0, material: mG }); ground.addShape(new C.Plane());
    ground.quaternion.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2); ground.position.set(0, GROUND, 0); ground.userData = { k: 'g' }; w.addBody(ground);
    // Planos infinitos orientados hacia dentro, también durante el vuelo.
    for (const [x,z,angle] of [[-width/2,0,Math.PI/2],[width/2,0,-Math.PI/2],
                               [0,-depth/2,0],[0,depth/2,Math.PI]]) {
      const wall = new C.Body({mass:0,material:mP});
      wall.addShape(new C.Plane());
      wall.position.set(x,0,z);
      wall.quaternion.setFromAxisAngle(new C.Vec3(0,1,0),angle);
      wall.userData = {k:'w'};
      w.addBody(wall);
    }
    return { w, mD };
  }
  function simulateThrow(tray) {
    const C = root.CANNON, {w,mD} = physicsWorld(tray), rnd = Math.random;
    const {width,depth} = tray;
    const offset = (rnd()-.5)*width*.28;
    const drift = (rnd()-.5)*1.8;
    const cross = rnd()<.24;
    const bodies = [], events = [];
    for (let i = 0; i < 2; i++) {
      const b = new C.Body({ mass: 1, material: mD, linearDamping: 0.08, angularDamping: 0.12 });
      b.addShape(new C.Box(new C.Vec3(DIE / 2, DIE / 2, DIE / 2)));
      const sign = i ? 1 : -1;
      b.position.set(offset+sign*(.42+.12*rnd()), GROUND+1.3+rnd()*.5, depth/2-.45-rnd()*.16);
      const q = new T.Quaternion().setFromEuler(new T.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)); b.quaternion.set(q.x, q.y, q.z, q.w);
      // Variar el ángulo y compensar el recorrido en pantallas alargadas.
      const vx = drift+(cross ? -sign : sign)*(.44+rnd()*.75)*Math.min(width,5);
      const speed = 4.6+rnd()*1.8 + Math.max(0,depth-4)*.68;
      b.velocity.set(vx,1.2+rnd()*1.5,-speed);
      b.angularVelocity.set((rnd() - 0.5) * 34, (rnd() - 0.5) * 20, (rnd() - 0.5) * 34);
      b.userData = { k: 'd', i };
      const idx = i;
      b.addEventListener('collide', ev => {
        let iv = 1; try { iv = Math.abs(ev.contact.getImpactVelocityAlongNormal()); } catch (e) { }
        events.push({ t: step / 120, die: idx, o: ev.body.userData, v: iv });
      });
      w.addBody(b); bodies.push(b);
    }
    const frames = []; let step = 0, still = 0;
    const MAX = 120 * 5;
    for (step = 0; step < MAX; step++) {
      w.step(1 / 120);
      if (step % 2 === 0) frames.push(bodies.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]));
      const slow = bodies.every(b => b.velocity.norm() < 0.06 && b.angularVelocity.norm() < 0.12);
      still = slow ? still + 1 : 0;
      if (still > 24 && step > 60) break;
    }
    frames.push(bodies.map(b => [b.position.x, b.position.y, b.position.z, b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w]));
    // Reintentar si han quedado apilados o en equilibrio sobre una arista.
    const ups = bodies.map(b => {
      const q = new T.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      let best = -1, ax = 0; AX.forEach((a, k) => { const d = a.clone().applyQuaternion(q).y; if (d > best) { best = d; ax = k; } });
      return { ax, flat: best, y: b.position.y };
    });
    const ok = ups.every(u => u.flat > 0.985 && u.y < GROUND + DIE / 2 + 0.08) && still > 24;
    return { frames, events, ups, ok };
  }
  function rollDice(d) {
    const mats = getFaceMats();
    prepareGlass();
    clearDice();
    fitGlass(true);
    container.classList.toggle('throwing',glass.out !== renderer && !lowFx && !reducedMotion.matches);
    let sim = null, bestBad = 9;
    const lowY = GROUND + DIE / 2 + 0.08;
    if (!root.CANNON) sim = legacyRoll(glass.tray);
    for (let k = 0; root.CANNON && k < 10; k++) {
      const s = simulateThrow(glass.tray); if (s.ok) { sim = s; break; }
      const bad = s.ups.filter(u => u.y >= lowY).length; if (bad < bestBad) { bestBad = bad; sim = s; }
    }
    sim.ups.forEach((u, i) => {
      const holder = new T.Group(), m = new T.Mesh(dieGeo, mats);
      /* gira el dado visual para que la cara con el resultado sea la que acabó arriba */
      const want = ORDER.indexOf(d[i]);
      m.quaternion.setFromUnitVectors(AX[want], AX[u.ax]);
      holder.add(m); glass.layer.add(holder); dice.push(holder);
    });
    /* si alguno no quedó plano (caso raro), se asienta suavemente al final */
    const fin = sim.frames[sim.frames.length - 1].map((f, i) => {
      const q = new T.Quaternion(f[3], f[4], f[5], f[6]), u = sim.ups[i];
      const up = AX[u.ax].clone().applyQuaternion(q), fix = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(0, 1, 0));
      const y = GROUND + DIE / 2;
      return { p: new T.Vector3(f[0], y, f[2]), q: fix.multiply(q) };
    });
    const dur = sim.frames.length / 60;
    diceAnim = { sim, t: 0, dur, fin, ev: 0, settle: sim.ok ? 0 : 0.3, sum: d[0] + d[1], cbs: [] };
    applyDiceFrame(0);
    const total = dur + diceAnim.settle;
    busyT = Math.max(busyT, performance.now() + total * 1000 + 300);
    return total;
  }
  const qStart = new T.Quaternion(), qEnd = new T.Quaternion();
  function applyDiceFrame(t) {
    const a = diceAnim, F = a.sim.frames, f = Math.min(F.length - 1.001, t * 60), i0 = Math.floor(f), k = f - i0;
    const q0 = qStart, q1 = qEnd;
    dice.forEach((o, i) => {
      const A = F[i0][i], B = F[Math.min(F.length - 1, i0 + 1)][i];
      o.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
      q0.set(A[3], A[4], A[5], A[6]); q1.set(B[3], B[4], B[5], B[6]); o.quaternion.copy(q0).slerp(q1, k);
    });
  }
  function diceStep(dt) {
    const a = diceAnim;
    if (!a) {
      if (!dice.length) return;
      resultTime += dt;
      const k = clamp((resultTime-1.1)/.32,0,1);
      if (k >= 1) return clearDice();
      glass.label.scale.setScalar(.58*easeOutBack(Math.min(1,resultTime/.24)));
      glass.label.material.opacity = 1-k;
      dice.forEach(o=>o.scale.setScalar(1-k*k));
      return;
    }
    a.t += dt;
    if (a.t <= a.dur) applyDiceFrame(a.t);
    else if (a.t <= a.dur + a.settle) { const k = (a.t - a.dur) / a.settle; dice.forEach((o, i) => { o.position.lerp(a.fin[i].p, k); o.quaternion.slerp(a.fin[i].q, k); }); }
    const evs = a.sim.events;
    while (a.ev < evs.length && evs[a.ev].t <= a.t) {
      const e = evs[a.ev++];
      if (e.v < 0.25) continue;
      const vol = Math.min(1, e.v / 6);
      if (e.o.k !== 'd' || e.die === 0) SFX('clack',vol*(e.o.k==='d' ? 1.2 : 1));
    }
    if (a.t > a.dur + a.settle) {
      applyDiceFrame(a.dur);
      if (a.settle) dice.forEach((o,i)=>{
        o.position.copy(a.fin[i].p);
        o.quaternion.copy(a.fin[i].q);
      });
      container.classList.remove('throwing');
      sumLabel(a.sum);
      diceAnim = null;
      a.cbs.forEach(f => { try { f(); } catch (er) { console.error(er); } });
    }
  }
  // Un único lienzo por suma, incluso en partidas largas.
  const rollLabels = new Map();
  function labelMap(n) {
    if (rollLabels.has(n)) return rollLabels.get(n);
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.font = '900 88px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(20,12,4,.9)'; g.strokeText(n, 64, 70);
    const gr = g.createLinearGradient(0, 30, 0, 110); gr.addColorStop(0, n === 7 ? '#ffb07a' : '#fff0b8'); gr.addColorStop(1, n === 7 ? '#d42a00' : '#d39b2a'); g.fillStyle = gr; g.fillText(n, 64, 70);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    rollLabels.set(n,t);
    return t;
  }
  function sumLabel(n) {
    const {label,tray} = glass;
    const a = dice[0].position, b = dice[1].position;
    const x = clamp((a.x+b.x)/2,-tray.width/2+.38,tray.width/2-.38);
    const mid = (a.z+b.z)/2;
    const options = [mid,mid-.68,mid+.68,mid-1.3,mid+1.3];
    const clear = (x,z)=>[a,b].every(p=>Math.hypot(x-p.x,z-p.z)>.65);
    const z = options.find(v=>Math.abs(v)<tray.depth/2-.38 && clear(x,v));
    if (z !== undefined) label.position.set(x,1,z);
    else {
      const side = tray.width/2-.42, end = tray.depth/2-.42;
      const [u,v] = [[side,end],[-side,end],[side,-end],[-side,-end]].find(([u,v])=>clear(u,v));
      label.position.set(u,1,v);
    }
    label.material.map = labelMap(n);
    label.material.opacity = 1;
    label.scale.setScalar(.01);
    label.visible = true;
  }
  // Sin Cannon se mantiene la misma capa, el resultado y la espera hasta el aterrizaje.
  function legacyRoll(tray) {
    const frames = [];
    for (let i=0;i<=66;i++) {
      const t=1-i/66;
      const q = new T.Quaternion().setFromEuler(new T.Euler(12*t,5*t,9*t));
      frames.push([-.42,.42].map(x=>[x,GROUND+DIE/2+2*t*t,(tray.depth/2-.45)*t,q.x,q.y,q.z,q.w]));
    }
    return {frames,events:[],ups:[{ax:2},{ax:2}],ok:true};
  }

  function floatIcon(x, z, r, q, delay) {
    after(delay / 1000, () => {
      const c = document.createElement('canvas'); c.width = 128; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = RES_COLOR[r]; g.beginPath(); g.arc(64, 64, 52, 0, 7); g.fill();
      g.strokeStyle = '#f4e9cc'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#fff'; g.font = '700 46px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6;
      g.fillText('+' + q, 64, 66);
      const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
      const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
      s.scale.set(0.5, 0.5, 1); s.position.set(x, 0.5, z); fxG.add(s);
      tween(1.5, k => { s.position.y = 0.5 + k * 1.4; s.material.opacity = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3; }, () => fxG.remove(s));
    });
  }

  /* brillo de una región que produce (antes fallaba con las losetas ilustradas: el prisma no tiene tapa de color) */
  function glowHex(i, col) {
    const cap = hexCaps[i];
    if (cap) {
      cap.material.emissive.set(col);
      tween(1.6, k => { cap.material.emissiveIntensity = Math.sin(k * Math.PI) * 0.45; }, () => { cap.material.emissiveIntensity = 0; });
    } else {
      const m = hexMeshes[i]; if (!m || !Array.isArray(m.material)) return;
      const top = m.material[1]; top.emissive = new T.Color(col);
      tween(1.6, k => { top.emissiveIntensity = Math.sin(k * Math.PI) * 0.6; });
    }
    const tk = tokens[i];
    if (tk) tween(0.6, k => { tk.position.y = tk.userData.rest + Math.sin(k * Math.PI) * 0.35; tk.rotation.y = Math.PI / 2 + k * Math.PI * 2; }, null, true);
  }

  /* El Ojo de Sauron: la luz se vuelve roja un momento */
  function sauron() {
    const s0 = sunL.color.clone(), h0 = hemiL.color.clone(), red = new T.Color('#ff3a12'), dark = new T.Color('#5a1a12');
    SFX('rumble'); shake(0.04);
    tween(2.2, k => { const e = Math.sin(Math.min(1, k * 1.25) * Math.PI); sunL.color.copy(s0).lerp(red, e * 0.85); hemiL.color.copy(h0).lerp(dark, e * 0.8); sunL.intensity = SUN_POWER - e * 0.35; }, () => { sunL.color.copy(s0); hemiL.color.copy(h0); sunL.intensity = SUN_POWER; });
    if (st0) { const H = G.H[st0.robber]; for (let i = 0; i < 6; i++) smoke(H.x + (Math.random() - 0.5) * 0.6, 0.35, H.z + (Math.random() - 0.5) * 0.6, { col: '#3a0a06', size: 0.35, life: 2, op: 0.6 }); }
  }

  /* playEvents devuelve los eventos nuevos con su retraso (ms) para que la interfaz anime cartas, carteles y sonidos */
  function playEvents(st) {
    const fresh = st.ev.filter(e => e.n > lastEv);
    lastEv = Math.max(lastEv, st.evn);
    let delay = 0; const out = [];
    fresh.forEach(e => {
      if (e.k === 'roll') {
        const dur = rollDice(e.d); delay = Math.round(dur * 1000) + 250;
        if (e.d[0] + e.d[1] === 7) after(delay / 1000, () => sauron());
        out.push({ e, delay: 0, land: delay });
      } else if (e.k === 'prod') {
        const s = new Set();
        st.hexes.forEach((h, i) => { if (h.n === e.roll && !R.hidden(st,i)) s.add(i); });
        after(delay / 1000, () => s.forEach(i => glowHex(i, i === st.robber ? '#ff2200' : '#ffd36a')));
        out.push({ e, delay: delay + 350 });
      } else if (e.k === 'discover') {
        SFX('coin',.7);
        if (!reducedMotion.matches) busyT=Math.max(busyT,performance.now()+1800);
      } else if (e.k === 'robber') {
        after(0.9, () => glowHex(e.hex, '#ff2200')); out.push({ e, delay });
      } else out.push({ e, delay });
    });
    return out;
  }

  /* ---------- zonas seleccionables ---------- */
  let spotSig = '', introEnd = -9;
  const spotBatches = new Map(), markerPose = new T.Object3D();
  const hitMaterial = new T.MeshBasicMaterial({visible:false});
  function spotBatch(kind) {
    if (spotBatches.has(kind)) return spotBatches.get(kind);
    const geometry = kind === 'v' ? new T.SphereGeometry(.13,14,10)
      : kind === 'c' ? new T.TorusGeometry(.26,.04,8,24)
      : kind === 'e' ? new T.BoxGeometry(.46,.08,.14) : new T.TorusGeometry(.55,.06,8,6);
    const area = kind === 'ship' ? new T.BoxGeometry(.82,.64,.98)
      : kind === 'e' ? new T.BoxGeometry(.55,.3,.34)
      : kind === 'h' ? new T.CylinderGeometry(.85,.85,.3,6) : new T.SphereGeometry(.28,8,6);
    const material = new T.MeshStandardMaterial({color:'#ffe08a', emissive:'#ffb21a',
      emissiveIntensity:1.2, transparent:true, opacity:.85, depthWrite:false});
    const mesh = new T.InstancedMesh(geometry,material,Math.max(G.V.length,G.E.length,G.H.length));
    mesh.name = 'Selección ' + kind;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    const batch = {mesh,area};
    spotBatches.set(kind,batch);
    return batch;
  }
  let spotsSettled = false;
  const rings=new Map();
  function markSea(edge,style){
    if(!rings.has(style)){
      const radius=style==='selected'?.43:.37;
      const geo=new T.RingGeometry(radius-.065,radius,40);
      const mat=new T.MeshBasicMaterial({color:style==='origin'?0x43edff:style==='selected'?0x88ffb2:0xffce52,
        transparent:true,opacity:.96,depthWrite:false,side:T.DoubleSide,toneMapped:false});
      rings.set(style,new T.Mesh(geo,mat));
    }
    const ring=rings.get(style).clone();
    ring.rotation.x=-Math.PI/2;
    ring.position.set(edge.x,.094,edge.z);
    ring.renderOrder=5;
    spotG.add(ring);
  }
  function showSpots(kind, ids, opts={}) {
    const sig = kind + ':' + (ids || []).join(',')+':'+[opts.source,opts.from,opts.selected].join('/');
    if (sig === spotSig) return;
    spotSig = sig;
    clear(spotG); spots = [];
    if (!ids || !ids.length) return;
    // El HUD puede abrirse entre la actualización y el dibujo del mismo fotograma.
    // No exponer ni una sola instancia hasta calcular su escala de entrada.
    const {mesh,area} = spotBatch(kind);
    mesh.count = 0;
    spotG.add(mesh);
    spotsSettled = false;
    const start = Math.max(simTime, introEnd + .9);
    if(kind==='ship' && opts.from!=null)markSea(G.E[opts.from],'origin');
    for (const id of ids) {
      const p = (kind === 'e' || kind === 'ship' ? G.E : kind === 'h' ? G.H : G.V)[id];
      if(kind==='ship')markSea(p,opts.source?'origin':opts.selected===id?'selected':'target');
      if (kind === 'ship' && !opts.source) {
        const ghost = fleetShip(null,true);
        ghost.position.set(p.x,.06,p.z);
        ghost.rotation.y = Math.PI/2-p.ang;
        spotG.add(ghost);
      }
      const hit = new T.Mesh(area,hitMaterial);
      hit.position.set(p.x,kind === 'e' ? .3 : kind === 'h' ? .34 : .36,p.z);
      hit.rotation.y = kind === 'e' ? -p.ang : kind === 'h' ? Math.PI/6 : 0;
      hit.updateMatrixWorld();
      hit.userData = {kind,id,born:start+.05+Math.hypot(p.x,p.z)*.07,active:false};
      spots.push(hit);
    }
    stepSpots();
  }
  function stepSpots() {
    if (!spots.length || spotsSettled) return;
    const mesh = spotG.children[0];
    mesh.count = 0;
    spotsSettled = true;
    for (const hit of spots) {
      const data = hit.userData, kind = data.kind;
      const k = reducedMotion.matches || kind==='ship' ? 1 : sstep(0,.38,simTime-data.born);
      if (k < 1) spotsSettled = false;
      data.active = k > 0;
      if (!data.active) continue;
      if (kind === 'ship') continue;
      markerPose.position.copy(hit.position);
      markerPose.rotation.set(kind === 'c' || kind === 'h' ? Math.PI/2 : 0,kind === 'e' ? hit.rotation.y : 0,0);
      markerPose.scale.setScalar(k);
      markerPose.updateMatrix();
      mesh.setMatrixAt(mesh.count++,markerPose.matrix);
    }
    if (mesh.count) mesh.instanceMatrix.needsUpdate = true;
  }

  /* ---------- la mirada del Ojo ----------
     Haz de luz (como el foco de la película) que sale del Ojo, al fondo del tablero, y alumbra la región del Nazgûl de forma continua.
     Al mover el Nazgûl, el jugador arrastra el círculo de luz hasta la región que quiere vigilar. */
  const EYE_O = new T.Vector3(0, 6.4, -10.2);
  let eye = null, aim = null;
  // Un único campo de luz en coordenadas del mundo. Solo los materiales
  // de las superficies reciben la marca. Las fichas ocluyen el suelo.
  const gaze = { value:new T.Vector4(0,0,1,0) };
  const amberGLSL = `
    uniform vec4 uGaze;
    float amber(vec2 point) {
      float r=length((point-uGaze.xy)*uGaze.z);
      float halo=1.-smoothstep(.42,1.,r);
      float rim=1.-smoothstep(.008,.102,abs(r-.738));
      return uGaze.w*(.14*halo+.81*rim);
    }`;
  function receiveGaze(material) {
    const shade=material.userData.shade={value:0};
    material.customProgramCacheKey=()=> 'relieve-ojo-1';
    material.onBeforeCompile=shader=>{
      shader.uniforms.uGaze=gaze;
      shader.uniforms.uShade=shade;
      shader.vertexShader='varying vec3 vGround;\n'+shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\n vGround=(modelMatrix*vec4(transformed,1.)).xyz;');
      shader.fragmentShader=amberGLSL+'\nvarying vec3 vGround; uniform float uShade;\n'+
        shader.fragmentShader.replace('#include <encodings_fragment>',`
          #include <encodings_fragment>
          gl_FragColor.rgb=mix(gl_FragColor.rgb,vec3(.02,0.,.04),uShade);
          if(uGaze.w>0.) {
            // Evitar franjas verticales en murallas y caras escarpadas.
            float rake=smoothstep(.04,.77,dot(normal,viewMatrix[1].xyz));
            float height=1.-smoothstep(.40,.93,vGround.y);
            float light=amber(vGround.xz)*rake*height;
            gl_FragColor.rgb+=light*vec3(1.,.72,.29)*(1.-gl_FragColor.rgb*.76);
          }
        `);
    };
  }
  function updateGaze() {
    const cap=hexCaps[shadowHex.hex];
    if(cap) cap.material.userData.shade.value=shadowHex.visible ? shadowHex.opacity : 0;
    gaze.value.set(eye.pos.x,eye.pos.z,1/Math.max(.05,eye.radius),eye.g.visible ? eye.power : 0);
  }
  function makeEyeBeam() {
    const g = new T.Group(); g.visible = false;
    const cm = new T.ShaderMaterial({
      uniforms: { uT:{value:0}, uA:{value:.3}, uC:{value:new T.Color('#ff8a2a')}, uLean:{value:new T.Vector2()} },
      vertexShader:`
        varying float vH;
        varying vec2 vRadial;
        varying vec3 vRay;
        void main(){
          float angle=uv.x*6.2831853;
          vRadial=vec2(cos(angle),sin(angle));
          vH=uv.y;
          vec4 world=modelMatrix*vec4(position,1.);
          vRay=cameraPosition-world.xyz;
          gl_Position=projectionMatrix*viewMatrix*world;
        }`,
      fragmentShader:`
        uniform float uT,uA;
        uniform vec3 uC;
        uniform vec2 uLean;
        varying float vH;
        varying vec2 vRadial;
        varying vec3 vRay;
        void main(){
          // Proyectar el rayo sobre cada sección del cono oblicuo. En sus
          // bordes la cuerda se anula, incluso al mirar desde arriba.
          vec2 crossRay=vRay.xz-vRay.y*uLean;
          float chord=dot(vRadial,crossRay)/max(.001,length(crossRay));
          float body=chord*chord;
          float dust=.86+.14*sin(vH*46.-uT*5.)*sin(vH*13.+uT*1.7);
          float fade=smoothstep(.02,.25,vH)*(.48+.52*vH);
          float power=uA*fade*dust*body*(.52+.32*body);
          gl_FragColor=vec4(mix(uC,vec3(1.,.54,.18),.52*body),power);
        }`,
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
    });
    /* cono oblicuo: arriba un aro pequeño en el Ojo, abajo el círculo del suelo (horizontal). Así el haz acaba justo sobre el tablero
       y no lo corta en diagonal (un cilindro recto inclinado se metía por debajo de la loseta en una mitad y flotaba en la otra) */
    const NR = 40, NL = 10, cg = new T.BufferGeometry(), cuv = [], cidx = [];
    for (let j = 0; j <= NL; j++) for (let i = 0; i <= NR; i++) cuv.push(i / NR, j / NL);
    for (let j = 0; j < NL; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; cidx.push(a, b, a + 1, b, b + 1, a + 1); }
    cg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((NR + 1) * (NL + 1) * 3), 3));
    cg.setAttribute('uv', new T.Float32BufferAttribute(cuv, 2)); cg.setIndex(cidx);
    const cone = new T.Mesh(cg, cm); cone.renderOrder = 5; cone.frustumCulled = false; cone.userData.n = [NR, NL];
    const em = new T.SpriteMaterial({ map: sparkTex || softTex(32, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,200,80,0)']]), color: '#ff6a18', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const eyeS = new T.Sprite(em); eyeS.scale.setScalar(1.3); eyeS.position.copy(EYE_O); eyeS.renderOrder = 7;
    const halo = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: '#ff2a00', transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    halo.scale.setScalar(4.2); halo.position.copy(EYE_O); halo.renderOrder = 6;
    const light = new T.SpotLight('#ffa64d', 0, 0, 0.16, 0.6, 1.2);
    // Mantener el número de luces evita compilar dos variantes.
    g.add(cone); scene.add(g, light, light.target);
    eye = { g, radius:.92, power:0, cone, cm, eyeS, halo, light, pos: new T.Vector3(0, 0.262, 0), r: 0.92, k: 0 };
    makeTower();
    // Incluir el material del iris en el precalentado, incluso al continuar.
    root.Despertar?.irisFrame(eye,camera,EYE_O,0,1,0,reducedMotion.matches);
  }
  // La corona se modela en coordenadas del Ojo. Un solo buffer para la
  // piedra, las aristas de las agujas y las saeteras iluminadas.
  function crownMesh() {
    const points=[], heat=[];
    function face(a,b,c,ember) {
      points.push(...a,...b,...c);
      heat.push(ember,ember,ember);
    }
    // Perfil por pisos [altura, radio horizontal, fondo, eje x, eje z].
    function loft(n,rows,ember=0) {
      let prev;
      for(const [y,rx,rz=rx,x=0,z=0] of rows){
        const ring=Array.from({length:n},(_,i)=>{
          const a=i*2*Math.PI/n;
          return [x+rx*Math.sin(a),y,z+rz*Math.cos(a)];
        });
        if(prev)for(let i=0;i<n;i++){
          const j=(i+1)%n;
          face(prev[i],prev[j],ring[i],ember);
          if(rx>0)face(ring[i],prev[j],ring[j],ember);
        }
        prev=ring;
      }
    }
    loft(16,[[-4,.88],[-2.2,.72],[-1.42,.70],[-1.24,.84],[-1.20,.85],
      [-1.17,.77],[-1.03,.82],[-.96,.97],[-.89,.97],[-.87,.85],
      [-.81,.86],[-.78,.93],[-.74,.90],[-.69,.75],[-.56,.64],[-.51,0]]);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8, x=Math.sin(a), z=Math.cos(a);
      const h=i%2 ? -.43 : -.24;
      loft(5,[[-3.45,.115,.115,.81*x,.81*z],[-1.36,.1,.1,.76*x,.76*z],
        [-.94,.13,.13,.93*x,.93*z],[-.69,.077,.077,.94*x,.94*z],
        [h,.001,.001,1.01*x,1.01*z]]);
      if(i%2){
        loft(4,[[-1.99,.016,.016,.73*x,.73*z],[-1.51,.026,.026,.73*x,.73*z],
          [-1.44,.001,.001,.73*x,.73*z]],.72);
      }
    }
    for(const d of [-1,1]){
      // Dos garras biseladas se cierran alrededor del iris.
      loft(8,[[-1.32,.19,.28,d*.62],[-.8,.34,.37,d*.64],[-.51,.29,.30,d*.71],
        [-.17,.163,.22,d*.79],[.14,.109,.155,d*.827],
        [.55,.058,.094,d*.858],[1.04,.002,.003,d*.823]]);
      for(const side of [-1,1]){
        loft(5,[[-1.16,.114,.11,d*.69,side*.44],[-.74,.162,.13,d*.69,side*.38],
          [-.45,.12,.08,d*.752,side*.31],[.29,.002,.002,d*.84,side*.106]]);
        loft(5,[[-1.65,.084,.085,d*.87,side*.39],[-.89,.116,.12,d*1.01,side*.31],
          [-.6,.089,.078,d*1.052,side*.27],[-.09,.002,.002,d*1.11,side*.25]]);
      }
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
    geo.setAttribute('heat',new T.Float32BufferAttribute(heat,1));
    geo.computeVertexNormals();
    const material=new T.ShaderMaterial({
      uniforms:{mist:{value:new T.Color(HORIZON)},fire:{value:1},fade:{value:1},time:{value:0}},
      vertexShader:`
        attribute float heat;
        varying vec3 vP, vN;
        varying float vHeat;
        void main(){
          vP=position;vN=normal;vHeat=heat;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader:`
        varying vec3 vP, vN;
        varying float vHeat;
        uniform vec3 mist;
        uniform float fire, fade, time;
        void main(){
          vec3 n=normalize(vN);
          float rim=pow(max(0.,dot(n,normalize(vec3(-.84,.32,.32)))),3.);
          float iron=.14+.25*max(n.y,0.)+rim;
          float ember=max(0.,dot(n,normalize(-vP)))*exp(-2.2*length(vP));
          vec3 stone=vec3(.028,.036,.055)*iron;
          stone+=vec3(1.,.165,.019)*fire*(ember*1.85+vHeat);
          float y=vP.y+.12*sin(vP.x*3.1+time*.33)+.09*sin(vP.z*4.-time*.23);
          float clearAir=smoothstep(-3.1,-.77,y);
          vec3 fog=mist+vec3(.009,.009,.014)*smoothstep(-3.6,-1.7,y);
          gl_FragColor=vec4(mix(fog,stone,clearAir),fade*smoothstep(-3.55,-1.35,y));
          #include <encodings_fragment>
        }`,
      transparent:true,depthWrite:true
    });
    const mesh=new T.Mesh(geo,material);
    mesh.name='Corona de Barad-dûr';
    mesh.renderOrder=3;
    return mesh;
  }
  let tower=null;
  function makeTower(){
    const g=new T.Group(), model=crownMesh(), clouds=[];
    g.position.copy(EYE_O);
    g.add(model,eye.halo,eye.eyeS);
    eye.halo.position.set(0,0,0);
    eye.eyeS.position.set(0,0,0);
    // Velos delante de la base y contraluz rojizo detrás de las agujas.
    for(let i=0;i<12;i++){
      const back=i<3;
      const mat=new T.SpriteMaterial({map:smokeTex,color:back?'#912e14':i%3?HORIZON:'#1c202c',
        transparent:true,depthWrite:false,toneMapped:false,fog:false});
      const veil=new T.Sprite(mat);
      // El agua es transparente, pero su alfa llega a 1. Pintar el halo
      // después del mar evita que su borde lejano recorte el contraluz.
      // Mar (1) → contraluz (2) → corona (3) → niebla frontal (4) → haz (5).
      veil.renderOrder=back?2:4;
      veil.userData={back,phase:i*2.4,y:back?-.1:-1.55-(i%5)*.51,width:back?5.4:5+i%4};
      clouds.push(veil);g.add(veil);
    }
    scene.add(g);
    tower={g,clouds,model,fade:1};
  }
  // Una descarga lejana vista a través de la niebla. Se genera una sola vez
  // y se proyecta detrás de la corona, sin iluminar la interfaz ni las fichas.
  function stormLight() {
    const n=192, data=new Uint8Array(n*n*4);
    let seed=381;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    const line=new Float32Array(n);
    let x=93;
    for(let j=0;j<n;j++){
      x+=3*(random()-.5);
      line[j]=x+6*Math.sin(j*.13)+3*Math.sin(j*.32);
    }
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const dx=i-line[j], dy=j-93;
      const cloud=Math.exp(-((i-96)**2+1.6*dy*dy)/2360);
      const bolt=Math.exp(-Math.abs(dx)*.73)+.35*Math.exp(-Math.abs(dx)*.14);
      const fork=Math.exp(-Math.abs(dx-.79*(j-85)-2*Math.sin(j*.43))*.7)*sstep(85,92,j);
      const k=(i+j*n)*4;
      data[k]=data[k+1]=data[k+2]=255;
      data[k+3]=255*Math.min(1,cloud*(.38+.065*Math.sin(i*.11+j*.08)+bolt+.52*fork)*
        sstep(0,22,Math.min(i,j,n-1-i,n-1-j)));
    }
    const map=new T.DataTexture(data,n,n);
    map.magFilter=map.minFilter=T.LinearFilter;
    map.needsUpdate=true;
    const sprite=new T.Sprite(new T.SpriteMaterial({map,color:'#afceff',transparent:true,
      opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false}));
    sprite.renderOrder=2;
    sprite.visible=false;
    tower.g.add(sprite);
    return sprite;
  }
  // Dos zonas del mismo banco se iluminan en cascada. El borde se apaga
  // antes de llegar al límite de la textura incluso al acercar la cámara.
  function cloudLights({width:n,data:noise}){
    const rgba=new Uint8Array(n*n*4);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const k=4*(i+n*j), a=noise[k]/255;
      const b=noise[4*((3*i)%n+n*((3*j)%n))]/255;
      const r=Math.hypot((2*i+1)/n-1,(2*j+1)/n-1);
      rgba[k]=rgba[k+1]=rgba[k+2]=255;
      rgba[k+3]=255*(1-sstep(.04,1,r))*(.21+.53*a+.26*b);
    }
    const map=new T.DataTexture(rgba,n,n);
    map.magFilter=map.minFilter=T.LinearFilter;
    map.needsUpdate=true;
    return ['#b2d8ff','#d7dbff'].map(color=>{
      const sp=new T.Sprite(new T.SpriteMaterial({map,color,transparent:true,
        opacity:0,depthWrite:false,blending:T.AdditiveBlending,fog:false,toneMapped:false}));
      sp.visible=false;
      sp.renderOrder=2;
      tower.g.add(sp);
      return sp;
    });
  }
  function sheetStep(dt,bolt) {
    const t=tower.sheetTime=bolt ? 0 : tower.sheetTime+dt;
    if(t<0)return;
    if(bolt || t<dt){
      const k=++tower.pulseIndex;
      const x=bolt ? tower.lightning.position.x : 5.2*Math.sin(2.34*k);
      const y=bolt ? tower.lightning.position.y : .96*Math.cos(k*1.63)-.38;
      tower.brightness=bolt ? .39 : .21+.09*Math.sin(4.1*k);
      tower.sheets.forEach((sp,i)=>{
        sp.position.set(x*(1+.58*i),y-.64*i,-2.05-i*.6);
        sp.scale.set(9.4+1.6*Math.cos(k+i),4.4+.88*Math.sin(1.7*k+i),1);
        sp.material.rotation=.22*Math.sin(k*1.41+i*3);
      });
    }
    for(let i=0;i<2;i++){
      const sp=tower.sheets[i], age=t-.21*i;
      const pulse=sstep(0,.14+.08*i,age)*(1-sstep(.16,1.08+.22*i,age));
      sp.material.opacity=tower.fade*tower.brightness*pulse*(i ? .68 : 1);
      sp.visible=sp.material.opacity>.002;
    }
    if(t>=1.55){
      // Dejar que se apague la luz antes de mover el foco al siguiente rayo.
      const untilBolt=-tower.stormTime;
      const wait=1.66+.72*Math.cos(tower.pulseIndex*2.7);
      tower.sheetTime=untilBolt<2.5 ? -untilBolt : -Math.min(wait,untilBolt-1.6);
    }
  }
  function stormStep(dt,enabled) {
    const sp=tower.lightning;
    if(!sp)return;
    sp.visible=false;
    if(!enabled){
      tower.stormTime=Math.min(-4,tower.stormTime);
      tower.sheetTime=-1.4;
      for(const sheet of tower.sheets)sheet.visible=false;
      return;
    }
    const prev=tower.stormTime, t=tower.stormTime+=dt;
    if(prev<0 && t>=0){
      const k=++tower.strike;
      sp.position.set((k%2?1:-1)*(2.9+.7*Math.sin(k*3.7)),.48*Math.sin(k*1.9),-1.6);
      sp.scale.set(6.7,4.2+.65*Math.cos(k),1);
      sp.material.rotation=.45*Math.sin(k*2.7);
    }
    sheetStep(dt,prev<0 && t>=0);
    if(t<0)return;
    if(t<.86){
      sp.visible=true;
      sp.material.opacity=(tower.strike%2 ? .59 : .43)*sstep(0,.085,t)*Math.exp(-3.85*Math.max(0,t-.085))*
        (1-sstep(.53,.86,t))*tower.fade;
    }
    if(tower.strike%2 && prev<.72 && t>=.72)SFX('thunder');
    if(t>=1) tower.stormTime=-7-2*Math.sin(2.4*tower.strike);
  }
  function towerStep(t,dt){
    if(!tower)return;
    const dx=camera.position.x-controls.target.x, dz=camera.position.z-controls.target.z;
    // Evita que la torre se interponga entre la cámara y las fichas.
    const facing=dz/(Math.hypot(dx,dz)||1);
    tower.fade+=(clamp((facing+.14)*4,0,1)-tower.fade)*Math.min(1,dt*4);
    const progress=finale?.progress || 0;
    // Cambiar de encuadre en el punto negro del fundido, sin cruzar el tablero.
    const f=progress>.5 ? sstep(.5,.96,progress) : tower.fade*(1-sstep(0,.5,progress));
    const coastal=ocean.lights.lindon.value>.5 && f>.85;
    const storm=ocean.climate ? ocean.climate.storm || (!!st0.presagios && coastal) : coastal;
    stormStep(dt,storm && !sequence && !finale && !reducedMotion.matches);
    tower.g.visible=f>.01;
    if(!tower.g.visible)return;
    const clock=reducedMotion.matches?0:t;
    const pulse=.96+.056*Math.sin(clock*2.8)+.035*Math.sin(clock*10);
    const silver=ocean.lights.lindon.value>.5;
    const u=tower.model.material.uniforms;
    u.fade.value=f;u.time.value=clock;u.fire.value=pulse;
    tower.model.material.depthWrite=f>.96;
    for(const sp of tower.clouds){
      const {back,phase,y,width}=sp.userData;
      const a=phase+clock*(back ? .11:.165);
      sp.position.set(Math.sin(a)*(back ? .78:1.55),y+.21*Math.cos(a*1.25),back?-1.35:1.35);
      sp.scale.set(width,back?width*.87:1.8+.4*Math.sin(a),1);
      if (silver && !back) {
        // Velos finos frente a la piedra, por debajo del iris y el haz.
        sp.position.x*=1.56;
        sp.position.y+=.63;
        sp.scale.x*=1.42;
        sp.scale.y*=1.24;
      }
      sp.material.opacity=f*(back ? .32*pulse : silver ? .19 : .69);
      sp.material.rotation=.086*Math.cos(a);
    }
    eye.halo.material.opacity=.29*pulse*f;
    if(!sequence && root.Despertar){
      root.Despertar.irisFrame(eye,camera,tower.g.position,clock,pulse,Math.tanh(eye.pos.x*.56),reducedMotion.matches);
      eye.eyeS.material.opacity=f;
    }
  }
  /* coloca el haz: círculo en el suelo, cono desde el Ojo hasta él */
  function eyeAt(x, z) {
    if (!eye) return;
    const P = eye.pos.set(x, 0.262, z); eye.radius = eye.r;
    const L = P.distanceTo(EYE_O);
    coneShape(P, eye.r * 0.97 * (0.15 + 0.85 * eye.k), eye.k);
    eye.light.position.copy(EYE_O); eye.light.target.position.copy(P); eye.light.angle = Math.atan(eye.r * 0.9 / L);
  }
  /* rellena el cono oblicuo: k (0-1) = cuánto ha bajado el haz desde el Ojo (entrada suave al terminar de montar el tablero) */
  const cv = new T.Vector3(), cw = new T.Vector3();
  function coneShape(P, r, k, origin = EYE_O) {
    const geo = eye.cone.geometry, pos = geo.attributes.position, [NR, NL] = eye.cone.userData.n;
    const dy = Math.max(.001,origin.y-P.y);
    eye.cm.uniforms.uLean.value.set((origin.x-P.x)/dy,(origin.z-P.z)/dy);
    const r0 = 0.07, bot = cw.copy(origin).lerp(P, Math.max(0.02, k));
    for (let j = 0; j <= NL; j++) {
      const v = j / NL; // 0 = suelo, 1 = Ojo
      cv.copy(bot).lerp(origin, v); const rr = r + (r0 - r) * v;
      for (let i = 0; i <= NR; i++) { const a = i / NR * Math.PI * 2; pos.setXYZ(j * (NR + 1) + i, cv.x + Math.cos(a) * rr, cv.y, cv.z + Math.sin(a) * rr); }
    }
    pos.needsUpdate = true; geo.computeBoundingSphere();
  }
  function eyeToHex(i, dur) {
    if (!eye || i < 0 || !G.H[i]) return;
    const H = G.H[i], from = eye.pos.clone(), id = (eye.mv = (eye.mv || 0) + 1);
    if (!dur || !eye.g.visible) { eyeAt(H.x, H.z); return; }
    tween(dur, k => { if (eye.mv !== id) return; const e = easeInOut(k); eyeAt(from.x + (H.x - from.x) * e, from.z + (H.z - from.z) * e); });
  }
  function nearestHex(x, z, ids) {
    let best = -1, bd = 1e9; ids.forEach(i => { const H = G.H[i], d = Math.hypot(H.x - x, H.z - z); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  /* modo apuntar: ids = regiones válidas (o null para salir) */
  function aimEye(ids) {
    if (!eye) return;
    if (!ids || !ids.length) { if (aim) { aim = null; eye.r = 0.92; if (st0) eyeToHex(st0.robber, 0.35); } return; }
    if (aim && aim.ids.join() === ids.join()) return;
    aim = { ids, hex: -1, drag: false };
    eye.r = 0.98; eye.g.visible = true;
    if (st0) eyeToHex(st0.robber, 0);
  }
  function aimSet(i) {
    aim.hex = i;
    if (i >= 0) SFX('tok', 0.5);
    if (onPick) onPick('aim', i);
  }

  function setupPick() {
    const el = renderer.domElement, ray = new T.Raycaster(), v2 = new T.Vector2(), plane = new T.Plane(new T.Vector3(0, 1, 0), -0.26), gp = new T.Vector3();
    let down = null;
    const ground = e => {
      const r = el.getBoundingClientRect();
      v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v2, camera); return ray.ray.intersectPlane(plane, gp) ? gp : null;
    };
    /* arrastrar la mirada del Ojo (fase de captura: va antes que OrbitControls y así la cámara no gira) */
    el.addEventListener('pointerdown', e => {
      if (!aim || intro || !e.isPrimary) return;
      const p = ground(e); if (!p) return;
      if (Math.hypot(p.x - eye.pos.x, p.z - eye.pos.z) < eye.r * 1.15) {
        aim.drag = { id: e.pointerId, dx: eye.pos.x - p.x, dz: eye.pos.z - p.z }; controls.enabled = false;
        try { el.setPointerCapture(e.pointerId); } catch (_) { }
        SFX('whoosh', 0.35);
      }
    }, true);
    el.addEventListener('pointermove', e => {
      if (!aim || !aim.drag || e.pointerId !== aim.drag.id) return;
      const p = ground(e); if (!p) return;
      let x = p.x + aim.drag.dx, z = p.z + aim.drag.dz; const d = Math.hypot(x, z); const limit = st0?.lindon ? 8.6 : 4.2; if (d > limit) { x *= limit / d; z *= limit / d; }
      eye.mv = (eye.mv || 0) + 1; eyeAt(x, z);
      const H = G.H[nearestHex(x, z, aim.ids)];
      aim.near = Math.hypot(H.x - x, H.z - z) < 1.2;
    });
    const endDrag = e => {
      if (!aim || !aim.drag || e.pointerId !== aim.drag.id) return false;
      aim.drag = false; controls.enabled = true;
      const h = nearestHex(eye.pos.x, eye.pos.z, aim.ids), H = G.H[h];
      if (Math.hypot(H.x - eye.pos.x, H.z - eye.pos.z) < 1.2) { eyeToHex(h, 0.18); aimSet(h); }
      else if (aim.hex >= 0) eyeToHex(aim.hex, 0.3);
      else if (st0) eyeToHex(st0.robber, 0.3);
      return true;
    };
    el.addEventListener('pointercancel', e => { down = null; endDrag(e); });
    el.addEventListener('pointerdown', e => { down = e.isPrimary && e.button === 0 && (!intro || e.timeStamp >= intro.shownAt) ? { x: e.clientX, y: e.clientY, t: performance.now(), intro } : null; });
    el.addEventListener('pointerup', e => {
      if (endDrag(e)) { down = null; return; }
      if (!down) return;
      const started = down.intro;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
      if (moved > 10 || dt > 700) return;
      if (started || intro) { if (started && started === intro) finishIntro(false); return; }
      if (aim) { // un toque en una región también lleva allí la mirada
        const p = ground(e); if (!p) return;
        const h = nearestHex(p.x, p.z, aim.ids), H = G.H[h];
        if (Math.hypot(H.x - p.x, H.z - p.z) < 0.9) { eyeToHex(h, 0.35); aimSet(h); }
        return;
      }
      if (!spotG.children.length) return;
      const r = el.getBoundingClientRect();
      v2.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(v2, camera);
      // Usar el centro más cercano en pantalla cuando dos zonas táctiles se pisan.
      if(spots[0]?.userData.kind==='ship'){
        let pick=null, best=26;
        for(const target of spots){
          if(!target.userData.active)continue;
          const {x,z}=target.position;
          for(const y of [.09,.34]){
            const pt=project(x,y,z),d=Math.hypot(pt.x-e.clientX,pt.y-e.clientY);
            if(d<best){best=d;pick=target.userData.id;}
          }
        }
        if(pick!=null){onPick?.('ship',pick);return;}
      }
      const hit = ray.intersectObjects(spots.filter(hit => hit.userData.active), false)[0];
      if (hit && onPick) onPick(hit.object.userData.kind, hit.object.userData.id);
    });
  }

  /* ---------- bucle ---------- */
  const camOff = new T.Vector3();
  function loop() {
    if (frozen) return;
    const real = clock.getDelta();
    if (document.hidden) return;
    if (!sequence || controls.enabled) adapt(real);
    drawFrame(Math.min(real, 0.05), clock.elapsedTime);
  }
  function updateTerrain(distance) {
    if (!levelTiles.length || (sequence && !controls.enabled)) return;
    const width = viewportHeight / (distance * Math.tan(camera.fov * Math.PI / 360));
    const next = root.Terrenos.detailAt(width,shortSide,fine);
    if (fine !== next) {
      fine = next;
      for (const tile of levelTiles) tile.setDetail(fine);
      if (!lowFx) renderer.shadowMap.needsUpdate = true;
    }
    if (flock && !sequence) flock.update(reducedMotion.matches ? 0 : simTime,fine,true,!!intro);
  }

  // Solo el último tramo de la pinza añade inclinación. El gesto de giro
  // sigue controlando el ángulo y un giro sin cambio de radio no lo altera.
  let zoomDistance = 0, zoomTilt = 0, finale = null;
  const orbitOffset = new T.Vector3(), spherical = new T.Spherical();
  function approach() {
    const distance = controls.getDistance();
    if (!zoomDistance || (distance >= 9.5 && zoomDistance >= 9.5)) zoomTilt = 0;
    if (zoomDistance && distance !== zoomDistance && !reducedMotion.matches && !aim) {
      const amount = sstep(4.5,9.5,zoomDistance) - sstep(4.5,9.5,distance);
      if (Math.abs(amount) > 1e-6) {
        spherical.setFromVector3(orbitOffset.subVectors(camera.position,controls.target));
        const home = homeCam(), angle = Math.atan2(home.z-.3,home.y);
        // Si el jugador ya había bajado la cámara, devolver solo el
        // ángulo realmente añadido antes de llegar al tope del control.
        const delta = Math.max(-zoomTilt, amount*(controls.maxPolarAngle-angle));
        const before = spherical.phi;
        spherical.phi = clamp(before + delta,controls.minPolarAngle,controls.maxPolarAngle);
        zoomTilt = Math.max(0,zoomTilt+spherical.phi-before);
        camera.position.copy(controls.target).add(orbitOffset.setFromSpherical(spherical));
        camera.lookAt(controls.target);
      }
    }
    zoomDistance=distance;
  }

  function startFinale() {
    if (!ocean || !running || reducedMotion.matches) return null;
    endFinale();
    const offset=camera.position.clone().sub(controls.target);
    finale={ camera, scene, lights:ocean.lights, start:simTime, progress:0,
      from:camera.position.clone(), target:controls.target.clone(), enabled:controls.enabled, zoomTilt,
      rotation:controls.autoRotate, yaw:Math.atan2(offset.x,offset.z),
      frame:null, dispose:null, pixelRatio:()=>renderer.getPixelRatio() };
    controls.enabled=false;
    controls.autoRotate=false;
    return finale;
  }

  function endFinale() {
    if (!finale) return;
    const f=finale;
    f.dispose?.();
    f.lights.flash.value.forEach(v=>v.set(0,0,0,0));
    f.lights.cinema.value=0;
    camera.position.copy(f.from);
    controls.target.copy(f.target);
    controls.enabled=f.enabled;
    controls.autoRotate=f.rotation;
    camera.lookAt(controls.target);
    camera.updateMatrixWorld();
    zoomDistance=controls.getDistance();
    zoomTilt=f.zoomTilt;
    if(tower){
      tower.g.position.copy(EYE_O);
      tower.g.rotation.y=0;
      tower.g.scale.setScalar(1);
    }
    container.classList.toggle('maqueta',false);
    finale=null;
  }

  // Pendiente de la tangente desde la cámara a la parábola del océano.
  function horizonHeight(distance,height,pitch,fov,curve) {
    const run=distance+SHELF;
    const drop=Math.sqrt(run*run+height/curve)-run;
    return .5+.5*Math.tan(pitch-Math.atan(2*curve*drop))/Math.tan(fov*Math.PI/360);
  }

  // La corona se ve a distancia constante en el tercio izquierdo, incluso
  // si el jugador acabó mirando al sur. El origen del haz no se modifica.
  function frameFinale(f,skyline) {
    if(tower && f.progress>.5){
      const depth=31, half=depth*Math.tan(camera.fov*Math.PI/360);
      const x=f.wide ? .095 : .10;
      const y=skyline+(f.wide ? .103 : .052);
      tower.g.position.set((2*x-1)*half*camera.aspect,(2*y-1)*half,-depth)
        .applyMatrix4(camera.matrixWorld);
      tower.g.rotation.y=f.yaw;
      tower.g.scale.setScalar(half*(f.wide ? .078 : Math.min(.053,.108*camera.aspect)));
    }
    const focus=f.progress>.5;
    if(f.focus!==focus){
      f.focus=focus;
      container.classList.toggle('maqueta',focus);
    }
    if(!focus)return;
    if(f.aspect===camera.aspect && f.quality===lowFx && f.landscape===f.wide)return;
    f.aspect=camera.aspect;
    f.quality=lowFx;
    f.landscape=f.wide;
    // Proyectar el centro en el encuadre de llegada, sin leer el DOM.
    const middle=.5+Math.tan(f.tilt)/(2*Math.tan(camera.fov*Math.PI/360));
    container.style.setProperty('--nitido',(middle*100).toFixed(2)+'%');
    container.style.setProperty('--lente',lowFx ? '2px' : '5px');
  }

  function seaView() {
    const light=ocean.lights;
    light.aspect.value=camera.aspect;
    // Un campo de visión horizontal muy amplio exagera el arco en los bordes.
    const wideScale=1-.6*sstep(1,2,camera.aspect);
    const f=finale;
    if (f) {
      const e=sstep(0,1.42,simTime-f.start);
      const wide=camera.aspect>=1.2 && viewportHeight*camera.aspect>=610;
      const d=wide ? 14 : 12.6, height=wide ? 5.7 : 5.85;
      const pitch=wide ? .246-.084*(1-wideScale) : camera.fov===52 ? .403 : .367;
      f.tilt=Math.atan(height/d)-pitch;
      const sn=Math.sin(f.yaw), cs=Math.cos(f.yaw);
      // Mantener el azimut del usuario evita atravesar la isla al cambiar de plano.
      camera.position.lerpVectors(f.from,orbitOffset.set(d*sn,height,d*cs),e);
      controls.target.lerpVectors(f.target,orbitOffset.set(0,height-d*Math.tan(pitch),0),e);
      camera.lookAt(controls.target);
      camera.updateMatrixWorld();
      light.cinema.value=f.progress=e;
      f.wide=wide;
      eye.g.visible=e<.98;
      eye.cm.uniforms.uA.value*=1-e;
      eye.power*=1-e;
      eye.light.intensity*=1-e;
    }
    const v=orbitOffset.subVectors(camera.position,controls.target);
    // En móvil el arco debe asomar por debajo de la banda de turno.
    // La altura local del disco está en Z antes de girarlo sobre X.
    const close=(1-sstep(4.5,9.5,v.length()))*(1-sstep(.55,1,camera.aspect));
    const scale=wideScale*(1+.86*close);
    ocean.water.scale.z=scale;
    ocean.water.material.uniforms.seaCurve.value=scale;
    const pitch=Math.atan2(v.y,Math.hypot(v.x,v.z));
    const distance=Math.hypot(camera.position.x,camera.position.z);
    light.skyline.value=clamp(horizonHeight(distance,Math.max(0,camera.position.y),pitch,camera.fov,CURVE*scale),0,1);
    if(f)frameFinale(f,light.skyline.value);
    if(f?.frame) f.frame(simTime-f.start);
  }

  // Suave desenfoque óptico limitado al fondo del lienzo. La máscara
  // sigue al horizonte y termina antes del centro del encuadre.
  let lastFocus='';
  function focusBackground() {
    if(!container.style) return;
    const skyline=ocean.lights.skyline.value;
    const amount=(finale || sequence || intro || aim || !controls.enabled) ? 0 :
      (1-sstep(5,8,controls.getDistance()))*(1-sstep(.86,.99,skyline));
    const blur=Math.round(amount*(lowFx ? 11 : 24))/10;
    const bottom=Math.round(clamp(1-skyline+.132,.16,.46)*500)/5;
    const key=blur ? blur+'-'+bottom : '';
    if(key===lastFocus)return;
    lastFocus=key;
    container.classList.toggle('enfoque',!!blur);
    if(blur){
      container.style.setProperty('--fondo',bottom+'%');
      container.style.setProperty('--desenfoque',blur+'px');
    }
  }

  const movesCaster = a => a.castsShadow;
  function drawFrame(dt, t) {
    simTime += dt;
    for (let i = timers.length - 1; i >= 0; i--) { const tm = timers[i]; if (tm && tm.t <= simTime) { timers.splice(i, 1); tm.fn(); } }
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; if (!a) continue; a.t += dt; const k = Math.min(1, a.t / a.dur);
      a.fn(k); if (k >= 1) { const ix = anims.indexOf(a); if (ix >= 0) anims.splice(ix, 1); if (a.done) a.done(); }
    }
    diceStep(dt);
    flagTime.value = t;
    /* los estandartes se orientan hacia la cámara para que siempre se vean de frente */
    const yaw = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    pieceG.children.forEach(o => { const b = o.userData.banner; if (b) b.rotation.y = yaw - o.rotation.y; });
    warScene?.advance(dt);
    seaTime.value = ocean.climate ? ocean.climate.advance(dt) : simTime;
    ocean.lights.veilTime.value=reducedMotion.matches ? 0 : simTime;
    pulses.forEach(p => {
      if(p.mine){
        const clarity=p.mine.parent?.userData.clarity ?? 1;
        p.mat.opacity=clarity*(reducedMotion.matches ? .44 : .44+.06*Math.sin(simTime*1.9));
        return;
      }
      if (p.boat) {
        const hull = p.anchor || p.boat;
        const {x,z} = hull.position;
        hull.position.y = boatHeight(x,z,seaTime.value);
        p.boat.rotation.z = Math.sin(simTime*1.3+p.boat.userData.bob)*.067;
      }
      else if (p.sprite) { const k = 0.75 + Math.sin(t * 2.3) * 0.25 + Math.sin(t * 7.1) * 0.05, f = p.morgul && morgul ? morgul.f : 0; p.mat.opacity = Math.min(1, k + f); p.sprite.scale.setScalar((0.4 + k * 0.14) * (1 + f * 1.6)); }
      else p.o.emissiveIntensity = p.base + Math.sin(t * p.sp) * p.amp;
    });
    if (morgul && morgul.f > 0) {
      morgul.f = Math.max(0, morgul.f - dt / 1.8);
      const f = morgul.f * morgul.f * (3 - 2 * morgul.f);
      if (morgul.u) morgul.u.uF.value = f;
      morgul.beams.forEach(b => b.scale.set(1 + f * 0.9, 1 + f * 0.25, 1));
    }
    /* Mordor humea */
    if (!intro && !lowFx) smokers.forEach(s => {
      if (simTime < s.next) return; s.next = simTime + 0.35 + Math.random() * 0.3;
      /* bruma de Minas Morgul: niebla verdosa que se arrastra por el valle y sube de la ciudad */
      const H = G.H[s.i], a = Math.random() * Math.PI * 2, d = 0.25 + Math.random() * 0.45, low = Math.random() < 0.6;
      smoke(H.x + Math.cos(a) * d, low ? 0.3 : 0.4, H.z + Math.sin(a) * d * 0.9, low ? { col: '#4d6b5a', size: 0.32, vy: 0.04, vx: Math.cos(a) * 0.08, vz: Math.sin(a) * 0.08, life: 3.4, op: 0.3, grow: 1.6 } : { col: Math.random() < 0.3 ? '#2f7a4f' : '#34403a', size: 0.2, vy: 0.22, vx: 0.04, life: 3, op: 0.36, grow: 2.4 });
    });
    stepSpots();
    if (!sequence && robber.visible && !robberFly) robber.position.y = robber.userData.rest + Math.sin(t * 2) * 0.03;
    if (eye && !sequence) {
      const on = !intro && (robber.visible || !!aim);
      /* La entrada ya entrega el haz a plena altura. */
      const k0 = eye.k; eye.k = on ? Math.min(1, eye.k + dt / 1.4) : 0;
      eye.g.visible = on;
      const ke = easeInOut(eye.k), kp = clamp((eye.k - 0.55) / 0.45, 0, 1);
      if (on && eye.k !== k0 && !aim?.drag) { eye.radius = eye.r * (0.4 + 0.6 * kp); coneShape(eye.pos, eye.r * 0.97 * (0.15 + 0.85 * ke), ke); }
      const fl = 0.9 + Math.sin(t * 2.1) * 0.06 + Math.sin(t * 9.3) * 0.03;
      eye.power = (aim ? ((aim.drag ? aim.near : aim.hex >= 0) ? .87 : .64) : .48) * fl * kp; eye.cm.uniforms.uT.value = t; eye.cm.uniforms.uA.value = (aim ? 0.42 : 0.3) * fl * Math.min(1, eye.k * 2);
      eye.light.intensity = lowFx ? 0 : (aim ? 1.6 : 0.45) * fl * kp;
      if (aim) eye.radius = eye.r * .96;
    }
    if (!finale) controls.update();
    if (!sequence && !finale && controls.enabled && (!ocean.climate || st0.presagios)) approach();
    else zoomDistance=0;
    if (ocean.climate && !sequence && !finale) ocean.climate.focus();
    if(!finale)towerStep(t, dt);
    for (let i=0;i<mistBanks.length;i++) {
      const cover=mistBanks[i].update(dt,reducedMotion.matches);
      ocean.bed.userData.explore(i,cover);
      if(mistBanks.length===6)tileFog.value[i<3?0:1].setComponent(i%3,cover);
      else ocean.bed.userData.cover.setComponent(i,cover);
    }
    { const cd = camera.position.distanceTo(controls.target); updateTerrain(cd); scene.fog.near = Math.max(25, cd + 8); scene.fog.far = Math.max(44, cd + 26); }
    if (ocean.climate) ocean.climate.light();
    const air=ocean.water.material.uniforms;
    ocean.volume.weatherOn.value=air.airData ? .78 : 0;
    ocean.volume.weather.value=air.airData ? air.airData.value.y : 0;
    if(air.horizonColor)ocean.volume.weatherTint.value.copy(air.horizonColor.value);
    if (sequence) sequence(dt,fine,t);
    seaView();
    if(finale)towerStep(t, dt);
    updateGaze();
    focusBackground();
    if (!renderer.shadowMap.autoUpdate && !lowFx && simTime >= nextShadow) {
      renderer.shadowMap.needsUpdate = true;
      // El humo y las partículas no proyectan sombra. Solo acelerar para piezas en movimiento.
      const moving = intro || sequence || robberFly || anims.some(movesCaster);
      nextShadow = simTime + (moving ? 1 / 30 : 1 / 15);
    }
    if (shakeAmp > 0.001) { camOff.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(shakeAmp); camera.position.add(camOff); renderer.render(scene, camera); camera.position.sub(camOff); shakeAmp *= 0.86; }
    else renderer.render(scene, camera);
    if (dice.length) drawGlass();
  }

  /* ---------- utilidades para la interfaz ---------- */
  const pv = new T.Vector3();
  function project(x, y, z) {
    pv.set(x, y, z).project(camera); const r = renderer.domElement.getBoundingClientRect();
    return { x: r.left + (pv.x * 0.5 + 0.5) * r.width, y: r.top + (-pv.y * 0.5 + 0.5) * r.height };
  }
  function hexScreen(i) { const H = G.H[i]; return project(H.x, 0.4, H.z); }

  /* ---------- personalización ---------- */
  function setCustom(c) {
    custom = c;
    Object.keys(tintCache).forEach(k => delete tintCache[k]);
    Object.keys(flagMats).forEach(k => delete flagMats[k]);
    const vis = robber.visible, pos = robber.position.clone();
    scene.remove(robber); robber = makeRobber(); robber.visible = vis; robber.position.copy(pos); scene.add(robber);
    if (st0) build(st0, false);
  }
  function decorateCity(cur,fid,b){
    cur.wall=b.wall;
    cur.metro=b.metro;
    cur.decor=new T.Group();
    cur.decor.userData.radius=cur.o.userData.radius;
    Fortalezas(cur.decor,fid,b);
    cur.o.add(cur.decor);
  }
  async function galleryCity(fid){
    const key=fid+':c';
    if(!defModels[key]){
      const gl=await new T.GLTFLoader().loadAsync('assets/models/'+DEFAULT_MODELS[key]+'.glb');
      defModels[key]=gl.scene;
      const im=new Image();
      im.onload=()=>{crestImg[fid]=im;redrawFlags(fid);};
      im.src='assets/ui/crest-'+fid+'.webp';
    }
    return makePiece(fid,'c');
  }
  function previewPiece(fid, kind) { return makePiece(fid, kind); }
  let lowFx = false;
  function setQuality(low) {
    lowFx = !!low;
    if (ocean) ocean.water.material.uniforms.detail.value = lowFx ? 0 : 1;
    if (!renderer) return;
    renderer.shadowMap.enabled = !low; sunL.castShadow = !low; nextShadow = 0; prCur = low ? 1 : Math.min(window.devicePixelRatio || 1, prMax); renderer.setPixelRatio(prCur); resize(); scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }); }
  function idle(on) { controls.autoRotate = !!on; controls.autoRotateSpeed = 0.6; }
  function busyUntil() { return busyT; }
  function introOn() { return !!intro; }
  function skipIntro() { if (intro) finishIntro(false); }

  root.Scene3D = { warFocus:()=>warScene?.focus(), warSync:w=>warScene?.sync(w), releaseClimate, warmMs: () => warm.ms, progs: () => renderer.info.programs.length, progList: () => renderer.info.programs.map(p => p.name + ' | ' + p.cacheKey), init, build, sync, startFinale, endFinale, playEvents, showSpots, aimEye, eyeHex: () => (aim ? aim.hex : -2), eyePos: () => eye && eye.pos.clone(), setCustom, recenter, resize, idle, pause, freeze, setQuality, busyUntil, introOn, skipIntro, hexScreen, project, onLand, rolling, diceTop, diceAt: () => dice.map(o => [o.position.x, o.position.y, o.position.z]), cam: () => [camera, controls], FACTIONS, TERRAIN, RES_COLOR, galleryCity, previewPiece, colorOf };
})(window);
