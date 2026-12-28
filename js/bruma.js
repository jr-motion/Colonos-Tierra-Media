// La niebla la dibuja el mar. Cada travesía solo controla cuánto se ve de su costa.
(function(root) {
  'use strict';
  function bank(parent,initial) {
    // Ocultar también las fichas y las sombras durante la entrada del tablero.
    const land=new root.THREE.Group();
    parent.add(land);
    let stage=initial, progress=initial;
    function sync(next,animate) {
      stage=next;
      if (!animate || next<progress) progress=next;
    }
    function update(dt,reduced) {
      progress=reduced ? stage : Math.min(stage,progress+dt*1.12);
      land.visible=progress>1;
      const t=Math.max(0,progress-1);
      land.position.y=land.visible ? -.94*(1-t*t*(3-2*t)) : 0;
      // 1 mar abierto, 0.5 primera orilla, 0 isla descubierta.
      return 1-progress*.5;
    }
    update(0,false);
    return {land,update,sync,dispose:()=>land.removeFromParent()};
  }
  root.LindonMist={bank};
})(window);
