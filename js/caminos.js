// Estudio aislado. No se carga app.js ni se guardan partidas.
(() => {
  'use strict';
  const T = THREE, S = Scene3D;
  const byId = id => document.getElementById(id);
  const variants = [], pieces = [];
  let proposed = true, close = true, detail = true;

  function sample() {
    // Mismo reparto y misma costa en todos los dispositivos.
    const factions = ['mordor', 'elfos', 'rohan', 'isengard'];
    const state = {players:factions.map(faction => ({faction})),b:{},r:{},evn:0};
    const terrains = ['fields','hills','pasture','mountains','fields','forest','desert',
      'hills','forest','pasture','mountains','pasture','fields','mountains','forest',
      'hills','pasture','fields','forest'];
    const numbers = [5,4,8,9,3,10,0,6,9,6,11,5,12,4,10,8,3,11,2];
    state.hexes = terrains.map((t,i) => ({t,n:numbers[i]}));
    state.robber = terrains.indexOf('desert');
    state.ports = ['any','ore','any','wheat','sheep','any','wood','any','brick']
      .map((type,i) => ({type,e:Rules.G.coast[[0,3,7,10,13,17,20,23,27][i]].id}));
    [[19,0],[30,1],[32,2],[21,3],[15,1],[42,2],[24,3],[8,0]].forEach(([v,p]) => {
      state.b[v] = {p,k:v===24?'c':'s'};
    });
    [[36,22,21],[37,38,31],[41,53,54],[39,25,29]].forEach((edges,p) => {
      for (const e of edges) state.r[e] = p;
    });
    return state;
  }

  // Los GLB se conservan. Se cambia el soporte y se reserva el color para el propietario.
  const enamel = {mordor:0xdf4333, elfos:0x4c9fdd, rohan:0x44bc78, isengard:0xbcbccb};
  const ink = new T.MeshStandardMaterial({color:0x231e21,roughness:.82});
  // Extremos biselados para que las franjas no se solapen al girar 120°.
  function paving(length,width,height) {
    const x = length/2, z = width/2, b = .052;
    const shape = new T.Shape([[-x+b,-z],[x-b,-z],[x,-z+b],[x,z-b],
      [x-b,z],[-x+b,z],[-x,z-b],[-x,-z+b]].map(([u,v]) => new T.Vector2(u,v)));
    return new T.ExtrudeGeometry(shape,{depth:height,bevelEnabled:false})
      .rotateX(-Math.PI/2).translate(0,-height/2,0);
  }
  const base = paving(.82,.292,.035);
  const band = paving(.789,.261,.029);
  const paints = new Map();
  function marker(o, faction, road) {
    const color = enamel[faction];
    if (!paints.has(color)) paints.set(color,new T.MeshStandardMaterial({
      color,emissive:color,emissiveIntensity:.34,roughness:.62
    }));
    const paint = paints.get(color);
    const foot = new T.Group();
    function add(geo,mat,y) {
      const m = new T.Mesh(geo,mat);
      m.position.y = y;
      m.castShadow = true;
      foot.add(m);
    }
    const original = o.children.slice();
    if (road) {
      add(base,ink,.018);
      add(band,paint,.049);
    } else {
      const r = o.userData.hit.r;
      add(new T.CylinderGeometry(r+.033,r+.043,.042,32),ink,.021);
      add(new T.CylinderGeometry(r+.012,r+.018,.035,32),paint,.059);
    }
    o.add(foot);
    const model = original[0], heights = original.map(child => child.position.y);
    // Si una descarga falla, las figuras de reserva ya incluyen su peana.
    const glb = model.isGroup === true;
    pieces.push(on => {
      foot.visible = on;
      if (glb) {
        for (const child of original) {
          if (child !== model && child !== o.userData.banner) child.visible = !on;
        }
        model.position.y = heights[0] + (on ? (road ? .039 : .022) : 0);
      } else {
        original.forEach((child,i) => {
          if (child !== o.userData.banner) child.position.y = heights[i] + (on ? .06 : 0);
        });
      }
    });
  }

  function compare(on) {
    proposed = on;
    for (const update of pieces) update(on);
    for (const v of variants) {
      v.original.visible = !on;
      v.near.visible = on && detail;
      v.far.visible = on && !detail;
    }
    byId('before').setAttribute('aria-pressed',String(!on));
    byId('after').setAttribute('aria-pressed',String(on));
  }

  function frame() {
    const [camera,controls] = S.cam();
    const half = Math.tan(camera.fov*Math.PI/360);
    // Encuadre en el cruce de las tres regiones. Dejar espacio a la botonera en horizontal.
    const d = close ? Math.max(2.16/camera.aspect,innerHeight<520?3.15:2.55)/half :
      Math.max(4.75/camera.aspect,innerHeight<520?6.6:4.85)/half;
    controls.target.set(close?-1:0,close?.28:0,close?0:.3);
    const dir = close ? new T.Vector3(.366,.68,.635) : new T.Vector3(0,.906,.423);
    controls.maxDistance = Math.max(controls.maxDistance,d);
    camera.position.copy(controls.target).addScaledVector(dir.normalize(),d);
    controls.update();
    byId('frame').textContent = close?'Tablero':'Detalle';
  }

  async function start() {
    const st = sample();
    await S.init(byId('stage'),null);
    const [cam,controls] = S.cam();
    controls.minDistance = 2.45;
    await S.build(st,{fly:false,study(groups,models) {
      groups.forEach((g,i) => {
        const type = st.hexes[i].t;
        if (!['pasture','forest','mountains'].includes(type)) return;
        const near = Terrenos.boardTile(type,'near'), far = Terrenos.boardTile(type,'far');
        g.add(near,far);
        variants.push({near,far,original:g.userData.relief});
      });
      const flock = createFlock(groups.filter((g,i) => st.hexes[i].t==='pasture'));
      groups[0].parent.add(flock.mesh);
      const reduced = matchMedia('(prefers-reduced-motion: reduce)');
      const faction = p => st.players[p].faction;
      for (const [e,p] of Object.entries(st.r)) marker(models.e[e].o,faction(p),true);
      for (const {o,p} of Object.values(models.v)) marker(o,faction(p),false);
      return t => flock.update(reduced.matches ? 0 : t,detail,proposed);
    }});
    function updateDetail() {
      const width = innerHeight/(cam.position.distanceTo(controls.target)*Math.tan(cam.fov*Math.PI/360));
      // Usar también la proporción de pantalla para distinguir el plano general en tablet.
      const ratio = width/Math.min(innerHeight,innerWidth);
      const next = width > (detail ? 98 : 112) && ratio > (detail ? .245 : .28);
      if (detail === next) return;
      detail = next;
      for (const v of variants) {
        v.near.visible = proposed && detail;
        v.far.visible = proposed && !detail;
      }
    }
    controls.addEventListener('change',updateDetail);
    window.addEventListener('resize',updateDetail);
    byId('before').onclick = () => compare(false);
    byId('after').onclick = () => compare(true);
    byId('frame').onclick = () => { close = !close; frame(); };
    window.addEventListener('resize',frame);
    frame();
    compare(true);
    S.pause(false);
    byId('loading').hidden = true;
    document.querySelector('footer').hidden = false;
  }
  start().catch(error => {
    console.error(error);
    byId('loading').textContent = 'No se pudo iniciar la vista 3D. '+error.message;
  });
})();
