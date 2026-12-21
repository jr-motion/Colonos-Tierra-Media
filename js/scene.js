/* Escena 3D: tablero de la Tierra Media, figuras por reino, dados con física, entrada animada del tablero y efectos */
(function (root) {
  const T = root.THREE, R = root.Rules, G = R.G;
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
    forest: { top: '#2e5a2b', side: '#3b2a1c', name: 'Bosques de Lothlórien' },
    hills: { top: '#b8693f', side: '#6b3a22', name: 'Colinas de Hierro' },
    pasture: { top: '#8cc152', side: '#4f6b2a', name: 'Pastos de la Comarca' },
    fields: { top: '#e0b94a', side: '#8a6a24', name: 'Campos del Pelennor' },
    mountains: { top: '#8a9099', side: '#4a4e55', name: 'Minas de Erebor' },
    desert: { top: '#2f3a36', side: '#1a201d', name: 'Minas Morgul' }
  };
  const RES_COLOR = { wood: '#2e6b33', brick: '#b8693f', sheep: '#9fd067', wheat: '#e6c24f', ore: '#9aa3ad' };

  let renderer, scene, camera, controls, clock, container, hemiL;
  let robberHex = -1, robberAnim = 0, robberFly = false, boardG, pieceG, spotG, fxG, robber, seaTime = { value: 0 }, sunL, shadowHex;
  const pieces = { v: {}, e: {} };
  const hexMeshes = [], hexCaps = [], hexGroups = [], tokens = [], portGroups = [];
  const anims = [], timers = [], wobbles = [], smokers = [];
  const pulses = [];
  const levelTiles = [];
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
  let backTex = null, hexBackTex = null, diceTex = null, smokeTex = null, sparkTex = null, envTex = null;
  function loadTextures() {
    backTex = texLoader.load('assets/cards/back.webp', t => { t.encoding = T.sRGBEncoding; });
    backTex.repeat.set(1, 360 / 554); backTex.offset.set(0, (1 - 360 / 554) / 2);
    /* reverso de las losetas (arte del usuario, normalizado al hexágono como las losetas) */
    hexBackTex = texLoader.load('assets/tiles/back.jpg', t => { t.encoding = T.sRGBEncoding; t.needsUpdate = true; }); hexBackTex.anisotropy = 4;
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
  async function init(el, pick) {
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
    /* horizonte: niebla oscura del mismo color que el fondo, el mar se funde y no se ve dónde acaba */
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
    const rim = new T.DirectionalLight('#bdeaff', 0.37); rim.position.set(2, 4, -8); scene.add(rim);

    boardG = new T.Group(); pieceG = new T.Group(); spotG = new T.Group(); fxG = new T.Group();
    scene.add(boardG, pieceG, spotG, fxG);
    loadTextures();
    loadDefaultModels();
    ocean = await makeWater();
    robber = makeRobber(); robber.visible = false; scene.add(robber);
    /* sombra del Nazgûl: la región bloqueada se oscurece */
    shadowHex = new T.Mesh(new T.CircleGeometry(TILE_R * 0.99, 6), new T.MeshBasicMaterial({ color: '#05000a', transparent: true, opacity: 0.0, depthWrite: false }));
    shadowHex.rotation.x = -Math.PI / 2; shadowHex.renderOrder = 3; shadowHex.visible = false; scene.add(shadowHex);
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
  function islandOutline() {
    const ce = G.E.filter(e => e.hexes.length === 1), nb = {};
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
    const n = pts.length;
    return (x, z) => {
      let d = 1e9, inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, zi] = pts[i], [xj, zj] = pts[j];
        if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
        const ex = xi - xj, ez = zi - zj, wx = x - xj, wz = z - zj;
        const t = Math.max(0, Math.min(1, (wx * ex + wz * ez) / (ex * ex + ez * ez)));
        d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2);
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

  async function bedTexture(shoreS) {
    const N = 768, depths = new Uint8Array(N * N), cv = document.createElement('canvas'); cv.width = cv.height = N;
    const g = cv.getContext('2d'), img = g.createImageData(N, N), d = img.data;
    const IN = [75, 59, 41], SAND = [232, 214, 164], WET = [201, 173, 114], MID = [63, 140, 151], DEEP = [23, 63, 92];
    const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    let slice = performance.now();
    for (let r = 0; r < N; r++) {
      if (performance.now() - slice > 7) { await nextFrame(); slice = performance.now(); }
      for (let q = 0; q < N; q++) {
        const x = -10 + 20 * (q + 0.5) / N, z = -10 + 20 * (r + 0.5) / N;
        let col;
        depths[r * N + q] = 255;
        if (Math.hypot(x, z) > 9.5) col = DEEP;
        else {
          const s = shoreS(x, z);
          depths[r * N + q] = Math.round(255 * Math.min(1, Math.max(0, s / 4)));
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
    const P = (x, z) => [(x + 10) / 20 * N, (z + 10) / 20 * N], sc = N / 20;
    G.H.forEach(H => {
      const path = rr => { g.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, [px, py] = P(H.x + Math.cos(a) * rr, H.z + Math.sin(a) * rr); k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); };
      path(TILE_R - 0.07); g.fillStyle = 'rgba(0,0,0,.18)'; g.fill();
      g.lineWidth = 0.035 * sc; g.strokeStyle = 'rgba(255,214,140,.22)'; g.stroke();
      path(1.0); g.lineWidth = 0.07 * sc; g.strokeStyle = '#21180f'; g.stroke();
    });
    const t = new T.CanvasTexture(cv); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    // Misma distancia que usa la arena. La fila cero corresponde a z = -10.
    const coast = new T.DataTexture(depths, N, N, renderer.capabilities.isWebGL2 ? T.RedFormat : T.LuminanceFormat);
    coast.minFilter = coast.magFilter = T.LinearFilter;
    coast.needsUpdate = true;
    return { sand: t, coast };
  }

  async function makeWater() {
    const pts = islandOutline(), sdf = makeSdf(pts);
    nextShadow = 0;
    const SPAN = 20;
    /* lecho: arena bajo las losetas, playa con borde irregular y fondo que se hunde */
    const bed = new T.PlaneGeometry(SPAN, SPAN, 160, 160); bed.rotateX(-Math.PI / 2);
    const bp = bed.attributes.position;
    const shoreS = (x, z) => { const s0 = sdf(x, z); return s0 + wavy(x, z) * sstep(0.03, 0.12, s0); };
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
      bp.setY(i, y);
    }
    bed.computeVertexNormals();
    /* el color va en una textura (un píxel = 2,6 cm de tablero): con colores por vértice la orilla salía en dientes de sierra */
    const { sand, coast } = await bedTexture(shoreS);
    const bedM = new T.Mesh(bed, new T.MeshStandardMaterial({ map: sand, roughness: 0.95 }));
    bedM.receiveShadow = true; scene.add(bedM);

    // Una sola superficie para costa y mar abierto. Las dos corrientes comparten textura.
    envTex = skyEnv();
    const material = new T.ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false,
      uniforms: {
        tide: seaTime, waves: { value: await waterNormalMap() }, coast: { value: coast },
        haze: { value: scene.fog.color }, lightDir: { value: sunL.position.clone().normalize() },
        beach: { value: SHORE }, towerXZ: { value: new T.Vector2(EYE_O.x, EYE_O.z) }
      },
      vertexShader: `
        varying vec3 world;
        void main() {
          world = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: `
        varying vec3 world;
        uniform sampler2D waves, coast;
        uniform vec3 haze, lightDir;
        uniform float tide, beach;
        uniform vec2 towerXZ;
        void main() {
          vec2 p = world.xz;
          vec3 view = normalize(cameraPosition - world);
          float d = texture2D(coast, p / 20. + .5).r * 4. - beach;
          // Oleaje largo, con rizos transversales deformados por la corriente principal.
          vec2 a = texture2D(waves, p * vec2(.135,.22) + tide * vec2(.012,-.025)).rg - .5;
          vec2 b = texture2D(waves, mat2(.26,.17,-.12,.68) * p + a * .13
                             + tide * vec2(-.024,.046)).rg - .5;
          vec2 slope = a + b * .72;
          vec3 n = normalize(vec3(slope.x, 1.12, slope.y));
          float swell = dot(slope, vec2(-.64,.77));
          float depth = d + swell * .45;
          vec3 sea = mix(vec3(.038,.305,.278), vec3(.005,.074,.11), smoothstep(.02,1.36,depth));
          sea = mix(sea, vec3(.0015,.013,.031), smoothstep(.52,3.8,depth));
          sea *= max(.35, 1. + swell * 1.44);

          // Las facetas que miran al cielo recogen luz fría. El sol deja destellos cálidos.
          float sky = smoothstep(.12,.57,swell);
          float grazing = 1. - max(0., dot(n,view));
          float glint = pow(max(0.,dot(n,normalize(view + lightDir))),128.);
          sea += vec3(.086,.203,.26) * (sky * (.23 + .66 * grazing) + grazing * grazing * .62);
          sea += vec3(1.,.79,.49) * glint * .46;

          // Las rompientes avanzan hacia la playa y se disipan en grupos irregulares.
          float wash = d + .14 * swell + .052 * sin(tide * 1.65 + p.x * 2. + p.y);
          float crest = abs(fract(2.55 * wash + tide * .22 + b.x * .27) - .5);
          float foam = (1. - smoothstep(.025,.16,crest)) * smoothstep(-.19,.25,a.y + b.x)
                       * (1. - smoothstep(.04,.71,d));
          foam += (1. - smoothstep(.0,.13,abs(wash - .05))) * (.49 + b.y);
          sea = mix(sea, vec3(.61,.85,.82), clamp(foam,0.,.9));

          // Bruma en coordenadas del mundo. La sombra de la torre no alcanza los puertos.
          float radius = length(p);
          float veil = smoothstep(5.7,10.6,radius + a.x);
          float gloom = smoothstep(.34,.96,dot(p / max(radius,.01),normalize(towerXZ)));
          float mist = smoothstep(5.6,18.,radius + .65 * a.y);
          sea = mix(sea, haze, max(mist, veil * gloom));
          gl_FragColor = vec4(sea, min(1., .48 + .52 * smoothstep(.0,.79,d) + foam * .38));
          #include <encodings_fragment>
        }`
    });
    const water = new T.Mesh(new T.PlaneGeometry(140, 140), material);
    water.rotation.x = -Math.PI / 2;
    water.renderOrder = 1;
    scene.add(water);
    return {water, bed:bedM};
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
    const w = container.clientWidth || window.innerWidth, h = container.clientHeight || window.innerHeight;
    viewportHeight = h; shortSide = Math.min(w,h);
    renderer.setSize(w, h); camera.aspect = w / h;
    /* en vertical (móvil) un ángulo algo más abierto: el tablero cabe a lo ancho sin alejar tanto la cámara */
    camera.fov = camera.aspect < 0.8 ? 52 : 42; camera.updateProjectionMatrix();
    controls.maxDistance = Math.max(22, homeCam().length() * 1.2);
  }
  /* distancia para que la isla (con los puertos) quepa a lo ancho en vertical */
  function homeCam() {
    const a = camera.aspect;
    if (a < 1) {
      const hf = Math.atan(Math.tan(camera.fov * Math.PI / 360) * a), d = Math.min(30, 4.75 / Math.tan(hf));
      return new T.Vector3(0, 0.906, 0.423).multiplyScalar(d);
    }
    return new T.Vector3(0, 12.5 * 0.78, 12.5 * 0.66);
  }

  /* ---------- tablero ---------- */
  async function build(st, opts) {
    if (opts === false) opts = { fly: false };
    opts = opts || {};
    if (opts.intro || opts.study || opts.sequence) {
      await nextFrame();
      await nextFrame();
      await Promise.all(models);
    }
    finishIntro(true);
    timers.length = anims.length = 0;
    scene.remove(robber); robber = makeRobber(); scene.add(robber);
    st0 = st;
    if (flock) flock.dispose();
    flock = null;
    fine = false;
    levelTiles.length = 0;
    clear(boardG); clear(pieceG); clear(spotG); clear(fxG);
    morgul = null;
    pieces.v = {}; pieces.e = {}; hexMeshes.length = 0; hexCaps.length = 0; hexGroups.length = 0; tokens.length = 0; pulses.length = 0; portGroups.length = 0; smokers.length = 0; wobbles.length = 0;
    dice.forEach(o => fxG.remove(o)); dice = []; diceAnim = null;
    st.hexes.forEach((h, i) => {
      const g = makeHex(h, i); hexGroups[i] = g; boardG.add(g);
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
    st.ports.forEach(pt => { const g = makePort(pt); portGroups.push(g); boardG.add(g); });
    lastEv = st.evn; robberHex = -1;
    sync(st, false);
    const meadows = hexGroups.filter((g,i) => st.hexes[i].t === 'pasture' && g.userData.relief);
    if (meadows.length) {
      flock = root.createFlock(meadows);
      boardG.add(flock.mesh);
      flock.update(0,fine);
    }
    // Ensayo independiente. La partida conserva su entrada y sus propios tiempos.
    sequence = null;
    if (opts.sequence) {
      sequence = opts.sequence({camera, controls, homeCam, ocean, sun:sunL, hemi:hemiL,
        hexGroups, tokens, portGroups, robber, shadowHex, morgul, eye, fxG, flock, coneShape});
      await warm(st);
      return;
    }
    if (opts.study) opts.study(hexGroups, pieces, (fid,kind) => makePiece(fid,kind,true));
    if (opts.intro) {
      await warm(st);
      startIntro(opts.onDone);
      // Preparar el primer plano con el reloj parado, incluso con GPU lenta.
      drawFrame(0, clock.elapsedTime);
      await nextFrame();
      drawFrame(0, clock.elapsedTime);
      intro.shownAt = performance.now();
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
  async function warm(st) {
    if (!renderer) return;
    const t0 = performance.now(), hidden = [], temp = [];
    scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } });
    const add = o => { o.position.y -= 40; fxG.add(o); temp.push(o); return o; };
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
      } finally {
        renderer.setViewport(vp); renderer.setScissor(sc); renderer.setScissorTest(test);
      }
      await nextFrame();
    } catch (e) { console.warn('precalentado', e); }
    finally {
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
    if (frameEma > 1 / 40 && prCur > 1) { slowT += real; if (slowT > 1.5) { prCur = Math.max(1, prCur - 0.25); renderer.setPixelRatio(prCur); resize(); slowT = 0; frameEma = 1 / 50; } }
    else slowT = Math.max(0, slowT - real * 0.5);
  }

  function makeHex(h, i) {
    const gh = new T.Group(), H = G.H[i], tdef = TERRAIN[h.t];
    gh.position.set(H.x, 0, H.z);
    const top = mat(tdef.top), side = mat(tdef.side);
    const art = custom.tiles[h.t];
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
      const relief = root.Terrenos.playTile(h.t);
      if (relief.setDetail) {
        levelTiles.push(relief);
        relief.setDetail(fine);
      }
      gh.add(relief);
      gh.userData.relief = relief;
      hexCaps[i] = relief.children[0];
    }
    /* reverso de la loseta (se ve mientras cae boca abajo en la entrada) */
    const back = new T.Mesh(new T.CircleGeometry(TILE_R, 6), backMat || (backMat = new T.MeshStandardMaterial({ map: hexBackTex, roughness: 0.75 })));
    back.rotation.x = Math.PI / 2; back.position.y = -0.051; back.visible = false; gh.add(back); gh.userData.back = back;
    if (h.n) {
      const tk = makeToken(h.n);
      const meadow = !art && h.t === 'pasture';
      tk.userData.rest = art ? 0.27 : meadow ? 0.322 : 0.331;
      tk.position.set(meadow ? 0.20 : 0, tk.userData.rest, meadow ? 0.346 : 0); tk.rotation.y = Math.PI / 2; gh.add(tk); tokens[i] = tk;
    }
    return gh;
  }

  let backMat = null;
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
    if (!classic) support(g,fid,kind === 'r',r);
    if (kind === 'r') {
      // Medir el puente y su franja antes de girar el conjunto sobre la arista.
      g.userData.bridgeSize = new T.Box3().setFromObject(g).getSize(new T.Vector3());
    } else {
      /* tamaño real para los choques de los dados (antes eran cajas fijas más pequeñas que el modelo y los dados se metían dentro) */
      { const sz = new T.Vector3(); new T.Box3().setFromObject(g).getSize(sz); g.userData.hit = { r: classic ? r : r+.043, h: Math.max(0.2, sz.y) }; }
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
    const fac = p => st.players[p].faction;
    for (const v in st.b) {
      const b = st.b[v], cur = pieces.v[v];
      if (cur && cur.k === b.k && cur.p === b.p) continue;
      if (cur) pieceG.remove(cur.o);
      const o = makePiece(fac(b.p), b.k), V = G.V[v];
      o.position.set(V.x, 0.25, V.z);
      o.rotation.y = Math.atan2(V.x, V.z) + Math.PI;
      o.userData.ry = o.rotation.y;
      pieceG.add(o); pieces.v[v] = { k: b.k, p: b.p, o };
      if (animate) { drop(o, 0.25); if (b.k === 'c') after(0.55, () => sparkle(V.x, V.z, '#ffd36a', 46)); }
    }
    for (const v in pieces.v) if (!st.b[v]) { pieceG.remove(pieces.v[v].o); delete pieces.v[v]; }
    for (const e in st.r) {
      if (pieces.e[e]) continue;
      const E = G.E[e], o = makePiece(fac(st.r[e]), 'r');
      o.position.set(E.x, 0.25, E.z); o.rotation.y = -E.ang; o.userData.ry = o.rotation.y;
      pieceG.add(o); pieces.e[e] = { o };
      if (animate) drop(o, 0.25);
    }
    for (const e in pieces.e) if (st.r[e] === undefined) { pieceG.remove(pieces.e[e].o); delete pieces.e[e]; }
    // El Nazgûl solo se mueve si cambia de región (antes comparaba la posición, y el balanceo en reposo la hacía distinta en cada sync)
    const tgt = landing(st.robber);
    if (!robber.visible || robberHex < 0) { if (!intro) robber.visible = true; robberAnim++; robberFly = false; robber.position.copy(tgt); robber.rotation.y = 0; placeShadow(st.robber, !intro); if (!aim) eyeToHex(st.robber, 0); }
    else if (robberHex !== st.robber) { if (!aim || aim.hex !== st.robber) eyeToHex(st.robber, animate ? 0.9 : 0); moveRobber(tgt, animate, st.robber); if (animate) morgulFlare(); }
    robberHex = st.robber;
    tokens.forEach(tk => { if (tk && !intro) tk.visible = true; });
  }
  function landing(i) {
    const H = G.H[i], type = st0.hexes[i].t;
    const [x,y,z] = !hexGroups[i].userData.relief ? [.42,.25,-.15]
      : type === 'desert' ? [.48,.39,.33]
      : type === 'pasture' ? [-.22,.31,.59] : [.372,.31,-.347];
    robber.userData.rest = y;
    return new T.Vector3(H.x+x,y,H.z+z);
  }
  function placeShadow(i, show) {
    const H = G.H[i], relief = hexGroups[i].userData.relief;
    // La sombra se ajusta al relieve en vez de quedar enterrada bajo él.
    if (!shadowHex.userData.flat) shadowHex.userData.flat = shadowHex.geometry;
    shadowHex.userData.hex = i;
    shadowHex.geometry = relief ? relief.children[0].geometry : shadowHex.userData.flat;
    shadowHex.rotation.set(relief ? 0 : -Math.PI / 2, relief ? relief.rotation.y : 0, 0);
    shadowHex.position.set(H.x, relief ? relief.position.y + .003 : .258, H.z);
    if (relief) shadowHex.scale.copy(relief.scale);
    else shadowHex.scale.setScalar(1);
    shadowHex.visible = !!show; shadowHex.material.opacity = show ? 0.34 : 0;
  }

  /* ---------- animaciones ---------- */
  function tween(dur, fn, done) { anims.push({ t: 0, dur, fn, done }); }
  const easeOutBounce = x => { const n = 7.5625, d = 2.75; if (x < 1 / d) return n * x * x; if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75; if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375; return n * (x -= 2.625 / d) * x + 0.984375; };
  const easeInOut = x => x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const easeOutBack = x => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };

  function drop(o, y0) {
    o.position.y = y0 + 2.2; o.scale.setScalar(0.4);
    tween(0.75, k => { o.position.y = y0 + 2.2 * (1 - easeOutBounce(k)); o.scale.setScalar(0.4 + 0.6 * Math.min(1, k * 1.6)); });
    after(0.28, () => SFX('tok', 0.9));
    dust(o.position.x, o.position.z, 0.3);
  }
  const dustGeo = new T.SphereGeometry(0.03, 5, 4);
  function dust(x, z, delay, n, col, y) {
    after(delay || 0, () => {
      n = n || 8;
      for (let i = 0; i < n; i++) {
        const p = mesh(dustGeo, new T.MeshStandardMaterial({ color: col || '#e8dcc0', transparent: true, opacity: 0.8 }), x, y || 0.28, z);
        p.castShadow = false; fxG.add(p);
        const a = i / n * Math.PI * 2 + Math.random() * 0.3, d = 0.3 + Math.random() * 0.15;
        tween(0.6, k => { p.position.set(x + Math.cos(a) * k * d, (y || 0.28) + Math.sin(k * 3) * 0.06, z + Math.sin(a) * k * d); p.material.opacity = 0.8 * (1 - k); }, () => fxG.remove(p));
      }
    });
  }
  /* humo (sprites suaves): Mordor, rastro del Nazgûl */
  function smoke(x, y, z, o) {
    o = o || {};
    const m = new T.SpriteMaterial({ map: smokeTex, color: o.col || '#2a2a2e', transparent: true, opacity: 0, depthWrite: false, fog: true });
    const s = new T.Sprite(m); s.position.set(x, y, z); const s0 = o.size || 0.3; s.scale.setScalar(s0); fxG.add(s);
    const vx = o.vx || (Math.random() - 0.5) * 0.15, vy = o.vy == null ? 0.35 : o.vy, vz = o.vz || (Math.random() - 0.5) * 0.15, life = o.life || 2.6, op = o.op || 0.55, grow = o.grow || 2.2;
    tween(life, k => { s.position.set(x + vx * k * life, y + vy * k * life, z + vz * k * life); s.scale.setScalar(s0 * (1 + grow * k)); m.opacity = op * Math.sin(Math.min(1, k * 1.4) * Math.PI) * (1 - k * 0.3); }, () => fxG.remove(s));
  }
  /* chispas doradas (ciudad nueva, fuegos artificiales) */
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
    tween(0.4, k => { shadowHex.material.opacity = 0.34 * (1 - k); });
    let lastPuff = 0;
    tween(1.3, k => {
      if (id !== robberAnim) return;
      const e = easeInOut(k);
      robber.position.lerpVectors(from, tgt, e);
      robber.position.y += Math.sin(e * Math.PI) * 1.8;
      robber.rotation.y = e * Math.PI * 2;
      if (k - lastPuff > 0.05 && k < 0.95) { lastPuff = k; smoke(robber.position.x, robber.position.y + 0.3, robber.position.z, { col: '#16131a', size: 0.25, vy: 0.05, life: 1.4, op: 0.7, grow: 2 }); }
    }, () => {
      if (id !== robberAnim) return; robberFly = false;
      placeShadow(hex, true); shadowHex.material.opacity = 0;
      tween(0.6, k => { shadowHex.material.opacity = 0.34 * k; });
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
    const from = camera.position.clone(), to = homeCam(), tf = controls.target.clone(), tt = new T.Vector3(0, 0, 0.3);
    tween(0.9, k => { const e = easeInOut(k); camera.position.lerpVectors(from, to, e); controls.target.lerpVectors(tf, tt, e); });
  }

  /* ---------- entrada del tablero: las losetas caen boca abajo en espiral y se dan la vuelta ---------- */
  function startIntro(done) {
    const order = G.H.map((H, i) => i).sort((a, b) => {
      const ra = Math.round(Math.hypot(G.H[a].x, G.H[a].z) * 10), rb = Math.round(Math.hypot(G.H[b].x, G.H[b].z) * 10);
      if (Math.abs(ra - rb) > 5) return ra - rb;
      return Math.atan2(G.H[a].z, G.H[a].x) - Math.atan2(G.H[b].z, G.H[b].x);
    });
    intro = { done, t0: simTime, steps: [] };
    hexGroups.forEach(g => { g.visible = false; });
    tokens.forEach(t => t && (t.visible = false));
    portGroups.forEach(g => { g.visible = false; g.userData.orig = g.children.map(c => c.position.clone()); });
    pieceG.visible = false; robber.visible = false; shadowHex.visible = false;
    controls.enabled = false;
    /* cámara: baja girando desde lo alto mientras caen las losetas */
    const to = homeCam(), from = new T.Vector3(0, 23, 5);
    camera.position.copy(from); controls.target.set(0, 0, 0.3);
    tween(3.6, k => { const e = easeInOut(k); camera.position.lerpVectors(from, to, e); camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), (1 - e) * -0.9); });
    /* las regiones brotan boca abajo en sus huecos, del centro hacia fuera (se ve el reverso con el sello de los Colonos),
       dan un salto, se voltean en el aire y caen en su sitio con un anillo de luz */
    const GAP = 0.075, POP = 0.42, FLIP = 0.55;
    /* gira la loseta sobre el centro del prisma (y = 0,1): theta = π boca abajo; h = altura de ese centro */
    const pose = (g, H, th, h) => { g.rotation.x = th; g.position.set(H.x, h - 0.1 * Math.cos(th), H.z - 0.1 * Math.sin(th)); };
    order.forEach((hi, k) => {
      const g = hexGroups[hi], tk = tokens[hi], H = G.H[hi], t0 = 0.5 + k * GAP, yaw0 = (k % 2 ? 1 : -1) * 0.5;
      after(t0, () => {
        g.visible = true; g.scale.setScalar(0.01); g.rotation.set(Math.PI, yaw0, 0, 'YXZ'); pose(g, H, Math.PI, -0.05);
        if (g.userData.back) g.userData.back.visible = true;
        SFX('tok', 0.45);
        tween(POP, q => { g.scale.setScalar(Math.max(0.01, easeOutBack(q))); g.rotation.y = yaw0 * (1 - easeInOut(q)); pose(g, H, Math.PI, 0.1 - 0.15 * (1 - q) + Math.sin(q * Math.PI) * 0.12); }, () => {
          g.scale.setScalar(1); g.rotation.y = 0;
          after(0.12 + (k % 3) * 0.03, () => {
            SFX('flip', 0.5);
            tween(FLIP, q => { const e = easeInOut(q); pose(g, H, Math.PI * (1 - e), 0.1 + Math.sin(q * Math.PI) * 1.05); }, () => {
              g.rotation.set(0, 0, 0); g.position.set(H.x, 0, H.z); if (g.userData.back) g.userData.back.visible = false;
              SFX('tok', 0.6); ringPulse(H.x, H.z, '#ffd88a'); dust(H.x, H.z, 0, 6, '#e8dcc0', 0.27);
              if (tk) { tk.visible = true; tk.scale.setScalar(0.01); tween(0.35, q => tk.scale.setScalar(Math.max(0.01, easeOutBack(q)))); }
            });
          });
        });
      });
    });
    const tTiles = 0.5 + order.length * GAP + POP + FLIP + 0.3;
    /* puertos: los barcos llegan navegando */
    portGroups.forEach((pg, k) => after(tTiles - 0.3 + k * 0.05, () => {
      pg.visible = true; const kids = pg.children.slice(), start = kids.map(c => c.position.clone());
      const dir = new T.Vector3(start[start.length - 1].x, 0, start[start.length - 1].z).normalize();
      kids.forEach(c => c.position.addScaledVector(dir, 1.6));
      tween(0.55, q => { const e = 1 - Math.pow(1 - q, 3); kids.forEach((c, j) => { c.position.copy(start[j]).addScaledVector(dir, 1.6 * (1 - e)); }); });
    }));
    const tN = tTiles + portGroups.length * 0.05 + 0.1;
    /* el Nazgûl desciende sobre Mordor entre humo */
    after(tN, () => {
      const tgt = robber.position.clone(); robber.visible = true; robberFly = true;
      const from = tgt.clone().add(new T.Vector3(-2.5, 4, 2));
      SFX('shriek'); morgulFlare();
      tween(1.0, q => { const e = easeInOut(q); robber.position.lerpVectors(from, tgt, e); robber.rotation.y = (1 - e) * Math.PI * 3; }, () => {
        robberFly = false; robber.position.copy(tgt); robber.rotation.y = 0; placeShadow(st0.robber, true); shadowHex.material.opacity = 0; tween(0.6, k => (shadowHex.material.opacity = 0.34 * k));
        for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; smoke(tgt.x + Math.cos(a) * 0.2, 0.35, tgt.z + Math.sin(a) * 0.2, { col: '#120f16', size: 0.3, vx: Math.cos(a) * 0.4, vz: Math.sin(a) * 0.4, vy: 0.08, life: 1.5, op: 0.75 }); }
        SFX('thud', 0.9); shake(0.05);
      });
    });
    /* figuras ya construidas (al continuar una partida) */
    const tP = tN + 1.1;
    after(tP, () => {
      pieceG.visible = true; let k = 0;
      pieceG.children.forEach(o => { const d = k++ * 0.05; o.visible = false; after(d, () => { o.visible = true; drop(o, 0.25); }); });
      after(k * 0.05 + 0.7, () => finishIntro(false));
    });
    busyT = performance.now() + (tP + 2) * 1000;
  }
  /* toque durante la entrada: termina al instante */
  function finishIntro(silent) {
    if (!intro) return;
    const done = intro.done; intro = null; introEnd = simTime;
    timers.length = 0; anims.length = 0;
    hexGroups.forEach((g, i) => { g.visible = true; g.position.set(G.H[i].x, 0, G.H[i].z); g.rotation.set(0, 0, 0); g.scale.setScalar(1); if (g.userData.back) g.userData.back.visible = false; });
    tokens.forEach(t => { if (t) { t.visible = true; t.scale.setScalar(1); } });
    portGroups.forEach(pg => (pg.visible = true));
    portGroups.forEach(pg => { if (pg.userData.orig) pg.children.forEach((c, j) => c.position.copy(pg.userData.orig[j])); });
    if (st0) { robber.position.copy(landing(st0.robber)); robber.rotation.y = 0; }
    pieceG.visible = true; pieceG.children.forEach(o => { o.visible = true; o.scale.setScalar(1); o.position.y = 0.25; });
    robber.visible = true; robberFly = false; if (st0) placeShadow(st0.robber, true);
    controls.enabled = true; busyT = 0;
    if (!silent) { camera.position.copy(homeCam()); controls.target.set(0, 0, 0.3); }
    if (!silent && done) done();
  }

  /* ---------- dados con física (cannon.js) ----------
     La tirada la decide el motor de reglas. Se simula una tirada física de verdad (choques con figuras, fichas, el Nazgûl y entre dados);
     al terminar se mira qué cara del cuerpo quedó arriba y se gira el dado visual dentro del cuerpo para que esa cara sea la del resultado.
     Como el giro es una simetría del cubo, la forma que choca es idéntica: la animación es física real y el número, el correcto. */
  const DIE = 0.44, GROUND = 0.25;
  let dice = [], diceAnim = null, faceMats = null;
  const landCbs = [];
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
  function physicsWorld() {
    const C = root.CANNON, w = new C.World();
    w.gravity.set(0, -30, 0); w.broadphase = new C.NaiveBroadphase(); w.solver.iterations = 14;
    const mG = new C.Material('g'), mD = new C.Material('d'), mP = new C.Material('p');
    w.addContactMaterial(new C.ContactMaterial(mG, mD, { friction: 0.32, restitution: 0.34 }));
    w.addContactMaterial(new C.ContactMaterial(mP, mD, { friction: 0.15, restitution: 0.5 }));
    w.addContactMaterial(new C.ContactMaterial(mD, mD, { friction: 0.15, restitution: 0.5 }));
    const ground = new C.Body({ mass: 0, material: mG }); ground.addShape(new C.Plane());
    ground.quaternion.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2); ground.position.set(0, GROUND, 0); ground.userData = { k: 'g' }; w.addBody(ground);
    /* valla invisible alrededor de la isla: los dados no caen al mar */
    const NW = 18, RW = 3.75;
    for (let i = 0; i < NW; i++) {
      const a = i / NW * Math.PI * 2, wb = new C.Body({ mass: 0, material: mP });
      wb.addShape(new C.Box(new C.Vec3(0.25, 2, RW * Math.tan(Math.PI / NW) + 0.1)));
      wb.position.set(Math.cos(a) * (RW + 0.25), GROUND + 1.5, Math.sin(a) * (RW + 0.25)); wb.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), -a);
      wb.userData = { k: 'w' }; w.addBody(wb);
    }
    const box = (hx, hy, hz, x, y, z, ry, ud) => { const b = new C.Body({ mass: 0, material: mP }); b.addShape(new C.Box(new C.Vec3(hx, hy, hz))); b.position.set(x, y, z); if (ry) b.quaternion.setFromAxisAngle(new C.Vec3(0, 1, 0), ry); b.userData = ud; w.addBody(b); };
    if (st0) {
      /* poblados y ciudades: cilindro con el radio de la peana y la altura del modelo (eje Y; en cannon 0.6 el cilindro va en Z) */
      for (const v in st0.b) {
        const V = G.V[v], c = st0.b[v].k === 'c', pc = pieces.v[v], hit = pc && pc.o.userData.hit;
        const r = hit ? hit.r : (c ? 0.24 : 0.19), h = hit ? hit.h : (c ? 0.8 : 0.44);
        const b = new C.Body({ mass: 0, material: mP }), q = new C.Quaternion();
        q.setFromAxisAngle(new C.Vec3(1, 0, 0), -Math.PI / 2);
        b.addShape(new C.Cylinder(r * 0.8, r, h, 12), new C.Vec3(0, 0, 0), q);
        b.position.set(V.x, GROUND + h / 2, V.z); b.userData = { k: 'v', id: v }; w.addBody(b);
      }
      for (const e in st0.r) {
        const E = G.E[e], size = pieces.e[e] && pieces.e[e].o.userData.bridgeSize;
        const h = size ? size.y / 2 : 0.05;
        box(size ? size.x / 2 : 0.3, h, size ? size.z / 2 : 0.1, E.x, GROUND + h, E.z, -E.ang, { k: 'e', id: e });
      }
      st0.hexes.forEach((h, i) => {
        const H = G.H[i], tk = tokens[i];
        if (tk) box(.25, .024, .25, H.x + tk.position.x, tk.userData.rest, H.z + tk.position.z, 0, { k: 't', id: i });
        if (!hexGroups[i].userData.relief) return;
        // Volúmenes simplificados para que los dados no atraviesen los hitos altos.
        if (h.t === 'desert') box(.165,.43,.165,H.x,.68,H.z-.1,0,{ k:'g' });
        if (h.t === 'pasture') box(.48,.16,.18,H.x-.15,.41,H.z-.09,Math.PI/6,{ k:'g' });
        if (h.t === 'forest') box(.15,.23,.15,H.x-.40,.48,H.z-.19,0,{ k:'g' });
        if (h.t === 'mountains') box(.42,.21,.15,H.x-.26,.46,H.z-.32,Math.PI/6,{ k:'g' });
      });
      { const sz = new T.Vector3(); new T.Box3().setFromObject(robber).getSize(sz); const hw = Math.min(0.3, Math.max(0.16, Math.max(sz.x, sz.z) * 0.4)), hh = Math.max(0.32, sz.y / 2);
        box(hw, hh, hw, robber.position.x, GROUND + hh, robber.position.z, 0, { k: 'n' }); }
    }
    return { w, mD };
  }
  function simulateThrow(seed) {
    const C = root.CANNON, { w, mD } = physicsWorld(), rnd = Math.random;
    const camDir = new T.Vector3().subVectors(camera.position, controls.target).setY(0).normalize();
    const side = new T.Vector3(-camDir.z, 0, camDir.x);
    const aim = controls.target.clone().setY(0); if (aim.length() > 2) aim.setLength(2);
    aim.addScaledVector(side, (rnd() - 0.5) * 1.2).addScaledVector(camDir, (rnd() - 0.5) * 0.8);
    const bodies = [], events = [];
    for (let i = 0; i < 2; i++) {
      const b = new C.Body({ mass: 1, material: mD, linearDamping: 0.08, angularDamping: 0.12 });
      b.addShape(new C.Box(new C.Vec3(DIE / 2, DIE / 2, DIE / 2)));
      const start = aim.clone().addScaledVector(camDir, 2.6 + rnd() * 0.5).addScaledVector(side, (i ? 0.32 : -0.32) + (rnd() - 0.5) * 0.2);
      b.position.set(start.x, GROUND + 1.3 + rnd() * 0.5, start.z);
      const q = new T.Quaternion().setFromEuler(new T.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28)); b.quaternion.set(q.x, q.y, q.z, q.w);
      const v = new T.Vector3().subVectors(aim, start).setY(0).normalize().multiplyScalar(4.6 + rnd() * 1.8).addScaledVector(side, (rnd() - 0.5) * 1.2);
      b.velocity.set(v.x, 1.2 + rnd() * 1.5, v.z);
      b.angularVelocity.set((rnd() - 0.5) * 34, (rnd() - 0.5) * 20, (rnd() - 0.5) * 34);
      b.userData = { k: 'd', i };
      const idx = i;
      b.addEventListener('collide', ev => {
        let iv = 1; try { iv = Math.abs(ev.contact.getImpactVelocityAlongNormal()); } catch (e) { }
        events.push({ t: step / 120, die: idx, o: ev.body.userData || {}, v: iv, x: b.position.x, z: b.position.z });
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
    /* ¿quedaron planos, en el suelo o encima de una ficha, y dentro de la isla? */
    const ups = bodies.map(b => {
      const q = new T.Quaternion(b.quaternion.x, b.quaternion.y, b.quaternion.z, b.quaternion.w);
      let best = -1, ax = 0; AX.forEach((a, k) => { const d = a.clone().applyQuaternion(q).y; if (d > best) { best = d; ax = k; } });
      return { ax, flat: best, y: b.position.y, r: Math.hypot(b.position.x, b.position.z) };
    });
    const ok = ups.every(u => u.flat > 0.985 && u.y < GROUND + DIE / 2 + 0.08 && u.r < 3.7) && still > 24;
    return { frames, events, ups, ok };
  }
  function rollDice(d) {
    const mats = getFaceMats();
    if (!dieGeo) dieGeo = roundedBox(DIE, 0.06, 8);
    dice.forEach(o => fxG.remove(o)); dice = []; diceAnim = null;
    if (!root.CANNON) return legacyRoll(d, mats);
    /* hasta 10 intentos; si ninguno sale perfecto, el que deja más dados en el suelo */
    let sim = null, bestBad = 9;
    const lowY = GROUND + DIE / 2 + 0.08;
    for (let k = 0; k < 10; k++) {
      const s = simulateThrow(k); if (s.ok) { sim = s; break; }
      const bad = s.ups.filter(u => u.y >= lowY).length; if (bad < bestBad) { bestBad = bad; sim = s; }
    }
    sim.ups.forEach((u, i) => {
      const holder = new T.Group(), m = new T.Mesh(dieGeo, mats); m.castShadow = true; m.receiveShadow = true;
      /* gira el dado visual para que la cara con el resultado sea la que acabó arriba */
      const want = ORDER.indexOf(d[i]);
      m.quaternion.setFromUnitVectors(AX[want], AX[u.ax]);
      holder.add(m); fxG.add(holder); dice.push(holder);
    });
    /* si alguno no quedó plano (caso raro), se asienta suavemente al final */
    const fin = sim.frames[sim.frames.length - 1].map((f, i) => {
      const q = new T.Quaternion(f[3], f[4], f[5], f[6]), u = sim.ups[i];
      const up = AX[u.ax].clone().applyQuaternion(q), fix = new T.Quaternion().setFromUnitVectors(up, new T.Vector3(0, 1, 0));
      /* en el suelo se asienta a ras; si quedó encima de una figura se queda a su altura (antes se bajaba a la fuerza y se metía dentro) */
      const y = u.y < lowY ? Math.max(GROUND + DIE / 2, Math.min(f[1], GROUND + DIE / 2 + 0.06)) : f[1];
      return { p: new T.Vector3(f[0], y, f[2]), q: fix.multiply(q) };
    });
    const dur = sim.frames.length / 60;
    diceAnim = { sim, t: 0, dur, fin, ev: 0, settle: sim.ok ? 0 : 0.3, labelled: false, sum: d[0] + d[1], cbs: landCbs.splice(0) };
    applyDiceFrame(0);
    const total = dur + diceAnim.settle;
    busyT = Math.max(busyT, performance.now() + total * 1000 + 300);
    return total;
  }
  function applyDiceFrame(t) {
    const a = diceAnim, F = a.sim.frames, f = Math.min(F.length - 1.001, t * 60), i0 = Math.floor(f), k = f - i0;
    const q0 = new T.Quaternion(), q1 = new T.Quaternion();
    dice.forEach((o, i) => {
      const A = F[i0][i], B = F[Math.min(F.length - 1, i0 + 1)][i];
      o.position.set(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k);
      q0.set(A[3], A[4], A[5], A[6]); q1.set(B[3], B[4], B[5], B[6]); o.quaternion.copy(q0).slerp(q1, k);
    });
  }
  function diceStep(dt) {
    const a = diceAnim; if (!a) return;
    a.t += dt;
    if (a.t <= a.dur) applyDiceFrame(a.t);
    else if (a.t <= a.dur + a.settle) { const k = (a.t - a.dur) / a.settle; dice.forEach((o, i) => { o.position.lerp(a.fin[i].p, k); o.quaternion.slerp(a.fin[i].q, k); }); }
    const evs = a.sim.events;
    while (a.ev < evs.length && evs[a.ev].t <= a.t) {
      const e = evs[a.ev++];
      if (e.v < 0.25) continue;
      const vol = Math.min(1, e.v / 6);
      if (e.o.k === 'g' || e.o.k === 't' || e.o.k === 'w') SFX('clack', vol);
      else if (e.o.k === 'd') { if (e.die === 0) SFX('clack', vol * 1.2); }
      else { SFX('thud', vol); SFX('clack', vol * 0.7); }
      /* las figuras golpeadas se tambalean */
      if (e.o.k === 'v' && pieces.v[e.o.id]) wobble(pieces.v[e.o.id].o, Math.min(0.35, e.v * 0.06));
      if (e.o.k === 'e' && pieces.e[e.o.id]) wobble(pieces.e[e.o.id].o, Math.min(0.3, e.v * 0.05));
      if (e.o.k === 't' && tokens[e.o.id]) hopToken(e.o.id, Math.min(0.12, e.v * 0.02));
      if (e.o.k === 'n') wobble(robber, Math.min(0.35, e.v * 0.06));
      if (e.v > 2.5 && e.o.k !== 'd') dust(e.x, e.z, 0, 5, '#e8dcc0', GROUND + 0.03);
    }
    if (!a.labelled && a.t > a.dur + a.settle) {
      a.labelled = true;
      const c = new T.Vector3(); dice.forEach(o => c.add(o.position)); c.multiplyScalar(0.5);
      sumLabel(a.sum, c);
      dice.forEach(o => sparkle(o.position.x, o.position.z, a.sum === 7 ? '#ff5a1a' : '#ffd36a', 14, o.position.y + 0.15, 0.45));
      after(1.9, () => { const ds = dice.slice(); tween(0.4, k => ds.forEach(o => o.scale.setScalar(Math.max(0.001, 1 - k))), () => ds.forEach(o => fxG.remove(o))); });
      const cbs = a.cbs; diceAnim = null; cbs.forEach(f => { try { f(); } catch (er) { console.error(er); } });
    }
  }
  function sumLabel(n, p) {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.font = '900 88px Cinzel, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 10; g.strokeStyle = 'rgba(20,12,4,.9)'; g.strokeText(n, 64, 70);
    const gr = g.createLinearGradient(0, 30, 0, 110); gr.addColorStop(0, n === 7 ? '#ffb07a' : '#fff0b8'); gr.addColorStop(1, n === 7 ? '#d42a00' : '#d39b2a'); g.fillStyle = gr; g.fillText(n, 64, 70);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding;
    const s = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthTest: false, fog: false })); s.renderOrder = 30;
    s.position.set(p.x, p.y + 0.4, p.z); s.scale.setScalar(0.01); fxG.add(s);
    tween(1.9, k => { s.scale.setScalar(0.75 * easeOutBack(Math.min(1, k * 3))); s.position.y = p.y + 0.4 + k * 0.35; s.material.opacity = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25; }, () => fxG.remove(s));
  }
  function wobble(o, amp) {
    if (!o || amp < 0.02) return;
    const ex = wobbles.find(w => w.o === o); if (ex) { ex.t = 0; ex.amp = Math.max(ex.amp * 0.5, amp); return; }
    const a = Math.random() * Math.PI * 2; wobbles.push({ o, t: 0, amp, ax: Math.cos(a), az: Math.sin(a) });
  }
  function hopToken(i, h) { const tk = tokens[i]; if (!tk) return; tween(0.3, k => { tk.position.y = tk.userData.rest + Math.sin(k * Math.PI) * h; }); }
  function legacyRoll(d, mats) { // sin cannon.js: tirada animada sin física
    const camDir = new T.Vector3().subVectors(camera.position, controls.target).setY(0).normalize(), side = new T.Vector3(-camDir.z, 0, camDir.x), base = controls.target.clone().addScaledVector(camDir, 1.4);
    d.forEach((v, i) => {
      const holder = new T.Group(), m = new T.Mesh(dieGeo, mats); holder.add(m); m.quaternion.setFromUnitVectors(AX[ORDER.indexOf(v)], AX[2]);
      const end = base.clone().addScaledVector(side, i ? 0.38 : -0.38); end.y = GROUND + DIE / 2; const start = end.clone().addScaledVector(camDir, 3).add(new T.Vector3(0, 3, 0));
      fxG.add(holder); dice.push(holder);
      tween(1.1, k => { holder.position.lerpVectors(start, end, k); holder.position.y = end.y + (start.y - end.y) * (1 - k) * (1 - k); holder.rotation.set((1 - k) * 12, (1 - k) * 5, (1 - k) * 9); }, () => after(1.5, () => fxG.remove(holder)));
    });
    return 1.1;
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
    if (tk) tween(0.6, k => { tk.position.y = tk.userData.rest + Math.sin(k * Math.PI) * 0.35; tk.rotation.y = Math.PI / 2 + k * Math.PI * 2; });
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
        st.hexes.forEach((h, i) => { if (h.n === e.roll) s.add(i); });
        after(delay / 1000, () => s.forEach(i => glowHex(i, i === st.robber ? '#ff2200' : '#ffd36a')));
        out.push({ e, delay: delay + 350 });
      } else if (e.k === 'robber') {
        after(0.9, () => glowHex(e.hex, '#ff2200')); out.push({ e, delay });
      } else if (e.k === 'win') {
        celebrate(st, e.p); out.push({ e, delay });
      } else out.push({ e, delay });
    });
    return out;
  }

  /* victoria: los fuegos artificiales de Gandalf salen de las construcciones del ganador */
  function celebrate(st, p) {
    const fid = st.players[p].faction, col = colorOf(fid);
    const spots = Object.keys(st.b).filter(v => st.b[v].p === p).map(v => G.V[v]);
    const cols = [col, '#ffd36a', '#ffffff', '#7fe0ff', '#ff6a3a', '#9dff7a', col];
    for (let i = 0; i < 14; i++) after(0.2 + i * 0.42 + Math.random() * 0.2, () => {
      const s = spots.length ? spots[i % spots.length] : { x: (Math.random() - 0.5) * 4, z: (Math.random() - 0.5) * 4 };
      rocket(s.x, s.z, cols[i % cols.length]);
    });
    for (let i = 0; i < 60; i++) {
      const p = mesh(new T.BoxGeometry(0.06, 0.06, 0.01), mat(i % 2 ? col : '#d9a73a', { side: T.DoubleSide }), (Math.random() - 0.5) * 6, 5 + Math.random() * 3, (Math.random() - 0.5) * 6);
      fxG.add(p); const sp = Math.random() * 6;
      tween(4, k => { p.position.y -= 0.03; p.rotation.x += 0.1; p.rotation.y += 0.07 + sp * 0.01; }, () => fxG.remove(p));
    }
  }
  function rocket(x, z, col) {
    const m = new T.SpriteMaterial({ map: sparkTex, color: '#ffe8b0', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const s = new T.Sprite(m); s.scale.setScalar(0.18); s.position.set(x, 0.5, z); fxG.add(s);
    const hy = 3 + Math.random() * 1.5, dx = (Math.random() - 0.5) * 1.2, dz = (Math.random() - 0.5) * 1.2;
    SFX('launch'); let lp = 0;
    tween(0.75, k => {
      const e = 1 - Math.pow(1 - k, 2); s.position.set(x + dx * e, 0.5 + hy * e, z + dz * e);
      if (k - lp > 0.08) { lp = k; smoke(s.position.x, s.position.y, s.position.z, { col: '#c9b48a', size: 0.08, vy: -0.05, life: 0.8, op: 0.5, grow: 1 }); }
    }, () => {
      fxG.remove(s); SFX('boom');
      sparkle(s.position.x, s.position.z, col, 130, s.position.y, 2.4, 0.34);
      sparkle(s.position.x, s.position.z, '#ffffff', 40, s.position.y, 1.3, 0.22);
    });
  }

  /* ---------- zonas seleccionables ---------- */
  let spotSig = '', introEnd = -9;
  function showSpots(kind, ids) {
    clear(spotG); spots = [];
    const sig = kind + ':' + (ids || []).join(','), fresh = sig !== spotSig; spotSig = sig;
    if (!ids || !ids.length) return;
    const m = new T.MeshStandardMaterial({ color: '#ffe08a', emissive: '#ffb21a', emissiveIntensity: 1.2, transparent: true, opacity: 0.85, depthWrite: false });
    ids.forEach(id => {
      let o;
      if (kind === 'v') { const V = G.V[id]; o = new T.Mesh(new T.SphereGeometry(0.13, 14, 10), m); o.position.set(V.x, 0.36, V.z); }
      else if (kind === 'c') { const V = G.V[id]; o = new T.Mesh(new T.TorusGeometry(0.26, 0.04, 8, 24), m); o.rotation.x = Math.PI / 2; o.position.set(V.x, 0.36, V.z); }
      else if (kind === 'e') { const E = G.E[id]; o = new T.Mesh(new T.BoxGeometry(0.46, 0.08, 0.14), m); o.position.set(E.x, 0.3, E.z); o.rotation.y = -E.ang; }
      else { const H = G.H[id]; o = new T.Mesh(new T.TorusGeometry(0.55, 0.06, 8, 6), m); o.rotation.x = Math.PI / 2; o.position.set(H.x, 0.34, H.z); }
      o.userData = { kind, id };
      /* los puntos nuevos aparecen uno tras otro, del centro hacia fuera (no de golpe) */
      o.userData.born = fresh ? Math.max(simTime, introEnd + 0.9) + 0.05 + Math.hypot(o.position.x, o.position.z) * 0.07 + Math.random() * 0.05 : -1;
      spotG.add(o); spots.push(o);
      if (kind !== 'e' && kind !== 'h') {
        const hit = new T.Mesh(new T.SphereGeometry(0.28, 8, 6), new T.MeshBasicMaterial({ visible: false }));
        hit.position.copy(o.position); hit.userData = o.userData; spotG.add(hit);
      } else if (kind === 'e') {
        const hit = new T.Mesh(new T.BoxGeometry(0.55, 0.3, 0.34), new T.MeshBasicMaterial({ visible: false }));
        hit.position.copy(o.position); hit.rotation.copy(o.rotation); hit.userData = o.userData; spotG.add(hit);
      } else {
        const hit = new T.Mesh(new T.CylinderGeometry(0.85, 0.85, 0.3, 6), new T.MeshBasicMaterial({ visible: false })); hit.rotation.y = Math.PI / 6;
        hit.position.copy(o.position); hit.userData = o.userData; spotG.add(hit);
      }
    });
  }


  /* ---------- la mirada del Ojo ----------
     Haz de luz (como el foco de la película) que sale del Ojo, al fondo del tablero, y alumbra la región del Nazgûl de forma continua.
     Al mover el Nazgûl, el jugador arrastra el círculo de luz hasta la región que quiere vigilar. */
  const EYE_O = new T.Vector3(0, 6.4, -10.2);
  const TOWER_URL = '54d56d7e6d299437296c8cf723be1087'; // mordor.glb: la primera Barad-dûr del usuario, con el Ojo en la cima
  let eye = null, aim = null;
  function poolTex() {
    const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d');
    let gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    gr.addColorStop(0, 'rgba(255,214,140,.95)'); gr.addColorStop(0.45, 'rgba(255,170,70,.6)'); gr.addColorStop(0.78, 'rgba(255,110,30,.42)');
    gr.addColorStop(0.86, 'rgba(255,150,60,.75)'); gr.addColorStop(0.92, 'rgba(255,90,20,.25)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, n, n);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t;
  }
  function makeEyeBeam() {
    const g = new T.Group(); g.visible = false;
    const pm = new T.MeshBasicMaterial({ map: poolTex(), transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const pool = new T.Mesh(new T.CircleGeometry(1, 48), pm); pool.rotation.x = -Math.PI / 2; pool.renderOrder = 4;
    const cm = new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uA: { value: 0.3 }, uC: { value: new T.Color('#ff8a2a') } },
      vertexShader: 'varying float vH; varying vec3 vN; varying vec3 vV;\nvoid main(){ vH = uv.y; vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uT; uniform float uA; uniform vec3 uC; varying float vH; varying vec3 vN; varying vec3 vV;\n' +
        'void main(){ float f = abs(dot(vN, vV));\n' +
        '  float body = smoothstep(0.0, 0.35, f);\n' + // cuerpo casi uniforme con borde suave: se ve la silueta del haz
        '  float core = pow(f, 5.0);\n' + // núcleo brillante en el eje
        '  float len = 0.45 + 0.55 * vH;\n' + // más intenso junto al Ojo
        '  float dust = 0.8 + 0.2 * sin(vH * 46.0 - uT * 5.0) * sin(vH * 13.0 + uT * 1.7);\n' +
        '  float a = uA * len * dust * (0.5 * body + 1.1 * core);\n' +
        '  vec3 col = mix(uC, vec3(1.0, 0.78, 0.45), core);\n' +
        '  gl_FragColor = vec4(col, a); }',
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide
    });
    /* cono oblicuo: arriba un aro pequeño en el Ojo, abajo el círculo del suelo (horizontal). Así el haz acaba justo sobre el tablero
       y no lo corta en diagonal (un cilindro recto inclinado se metía por debajo de la loseta en una mitad y flotaba en la otra) */
    const NR = 40, NL = 10, cg = new T.BufferGeometry(), cuv = [], cidx = [];
    for (let j = 0; j <= NL; j++) for (let i = 0; i <= NR; i++) cuv.push(i / NR, j / NL);
    for (let j = 0; j < NL; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; cidx.push(a, b, a + 1, b, b + 1, a + 1); }
    cg.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((NR + 1) * (NL + 1) * 3), 3));
    cg.setAttribute('normal', new T.Float32BufferAttribute(new Float32Array((NR + 1) * (NL + 1) * 3), 3));
    cg.setAttribute('uv', new T.Float32BufferAttribute(cuv, 2)); cg.setIndex(cidx);
    const cone = new T.Mesh(cg, cm); cone.renderOrder = 5; cone.frustumCulled = false; cone.userData.n = [NR, NL];
    const em = new T.SpriteMaterial({ map: sparkTex || softTex(32, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,200,80,0)']]), color: '#ff6a18', transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const eyeS = new T.Sprite(em); eyeS.scale.setScalar(1.3); eyeS.position.copy(EYE_O); eyeS.renderOrder = 7;
    const halo = new T.Sprite(new T.SpriteMaterial({ map: smokeTex, color: '#ff2a00', transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    halo.scale.setScalar(4.2); halo.position.copy(EYE_O); halo.renderOrder = 6;
    const ring = new T.Mesh(new T.TorusGeometry(0.62, 0.035, 6, 6), new T.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, fog: false }));
    ring.rotation.x = Math.PI / 2; ring.visible = false;
    const light = new T.SpotLight('#ffa64d', 0, 0, 0.16, 0.6, 1.2);
    // Intensidad cero durante la entrada. Mantener el número de luces evita compilar dos variantes.
    g.add(pool, cone); scene.add(g, light, light.target); scene.add(ring);
    eye = { g, pool, cone, cm, pm, eyeS, halo, ring, light, pos: new T.Vector3(0, 0.262, 0), r: 0.92, k: 0 };
    makeTower();
  }
  /* Barad-dûr entre tinieblas: la torre se alza en el mar, al fondo, envuelta en nubes negras; solo se ven bien la cima y el Ojo.
     Es el origen del haz. Si la cámara gira hacia ese lado, la torre se desvanece para no tapar el tablero. */
  let tower = null;
  function makeTower() {
    const g = new T.Group(); g.position.set(EYE_O.x, 0, EYE_O.z);
    const clouds = [], N = 22;
    for (let i = 0; i < N; i++) {
      const m = new T.SpriteMaterial({ map: smokeTex, color: i % 4 ? HORIZON : "#0b0a10", toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false, fog: false });
      const sp = new T.Sprite(m), a = i / N * Math.PI * 2 * 3.1, y = EYE_O.y - 2.15 + (i % 5) * 0.34;
      sp.userData = { a, y, r: 0.5 + (i % 3) * 0.6, s: 3.8 - (i % 5) * 0.42, sp: (i % 2 ? 1 : -1) * (0.04 + (i % 4) * 0.015), op: 0.55 + (i % 3) * 0.1 };
      sp.renderOrder = 2; g.add(sp); clouds.push(sp);
    }
    g.add(eye.halo, eye.eyeS); eye.halo.position.set(0, EYE_O.y, 0); eye.eyeS.position.set(0, EYE_O.y, 0);
    scene.add(g);
    tower = { g, clouds, model: null, mats: [], fade: 1 };
    if (!T.GLTFLoader) return;
    loadGlb(new T.GLTFLoader(), TOWER_URL, gl => {
      const o = gl.scene; let b = new T.Box3().setFromObject(o), sz = new T.Vector3(); b.getSize(sz);
      const H = (EYE_O.y + 0.35) / 0.9, sc = H / sz.y; // el Ojo del modelo está al 90 % de su altura
      o.scale.multiplyScalar(sc); o.scale.x *= 0.78; o.scale.z *= 0.78; b = new T.Box3().setFromObject(o); const c = new T.Vector3(); b.getCenter(c);
      o.position.set(-c.x, -b.min.y - 0.35, -c.z);
      o.traverse(m => {
        if (!m.isMesh) return;
        m.castShadow = false; m.receiveShadow = false;
        const mt = m.material.clone(); mt.transparent = true; mt.fog = true; mt.envMapIntensity = 0;
        mt.color.set('#5a565c'); mt.emissive = new T.Color('#ff3a10'); mt.emissiveMap = mt.map; mt.emissiveIntensity = 0.06; // la lava y el Ojo del modelo brillan un poco en la oscuridad
        /* solo se ve la cima: por debajo la torre se funde con la oscuridad (desvanecido por altura) */
        mt.onBeforeCompile = sh => {
          sh.uniforms.uCut = { value: EYE_O.y - 1.43 };
          sh.vertexShader = 'varying float vWY;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWY = (modelMatrix * vec4(transformed, 1.0)).y;');
          sh.fragmentShader = 'uniform float uCut;\nvarying float vWY;\n' + sh.fragmentShader.replace('#include <output_fragment>', '#include <output_fragment>\n  float hk = smoothstep(uCut, uCut + 1.17, vWY);\n  if (hk < 0.01) discard;\n  gl_FragColor.rgb *= 0.35 + 0.65 * hk;\n  gl_FragColor.a *= hk;');
        };
        mt.customProgramCacheKey = () => 'towercut2';
        m.material = mt; tower.mats.push(mt);
      });
      g.add(o); tower.model = o;
    }, () => console.warn('No se pudo cargar la torre del Ojo'));
  }
  function towerStep(t, dt) {
    if (!tower) return;
    /* ¿la cámara mira desde el lado de la torre? entonces se desvanece */
    const cx = camera.position.x - controls.target.x, cz = camera.position.z - controls.target.z, l = Math.hypot(cx, cz) || 1;
    const facing = (cx * EYE_O.x + cz * EYE_O.z) / (l * Math.hypot(EYE_O.x, EYE_O.z)); // 1 = cámara entre el tablero y la torre
    const want = facing > 0.05 ? 0 : 1;
    tower.fade += (want - tower.fade) * Math.min(1, dt * 3);
    const f = tower.fade * (intro ? Math.min(1, (simTime - (intro.t0 || 0)) * 0.6) : 1);
    tower.g.visible = f > 0.01;
    tower.mats.forEach(m => { m.opacity = f; m.depthWrite = f > 0.95; });
    tower.clouds.forEach((sp, i) => {
      const u = sp.userData, a = u.a + t * u.sp;
      sp.position.set(Math.cos(a) * u.r, u.y + Math.sin(t * 0.3 + i) * 0.25, Math.sin(a) * u.r * 0.8);
      const size = u.s * (1 + Math.sin(t * 0.21 + i * 1.7) * 0.08);
      sp.scale.set(size * 1.45, size, 1);
      sp.material.opacity = u.op * f; sp.material.rotation = .13 * Math.sin(t * .14 + i);
    });
    eye.eyeS.material.opacity = (0.8 + Math.sin(t * 3.3) * 0.2) * Math.max(f, 0.35);
    eye.halo.material.opacity = (0.28 + Math.sin(t * 1.7) * 0.07) * Math.max(f, 0.35);
    eye.eyeS.scale.setScalar(1.1 + Math.sin(t * 3.3) * 0.08);
  }
  /* coloca el haz: círculo en el suelo, cono desde el Ojo hasta él */
  function eyeAt(x, z) {
    if (!eye) return;
    const P = eye.pos.set(x, 0.262, z); eye.pool.position.copy(P); eye.pool.scale.setScalar(eye.r);
    const L = P.distanceTo(EYE_O);
    coneShape(P, eye.r * 0.97 * (0.15 + 0.85 * eye.k), eye.k);
    eye.light.position.copy(EYE_O); eye.light.target.position.copy(P); eye.light.angle = Math.atan(eye.r * 0.9 / L);
  }
  /* rellena el cono oblicuo: k (0-1) = cuánto ha bajado el haz desde el Ojo (entrada suave al terminar de montar el tablero) */
  const cv = new T.Vector3(), cw = new T.Vector3();
  function coneShape(P, r, k, origin = EYE_O) {
    const geo = eye.cone.geometry, pos = geo.attributes.position, [NR, NL] = eye.cone.userData.n;
    const r0 = 0.07, bot = cw.copy(origin).lerp(P, Math.max(0.02, k));
    for (let j = 0; j <= NL; j++) {
      const v = j / NL; // 0 = suelo, 1 = Ojo
      cv.copy(bot).lerp(origin, v); const rr = r + (r0 - r) * v;
      for (let i = 0; i <= NR; i++) { const a = i / NR * Math.PI * 2; pos.setXYZ(j * (NR + 1) + i, cv.x + Math.cos(a) * rr, cv.y, cv.z + Math.sin(a) * rr); }
    }
    pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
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
    if (!ids || !ids.length) { if (aim) { aim = null; eye.ring.visible = false; eye.r = 0.92; if (st0) eyeToHex(st0.robber, 0.35); } return; }
    if (aim && aim.ids.join() === ids.join()) return;
    aim = { ids, hex: -1, drag: false };
    eye.r = 0.98; eye.g.visible = true;
    if (st0) eyeToHex(st0.robber, 0);
  }
  function aimSet(i) {
    aim.hex = i; eye.ring.visible = i >= 0;
    if (i >= 0) { const H = G.H[i]; eye.ring.position.set(H.x, 0.3, H.z); SFX('tok', 0.5); }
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
      let x = p.x + aim.drag.dx, z = p.z + aim.drag.dz; const d = Math.hypot(x, z); if (d > 4.2) { x *= 4.2 / d; z *= 4.2 / d; }
      eye.mv = (eye.mv || 0) + 1; eyeAt(x, z);
      const h = nearestHex(x, z, aim.ids), H = G.H[h], near = Math.hypot(H.x - x, H.z - z) < 0.9;
      eye.ring.visible = near; if (near) eye.ring.position.set(H.x, 0.3, H.z);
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
      const hit = ray.intersectObjects(spotG.children, false)[0];
      if (hit && onPick) onPick(hit.object.userData.kind, hit.object.userData.id);
    });
  }

  /* ---------- bucle ---------- */
  const camOff = new T.Vector3();
  function loop() {
    if (frozen) return;
    const real = clock.getDelta();
    if (document.hidden) return;
    adapt(real);
    drawFrame(Math.min(real, 0.05), clock.elapsedTime);
  }
  function updateTerrain(distance) {
    if (!levelTiles.length) return;
    const width = viewportHeight / (distance * Math.tan(camera.fov * Math.PI / 360));
    const next = root.Terrenos.detailAt(width,shortSide,fine);
    if (fine !== next) {
      fine = next;
      for (const tile of levelTiles) tile.setDetail(fine);
      // Conservar la opacidad incluso si el Nazgûl está en vuelo.
      const cap = hexCaps[shadowHex.userData.hex];
      if (cap && cap.parent.setDetail) shadowHex.geometry = cap.geometry;
      if (!lowFx) renderer.shadowMap.needsUpdate = true;
    }
    if (flock && !sequence) flock.update(reducedMotion.matches ? 0 : simTime,fine,true,!!intro);
  }

  function drawFrame(dt, t) {
    simTime += dt;
    for (let i = timers.length - 1; i >= 0; i--) { const tm = timers[i]; if (tm && tm.t <= simTime) { timers.splice(i, 1); tm.fn(); } }
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; if (!a) continue; a.t += dt; const k = Math.min(1, a.t / a.dur);
      a.fn(k); if (k >= 1) { const ix = anims.indexOf(a); if (ix >= 0) anims.splice(ix, 1); if (a.done) a.done(); }
    }
    diceStep(dt);
    for (let i = wobbles.length - 1; i >= 0; i--) {
      const w = wobbles[i]; w.t += dt; const f = w.amp * Math.sin(w.t * 26) * Math.exp(-w.t * 5);
      w.o.rotation.x = w.ax * f; w.o.rotation.z = w.az * f;
      if (w.t > 1.2) { w.o.rotation.x = 0; w.o.rotation.z = 0; wobbles.splice(i, 1); }
    }
    flagTime.value = t;
    /* los estandartes se orientan hacia la cámara para que siempre se vean de frente */
    const yaw = Math.atan2(camera.position.x - controls.target.x, camera.position.z - controls.target.z);
    pieceG.children.forEach(o => { const b = o.userData.banner; if (b) b.rotation.y = yaw - o.rotation.y; });
    seaTime.value = simTime;
    pulses.forEach(p => {
      if (p.boat) { p.boat.position.y = Math.sin(t * 1.6 + p.boat.userData.bob) * 0.03; p.boat.rotation.z = Math.sin(t * 1.3 + p.boat.userData.bob) * 0.08; }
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
    if (shadowHex.visible && shadowHex.geometry === shadowHex.userData.flat) shadowHex.scale.setScalar(1 + Math.sin(t * 1.7) * 0.01);
    spots.forEach((s, i) => {
      const ap = s.userData.born < 0 ? 1 : clamp((simTime - s.userData.born) / 0.38, 0, 1), e = ap <= 0 ? 0.001 : Math.max(0.001, easeOutBack(ap));
      const k = (1 + Math.sin(t * 5 + i) * 0.12) * e; s.scale.set(k, s.userData.kind === 'e' ? e : k, k);
    });
    if (robber.visible && !robberFly) robber.position.y = robber.userData.rest + Math.sin(t * 2) * 0.03;
    if (eye && !sequence) {
      const on = !intro && (robber.visible || !!aim);
      /* al acabar la entrada el haz no aparece de golpe: baja desde el Ojo hasta la región y el círculo se enciende */
      const k0 = eye.k; eye.k = on ? Math.min(1, eye.k + dt / 1.4) : 0;
      eye.g.visible = on;
      const ke = easeInOut(eye.k), kp = clamp((eye.k - 0.55) / 0.45, 0, 1);
      if (on && eye.k !== k0 && !aim?.drag) { eye.pool.scale.setScalar(eye.r * (0.4 + 0.6 * kp)); coneShape(eye.pos, eye.r * 0.97 * (0.15 + 0.85 * ke), ke); }
      const fl = 0.9 + Math.sin(t * 2.1) * 0.06 + Math.sin(t * 9.3) * 0.03;
      eye.pm.opacity = (aim ? 0.75 : 0.36) * fl * kp; eye.cm.uniforms.uT.value = t; eye.cm.uniforms.uA.value = (aim ? 0.42 : 0.3) * fl * Math.min(1, eye.k * 2);
      eye.light.intensity = lowFx ? 0 : (aim ? 1.6 : 0.45) * fl * kp;
      if (aim) { eye.ring.material.opacity = 0.55 + Math.sin(t * 6) * 0.3; eye.pool.scale.setScalar(eye.r * (1 + Math.sin(t * 4) * 0.03)); }
    }
    towerStep(t, dt);
    controls.update();
    { const cd = camera.position.distanceTo(controls.target); updateTerrain(cd); scene.fog.near = Math.max(25, cd + 8); scene.fog.far = Math.max(44, cd + 26); }
    if (sequence) sequence(dt,fine,t);
    if (!renderer.shadowMap.autoUpdate && !lowFx && simTime >= nextShadow) {
      renderer.shadowMap.needsUpdate = true;
      nextShadow = simTime + (intro || sequence || robberFly || anims.length ? 1 / 30 : 1 / 15);
    }
    if (shakeAmp > 0.001) { camOff.set((Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)).multiplyScalar(shakeAmp); camera.position.add(camOff); renderer.render(scene, camera); camera.position.sub(camOff); shakeAmp *= 0.86; }
    else renderer.render(scene, camera);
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
  function previewPiece(fid, kind) { return makePiece(fid, kind); }
  let lowFx = false;
  function setQuality(low) { lowFx = !!low; if (!renderer) return; renderer.shadowMap.enabled = !low; sunL.castShadow = !low; nextShadow = 0; prCur = low ? 1 : Math.min(window.devicePixelRatio || 1, prMax); renderer.setPixelRatio(prCur); resize(); scene.traverse(o => { if (o.material) [].concat(o.material).forEach(m => (m.needsUpdate = true)); }); }
  function idle(on) { controls.autoRotate = !!on; controls.autoRotateSpeed = 0.6; }
  function busyUntil() { return busyT; }
  function introOn() { return !!intro; }
  function skipIntro() { if (intro) finishIntro(false); }

  root.Scene3D = { warmMs: () => warm.ms, progs: () => renderer.info.programs.length, progList: () => renderer.info.programs.map(p => p.name + ' | ' + p.cacheKey), init, build, sync, playEvents, showSpots, aimEye, eyeHex: () => (aim ? aim.hex : -2), eyePos: () => eye && eye.pos.clone(), setCustom, recenter, resize, idle, pause, freeze, setQuality, busyUntil, introOn, skipIntro, hexScreen, project, onLand, rolling, diceTop, hitOf: v => pieces.v[v] && pieces.v[v].o.userData.hit, diceAt: () => dice.map(o => [o.position.x, o.position.y, o.position.z]), cam: () => [camera, controls], FACTIONS, TERRAIN, RES_COLOR, previewPiece, colorOf };
})(window);
