// Estudio aislado. No se carga app.js ni se guardan partidas.
(() => {
  'use strict';
  const T = THREE, S = Scene3D;
  const byId = id => document.getElementById(id);
  const variants = [];
  let close = true;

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

  function compare(on) {
    for (const {original,current} of variants) {
      original.visible = !on;
      current.visible = on;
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
    S.cam()[1].minDistance = 2.45;
    await S.build(st,{fly:false,study(groups,models,classicPiece) {
      // La propuesta es la propia partida. Solo esta página monta la referencia antigua.
      groups.forEach((g,i) => {
        const type = st.hexes[i].t;
        if (!Terrenos.hasLevels(type)) return;
        const original = Terrenos.boardTile(type);
        g.add(original);
        variants.push({original,current:g.userData.relief});
      });
      function pair(current,p,kind) {
        const original = classicPiece(st.players[p].faction,kind);
        original.position.copy(current.position);
        original.rotation.copy(current.rotation);
        current.parent.add(original);
        variants.push({original,current});
      }
      for (const [e,p] of Object.entries(st.r)) pair(models.e[e].o,p,'r');
      for (const {o,p,k} of Object.values(models.v)) pair(o,p,k);
    }});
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
