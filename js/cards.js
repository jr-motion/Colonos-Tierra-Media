/* Arte por defecto de las cartas (dibujado en canvas) */
(function (root) {
  const CARD_DEFS = {
    wood: { title: 'Madera', sub: 'Bosques de Lothlórien', bg: ['#2f5e33', '#173a1d'] },
    brick: { title: 'Arcilla', sub: 'Colinas de Hierro', bg: ['#b8693f', '#6b3420'] },
    sheep: { title: 'Lana', sub: 'Pastos de la Comarca', bg: ['#9fd067', '#4f7a2a'] },
    wheat: { title: 'Trigo', sub: 'Campos del Pelennor', bg: ['#e8c457', '#9a6e1c'] },
    ore: { title: 'Mineral', sub: 'Minas de Erebor', bg: ['#8d97a3', '#3d434c'] },
    knight: { title: 'Caballero', sub: 'Montaraz del Norte', bg: ['#3f5a4a', '#16231c'] },
    road: { title: 'Construcción de carreteras', sub: 'Caminos de la Tierra Media', bg: ['#7d6a55', '#3a2f24'] },
    plenty: { title: 'Año de abundancia', sub: 'Banquete en Rivendel', bg: ['#c9b98a', '#6c5c35'] },
    monopoly: { title: 'Monopolio', sub: 'Tesoro de Erebor', bg: ['#5a5f73', '#1f2230'] },
    vp: { title: 'Punto de victoria', sub: 'Minas Tirith', bg: ['#4a3a72', '#191230'] },
    back: { title: 'Reverso verde', sub: 'Materias primas', bg: ['#1f4a3c', '#0d241c'] },
    'back-dev': { title: 'Reverso granate', sub: 'Cartas de desarrollo', bg: ['#5a1f24', '#2a0d10'] },
    longest: { title: 'Gran Ruta Comercial', sub: '2 puntos de victoria', bg: ['#7d6a55', '#3a2f24'] },
    army: { title: 'Gran Ejército de Caballería', sub: '2 puntos de victoria', bg: ['#3f5a4a', '#16231c'] },
    costs: { title: 'Costes de construcción', sub: 'Guía del jugador', bg: ['#c9b98a', '#6c5c35'] }
  };

  function draw(type) {
    const W = 300, H = 420, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d'), d = CARD_DEFS[type];
    g.fillStyle = '#e9dcb9'; rr(g, 0, 0, W, H, 22); g.fill();
    g.strokeStyle = '#8a6a3a'; g.lineWidth = 4; rr(g, 10, 10, W - 20, H - 20, 16); g.stroke();
    const gr = g.createLinearGradient(0, 22, 0, 300); gr.addColorStop(0, d.bg[0]); gr.addColorStop(1, d.bg[1]);
    g.save(); rr(g, 22, 22, W - 44, 280, 12); g.clip(); g.fillStyle = gr; g.fillRect(22, 22, W - 44, 280);
    icon(g, type, W / 2, 162); g.restore();
    g.strokeStyle = '#d4a73a'; g.lineWidth = 3; rr(g, 22, 22, W - 44, 280, 12); g.stroke();
    g.fillStyle = '#2a1e10'; g.textAlign = 'center';
    g.font = '700 32px Cinzel, Georgia, serif'; fit(g, d.title, W / 2, 348, W - 40, 32);
    g.fillStyle = '#6a5232'; g.font = '500 20px "Alegreya Sans", sans-serif'; g.fillText(d.sub, W / 2, 384);
    return c.toDataURL('image/png');
  }
  function fit(g, t, x, y, w, size) {
    let s = size; while (g.measureText(t).width > w && s > 14) { s -= 2; g.font = `700 ${s}px Cinzel, Georgia, serif`; }
    g.fillText(t, x, y);
  }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

  function icon(g, t, cx, cy) {
    g.lineJoin = 'round'; g.lineCap = 'round';
    const tri = (x, y, w, h, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x + w, y); g.lineTo(x - w, y); g.closePath(); g.fill(); };
    if (t === 'wood') {
      [[-70, 40, 1], [70, 50, 0.9], [0, 20, 1.3]].forEach(([dx, dy, s]) => {
        g.fillStyle = '#4a3020'; g.fillRect(cx + dx - 7 * s, cy + dy, 14 * s, 40 * s);
        tri(cx + dx, cy + dy + 6, 46 * s, 70 * s, '#123d1a'); tri(cx + dx, cy + dy - 30 * s, 38 * s, 64 * s, '#1d5a26'); tri(cx + dx, cy + dy - 62 * s, 28 * s, 56 * s, '#2b7a33');
      });
    } else if (t === 'brick') {
      for (let r = 0; r < 5; r++) for (let k = -2; k <= 2; k++) {
        const x = cx + k * 48 + (r % 2 ? 24 : 0) - 24, y = cy + 60 - r * 30;
        if (Math.abs(x - cx) > 100 - r * 12) continue;
        g.fillStyle = r % 2 ? '#c8643a' : '#b0532d'; g.fillRect(x - 21, y - 12, 42, 24);
        g.strokeStyle = '#5a2b17'; g.lineWidth = 3; g.strokeRect(x - 21, y - 12, 42, 24);
      }
    } else if (t === 'sheep') {
      g.fillStyle = '#f7f4ea';
      [[-30, 0, 40], [10, -14, 44], [45, 4, 36], [0, 22, 40], [-50, 24, 28], [40, 30, 30]].forEach(([x, y, r]) => { g.beginPath(); g.arc(cx + x, cy + y, r, 0, 7); g.fill(); });
      g.fillStyle = '#2b2420'; g.beginPath(); g.ellipse(cx + 88, cy - 8, 24, 30, 0.3, 0, 7); g.fill();
      g.fillRect(cx - 40, cy + 50, 12, 40); g.fillRect(cx + 30, cy + 50, 12, 40);
      g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + 94, cy - 14, 5, 0, 7); g.fill();
    } else if (t === 'wheat') {
      for (let k = -2; k <= 2; k++) {
        const x = cx + k * 28, a = k * 0.12;
        g.strokeStyle = '#6b4a15'; g.lineWidth = 5; g.beginPath(); g.moveTo(cx, cy + 100); g.lineTo(x + Math.sin(a) * 80, cy - 40); g.stroke();
        g.fillStyle = '#f5d76a';
        for (let j = 0; j < 6; j++) { const y = cy - 40 - j * 16, xx = x + Math.sin(a) * 80 + Math.sin(a) * j * 8; g.beginPath(); g.ellipse(xx - 8, y, 7, 13, -0.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(xx + 8, y, 7, 13, 0.5, 0, 7); g.fill(); }
      }
    } else if (t === 'ore') {
      tri(cx - 40, cy + 90, 90, 170, '#5b626b'); tri(cx + 60, cy + 90, 80, 140, '#6f7782');
      tri(cx - 40, cy - 46, 26, 34, '#eef2f6'); tri(cx + 60, cy - 18, 22, 32, '#eef2f6');
      g.fillStyle = '#2a2420'; g.beginPath(); g.arc(cx - 10, cy + 90, 26, Math.PI, 0); g.fill();
      g.fillStyle = '#dff4ff'; g.shadowColor = '#bfe8ff'; g.shadowBlur = 18;
      [[cx - 48, cy + 40], [cx + 30, cy + 54], [cx + 72, cy + 20]].forEach(([x, y]) => { g.beginPath(); g.moveTo(x, y - 14); g.lineTo(x + 10, y); g.lineTo(x, y + 14); g.lineTo(x - 10, y); g.closePath(); g.fill(); });
      g.shadowBlur = 0;
    } else if (t === 'knight') {
      g.fillStyle = '#0f1a14'; g.beginPath(); g.moveTo(cx, cy - 90); g.quadraticCurveTo(cx + 40, cy - 80, cx + 36, cy - 30); g.lineTo(cx + 80, cy + 100); g.lineTo(cx - 80, cy + 100); g.lineTo(cx - 36, cy - 30); g.quadraticCurveTo(cx - 40, cy - 80, cx, cy - 90); g.fill();
      g.fillStyle = '#05080a'; g.beginPath(); g.ellipse(cx, cy - 46, 18, 24, 0, 0, 7); g.fill();
      g.strokeStyle = '#d6dde6'; g.lineWidth = 7; g.beginPath(); g.moveTo(cx + 58, cy - 70); g.lineTo(cx + 58, cy + 70); g.stroke();
      g.strokeStyle = '#d4a73a'; g.lineWidth = 6; g.beginPath(); g.moveTo(cx + 40, cy + 40); g.lineTo(cx + 76, cy + 40); g.stroke();
      g.fillStyle = '#f2f2f2'; g.beginPath(); g.arc(cx - 70, cy - 80, 4, 0, 7); g.fill();
    } else if (t === 'road') {
      g.fillStyle = '#c8b48d'; g.beginPath(); g.moveTo(cx - 20, cy - 100); g.lineTo(cx + 20, cy - 100); g.lineTo(cx + 100, cy + 120); g.lineTo(cx - 100, cy + 120); g.closePath(); g.fill();
      g.strokeStyle = '#8a7350'; g.lineWidth = 3;
      for (let j = 0; j < 7; j++) { const y = cy - 90 + j * 30, w = 20 + (y - cy + 100) * 0.36; g.beginPath(); g.moveTo(cx - w, y); g.lineTo(cx + w, y); g.stroke(); }
      tri(cx - 90, cy - 20, 40, 120, '#4a3a2c'); tri(cx + 96, cy - 10, 44, 110, '#3d2f24');
    } else if (t === 'plenty') {
      g.fillStyle = '#4f7a2a'; g.beginPath(); g.ellipse(cx, cy, 104, 70, -0.3, 0, 7); g.fill();
      g.strokeStyle = '#2c4a16'; g.lineWidth = 4; g.beginPath(); g.moveTo(cx - 100, cy + 30); g.lineTo(cx + 100, cy - 30); g.stroke();
      g.fillStyle = '#f0deae'; rr(g, cx - 62, cy - 36, 124, 72, 18); g.fill();
      g.strokeStyle = '#b49152'; g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 62, cy); g.lineTo(cx + 62, cy); g.moveTo(cx, cy - 36); g.lineTo(cx, cy + 36); g.stroke();
    } else if (t === 'monopoly') {
      g.strokeStyle = '#e8e8ee'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 40, cy + 110); g.lineTo(cx - 10, cy - 70); g.stroke();
      g.fillStyle = '#f6f6ff'; g.shadowColor = '#cfd6ff'; g.shadowBlur = 28; g.beginPath(); g.arc(cx - 8, cy - 84, 18, 0, 7); g.fill(); g.shadowBlur = 0;
      g.strokeStyle = 'rgba(230,235,255,.7)'; g.lineWidth = 5;
      [40, 70, 100].forEach(r => { g.beginPath(); g.arc(cx - 8, cy - 84, r, -0.6, 0.6); g.stroke(); });
    } else if (t === 'vp' || t === 'back') {
      g.fillStyle = '#fff6d8'; g.shadowColor = '#ffe8a0'; g.shadowBlur = 40;
      g.beginPath();
      for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, r = k % 2 ? 34 : 96; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.closePath(); g.fill(); g.shadowBlur = 0;
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 24, 0, 7); g.fill();
    }
  }

  root.Cards = { CARD_DEFS, draw };
})(window);
