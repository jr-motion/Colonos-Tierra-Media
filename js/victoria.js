// Los seis medallones son los mismos que usa el marcador de la partida.
(() => {
  'use strict';
  function silhouette(data, id, light) {
    // Recortar el aro y separar metal del fondo. La torre es oscura sobre fuego.
    const mask = new Uint8Array(128*128);
    for (let y=8; y<120; y++) for (let x=8; x<120; x++) {
      const i = y*128+x, r = data[i*4], g = data[i*4+1];
      if ((x-63.5)**2 + (y-63.5)**2 > 54**2) continue;
      switch (id) {
        case 'mordor': mask[i] = Math.abs(x-66)<27 && y>25 && (y<98 || Math.abs(x-66)<23) && r<94 && (y>42 || Math.abs(x-64)<6); break;
        case 'rohan':
        case 'elfos': mask[i] = r>145; break;
        case 'enanos': mask[i] = g>(y>95?108:143); break;
        default: mask[i] = g>149;
      }
    }
    const edge = [], fill = [];
    for (let i=0; i<mask.length; i++) {
      if (!mask[i]) continue;
      const border = !(mask[i-1] && mask[i+1] && mask[i-128] && mask[i+128]);
      (border ? edge : fill).push([(i%128-63.5)/54, ((i>>7)-63.5)/54]);
    }
    // Muestreo uniforme del contorno, reservando menos luces para el interior.
    function sample(points, limit, power) {
      const n = Math.min(points.length, limit);
      return Array.from({length:n}, (_,i) => {
        const [x,y] = points[Math.floor(i*points.length/n)];
        return {x,y,power, phase:Math.random()*6.28, speed:.7+Math.random()*.6};
      });
    }
    return sample(edge,light?330:620,1).concat(sample(fill,light?110:260,.52));
  }

  function spark(color) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 32;
    const g = tile.getContext('2d'), glow = g.createRadialGradient(16,16,0,16,16,16);
    glow.addColorStop(0,'#fff');
    glow.addColorStop(.14,color);
    glow.addColorStop(.38,color+'59');
    glow.addColorStop(1,color+'00');
    g.fillStyle = glow;
    g.fillRect(0,0,32,32);
    return tile;
  }

  async function celebrate(canvas, img, id, color, light, sound) {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const finish = () => canvas.parentElement?.classList.add('still');
    if (motion.matches) return finish();
    const g = canvas.getContext('2d');
    if (!g) return finish();
    let stars;
    try {
      await img.decode();
      if (!canvas.isConnected) return;
      canvas.width = canvas.height = 128;
      g.drawImage(img,0,0,128,128);
      stars = silhouette(g.getImageData(0,0,128,128).data,id,light);
      g.clearRect(0,0,128,128);
    } catch { return finish(); }
    if (!stars.length) return finish();
    // Dar luz al color elegido sin convertir el negro en un destello invisible.
    const rgb = [1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
    const max = Math.max(...rgb);
    const tint = max<65 ? '#b9c9e8' : '#'+rgb.map(c=>Math.round(c*255/max).toString(16).padStart(2,'0')).join('');
    const tile = spark(tint);
    const rays = Array.from({length:light?28:58},(_,i) => {
      const a=i*2.39996, d=1.09+Math.random()*.46;
      return [Math.cos(a)*d, Math.sin(a)*d];
    });
    function dot(x,y,size,alpha) {
      g.globalAlpha = Math.min(1,alpha);
      g.drawImage(tile,x-size*.5,y-size*.5,size,size);
    }
    const bursts = [{t:0,x:.5,scale:1},{t:1.75,x:.255,scale:.64},{t:2.08,x:.745,scale:.64},{t:3.85,x:.5,scale:1}];
    const start = performance.now();
    function frame(now) {
      if (!canvas.isConnected) return;
      const elapsed = (now-start)/1000;
      if (motion.matches || elapsed>6.4) {
        canvas.width = 1;
        return finish();
      }
      const w=canvas.clientWidth, h=canvas.clientHeight, dpr=Math.min(light?1:2,devicePixelRatio);
      if (canvas.width!==Math.round(w*dpr) || canvas.height!==Math.round(h*dpr)) {
        canvas.width=Math.round(w*dpr); canvas.height=Math.round(h*dpr);
        g.setTransform(dpr,0,0,dpr,0,0);
        g.globalCompositeOperation='lighter';
      }
      g.clearRect(0,0,w,h);
      const radius=Math.min(.325*w,.385*h);
      for (const b of bursts) {
        const time=elapsed-b.t;
        if (time<0 || time>2.55) continue;
        const x=b.x*w, y=h*.46, r=radius*b.scale;
        if (time<.6) {
          if (!b.launched) { sound('launch'); b.launched=true; }
          for (let j=0;j<20;j++) {
            const k=Math.min(1,1-time/.6+j*.013);
            dot(x+(.5-b.x)*w*k*k, y+h*.58*k*k, j?6:20,1-j/20);
          }
          continue;
        }
        if (!b.burst) { sound('boom'); b.burst=true; }
        const t=time-.6, e=1-Math.pow(Math.max(0,1-t/.74),4), fall=Math.max(0,t-1);
        const fade=Math.max(0,1-(fall/.95)**1.5);
        if (t<.22) dot(x,y,r*1.35,1-t/.22);
        if (t<1.22) for (const [dx,dy] of rays) {
          // La estela sigue la misma trayectoria balística que la chispa.
          for (let j=0; j<(light ? 1 : 5); j++) {
            const age=t-j*.018;
            if (age<0) break;
            const s=r*(1-Math.exp(-4*age));
            dot(x+dx*s,y+dy*s+r*.35*age*age,j ? 4 : 8,(1-t/1.22)*(1-j/5));
          }
        }
        for (const star of stars) {
          const glow=.78+.22*Math.sin(13*t+star.phase);
          const s=r*(e+.055*t+fall*.25*star.speed);
          dot(x+s*star.x+fall*6*Math.sin(star.phase),y+s*star.y+r*fall*fall*.58*star.speed,
            Math.max(4,r*(light ? .11 : .087))*glow,fade*star.power*glow);
        }
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  window.Victoria = {celebrate};
})();
