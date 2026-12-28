// Cada costa permanece fija. El primer tramo aclara la playa, el segundo
// aparta la bruma desde el embarcadero y devuelve color a las regiones.
(function(root) {
  'use strict';
  function smooth(x) { x=Math.max(0,Math.min(1,x)); return x*x*(3-2*x); }
  function bank(parent,initial) {
    const land=new root.THREE.Group();
    parent.add(land);
    let stage=initial, progress=initial;
    const fades=[];
    function sync(next,animate) {
      if(next===stage)return;
      stage=next;
      if (!animate || next<progress) progress=next;
    }
    function beginFade(){
      // Solo durante la llegada. Los materiales de los cantos también se usan
      // en el continente, por eso no se modifica su opacidad directamente.
      for (const tile of land.children) tile.traverse(mesh=>{
        if(!mesh.isMesh)return;
        const original=mesh.material;
        const copies=new Map();
        function copy(m){
          if(!copies.has(m)){
            const temp=m.clone();
            temp.transparent=true;
            copies.set(m,temp);
          }
          return copies.get(m);
        }
        mesh.material=Array.isArray(original) ? original.map(copy) : copy(original);
        const delay=.17*Math.max(0,Math.min(1,(Math.abs(tile.position.z)-6.9)/.88));
        fades.push({mesh,original,copies,delay,cast:mesh.castShadow});
        mesh.castShadow=false;
      });
    }
    function finishFade(){
      for(const {mesh,original,copies,cast} of fades){
        mesh.material=original;
        mesh.castShadow=cast;
        for(const m of copies.values())m.dispose();
      }
      fades.length=0;
    }
    function update(dt,reduced) {
      if(reduced)progress=stage;
      else if(progress<stage){
        const first=Math.min(dt,Math.max(0,1-progress)*.88);
        progress=Math.min(stage,progress+first/.88+(dt-first)/1.8);
        if(stage-progress<1e-6)progress=stage;
      }
      land.visible=progress>1;
      land.userData.clarity=smooth((progress-1.42)/.51);
      if(land.visible && progress<2){
        if(!fades.length)beginFade();
        for(const {copies,delay} of fades){
          const opacity=smooth((progress-1-delay)/.76);
          for(const [m,temp] of copies)temp.opacity=m.opacity*opacity;
        }
      } else if(fades.length)finishFade();
      return 1-progress*.5;
    }
    update(0,false);
    return {land,update,sync,dispose(){finishFade();land.removeFromParent();}};
  }
  root.LindonMist={bank};
})(window);
