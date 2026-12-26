// Fransa 1940 — canvas ile harita ve birlik çizimi.
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';
  const G = O.Geo;
  const V = {};
  O.View = V;

  const PX = 20; // altıgen yarıçapı (piksel, yakınlaştırma 1)
  const MARGIN = 16;
  const S = PX / G.HEX_SIZE; // km başına piksel
  V.PX = PX;
  V.WIDTH = Math.ceil((G.COLS + 0.5) * G.HEX_W * S + MARGIN * 2);
  V.HEIGHT = Math.ceil(((G.ROWS - 1) * G.ROW_H + 2 * G.HEX_SIZE) * S + MARGIN * 2);

  const C = {
    sea: '#9ec3d8', uk: '#d4cfc2', ukHatch: 'rgba(90,80,60,0.16)',
    clear: { FR: '#ece3c3', BE: '#e8e0bd', NL: '#e4e3c0', LU: '#e9dfbd', DE: '#d9d4c4' },
    forest: { FR: '#b6c994', BE: '#b3c792', NL: '#b3c792', LU: '#b3c792', DE: '#a9b699' },
    hills: { FR: '#dfcc9c', BE: '#dccb9b', NL: '#dccb9b', LU: '#dccb9b', DE: '#cfc4a6' },
    grid: 'rgba(90,75,45,0.18)', coast: '#5f7f94', border: '#7a2a24', river: '#4a7fae', fort: '#3a2e22',
    deCtrl: 'rgba(60,66,74,0.24)', alCtrl: 'rgba(47,88,163,0.22)',
    reach: 'rgba(255,255,255,0.62)', reachEdge: 'rgba(30,90,170,0.55)', target: '#e0322b',
    select: '#ffd23f', deploy: 'rgba(80,160,90,0.24)', label: '#3b3226',
  };

  V.hexXY = function (i) {
    const h = O.MAP.hexes[i];
    return { x: h.x * S + MARGIN, y: h.y * S + MARGIN };
  };
  V.llXY = function (lat, lon) {
    const k = G.toKm(lat, lon);
    return { x: k.x * S + MARGIN, y: k.y * S + MARGIN };
  };
  function corners(x, y, r) {
    const pts = [];
    for (let k = 0; k < 6; k++) {
      const a = (Math.PI / 180) * (60 * k - 30);
      pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    return pts;
  }
  function hexPath(ctx, x, y, r) {
    const p = corners(x, y, r);
    ctx.beginPath();
    ctx.moveTo(p[0][0], p[0][1]);
    for (let k = 1; k < 6; k++) ctx.lineTo(p[k][0], p[k][1]);
    ctx.closePath();
  }
  // d yönündeki komşu ile ortak kenarın köşeleri
  function edge(x, y, d) {
    const p = corners(x, y, PX);
    return [p[(6 - d) % 6], p[(7 - d) % 6]];
  }

  V.pick = function (lx, ly) {
    let best = -1, bd = Infinity;
    for (const h of O.MAP.hexes) {
      const x = h.x * S + MARGIN, y = h.y * S + MARGIN;
      const d = (x - lx) * (x - lx) + (y - ly) * (y - ly);
      if (d < bd) { bd = d; best = h.i; }
    }
    return bd <= PX * PX * 1.1 ? best : -1;
  };

  V.init = function (canvas) {
    V.canvas = canvas;
    V.ctx = canvas.getContext('2d');
    V.bg = document.createElement('canvas');
    V.bgKey = '';
    V.zoom = 1;
    V.anims = new Map();
    V.effects = [];
    V.dirty = true;
    V.resize();
    const loop = function () {
      if (V.dirty || V.anims.size || V.effects.length) {
        V.dirty = false;
        V.draw();
      }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };
  V.resize = function () {
    V.dpr = Math.min(3, window.devicePixelRatio || 1);
    const w = Math.round(V.WIDTH * V.zoom), h = Math.round(V.HEIGHT * V.zoom);
    V.canvas.style.width = w + 'px';
    V.canvas.style.height = h + 'px';
    V.canvas.width = Math.round(w * V.dpr);
    V.canvas.height = Math.round(h * V.dpr);
    V.bgKey = '';
    V.dirty = true;
  };
  V.setZoom = function (z) {
    V.zoom = Math.max(0.45, Math.min(2.5, z));
    V.resize();
  };
  V.clientToLogical = function (cx, cy) {
    const r = V.canvas.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * V.WIDTH, y: ((cy - r.top) / r.height) * V.HEIGHT };
  };
  V.logicalToClient = function (x, y) {
    const r = V.canvas.getBoundingClientRect();
    return { x: r.left + (x / V.WIDTH) * r.width, y: r.top + (y / V.HEIGHT) * r.height };
  };

  // ------------------------------------------------------------ statik katman
  function terrainColor(h) {
    const k = h.country || 'FR';
    if (h.terrain === 'forest') return C.forest[k];
    if (h.terrain === 'hills') return C.hills[k];
    return C.clear[k];
  }
  function smoothLine(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const mx = (pts[i].x + pts[i + 1].x) / 2, my = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, mx, my);
    }
    ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
  }
  function haloText(ctx, text, x, y, font, color, halo, align) {
    ctx.font = font;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = halo || 'rgba(255,250,235,0.9)';
    ctx.lineWidth = 3;
    ctx.strokeText(text, x, y);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  }

  function drawStatic(ctx, state) {
    const map = O.MAP;
    ctx.fillStyle = C.sea;
    ctx.fillRect(0, 0, V.WIDTH, V.HEIGHT);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    for (let y = 8; y < V.HEIGHT; y += 9) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(V.WIDTH, y); ctx.stroke();
    }
    for (const h of map.hexes) {
      if (h.terrain === 'sea') continue;
      const p = V.hexXY(h.i);
      hexPath(ctx, p.x, p.y, PX + 0.6);
      ctx.fillStyle = h.terrain === 'uk' ? C.uk : terrainColor(h);
      ctx.fill();
    }
    // arazi dokuları
    for (const h of map.hexes) {
      const p = V.hexXY(h.i);
      if (h.terrain === 'forest') {
        ctx.fillStyle = 'rgba(60,95,45,0.5)';
        for (const o of [[-7, -5], [5, -7], [-2, 3], [8, 4], [-9, 7]]) {
          ctx.beginPath();
          ctx.moveTo(p.x + o[0], p.y + o[1] - 4);
          ctx.lineTo(p.x + o[0] + 3, p.y + o[1] + 2);
          ctx.lineTo(p.x + o[0] - 3, p.y + o[1] + 2);
          ctx.closePath();
          ctx.fill();
        }
      } else if (h.terrain === 'hills') {
        ctx.strokeStyle = 'rgba(125,95,45,0.5)';
        ctx.lineWidth = 1.2;
        for (const o of [[-6, -3], [5, 4], [-3, 8]]) {
          ctx.beginPath();
          ctx.arc(p.x + o[0], p.y + o[1] + 3, 4.5, Math.PI * 1.15, Math.PI * 1.85);
          ctx.stroke();
        }
      } else if (h.terrain === 'uk') {
        ctx.strokeStyle = C.ukHatch;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(p.x - 10, p.y + 6); ctx.lineTo(p.x + 6, p.y - 10);
        ctx.moveTo(p.x - 4, p.y + 12); ctx.lineTo(p.x + 12, p.y - 4);
        ctx.stroke();
      }
    }
    // kontrol katmanı: el değiştiren altıgenler taralı
    for (const h of map.hexes) {
      if (!O.Rules.passable(h)) continue;
      const own = state ? state.owner[h.i] : null;
      if (!own) continue;
      const orig = h.country === 'DE' ? 'DE' : 'AL';
      if (own === orig) continue;
      const p = V.hexXY(h.i);
      hexPath(ctx, p.x, p.y, PX);
      ctx.fillStyle = own === 'DE' ? C.deCtrl : C.alCtrl;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.strokeStyle = own === 'DE' ? 'rgba(40,44,50,0.22)' : 'rgba(30,60,130,0.25)';
      ctx.lineWidth = 1;
      for (let k = -PX * 2; k < PX * 2; k += 5) {
        ctx.beginPath(); ctx.moveTo(p.x + k, p.y - PX); ctx.lineTo(p.x + k + PX * 2, p.y + PX); ctx.stroke();
      }
      ctx.restore();
    }
    // tahkimat altıgenleri
    for (const h of map.hexes) {
      if (!h.fort) continue;
      const p = V.hexXY(h.i);
      hexPath(ctx, p.x, p.y, PX - 2.5);
      ctx.strokeStyle = h.fort === 2 ? 'rgba(58,46,34,0.6)' : 'rgba(58,46,34,0.38)';
      ctx.lineWidth = h.fort === 2 ? 2 : 1.5;
      ctx.setLineDash([3, 2]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // ızgara
    ctx.strokeStyle = C.grid;
    ctx.lineWidth = 0.8;
    for (const h of map.hexes) {
      if (!O.Rules.passable(h)) continue;
      const p = V.hexXY(h.i);
      hexPath(ctx, p.x, p.y, PX);
      ctx.stroke();
    }
    // nehirler
    for (const rv of G.GEO.RIVERS) {
      const pts = rv.pts.map(function (q) { return V.llXY(q[0], q[1]); });
      smoothLine(ctx, pts);
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 4.5;
      ctx.stroke();
      smoothLine(ctx, pts);
      ctx.strokeStyle = C.river;
      ctx.lineWidth = rv.name === 'Albert Kanalı' || rv.name === 'Aa Kanalı' ? 1.8 : 2.4;
      ctx.setLineDash(rv.name.indexOf('Kanal') >= 0 ? [6, 3] : []);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // kıyı çizgisi ve ülke sınırları
    for (const h of map.hexes) {
      if (h.terrain === 'sea') continue;
      const p = V.hexXY(h.i);
      for (let d = 0; d < 6; d++) {
        const ni = h.dirNbrs[d];
        const n = ni >= 0 ? map.hexes[ni] : null;
        let style = null, width = 0, dash = null;
        if (n && n.terrain === 'sea') { style = C.coast; width = 1.6; }
        else if (h.country && n && n.country && n.country !== h.country && (h.country === 'DE' || n.country === 'DE' || h.i < n.i)) {
          style = C.border; width = h.country === 'DE' || n.country === 'DE' ? 2.6 : 2; dash = [6, 3];
        }
        if (!style) continue;
        const e = edge(p.x, p.y, d);
        ctx.strokeStyle = style;
        ctx.lineWidth = width;
        ctx.setLineDash(dash || []);
        ctx.beginPath(); ctx.moveTo(e[0][0], e[0][1]); ctx.lineTo(e[1][0], e[1][1]); ctx.stroke();
      }
    }
    ctx.setLineDash([]);
    // tahkimat hatları (dişler doğuya, Almanya'ya bakar)
    for (const f of G.GEO.FORT_LINES) {
      const pts = f.pts.map(function (q) { return V.llXY(q[0], q[1]); });
      ctx.strokeStyle = C.fort;
      ctx.lineWidth = f.level === 2 ? 3.4 : 2.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.stroke();
      ctx.lineWidth = f.level === 2 ? 2.2 : 1.6;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        let nx = (b.y - a.y) / len, ny = -(b.x - a.x) / len;
        if (nx - 0.4 * ny < 0) { nx = -nx; ny = -ny; }
        for (let t = 4; t < len; t += f.level === 2 ? 7 : 10) {
          const x = a.x + ((b.x - a.x) * t) / len, y = a.y + ((b.y - a.y) * t) / len;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + nx * 5, y + ny * 5); ctx.stroke();
        }
      }
    }
    // dekoratif etiketler
    for (const l of G.GEO.LABELS) {
      const p = V.llXY(l.lat, l.lon);
      const st = {
        country: ['700 17px Georgia, serif', 'rgba(70,60,45,0.42)'],
        'country-small': ['700 11px Georgia, serif', 'rgba(70,60,45,0.5)'],
        sea: ['italic 600 16px Georgia, serif', 'rgba(40,75,105,0.6)'],
        'sea-small': ['italic 600 10px Georgia, serif', 'rgba(40,75,105,0.75)'],
        uk: ['700 13px Georgia, serif', 'rgba(90,80,60,0.55)'],
        terrain: ['italic 600 11px Georgia, serif', 'rgba(55,80,40,0.7)'],
        river: ['italic 600 10px Georgia, serif', 'rgba(40,90,140,0.9)'],
        fortlabel: ['800 9.5px system-ui, sans-serif', 'rgba(58,46,34,0.85)'],
      }[l.kind];
      ctx.save();
      ctx.translate(p.x, p.y);
      if (l.rot) ctx.rotate((l.rot * Math.PI) / 180);
      ctx.font = st[0];
      ctx.fillStyle = st[1];
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const text = l.kind === 'country' ? l.text.split('').join(' ') : l.text;
      if (l.kind === 'river' || l.kind === 'fortlabel') {
        ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(255,250,235,0.8)'; ctx.lineWidth = 3; ctx.strokeText(text, 0, 0);
      }
      ctx.fillText(text, 0, 0);
      ctx.restore();
    }
    // şehirler
    for (const c of map.cities) {
      const p = V.hexXY(c.hex);
      const own = state ? state.owner[c.hex] : (c.country === 'DE' ? 'DE' : 'AL');
      const r = c.major ? 7 : c.vp >= 3 ? 4.6 : c.vp >= 2 ? 4 : c.vp >= 1 ? 3.3 : 2.3;
      const col = own === 'DE' ? '#3b4046' : '#2f4b73';
      if (c.major) {
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r * 1.25;
          const x = p.x + rr * Math.cos(a), y = p.y - 9 + rr * Math.sin(a);
          if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = own === 'DE' ? '#3b4046' : '#c0392b';
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y - 8, r, 0, Math.PI * 2);
        ctx.fillStyle = col;
      }
      ctx.fill();
      ctx.lineWidth = 1.3;
      ctx.strokeStyle = '#fffaf0';
      ctx.stroke();
      const label = c.name + (c.vp ? ' ' + c.vp : '');
      const font = c.major ? '800 13px system-ui, sans-serif' : c.vp >= 3 ? '700 10.5px system-ui, sans-serif' : c.vp >= 1 ? '600 9.5px system-ui, sans-serif' : '500 8.5px system-ui, sans-serif';
      haloText(ctx, label, p.x, p.y - 8 - r - (c.major ? 9 : 6), font, c.vp ? C.label : 'rgba(59,50,38,0.75)');
    }
  }

  // ------------------------------------------------------------ birlikler
  function drawSymbol(ctx, sym, x, y, w, h, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x - w / 2, y - h / 2, w, h);
    const l = x - w / 2, r = x + w / 2, t = y - h / 2, b = y + h / 2;
    ctx.beginPath();
    if (sym === 'inf' || sym === 'mech' || sym === 'mtn' || sym === 'gar' || sym === 'para') {
      ctx.moveTo(l, t); ctx.lineTo(r, b); ctx.moveTo(r, t); ctx.lineTo(l, b);
    }
    if (sym === 'cav') { ctx.moveTo(l, b); ctx.lineTo(r, t); }
    ctx.stroke();
    if (sym === 'arm' || sym === 'mech') {
      ctx.beginPath();
      ctx.ellipse(x, y, w * 0.33, h * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (sym === 'mtn') {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(x - 3, b); ctx.lineTo(x, b - 3.5); ctx.lineTo(x + 3, b); ctx.closePath(); ctx.fill();
    }
    if (sym === 'para') {
      ctx.beginPath();
      ctx.arc(x, t, w * 0.28, Math.PI, 0);
      ctx.stroke();
    }
    if (sym === 'gar') {
      ctx.strokeRect(l - 2, t - 2, w + 4, h + 4);
    }
  }

  V.drawCounter = function (ctx, state, u, x, y, opts) {
    const T = O.UNIT_TYPES[u.type];
    const nat = O.NATION[u.nat];
    const w = 30, h = 25;
    ctx.save();
    if (opts.dim) ctx.globalAlpha = 0.6;
    // gölge
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - w / 2 + 1.5, y - h / 2 + 1.5, w, h);
    ctx.fillStyle = nat.fill;
    ctx.fillRect(x - w / 2, y - h / 2, w, h);
    ctx.lineWidth = 1;
    ctx.strokeStyle = nat.edge;
    ctx.strokeRect(x - w / 2 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
    drawSymbol(ctx, T.sym, x - 3, y - 5, 15, 9, nat.fg);
    // kademe noktaları
    for (let k = 0; k < T.steps; k++) {
      ctx.beginPath();
      ctx.arc(x + w / 2 - 4, y - h / 2 + 4.5 + k * 5, 1.7, 0, Math.PI * 2);
      ctx.fillStyle = k < u.steps ? nat.fg : 'rgba(0,0,0,0.35)';
      ctx.fill();
    }
    // Karton pul gibi tam güç değerleri; hasar sağdaki kademe noktalarından okunur
    ctx.fillStyle = nat.fg;
    ctx.font = '700 8px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(T.atk + '-' + T.def + '-' + (T.static ? '0' : T.mp), x - 2, y + 7.5);
    // mevzi
    if (u.entrench) {
      ctx.fillStyle = '#7a5a2e';
      for (let k = 0; k < u.entrench; k++) ctx.fillRect(x - w / 2 + 1 + k * 7, y + h / 2 + 1, 6, 2.5);
    }
    if (u.disrupted) {
      ctx.strokeStyle = '#ff9b21';
      ctx.lineWidth = 2;
      ctx.setLineDash([3, 2]);
      ctx.strokeRect(x - w / 2 - 1.5, y - h / 2 - 1.5, w + 3, h + 3);
      ctx.setLineDash([]);
    }
    if (!u.inSupply) {
      ctx.fillStyle = '#ffd400';
      ctx.beginPath(); ctx.arc(x - w / 2 + 1, y - h / 2 + 1, 4.5, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#000'; ctx.lineWidth = 0.8; ctx.stroke();
      ctx.fillStyle = '#000'; ctx.font = '800 7px system-ui'; ctx.fillText('!', x - w / 2 + 1, y - h / 2 + 1.5);
    }
    ctx.restore();
    if (opts.selected) {
      ctx.strokeStyle = C.select;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(x - w / 2 - 2.5, y - h / 2 - 2.5, w + 5, h + 5);
    }
    if (opts.target) {
      ctx.strokeStyle = C.target;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.stroke();
    }
  };

  function arrow(ctx, from, to, color, width) {
    const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1;
    const ux = dx / len, uy = dy / len;
    const a = { x: from.x + ux * 15, y: from.y + uy * 15 }, b = { x: to.x - ux * 9, y: to.y - uy * 9 };
    ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x - ux * 6, b.y - uy * 6); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(b.x, b.y);
    ctx.lineTo(b.x - ux * 10 - uy * 6, b.y - uy * 10 + ux * 6);
    ctx.lineTo(b.x - ux * 10 + uy * 6, b.y - uy * 10 - ux * 6);
    ctx.closePath(); ctx.fill();
  }

  // ------------------------------------------------------------ çizim döngüsü
  V.draw = function () {
    const ctx = V.ctx, state = V.state, ui = V.ui || {};
    const k = V.zoom * V.dpr;
    const key = (state ? state.ownerVer : 'x') + '|' + V.zoom + '|' + V.dpr + '|' + (state ? state.seed : '');
    if (V.bgKey !== key) {
      V.bg.width = V.canvas.width;
      V.bg.height = V.canvas.height;
      const b = V.bg.getContext('2d');
      b.setTransform(k, 0, 0, k, 0, 0);
      drawStatic(b, state);
      V.bgKey = key;
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(V.bg, 0, 0);
    ctx.setTransform(k, 0, 0, k, 0, 0);
    if (!state) return;
    const R = O.Rules;

    // konuşlanma bölgesi
    if (state.phase === 'deploy' && ui.sel) {
      for (const h of O.MAP.hexes) {
        if (!R.canDeployTo(state, ui.sel, h.i)) continue;
        const p = V.hexXY(h.i);
        hexPath(ctx, p.x, p.y, PX - 1);
        ctx.fillStyle = C.deploy;
        ctx.fill();
      }
    }
    // ikmal haritası: yeşil = Alman ikmal ağı, kırmızı çizgi = düşman kontrol bölgesi (yolu keser)
    if (ui.supply) {
      for (const h of O.MAP.hexes) {
        if (!R.passable(h) || !ui.supply.near[h.i]) continue;
        const sup = ui.supply.sup[h.i], z = ui.supply.zoc[h.i];
        if (!sup && !z) continue;
        const p = V.hexXY(h.i);
        hexPath(ctx, p.x, p.y, PX - 1);
        if (sup) { ctx.fillStyle = 'rgba(40,170,70,0.28)'; ctx.fill(); }
        else {
          ctx.save();
          ctx.clip();
          ctx.strokeStyle = 'rgba(200,30,30,0.55)';
          ctx.lineWidth = 2;
          for (let d = -PX * 2; d < PX * 2; d += 6) {
            ctx.beginPath(); ctx.moveTo(p.x + d - PX, p.y - PX); ctx.lineTo(p.x + d + PX, p.y + PX); ctx.stroke();
          }
          ctx.restore();
        }
      }
    }
    // erişilebilir altıgenler
    if (ui.reach && ui.sel) {
      for (const i of ui.reach.dests) {
        const p = V.hexXY(i);
        hexPath(ctx, p.x, p.y, PX - 2);
        ctx.fillStyle = C.reach;
        ctx.fill();
        ctx.strokeStyle = C.reachEdge;
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      // yol önizlemesi
      if (ui.hover >= 0 && ui.reach.dests.has(ui.hover)) {
        const path = R.path(ui.reach, ui.hover);
        ctx.strokeStyle = 'rgba(30,30,30,0.75)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        path.forEach(function (i, n) { const p = V.hexXY(i); if (n) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); });
        ctx.stroke();
        ctx.setLineDash([]);
        const p = V.hexXY(ui.hover);
        ctx.fillStyle = 'rgba(30,30,30,0.8)';
        ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // seçili / üzerinde
    if (ui.hover >= 0) {
      const p = V.hexXY(ui.hover);
      hexPath(ctx, p.x, p.y, PX - 1);
      ctx.strokeStyle = 'rgba(20,20,20,0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
    if (ui.lastCombatHex >= 0) {
      const p = V.hexXY(ui.lastCombatHex);
      hexPath(ctx, p.x, p.y, PX - 2);
      ctx.strokeStyle = 'rgba(224,50,43,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Muharebe sonrası ilerleme: boşalan altıgen ve adaylardan oklar
    const adv = ui.advance;
    if (adv) {
      const p = V.hexXY(adv.hex);
      hexPath(ctx, p.x, p.y, PX - 1.5);
      ctx.fillStyle = 'rgba(60,170,80,0.35)';
      ctx.fill();
      ctx.strokeStyle = '#2f9e44';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      for (const id of adv.ids) {
        const u = R.unitById(state, id);
        if (!u) continue;
        const hot = id === adv.hoverId;
        arrow(ctx, V.hexXY(u.hex), p, hot ? '#ffd23f' : 'rgba(47,158,68,0.95)', hot ? 4 : 2.5);
      }
    }
    const targets = ui.targets || new Set();
    const now = performance.now();
    const order = state.units.slice().sort(function (a, b) { return (V.anims.has(a.id) ? 1 : 0) - (V.anims.has(b.id) ? 1 : 0); });
    for (const u of order) {
      let p = V.hexXY(u.hex);
      const an = V.anims.get(u.id);
      if (an) {
        const t = Math.min(1, (now - an.start) / an.dur);
        const segs = an.pts.length - 1;
        const f = t * segs;
        const s = Math.min(segs - 1, Math.floor(f));
        const local = f - s;
        const a = an.pts[s], b = an.pts[s + 1];
        p = { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local };
        if (t >= 1) { V.anims.delete(u.id); an.done(); }
      }
      const isSel = ui.sel === u;
      const dim = state.phase === u.side && ui.me && u.side === ui.me() && ui.isDone && ui.isDone(u);
      V.drawCounter(ctx, state, u, p.x, p.y, { selected: isSel, target: targets.has(u.id), dim: dim });
    }
    for (const [id, an] of V.anims) if (!R.unitById(state, id)) { V.anims.delete(id); an.done(); }
    if (adv) {
      for (const id of adv.ids) {
        const u = R.unitById(state, id);
        if (!u) continue;
        const q = V.hexXY(u.hex), hot = id === adv.hoverId;
        ctx.strokeStyle = hot ? '#ffd23f' : '#2f9e44';
        ctx.lineWidth = hot ? 3.5 : 2.5;
        ctx.beginPath(); ctx.arc(q.x, q.y, 19, 0, Math.PI * 2); ctx.stroke();
      }
    }

    // efektler
    V.effects = V.effects.filter(function (e) { return now - e.start < e.dur; });
    for (const e of V.effects) {
      const t = (now - e.start) / e.dur;
      if (t < 0) continue; // gecikmeli efekt henüz başlamadı
      if (e.kind === 'city') { drawCityEffect(ctx, e, t); continue; }
      if (e.kind === 'boom') {
        ctx.strokeStyle = 'rgba(255,120,30,' + (1 - t) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(e.x, e.y, 8 + t * 22, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.globalAlpha = Math.max(0, 1 - t * t);
        haloText(ctx, e.text, e.x, e.y - 18 - t * 18, '800 12px system-ui, sans-serif', e.color || '#111', 'rgba(255,255,255,0.95)');
        ctx.globalAlpha = 1;
      }
    }
  };

  // Şehir el değiştirdi: renkli halkalar yayılır, bayrak dikilir, şehir adı yükselerek söner
  function drawCityEffect(ctx, e, t) {
    const col = e.color, x = e.x, y = e.y;
    const fade = t < 0.75 ? 1 : 1 - (t - 0.75) / 0.25;
    if (!e.calm) {
      for (let k = 0; k < 3; k++) {
        const tt = t * 1.6 - k * 0.22;
        if (tt <= 0 || tt >= 1) continue;
        ctx.globalAlpha = (1 - tt) * 0.9;
        ctx.strokeStyle = 'rgba(255,255,255,0.85)';
        ctx.lineWidth = 6 - tt * 3;
        ctx.beginPath(); ctx.arc(x, y, 6 + tt * 40, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = col;
        ctx.lineWidth = 3.5 - tt * 1.5;
        ctx.stroke();
      }
    }
    // bayrak: direk yükselir, kumaş dalgalanır
    const rise = Math.min(1, t / 0.25);
    const poleH = 30 * rise;
    ctx.globalAlpha = fade;
    ctx.strokeStyle = '#2a2a2a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - poleH); ctx.stroke();
    if (rise >= 1) {
      const w = 20, h = 13, top = y - poleH;
      ctx.fillStyle = col;
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, top);
      const ph = e.calm ? 0 : t * 18;
      for (let s = 0; s <= 6; s++) { const px = x + (w * s) / 6; ctx.lineTo(px, top + Math.sin(ph + s * 0.9) * 1.6); }
      for (let s = 6; s >= 0; s--) { const px = x + (w * s) / 6; ctx.lineTo(px, top + h + Math.sin(ph + s * 0.9) * 1.6); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    // yazı
    const ty = y - 40 - Math.min(1, t * 2) * 8;
    haloText(ctx, e.text, x, ty, '800 13px system-ui, sans-serif', col, 'rgba(255,255,255,0.96)');
    ctx.globalAlpha = 1;
  }
  V.cityEffect = function (hex, side, text) {
    const p = V.hexXY(hex);
    const calm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const color = side === 'DE' ? '#3b4046' : '#1f4fa3';
    // Birliğin şehre varış animasyonu bitsin diye kısa gecikme
    V.effects.push({ x: p.x, y: p.y, text: text, color: color, kind: 'city', calm: calm, start: performance.now() + 250, dur: 2400 });
    V.dirty = true;
  };

  V.animate = function (unitId, path, msPerHex) {
    if (!path || path.length < 2 || !msPerHex) { V.dirty = true; return Promise.resolve(); }
    return new Promise(function (resolve) {
      const prev = V.anims.get(unitId);
      if (prev) prev.done();
      V.anims.set(unitId, {
        pts: path.map(V.hexXY), start: performance.now(), dur: msPerHex * (path.length - 1), done: resolve,
      });
    });
  };
  V.effect = function (hex, text, color, kind) {
    const p = V.hexXY(hex);
    V.effects.push({ x: p.x, y: p.y, text: text, color: color, kind: kind || 'text', start: performance.now(), dur: kind === 'boom' ? 600 : 1600 });
  };
})(Oyun);
