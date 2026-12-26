// Fransa 1940 — oyun kuralları. Arayüzden bağımsızdır (Node'da da çalışır).
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';
  const R = {};
  O.Rules = R;

  R.MAX_TURNS = O.MAX_TURNS;
  R.MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  R.ARDENNES_TURNS = 2;   // Alman motorlu birlikleri ilk iki tur ormanı yol planıyla geçer
  R.DYLE_TURNS = 2;       // Müttefik Dyle planı yürüyüşü (çift hareket)
  R.EVAC_FIRST = 6;       // Dinamo Harekâtı: 26 Mayıs – 4 Haziran
  R.EVAC_LAST = 9;
  R.OPEN_CITY_TURN = 8;
  R.PERVITIN_TURNS = 3;    // 10–18 Mayıs: Alman birlikleri Pervitin'le gece gündüz ilerler
  R.HEDGEHOG_TURN = 8;     // 31 Mayıs'tan itibaren Weygand'ın 'kirpi' savunması
  R.EXT_MAX_TURNS = 30;    // uzatmada en geç 7–9 Ağustos 1940
  R.EXT_TURN_PENALTY = 40; // 15. turdan sonraki her tur için skor cezası
  // Oyuncunun tarafı (eski kayıtlarda yok: Almanya)
  // mode: 'DE' | 'AL' | 'both' (aynı ekranda iki oyuncu). human: şu an insanın yönettiği taraf
  R.mode = function (state) { return state && (state.human === 'AL' || state.human === 'both') ? state.human : 'DE'; };
  R.human = function (state) {
    const m = R.mode(state);
    if (m !== 'both') return m;
    return state.phase === 'AL' ? 'AL' : 'DE';
  };
  R.isHuman = function (state, side) { const m = R.mode(state); return m === 'both' || m === side; };
  R.foe = function (side) { return side === 'DE' ? 'AL' : 'DE'; };
  R.DYLE_AUTO_TURNS = 1; // Müttefik oyuncuda Dyle planı 1. tur otomatik yürür
  // Zorluk oyuncunun tarafına göre: Müttefik oyuncu için 'kolay' Müttefiklere elverişli ayarlardır
  R.DIFF_FOR_AL = { kolay: 'zor', normal: 'normal', zor: 'kolay' };
  R.diff = function (state) {
    const k = R.mode(state) === 'AL' ? R.DIFF_FOR_AL[state.difficulty] : state.difficulty;
    return R.DIFFICULTY[k] || R.DIFFICULTY.normal;
  };
  R.DIFFICULTY = {
    kolay: { label: 'Kolay', alAtk: 0.85, alDef: 0.9, alRep: 1, deAir: 1 },
    normal: { label: 'Normal', alAtk: 1, alDef: 1, alRep: 1, deAir: 0 },
    zor: { label: 'Zor', alAtk: 1.15, alDef: 1.05, alRep: 2, deAir: -1 },
  };
  R.TERRAIN_LABEL = { clear: 'Açık arazi', forest: 'Ormanlık arazi', hills: 'Tepelik arazi', sea: 'Deniz', uk: 'İngiltere' };
  R.COUNTRY_LABEL = { FR: 'Fransa', BE: 'Belçika', NL: 'Hollanda', LU: 'Lüksemburg', DE: 'Almanya' };
  R.SIDE_LABEL = { DE: 'Alman', AL: 'Müttefik' };
  R.CHANNEL_PORTS = ['Dunkerque', 'Calais', 'Boulogne', 'Ostende'];

  // --------------------------------------------------------------- yardımcılar
  function Heap() { this.a = []; }
  Heap.prototype.size = function () { return this.a.length; };
  Heap.prototype.push = function (k, v) {
    const a = this.a; a.push([k, v]);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      const t = a[p]; a[p] = a[i]; a[i] = t; i = p;
    }
  };
  Heap.prototype.pop = function () {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        const t = a[m]; a[m] = a[i]; a[i] = t; i = m;
      }
    }
    return top;
  };
  R.Heap = Heap;

  // mulberry32 — durum içinde saklanan tohumlu rastgele sayı üreteci
  R.random = function (state) {
    let t = (state.rng = (state.rng + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  R.d6 = function (state) { return 1 + Math.floor(R.random(state) * 6); };

  R.hex = function (i) { return O.MAP.hexes[i]; };
  R.type = function (u) { return O.UNIT_TYPES[u.type]; };
  R.enemy = function (s) { return s === 'DE' ? 'AL' : 'DE'; };
  R.passable = function (h) { return h.terrain !== 'sea' && h.terrain !== 'uk'; };
  R.isRough = function (h) { return h.terrain === 'forest' || h.terrain === 'hills'; };
  R.hexDist = function (a, b) {
    const A = O.MAP.hexes[a], B = O.MAP.hexes[b];
    return Math.max(Math.abs(A.q - B.q), Math.abs(A.r - B.r), Math.abs(A.s - B.s));
  };
  R.adjacent = function (a, b) { return O.MAP.hexes[a].nbrs.indexOf(b) >= 0; };
  R.cityHex = function (name) { const c = O.MAP.cityByName[name]; return c ? c.hex : -1; };
  R.alive = function (state, u) { return state.units.indexOf(u) >= 0; };

  // Tur tarihi: 1. tur 10–12 Mayıs 1940
  function dateOf(dayIndex) {
    const lens = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
    let d = O.START.day + dayIndex, m = O.START.month;
    while (d > lens[m]) { d -= lens[m]; m++; }
    return { day: d, month: m };
  }
  R.turnInfo = function (t) {
    const a = dateOf((t - 1) * O.DAYS_PER_TURN), b = dateOf((t - 1) * O.DAYS_PER_TURN + O.DAYS_PER_TURN - 1);
    return { from: a, to: b };
  };
  R.dateLabel = function (t) {
    const i = R.turnInfo(t);
    if (i.from.month === i.to.month) return i.from.day + '–' + i.to.day + ' ' + R.MONTHS[i.to.month] + ' 1940';
    return i.from.day + ' ' + R.MONTHS[i.from.month] + ' – ' + i.to.day + ' ' + R.MONTHS[i.to.month] + ' 1940';
  };
  R.dayLabel = function (t) {
    const i = R.turnInfo(t);
    return i.from.day + ' ' + R.MONTHS[i.from.month];
  };
  R.placeName = function (i) {
    const h = O.MAP.hexes[i];
    if (h.city) return h.city.name;
    if (h.near) return h.near + ' yakını';
    return R.TERRAIN_LABEL[h.terrain];
  };

  R.log = function (state, text, kind) {
    state.log.push({ turn: state.turn, phase: state.phase, text: text, kind: kind || 'info' });
    if (state.log.length > 800) state.log.splice(0, state.log.length - 800);
  };
  // Oyuncuya ayrıca gösterilecek önemli olaylar
  R.news = function (state, title, text, kind) {
    state.news.push({ turn: state.turn, title: title, text: text, kind: kind || 'event' });
    R.log(state, title + (text ? ': ' + text : ''), 'event');
  };

  R.occupancy = function (state) {
    const occ = new Array(O.MAP.hexes.length).fill(null);
    for (const u of state.units) occ[u.hex] = u;
    return occ;
  };
  R.unitAt = function (state, hex) {
    for (const u of state.units) if (u.hex === hex) return u;
    return null;
  };
  R.unitById = function (state, id) {
    for (const u of state.units) if (u.id === id) return u;
    return null;
  };
  R.zoc = function (state, side) {
    const z = new Uint8Array(O.MAP.hexes.length);
    for (const u of state.units) {
      if (u.side !== side) continue;
      for (const nb of O.MAP.hexes[u.hex].nbrs) if (R.passable(O.MAP.hexes[nb])) z[nb] = 1;
    }
    return z;
  };
  R.hasAdjacentEnemy = function (state, u) {
    for (const nb of O.MAP.hexes[u.hex].nbrs) {
      const o = R.unitAt(state, nb);
      if (o && o.side !== u.side) return true;
    }
    return false;
  };

  // ------------------------------------------------------------------ kontrol
  R.setOwner = function (state, i, side) {
    const h = O.MAP.hexes[i];
    if (!R.passable(h) || state.owner[i] === side) return;
    state.owner[i] = side;
    state.ownerVer++;
    if (h.city && h.city.vp && !state.quiet) {
      if (side === 'DE') R.log(state, h.city.name + ' Alman kuvvetlerince alındı.', 'good');
      else R.log(state, h.city.name + ' Müttefik kuvvetlerince geri alındı.', 'bad');
      // Arayüz şehir el değiştirme animasyonu için dinler (Node testlerinde tanımsız)
      if (R.onCityChange) R.onCityChange(state, i, side);
    }
    if (h.city && h.city.major && side === 'DE' && state.parisContinued && !state.quiet) {
      R.news(state, 'Paris yeniden alındı', R.dateLabel(state.turn) + ': Alman birlikleri Paris\'i yeniden ele geçirdi.', 'good');
    } else if (h.city && h.city.major && side === 'AL' && state.parisContinued && !state.quiet) {
      R.news(state, 'Paris kurtarıldı', R.dateLabel(state.turn) + ': Müttefik birlikleri Paris\'i geri aldı. ' + (R.mode(state) === 'AL' ? 'Harekât sonuna kadar şehri tutarsanız sonuç berabere sayılır.' : 'Harekât sonunda Paris\'i elinde tutmazsan zafer sayılmaz.'), 'bad');
    } else if (h.city && h.city.major && side === 'DE' && state.phase !== 'over' && !state.quiet) {
      state.parisTurn = state.turn;
      R.news(state, 'Paris düştü', R.dateLabel(state.turn) + ': Alman birlikleri Paris\'e girdi.', 'good');
      R.finish(state);
    }
  };

  // ------------------------------------------------------------------- hareket
  // Hollanda ve Belçika birlikleri kendi ülkelerinden çıkmaz; açık şehir ilan edilen Paris'e Müttefik birliği girmez
  R.canEnter = function (state, u, h) {
    if (!R.passable(h)) return false;
    if (u.nat === 'NL' && h.country !== 'NL') return false;
    if (u.nat === 'BE' && h.country !== 'BE') return false;
    if (u.side === 'AL' && state.parisOpen && h.city && h.city.major) return false;
    if (u.side === 'AL' && h.country === 'DE') return false; // Fransız savunma doktrini: Almanya'ya girilmez
    return true;
  };
  R.ardennesMarch = function (state, u) {
    return u.side === 'DE' && R.type(u).motor && state.turn <= R.ARDENNES_TURNS;
  };
  R.unitMP = function (state, u) {
    const T = R.type(u);
    if (T.static) return 0;
    let mp = T.mp;
    if (u.plan && u.side === 'AL' && state.turn <= (R.isHuman(state, 'AL') ? R.DYLE_AUTO_TURNS : R.DYLE_TURNS)) mp *= 2; // demiryolu ve karayolu yürüyüşü
    mp += R.pervitinBonus(state, u);
    if (!u.inSupply) mp -= 1;
    return Math.max(1, mp);
  };
  // Pervitin (metamfetamin): ilk turlarda Alman birlikleri uykusuz ilerler; zırhlı/motorlu +2, diğerleri +1 hareket
  R.pervitinBonus = function (state, u) {
    if (u.side !== 'DE' || state.turn > R.PERVITIN_TURNS || state.phase === 'deploy') return 0;
    const T = R.type(u);
    if (T.static || T.drop) return 0;
    return T.motor ? 2 : 1;
  };
  R.moveCost = function (state, u, from, to) {
    const T = R.type(u);
    let c = 1;
    if (R.isRough(to)) {
      c = T.mountain ? 1 : 2;
      if (T.motor) c += 1;
      if (to.terrain === 'forest' && R.ardennesMarch(state, u)) c = 1;
    }
    if (to.river && !from.river) c += 1;
    return c;
  };

  // Birliğin bu hamlede gidebileceği altıgenler (Dijkstra). Düşman kontrol bölgesine giren durur.
  R.reachable = function (state, u) {
    const map = O.MAP, n = map.hexes.length;
    const cost = new Float64Array(n).fill(Infinity);
    const prev = new Int32Array(n).fill(-1);
    const dests = new Set();
    const res = { start: u.hex, cost: cost, prev: prev, dests: dests };
    // Zırhlı yarma: zırhlı birlikler saldırıdan sonra kalan hareketlerini kullanabilir
    if (u.mpLeft <= 0 || (u.attacked && !R.type(u).armor) || u.acted || R.type(u).static) return res;
    const occ = R.occupancy(state);
    const ezoc = R.zoc(state, R.enemy(u.side));
    const fresh = !u.moved;
    const done = new Uint8Array(n);
    const heap = new Heap();
    cost[u.hex] = 0;
    heap.push(0, u.hex);
    while (heap.size()) {
      const top = heap.pop(), d = top[0], cur = top[1];
      if (done[cur]) continue;
      done[cur] = 1;
      if (cur !== u.hex && ezoc[cur]) continue;
      const from = map.hexes[cur];
      for (const nb of from.nbrs) {
        const h = map.hexes[nb];
        if (!R.canEnter(state, u, h)) continue;
        const o = occ[nb];
        if (o && o.side !== u.side) continue;
        let nd = d + R.moveCost(state, u, from, h);
        if (nd > u.mpLeft) {
          // Hiç hareket etmemiş birlik her zaman en az bir altıgen ilerleyebilir.
          if (cur === u.hex && fresh && !o) nd = u.mpLeft; else continue;
        }
        if (nd < cost[nb]) { cost[nb] = nd; prev[nb] = cur; heap.push(nd, nb); }
      }
    }
    for (let i = 0; i < n; i++) if (i !== u.hex && cost[i] < Infinity && !occ[i]) dests.add(i);
    return res;
  };
  R.path = function (reach, dest) {
    const p = [];
    let c = dest;
    while (c !== -1 && c !== reach.start) { p.push(c); c = reach.prev[c]; }
    p.push(reach.start);
    return p.reverse();
  };
  R.moveUnit = function (state, u, dest, reach) {
    reach = reach || R.reachable(state, u);
    if (!reach.dests.has(dest)) return null;
    const path = R.path(reach, dest);
    const ezoc = R.zoc(state, R.enemy(u.side));
    u.mpLeft = Math.max(0, u.mpLeft - reach.cost[dest]);
    if (ezoc[dest]) u.mpLeft = 0;
    u.moved = true;
    u.entrench = 0;
    u.hex = dest;
    for (let k = 1; k < path.length; k++) {
      R.setOwner(state, path[k], u.side);
      if (state.phase === 'over') break;
    }
    if (state.phase === u.side) R.refreshSupply(state, u.side);
    return { path: path };
  };

  // ------------------------------------------------------------------ muharebe
  R.terrainDefMult = function (h, state) {
    let m = 1;
    const mods = [];
    if (h.terrain === 'forest') { m *= 1.4; mods.push('Orman ×1,4'); }
    if (h.terrain === 'hills') { m *= 1.3; mods.push('Tepelik ×1,3'); }
    if (h.city && h.city.vp) {
      const cm = h.city.major ? 1.5 : 1.25;
      m *= cm; mods.push((h.city.major ? 'Büyük şehir' : 'Şehir') + ' ×' + String(cm).replace('.', ','));
    }
    if (h.river) {
      if (h.bridge && state && state.turn === 1) mods.push('Albert Kanalı köprüleri ele geçirildi');
      else { m *= 1.25; mods.push(h.river + ' ×1,25'); }
    }
    if (h.fort === 2) { m *= 2; mods.push((h.fortLine || 'Tahkimat') + ' ×2'); }
    else if (h.fort === 1) { m *= 1.5; mods.push((h.fortLine || 'Tahkimat') + ' ×1,5'); }
    return { m: m, mods: mods };
  };
  R.ENTRENCH = [1, 1.15, 1.3];

  R.defenseStrength = function (state, u) {
    const T = R.type(u), h = O.MAP.hexes[u.hex];
    const mods = [];
    let v = (T.def * u.steps) / T.steps;
    mods.push('Temel ' + T.def + ' × ' + u.steps + '/' + T.steps + ' kademe');
    const tm = R.terrainDefMult(h, state);
    v *= tm.m;
    Array.prototype.push.apply(mods, tm.mods);
    if (u.entrench) { v *= R.ENTRENCH[u.entrench]; mods.push('Mevzi ' + u.entrench + ' ×' + String(R.ENTRENCH[u.entrench]).replace('.', ',')); }
    if (!u.inSupply && !T.static) { v *= 0.75; mods.push('İkmalsiz ×0,75'); }
    if (u.disrupted) { v *= 0.7; mods.push('Sarsılmış ×0,7'); }
    // Weygand Hattı'nda Fransız 'kirpi' savunması: köy, kasaba ve ormanlarda her yönden savunma
    if (u.nat === 'FR' && state.turn >= R.HEDGEHOG_TURN && !T.static) {
      const strong = (h.city && h.city.vp) || h.terrain === 'forest' || h.terrain === 'hills' || h.river;
      const k = strong ? 1.4 : 1.2;
      v *= k; mods.push('Kirpi savunması ×' + String(k).replace('.', ','));
    }
    if (u.side === 'AL') {
      const dm = R.diff(state).alDef;
      if (dm !== 1) { v *= dm; mods.push('Zorluk ×' + String(dm).replace('.', ',')); }
    }
    return { value: v, mods: mods };
  };
  R.attackStrength = function (state, u, defHex) {
    const T = R.type(u), h = O.MAP.hexes[defHex];
    const mods = [];
    let v = (T.atk * u.steps) / T.steps;
    if (T.armor && (R.isRough(h) || (h.city && h.city.vp))) { v *= 0.6; mods.push('Zırh orman/tepe/şehirde ×0,6'); }
    if (!u.inSupply) { v *= 0.5; mods.push('İkmalsiz ×0,5'); }
    if (u.disrupted) { v *= 0.7; mods.push('Sarsılmış ×0,7'); }
    if (u.side === 'AL') {
      const dm = R.diff(state).alAtk;
      if (dm !== 1) { v *= dm; mods.push('Zorluk ×' + String(dm).replace('.', ',')); }
    }
    return { value: v, mods: mods };
  };

  R.ODDS_T = [0.5, 1, 1.5, 2, 3, 4, 5];
  R.ODDS_LABEL = ['<1:2', '1:2', '1:1', '1,5:1', '2:1', '3:1', '4:1', '5:1'];
  R.oddsCol = function (ratio) {
    let c = 0;
    for (const t of R.ODDS_T) if (ratio >= t - 1e-9) c++;
    return c;
  };
  // Sonuç tablosu: satır = oran sütunu, sütun = zar (1..6)
  R.CRT = [
    ['A2', 'A2', 'A1', 'A1', 'A1', '-'],
    ['A2', 'A1', 'A1', '-', '-', 'EX'],
    ['A1', 'A1', '-', 'EX', 'EX', 'DR'],
    ['A1', '-', 'EX', 'EX', 'DR', 'D1'],
    ['A1', 'EX', 'EX', 'DR', 'D1', 'D1R'],
    ['EX', 'EX', 'DR', 'D1', 'D1R', 'D1R'],
    ['EX', 'DR', 'D1', 'D1R', 'D1R', 'D2R'],
    ['DR', 'D1', 'D1R', 'D1R', 'D2R', 'D2R'],
  ];
  R.RESULTS = {
    A2: { a: 2, d: 0, r: false, text: 'Saldıran 2 kademe kaybetti' },
    A1: { a: 1, d: 0, r: false, text: 'Saldıran 1 kademe kaybetti' },
    '-': { a: 0, d: 0, r: false, text: 'Sonuçsuz çatışma' },
    EX: { a: 1, d: 1, r: false, text: 'Karşılıklı kayıp' },
    DR: { a: 0, d: 0, r: true, text: 'Savunan geri çekildi' },
    D1: { a: 0, d: 1, r: false, text: 'Savunan 1 kademe kaybetti' },
    D1R: { a: 0, d: 1, r: true, text: 'Savunan 1 kademe kaybetti ve geri çekildi' },
    D2R: { a: 0, d: 2, r: true, text: 'Savunan 2 kademe kaybetti ve geri çekildi' },
  };

  R.canAttack = function (state, u) {
    return u.side === state.phase && !u.attacked && !u.acted && R.type(u).atk > 0;
  };
  R.attackOdds = function (state, attackers, defHex) {
    const def = R.unitAt(state, defHex);
    let A = 0;
    const att = attackers.map(function (u) {
      const s = R.attackStrength(state, u, defHex);
      A += s.value;
      return { unit: u, value: s.value, mods: s.mods };
    });
    const D = def ? R.defenseStrength(state, def) : { value: 1, mods: [] };
    const ratio = D.value > 0 ? A / D.value : 99;
    const col = R.oddsCol(ratio);
    return { A: A, D: D.value, defMods: D.mods, att: att, ratio: ratio, col: col, label: R.ODDS_LABEL[col], defender: def };
  };

  R.stepLoss = function (state, u, n, why) {
    const lost = Math.min(n, u.steps);
    u.steps -= lost;
    state.stats.lost[u.side] += lost;
    if (u.steps <= 0) {
      const k = state.units.indexOf(u);
      if (k >= 0) state.units.splice(k, 1);
      state.stats.destroyed[u.side]++;
      R.log(state, u.name + ' imha edildi' + (why ? ' (' + why + ')' : '') + '.', u.side === 'DE' ? 'bad' : 'good');
      return true;
    }
    return false;
  };

  // Geri çekilme yeri seç: boş, düşman kontrol bölgesi dışında, saldıranlardan uzak
  R.findRetreat = function (state, u, attackerHexes) {
    const occ = R.occupancy(state);
    const ez = R.zoc(state, R.enemy(u.side));
    let best = -1, bestScore = Infinity;
    for (const nb of O.MAP.hexes[u.hex].nbrs) {
      const h = O.MAP.hexes[nb];
      if (!R.canEnter(state, u, h) || occ[nb]) continue;
      let s = 0;
      if (ez[nb]) s += 10;
      if (state.owner[nb] !== u.side) s += 3;
      let dsum = 0;
      for (const ah of attackerHexes) dsum += R.hexDist(nb, ah);
      s -= (2 * dsum) / Math.max(1, attackerHexes.length);
      if (h.fort) s -= 1;
      if (R.isRough(h) || h.city || h.river) s -= 0.5;
      if (s < bestScore) { bestScore = s; best = nb; }
    }
    return best < 0 ? null : { hex: best, throughZoc: !!ez[best] };
  };

  R.resolveAttack = function (state, attackers, defHex, forcedDie) {
    const odds = R.attackOdds(state, attackers, defHex);
    const def = odds.defender;
    if (!def || !attackers.length) return null;
    const die = forcedDie || R.d6(state);
    const code = R.CRT[odds.col][die - 1];
    const res = R.RESULTS[code];
    const out = {
      odds: odds, die: die, code: code, text: res.text, side: attackers[0].side,
      attackerNames: attackers.map(function (u) { return u.name; }), defenderName: def.name,
      defHex: defHex, attLost: 0, defLost: 0, destroyed: false, retreatedTo: -1, vacated: false,
      survivors: [],
    };
    const attackerHexes = attackers.map(function (u) { return u.hex; });
    for (const u of attackers) {
      u.attacked = true;
      u.mpLeft = R.type(u).armor ? Math.max(0, u.mpLeft - 1) : 0; // zırhlılar yarma için hareket hakkı korur
    }
    for (let k = 0; k < res.a; k++) {
      const living = attackers.filter(function (u) { return R.alive(state, u); });
      if (!living.length) break;
      living.sort(function (a, b) { return b.steps - a.steps || R.type(b).atk - R.type(a).atk; });
      R.stepLoss(state, living[0], 1, 'saldırı kaybı');
      out.attLost++;
    }
    if (res.d) {
      out.defLost = Math.min(res.d, def.steps);
      out.destroyed = R.stepLoss(state, def, res.d);
    }
    let extra = '';
    if (!out.destroyed && res.r) {
      const rt = R.type(def).static ? null : R.findRetreat(state, def, attackerHexes);
      if (!rt) {
        extra = R.type(def).static ? ' Kale birliği mevzisini terk edemez: +1 kademe kayıp.' : ' Çekilecek yer yok: +1 kademe kayıp.';
        out.defLost++;
        out.destroyed = R.stepLoss(state, def, 1, R.type(def).static ? 'mevzide' : 'kuşatıldı');
      } else {
        def.hex = rt.hex;
        def.entrench = 0;
        out.retreatedTo = rt.hex;
        R.setOwner(state, rt.hex, def.side);
        if (rt.throughZoc) {
          extra = ' Düşman ateşi altında çekildi: +1 kademe kayıp.';
          out.defLost++;
          out.destroyed = R.stepLoss(state, def, 1, 'çekilirken');
        }
      }
    }
    out.vacated = !R.unitAt(state, defHex);
    if (state.phase === out.side) R.refreshSupply(state, out.side);
    out.survivors = attackers.filter(function (u) { return R.alive(state, u); });
    out.text = R.describeCombat(out);
    const who = out.attackerNames.join(' + ');
    out.summary = who + ' → ' + def.name + ' (' + R.placeName(defHex) + '): oran ' + odds.label + ', zar ' + die + '. ' + out.text + '.' + extra;
    R.log(state, out.summary, out.side === 'DE' ? 'combat-de' : 'combat-al');
    return out;
  };

  // Muharebenin gerçek sonucunu cümleye dök (imha, kayıp, geri çekilme)
  R.describeCombat = function (out) {
    let def = '';
    if (out.destroyed) def = 'savunan imha edildi';
    else if (out.defLost && out.retreatedTo >= 0) def = 'savunan ' + out.defLost + ' kademe kaybetti ve geri çekildi';
    else if (out.defLost) def = 'savunan ' + out.defLost + ' kademe kaybetti';
    else if (out.retreatedTo >= 0) def = 'savunan geri çekildi';
    const att = out.attLost ? 'saldıran ' + out.attLost + ' kademe kaybetti' : '';
    const t = [att, def].filter(Boolean).join(', ') || 'sonuçsuz çatışma';
    return t.charAt(0).toUpperCase() + t.slice(1);
  };

  // Muharebe sonrası boşalan altıgene ilerleme
  R.advance = function (state, u, hex) {
    if (!R.alive(state, u) || R.unitAt(state, hex) || !R.adjacent(u.hex, hex)) return null;
    if (!R.canEnter(state, u, O.MAP.hexes[hex])) return null;
    const path = [u.hex, hex];
    u.hex = hex;
    u.entrench = 0;
    u.moved = true;
    if (!R.type(u).armor) u.mpLeft = 0;
    R.setOwner(state, hex, u.side);
    if (state.phase === u.side) R.refreshSupply(state, u.side);
    return { path: path };
  };

  // ---------------------------------------------------------------- hava gücü
  // Luftwaffe hava üstünlüğüne sahiptir; Müttefik hava kuvvetleri ilk haftalarda daha etkilidir.
  R.airFor = function (state, side) {
    if (side === 'DE') return Math.max(0, 6 + R.diff(state).deAir);
    return state.turn <= 4 ? 2 : 1;
  };
  // Aynı hedefe aynı turda yapılan her yeni saldırı +1 alır: bombardıman yoğunlaşır,
  // hedefin uçaksavarı ve gizlenme imkânı tükenir.
  R.airMods = function (state, side, target) {
    const h = O.MAP.hexes[target.hex];
    const mods = [];
    if (h.terrain === 'clear' && !h.city && !h.fort) mods.push({ v: 1, label: 'açık arazi' });
    if (h.fort) mods.push({ v: -1, label: 'tahkimat' });
    else if (h.terrain === 'forest') mods.push({ v: -1, label: 'orman' });
    const again = target.airHits || 0;
    if (again) mods.push({ v: Math.min(2, again), label: again + '. tekrar' });
    return mods;
  };
  R.airStrike = function (state, side, target) {
    if (state.air[side] <= 0 || !target || target.side === side) return null;
    state.air[side]--;
    const mods = R.airMods(state, side, target);
    const mod = mods.reduce(function (a, m) { return a + m.v; }, 0);
    target.airHits = (target.airHits || 0) + 1;
    const die = R.d6(state);
    const v = die + mod;
    const out = { side: side, die: die, mod: mod, mods: mods, hex: target.hex, targetName: target.name, outcome: 'miss', destroyed: false, reason: '' };
    if (v >= 6) {
      out.outcome = 'loss';
      target.disrupted = true;
      target.entrench = Math.max(0, target.entrench - 1);
      out.destroyed = R.stepLoss(state, target, 1, 'hava saldırısı');
    } else if (v >= 4) {
      out.outcome = 'disrupt';
      target.disrupted = true;
      target.entrench = Math.max(0, target.entrench - 1);
    } else {
      out.reason = R.airMissReason(state, side, target, die);
    }
    const what = out.outcome === 'miss' ? R.AIR_MISS_TEXT[out.reason]
      : { disrupt: 'hedefi sarstı', loss: 'hedefe ağır kayıp verdirdi (1 kademe)' }[out.outcome];
    const modTxt = mods.length ? ' (' + mods.map(function (m) { return (m.v > 0 ? '+' : '') + m.v + ' ' + m.label; }).join(', ') + ')' : '';
    R.log(state, (side === 'DE' ? 'Luftwaffe' : 'Müttefik hava kuvvetleri') + ' → ' + target.name + ' (' + R.placeName(target.hex) + '): zar ' + die + modTxt + ', ' + what + '.', side === 'DE' ? 'air-de' : 'air-al');
    return out;
  };
  // Iskalanan saldırının nedeni: önleme avcıları, uçaksavar ya da gizlenen hedef
  R.AIR_MISS_TEXT = {
    fighters: 'Müttefik avcıları saldırıyı geri çevirdi',
    flak: 'uçaksavar ateşi bombardıman uçaklarını dağıttı',
    cover: 'hedef ormanda ve siperlerde gizlendi, bombalar boşa düştü',
    luftwaffe: 'Luftwaffe avcıları saldırıyı geri çevirdi',
    flakDE: 'Alman uçaksavar ateşi saldırıyı dağıttı',
  };
  R.AIR_MISS_SHORT = { fighters: 'avcılar geri çevirdi', flak: 'uçaksavar', cover: 'hedef gizlendi', luftwaffe: 'avcılar geri çevirdi', flakDE: 'uçaksavar' };
  R.airMissReason = function (state, side, target, die) {
    if (side === 'AL') return die <= 2 ? 'luftwaffe' : 'flakDE';
    const h = O.MAP.hexes[target.hex];
    // Müttefik avcıları (Fransız ve RAF) ilk haftalarda daha sık karşılık verir
    const fighterRoll = state.turn <= 4 ? 2 : state.turn <= 9 ? 1 : 0;
    if (die <= fighterRoll) return 'fighters';
    if (h.fort || h.terrain === 'forest' || h.terrain === 'hills') return die === 3 ? 'flak' : 'cover';
    return die === 3 && !(h.city && h.city.vp) ? 'fighters' : 'flak';
  };

  // ------------------------------------------------------------------ takviye
  R.repFor = function (state, side) {
    if (side === 'AL') return state.turn <= 8 ? R.diff(state).alRep : 1;
    return 2;
  };
  R.canReplace = function (state, u) {
    const T = R.type(u);
    return u.side === state.phase && state.rep[u.side] > 0 && u.steps < T.steps && u.inSupply && !u.moved && !u.attacked && !u.acted;
  };
  R.replace = function (state, u) {
    if (!R.canReplace(state, u)) return false;
    state.rep[u.side]--;
    u.steps++;
    u.acted = true;
    u.mpLeft = 0;
    R.log(state, u.name + ' ikmal ve yedeklerle takviye edildi (+1 kademe).', u.side === 'DE' ? 'info' : 'info-al');
    return true;
  };

  // -------------------------------------------------------------------- ikmal
  // Alman ikmal kaynakları: Almanya. Müttefik ikmal kaynakları: Fransa'nın güney ve batı kenarı,
  // Paris, Müttefik elindeki limanlar ve teslim olmamış ülkelerin başkentleri.
  R.isSource = function (state, side, h, opts) {
    if (state.owner[h.i] !== side) return false;
    if (side === 'DE') return h.country === 'DE';
    if (h.edge && h.country === 'FR') return true;
    if (!h.city) return false;
    if (h.city.major) return true;
    if (h.city.port && !(opts && opts.noPorts)) return true;
    if (h.city.capital && !state.surrendered[h.country]) return true;
    return false;
  };
  // İkmal yolu: kaynaktan birliğe, düşman birliği bulunmayan ve düşman kontrol bölgesinde (düşmana
  // komşu) olmayan altıgenlerden geçer; kendi birliğinizin bulunduğu altıgende düşman kontrol bölgesi
  // yolu kesmez. Kale ve garnizonların kontrol bölgesi ikmali kesmez. Altıgenin kimin kontrolünde
  // olduğu önemli değildir: boş kalan şehirler ve geride bırakılan altıgenler yolu kesmez.
  // opts.owned: yalnızca kendi kontrolündeki altıgenlerden geç (Hollanda teslimi için kara bağlantısı).
  // opts.noPorts: limanları sayma (tahliye kontrolü). potential: geriye uyumluluk için (artık etkisiz).
  R.supplyZoc = function (state, side) {
    const z = new Uint8Array(O.MAP.hexes.length);
    for (const u of state.units) {
      if (u.side !== side || R.type(u).static) continue;
      for (const nb of O.MAP.hexes[u.hex].nbrs) z[nb] = 1;
    }
    return z;
  };
  // Hamle sırasında ikmal durumu canlı güncellenir (hareket ve muharebeden sonra);
  // ikmalsizlik sayacı ve erime yalnızca hamle başında işler.
  R.refreshSupply = function (state, side) {
    const sup = R.computeSupply(state, side);
    for (const u of state.units) if (u.side === side) u.inSupply = R.type(u).static || !!sup[u.hex];
  };
  R.computeSupply = function (state, side, potential, opts) {
    const map = O.MAP, n = map.hexes.length;
    const sup = new Uint8Array(n);
    const occ = R.occupancy(state);
    const ez = R.supplyZoc(state, R.enemy(side));
    const owned = !!(opts && opts.owned);
    const ok = function (i) {
      const h = map.hexes[i];
      if (!R.passable(h)) return false;
      if (owned && state.owner[i] !== side) return false;
      const o = occ[i];
      if (o && o.side !== side) return false;
      if (ez[i] && !(o && o.side === side)) return false;
      return true;
    };
    const q = [];
    for (let i = 0; i < n; i++) {
      const h = map.hexes[i];
      if (R.passable(h) && R.isSource(state, side, h, opts) && ok(i)) { sup[i] = 1; q.push(i); }
    }
    while (q.length) {
      const cur = q.pop();
      for (const nb of map.hexes[cur].nbrs) if (!sup[nb] && ok(nb)) { sup[nb] = 1; q.push(nb); }
    }
    return sup;
  };

  // ------------------------------------------------------------ yerleştirme
  R.makeUnit = function (state, d) {
    const T = O.UNIT_TYPES[d.type];
    const u = {
      id: state.nextId++, type: d.type, name: d.name, side: T.side, nat: T.nat,
      hex: -1, steps: T.steps, mpLeft: 0, moved: false, attacked: false, acted: false,
      entrench: 0, disrupted: false, inSupply: true, oos: 0,
    };
    if (d.plan) u.plan = d.plan.slice();
    return u;
  };
  R.nearestHex = function (state, lat, lon, pred) {
    const k = O.Geo.toKm(lat, lon);
    const occ = R.occupancy(state);
    let best = -1, bd = Infinity;
    for (const h of O.MAP.hexes) {
      if (!R.passable(h) || occ[h.i] || !pred(h)) continue;
      const d = Math.hypot(h.x - k.x, h.y - k.y);
      if (d < bd) { bd = d; best = h.i; }
    }
    return best;
  };
  function freeNear(state, center, dist, pred) {
    const occ = R.occupancy(state);
    let best = -1, bd = Infinity;
    for (const h of O.MAP.hexes) {
      if (!R.passable(h) || occ[h.i] || !pred(h)) continue;
      const d = R.hexDist(center, h.i);
      if (d <= dist && d < bd) { bd = d; best = h.i; }
    }
    return best;
  }
  R.freeNear = freeNear;

  // Almanya'nın batı sınırına uzaklık (konuşlanma bölgesi için)
  let BORDER_DIST = null;
  R.borderDist = function () {
    if (BORDER_DIST) return BORDER_DIST;
    const map = O.MAP, n = map.hexes.length;
    const f = new Int32Array(n).fill(999);
    const q = [];
    for (const h of map.hexes) if (R.passable(h) && h.country !== 'DE') { f[h.i] = 0; q.push(h.i); }
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (const nb of map.hexes[c].nbrs) {
        if (!R.passable(map.hexes[nb]) || f[nb] <= f[c] + 1) continue;
        f[nb] = f[c] + 1;
        q.push(nb);
      }
    }
    BORDER_DIST = f;
    return f;
  };
  R.DEPLOY_DEPTH = 5;

  R.spawnHex = function (state, side, d) {
    const occ = R.occupancy(state);
    if (side === 'AL') {
      const sup = R.computeSupply(state, 'AL');
      const mine = function (h) { return state.owner[h.i] === 'AL' && sup[h.i] && !(state.parisOpen && h.city && h.city.major); };
      const T = O.UNIT_TYPES[d.type];
      const allowed = function (h) { return mine(h) && (!T.static || !R.zoc(state, 'DE')[h.i]); };
      if (d.at) {
        const ch = R.cityHex(d.at);
        if (ch >= 0 && state.owner[ch] === 'AL') {
          const x = freeNear(state, ch, 2, allowed);
          if (x >= 0) return x;
        }
      }
      const c = d.at && R.cityHex(d.at) >= 0 ? O.MAP.hexes[R.cityHex(d.at)] : null;
      const lat = d.lat != null ? d.lat : c ? c.lat : 48.86, lon = d.lon != null ? d.lon : c ? c.lon : 2.35;
      const x = R.nearestHex(state, lat, lon, allowed);
      if (x >= 0) return x;
      return -1;
    }
    // Alman takviyeleri: ordunun ağırlık merkezine yakın, ikmalli ve düşmandan uzak bir altıgen
    const sup = R.computeSupply(state, 'DE');
    const ez = R.zoc(state, 'AL');
    const de = state.units.filter(function (u) { return u.side === 'DE' && !R.type(u).drop; });
    let cx = 0, cy = 0;
    for (const u of de) { cx += O.MAP.hexes[u.hex].x; cy += O.MAP.hexes[u.hex].y; }
    if (de.length) { cx /= de.length; cy /= de.length; }
    let best = -1, bd = Infinity;
    for (const h of O.MAP.hexes) {
      if (!R.passable(h) || occ[h.i] || state.owner[h.i] !== 'DE' || !sup[h.i] || ez[h.i]) continue;
      if (h.nbrs.some(function (nb) { return ez[nb]; })) continue;
      const dd = de.length ? Math.hypot(h.x - cx, h.y - cy) : R.borderDist()[h.i];
      if (dd < bd) { bd = dd; best = h.i; }
    }
    return best;
  };
  // Uzatmada iki taraf da düzenli yedek alır: Almanya OKH yedeklerinden, Fransa güneyde
  // yeniden kurulan tümenlerden (tarih dışı senaryo)
  R.extendedReinforcements = function (state, side) {
    const t = state.turn;
    if (!state.extended || t <= R.MAX_TURNS) return [];
    const k = t - R.MAX_TURNS;
    if (side === 'DE' && k % 2 === 1) return [{ type: k % 4 === 1 ? 'de_inf' : 'de_mot', name: 'OKH yedeği ' + ((k + 1) / 2) + (k % 4 === 1 ? ' (piyade kolordusu)' : ' (motorlu tümen)'), at: 'front' }];
    if (side === 'AL' && k % 2 === 0) {
      const spots = [[47.90, 1.90], [48.30, 4.05], [47.40, 0.70], [48.10, 3.30]];
      const sp = spots[(k / 2 - 1) % spots.length];
      return [{ type: k % 4 === 0 ? 'fr_b' : 'fr_inf', name: 'Yeniden kurulan kolordu ' + (k / 2), lat: sp[0], lon: sp[1] }];
    }
    return [];
  };
  R.spawnReinforcements = function (state, side) {
    const list = (side === 'DE' ? O.DE_REINF : O.AL_REINF).filter(function (r) {
      return r.turn === state.turn && (!r.diff || r.diff.indexOf(state.difficulty) >= 0) && !state.spawned[side + ':' + r.name];
    }).concat(R.extendedReinforcements(state, side), state.delayed[side]);
    state.delayed[side] = [];
    for (const d of list) {
      const hx = R.spawnHex(state, side, d);
      if (hx < 0) {
        state.delayed[side].push(d);
        R.log(state, d.name + ' gecikti: uygun yer yok.', 'info');
        continue;
      }
      state.spawned[side + ':' + d.name] = true;
      const u = R.makeUnit(state, d);
      u.hex = hx;
      u.inSupply = true;
      state.units.push(u);
      R.setOwner(state, hx, side);
      R.log(state, side === 'DE'
        ? 'Takviye: ' + u.name + ' ' + R.placeName(hx) + ' bölgesine ulaştı.'
        : 'Müttefik takviyesi: ' + u.name + ' ' + R.placeName(hx) + ' bölgesinde cepheye geldi.', side === 'DE' ? 'good' : 'info-al');
    }
  };

  // ------------------------------------------------------------- tur akışı
  R.newGame = function (opts) {
    opts = opts || {};
    const seed = (opts.seed != null ? opts.seed : (Date.now() ^ Math.floor(Math.random() * 1e9))) | 0;
    const state = {
      version: 1, game: O.GAME_ID, gameVersion: O.VERSION, seed: seed, rng: seed, turn: 1,
      maxTurns: R.MAX_TURNS, phase: 'deploy', difficulty: opts.difficulty || 'normal',
      units: [], owner: [], ownerVer: 0, air: { DE: 0, AL: 0 }, rep: { DE: 0, AL: 0 }, log: [], news: [], result: null,
      nextId: 1, delayed: { DE: [], AL: [] }, spawned: {},
      stats: { lost: { DE: 0, AL: 0 }, destroyed: { DE: 0, AL: 0 }, captured: 0, evac: 0, evacUnits: 0 },
      surrendered: {}, parisOpen: false, parisTurn: 0, deployHome: {},
      human: opts.human === 'AL' || opts.human === 'both' ? opts.human : 'DE',
    };
    for (const h of O.MAP.hexes) state.owner.push(R.passable(h) ? (h.country === 'DE' ? 'DE' : 'AL') : null);

    for (const d of O.DE_START) {
      const u = R.makeUnit(state, d);
      const T = R.type(u);
      const pred = T.drop
        ? function (h) { return h.drop; }
        : function (h) { return h.country === 'DE' && R.borderDist()[h.i] <= R.DEPLOY_DEPTH; };
      u.hex = R.nearestHex(state, d.lat, d.lon, pred);
      state.units.push(u);
      state.deployHome[u.id] = u.hex;
    }
    for (const d of O.AL_START) {
      if (d.diff && d.diff.indexOf(state.difficulty) < 0) continue;
      const u = R.makeUnit(state, d);
      const T = R.type(u);
      const ok = function (h) {
        if (h.country === 'DE' || h.drop) return false;
        if (u.nat === 'NL' && h.country !== 'NL') return false;
        if (u.nat === 'BE' && h.country !== 'BE') return false;
        if ((u.nat === 'FR' || u.nat === 'GB') && (h.country === 'BE' || h.country === 'NL' || h.country === 'LU')) return false;
        return true;
      };
      let hx = d.at ? R.cityHex(d.at) : -1;
      if (hx < 0 || R.unitAt(state, hx) || !ok(O.MAP.hexes[hx])) {
        const c = d.at && R.cityHex(d.at) >= 0 ? O.MAP.hexes[R.cityHex(d.at)] : null;
        hx = R.nearestHex(state, c ? c.lat : d.lat, c ? c.lon : d.lon, ok);
      }
      u.hex = hx;
      u.entrench = T.static ? 2 : u.plan ? 0 : 1;
      state.units.push(u);
    }
    if (state.human === 'AL') {
      // Müttefik oyuncu: Alman konuşlanması tarihî dizilişle yapılır, taarruz hemen başlar
      R.finishDeploy(state);
      return state;
    }
    R.log(state, '10 Mayıs 1940, şafak. Konuşlanma: hava indirme tümenlerinin iniş yerlerini seçin; isterseniz kara birliklerini sınır bölgesinde yeniden dizin.', 'phase');
    return state;
  };

  R.canDeployTo = function (state, u, hex) {
    const h = O.MAP.hexes[hex];
    const T = R.type(u);
    if (state.phase !== 'deploy' || u.side !== 'DE' || T.static || !R.passable(h) || R.unitAt(state, hex)) return false;
    if (T.drop) return h.drop;
    return h.country === 'DE' && R.borderDist()[hex] <= R.DEPLOY_DEPTH;
  };
  R.deployMove = function (state, u, hex) {
    if (!R.canDeployTo(state, u, hex)) return false;
    u.hex = hex;
    return true;
  };
  R.resetDeploy = function (state) {
    if (state.phase !== 'deploy') return;
    const movable = state.units.filter(function (u) { return u.side === 'DE' && state.deployHome[u.id] != null; });
    for (const u of movable) u.hex = -1;
    for (const u of movable) {
      const home = state.deployHome[u.id];
      u.hex = !R.unitAt(state, home) ? home : freeNear(state, home, 3, function (h) { return R.canDeployTo(state, u, h.i); });
    }
  };
  R.finishDeploy = function (state) {
    if (state.phase !== 'deploy') return;
    state.quiet = true;
    for (const u of state.units) if (u.side === 'DE') R.setOwner(state, u.hex, 'DE');
    state.quiet = false;
    for (const u of state.units) if (u.side === 'DE') u.entrench = 0;
    R.news(state, 'Sarı Plan başladı', 'Planörle inen öncüler Eben-Emael kalesini ve Albert Kanalı köprülerini ele geçirdi; paraşütçüler Hollanda kalesine indi. İlk turda bu köprülerin çevresindeki kanal savunma avantajı sağlamaz.', 'good');
    R.startTurn(state, 1);
  };

  R.beginPhase = function (state, side) {
    const sup = R.computeSupply(state, side);
    for (const u of state.units.slice()) {
      if (u.side !== side) continue;
      const T = R.type(u);
      u.inSupply = T.static || !!sup[u.hex];
      if (!u.inSupply) {
        u.oos++;
        if (u.oos >= 3) {
          R.log(state, u.name + ' ikmalsiz kaldı ve eriyor (−1 kademe).', side === 'DE' ? 'bad' : 'good');
          if (R.stepLoss(state, u, 1, 'ikmalsizlik')) continue;
        }
      } else {
        u.oos = 0;
      }
      u.moved = false; u.attacked = false; u.acted = false;
      u.mpLeft = R.unitMP(state, u);
    }
    state.air[side] = R.airFor(state, side);
    state.rep[side] = R.repFor(state, side);
  };
  R.endPhase = function (state, side) {
    for (const u of state.units) {
      if (u.side !== side) continue;
      if (!u.moved && !u.attacked && !R.type(u).static) u.entrench = Math.min(2, u.entrench + 1);
      if (R.type(u).static && u.entrench < 2) u.entrench++;
      u.disrupted = false;
    }
    // Müttefik oyuncuda Dyle planı yalnızca ilk tur otomatik yürür; sonra birlikler serbesttir
    if (side === 'AL' && R.isHuman(state, 'AL') && state.turn >= R.DYLE_AUTO_TURNS) for (const u of state.units) delete u.plan;
    // Hava saldırısı yoğunlaşması her hamlenin sonunda sıfırlanır
    for (const u of state.units) u.airHits = 0;
    if (side === 'DE') R.sweepControl(state);
  };
  // Alman birliklerinin çevresindeki, Müttefik birliğine komşu olmayan boş altıgenler Alman kontrolüne geçer
  R.sweepControl = function (state) {
    const occ = R.occupancy(state);
    const alz = R.zoc(state, 'AL');
    const flip = [];
    for (const u of state.units) {
      if (u.side !== 'DE') continue;
      for (const nb of O.MAP.hexes[u.hex].nbrs) {
        const h = O.MAP.hexes[nb];
        if (!R.passable(h) || occ[nb] || state.owner[nb] !== 'AL' || alz[nb]) continue;
        if (h.city && h.city.vp) continue; // şehirlere girmek gerekir
        flip.push(nb);
      }
    }
    state.quiet = true;
    for (const i of flip) R.setOwner(state, i, 'DE');
    state.quiet = false;
  };

  R.startTurn = function (state, t) {
    state.turn = t;
    state.phase = 'DE';
    R.log(state, t + '. Tur · ' + R.dateLabel(t), 'turn');
    R.spawnReinforcements(state, 'DE');
    R.beginPhase(state, 'DE');
    R.log(state, 'Alman hamlesi: ' + state.air.DE + ' hava saldırısı, ' + state.rep.DE + ' takviye hakkı.', 'phase');
  };
  R.endGermanPhase = function (state) {
    if (state.phase !== 'DE') return;
    R.endPhase(state, 'DE');
    state.phase = 'AL';
    R.checkSurrenders(state);
    R.checkOpenCity(state);
    R.spawnReinforcements(state, 'AL');
    R.beginPhase(state, 'AL');
  };
  R.endEnemyPhase = function (state) {
    if (state.phase !== 'AL') return;
    R.endPhase(state, 'AL');
    R.evacuate(state);
    if (!state.units.some(function (u) { return u.side === 'DE'; })) { R.finish(state); return; }
    if (state.turn >= (state.extended ? R.EXT_MAX_TURNS : state.maxTurns)) { R.finish(state); return; }
    R.startTurn(state, state.turn + 1);
  };

  // ------------------------------------------------------------- tarihî olaylar
  function heldBy(state, names, side) {
    return names.filter(function (n) { const h = R.cityHex(n); return h >= 0 && state.owner[h] === side; }).length;
  }
  R.surrender = function (state, nat, country, title, text) {
    state.surrendered[country] = state.turn;
    let steps = 0, units = 0;
    for (const u of state.units.slice()) {
      if (u.nat !== nat) continue;
      steps += u.steps;
      units++;
      state.units.splice(state.units.indexOf(u), 1);
    }
    state.stats.captured += steps;
    // Müttefik birliği bulunmayan ve onlara komşu olmayan topraklar Alman kontrolüne geçer
    const occ = R.occupancy(state);
    const alz = R.zoc(state, 'AL');
    state.quiet = true;
    for (const h of O.MAP.hexes) {
      if (h.country !== country || state.owner[h.i] !== 'AL' || occ[h.i] || alz[h.i]) continue;
      R.setOwner(state, h.i, 'DE');
    }
    state.quiet = false;
    R.news(state, title, text + ' (' + units + ' birlik, ' + steps + ' kademe esir)', 'good');
  };
  R.checkSurrenders = function (state) {
    // Hollanda: Rotterdam ve bir başka kale şehri düşmüş, Rotterdam'a kara bağlantısı kurulmuş olmalı
    const rot = R.cityHex('Rotterdam');
    if (!state.surrendered.NL && state.turn >= 2 && state.owner[rot] === 'DE' &&
        heldBy(state, ['Lahey', 'Amsterdam', 'Utrecht'], 'DE') >= 1 && R.computeSupply(state, 'DE', false, { owned: true })[rot]) {
      R.surrender(state, 'NL', 'NL', 'Hollanda teslim oldu', 'Hollanda kalesi yarıldı ve Hollanda ordusu silah bıraktı. Tarihte 14–15 Mayıs 1940.');
    }
    if (!state.surrendered.BE) {
      const bru = heldBy(state, ['Brüksel'], 'DE');
      const ports = heldBy(state, ['Anvers', 'Gent', 'Brugge', 'Ostende'], 'DE');
      const left = state.units.filter(function (u) { return u.nat === 'BE'; }).length;
      if ((bru && ports >= 2) || (bru && state.turn >= 7) || left <= 2) {
        R.surrender(state, 'BE', 'BE', 'Belçika teslim oldu', 'Kral III. Leopold ordusunun teslim olmasını kabul etti. Tarihte 28 Mayıs 1940.');
      }
    }
  };
  R.checkOpenCity = function (state) {
    if (state.parisOpen || state.turn < R.OPEN_CITY_TURN) return;
    const p = R.cityHex('Paris');
    const near = O.MAP.hexes[p].nbrs.filter(function (nb) { const u = R.unitAt(state, nb); return u && u.side === 'DE'; }).length;
    if (near < 2) return;
    state.parisOpen = true;
    const g = R.unitAt(state, p);
    let extra = '';
    if (g && g.side === 'AL') {
      const dest = freeNear(state, p, 3, function (h) {
        return state.owner[h.i] === 'AL' && !(h.city && h.city.major) && h.r >= O.MAP.hexes[p].r && R.canEnter(state, g, h);
      });
      if (dest >= 0 && !R.type(g).static) { g.hex = dest; g.entrench = 0; extra = ' ' + g.name + ' şehri terk etti.'; }
      else {
        state.units.splice(state.units.indexOf(g), 1);
        state.stats.captured += g.steps;
        extra = ' ' + g.name + ' dağıtıldı.';
      }
    }
    R.news(state, 'Paris açık şehir ilan edildi', 'Fransız hükûmeti başkentin yıkılmaması için Paris\'i savunmama kararı aldı (tarihte 13 Haziran 1940). Müttefik birlikleri artık Paris\'e girmez.' + extra, 'good');
  };
  // Dinamo Harekâtı: kuşatılmış kuzey ordularından Manş limanlarına yakın olanlar İngiltere'ye taşınır
  R.canEvacuate = function (state) { return state.turn >= R.EVAC_FIRST && state.turn <= R.EVAC_LAST; };
  R.evacuate = function (state) {
    if (!R.canEvacuate(state)) return;
    const ports = R.CHANNEL_PORTS.map(R.cityHex).filter(function (h) { return h >= 0 && state.owner[h] === 'AL'; });
    if (!ports.length) return;
    const main = R.computeSupply(state, 'AL', false, { noPorts: true });
    let steps = 0;
    const names = [];
    for (const u of state.units.slice()) {
      if (u.side !== 'AL' || (u.nat !== 'FR' && u.nat !== 'GB') || R.type(u).static) continue;
      if (main[u.hex]) continue;
      if (!ports.some(function (p) { return R.hexDist(p, u.hex) <= 2; })) continue;
      state.units.splice(state.units.indexOf(u), 1);
      steps += u.steps;
      names.push(u.name);
      state.stats.evacUnits++;
    }
    if (!steps) return;
    state.stats.evac += steps;
    R.news(state, 'Dinamo Harekâtı', names.join(', ') + ' kuşatılmış cepten denize açılarak İngiltere\'ye tahliye edildi (' + steps + ' kademe).', 'bad');
  };

  R.finish = function (state) {
    state.phase = 'over';
    state.result = R.evaluate(state);
    R.log(state, state.result.title + ' · Skor ' + state.result.score.total, 'phase');
  };
  // 15. turun sonunda Paris düşmediyse oyuncu isterse taarruz sürer (tarih dışı uzatma)
  // Paris düştükten sonra da oyuncu isterse harekât tur sonuna (15. tur ya da uzatma sınırı) kadar sürer
  R.canContinueAfterParis = function (state) {
    return state.phase === 'over' && !!state.parisTurn && !state.parisContinued &&
      state.turn < (state.extended ? R.EXT_MAX_TURNS : state.maxTurns) && state.units.some(function (u) { return u.side === 'DE'; });
  };
  R.canContinue = function (state) {
    if (R.canContinueAfterParis(state)) return true;
    return state.phase === 'over' && R.mode(state) !== 'AL' && !state.extended && !state.parisTurn && state.turn >= state.maxTurns &&
      state.turn < R.EXT_MAX_TURNS && state.units.some(function (u) { return u.side === 'DE'; });
  };
  R.continueWar = function (state) {
    if (!R.canContinue(state)) return false;
    if (R.canContinueAfterParis(state)) {
      // Paris Alman hamlesinin ortasında düştü: aynı hamle kalan hareketlerle sürer
      state.parisContinued = true;
      state.resultParis = state.result;
      state.result = null;
      state.phase = 'DE';
      const last = (state.extended ? R.EXT_MAX_TURNS : state.maxTurns);
      R.news(state, 'Harekât sürüyor', R.mode(state) === 'AL'
        ? 'Paris düştü ama Fransız ordusu direnmeyi sürdürüyor. ' + last + '. turun sonunda Paris yeniden elinizdeyse sonuç berabere sayılır.'
        : 'Paris alındı ama Fransız ordusu Loire\'ın güneyinde direnmeyi sürdürüyor. Harekât ' + last + '. turun sonuna kadar sürer; Paris\'i elinde tutmalısın.', 'event');
      return true;
    }
    state.extended = true;
    state.result15 = state.result;
    state.result = null;
    R.news(state, 'Taarruz sürüyor', 'Fransa ateşkes istemedi ve Alman taarruzu Haziran sonundan sonra da sürüyor (tarih dışı senaryo). İki taraf da düzenli takviye alır.', 'event');
    R.startTurn(state, state.turn + 1);
    return true;
  };
  // Uzatmada oyuncu savaşı kendi hamlesinde bitirebilir
  R.endWar = function (state) {
    const me = state.phase;
    if (!(state.extended || state.parisContinued) || (me !== 'DE' && me !== 'AL') || !R.isHuman(state, me)) return false;
    R.endPhase(state, me);
    R.finish(state);
    return true;
  };

  // ------------------------------------------------------------------- hedefler
  R.objectives = function (state) {
    const list = [];
    for (const c of O.MAP.cities) {
      if (!c.vp) continue;
      list.push({ name: c.name, vp: c.vp, held: state.owner[c.hex] === 'DE', hex: c.hex, major: !!c.major, country: c.country });
    }
    list.sort(function (a, b) { return (b.vp - a.vp) || a.name.localeCompare(b.name, 'tr'); });
    return list;
  };
  R.germanVP = function (state) {
    return R.objectives(state).reduce(function (a, o) { return a + (o.held ? o.vp : 0); }, 0);
  };
  R.maxVP = function () {
    let v = 0;
    for (const c of O.MAP.cities) v += c.vp || 0;
    return v;
  };
  R.parisTaken = function (state) { return state.owner[R.cityHex('Paris')] === 'DE'; };
  R.HISTORY_NOTE = 'Tarihte: Alman taarruzu 10 Mayıs 1940\'ta başladı. Panzerler 13 Mayıs\'ta Sedan\'da Meuse\'ü geçti ve 20 Mayıs\'ta Abbeville\'de Manş kıyısına ulaşarak kuzeydeki Müttefik ordularını kuşattı. ' +
    'Dunkerque\'den 26 Mayıs – 4 Haziran arasında yaklaşık 338.000 asker tahliye edildi. 5 Haziran\'da başlayan Kırmızı Plan\'la Somme ve Aisne hatları yarıldı; Paris 14 Haziran\'da alındı ve 22 Haziran\'da Compiègne\'de ateşkes imzalandı. ' +
    'Altı haftalık harekâtta Fransa ve müttefiklerinin yaklaşık 360.000 askeri öldü ya da yaralandı, 1,8 milyonu esir düştü; Alman kayıpları yaklaşık 160.000 idi. Milyonlarca sivil göç yollarına düştü.';
  R.evaluate = function (state) {
    const vp = R.germanVP(state);
    const t = state.parisTurn;
    let res;
    if (t && state.parisContinued && !R.parisTaken(state)) res = { winner: 'draw', title: 'Paris geri alındı', text: 'Paris ' + R.dayLabel(t) + '\'da düştü ama Müttefikler şehri geri aldı. Harekât sonunda Paris Fransız elinde.' };
    else if (t && t <= 9) res = { winner: 'DE', title: 'Yıldırım zaferi: Paris ' + R.dayLabel(t) + '\'da düştü', text: 'Paris tarihtekinden (14 Haziran) çok daha erken alındı. Fransa\'nın direnişi beklenenden hızlı çöktü.' };
    else if (t && t <= O.HISTORICAL_PARIS_TURN) res = { winner: 'DE', title: 'Zafer: Paris ' + R.dayLabel(t) + '\'da düştü', text: 'Paris tarihtekine yakın bir hızla alındı. Tarihte Alman birlikleri Paris\'e 14 Haziran 1940\'ta girdi.' };
    else if (t) res = { winner: 'DE', title: 'Geç zafer: Paris ' + R.dayLabel(t) + '\'da düştü', text: 'Paris alındı ama tarihteki tarihten (14 Haziran) sonra. Fransız ordusu Weygand hattında beklenenden uzun direndi.' };
    else if (vp >= 45) res = { winner: 'draw', title: 'Paris düşmedi', text: 'Kuzey Fransa ve Benelüks büyük ölçüde alındı ama Paris önünde taarruz durdu. Fransa savaşa devam ediyor.' };
    else res = { winner: 'AL', title: 'Taarruz durdu', text: 'Müttefik orduları cepheyi tutmayı başardı; Alman taarruzu hedeflerinin çoğuna ulaşamadı.' };
    if (R.mode(state) === 'AL') res = R.alView(state, res, vp, t);
    if (state.extended) res.text += ' (Uzatma: tarih dışı senaryo.)';
    res.vp = vp;
    res.turn = state.turn;
    res.extended = !!state.extended;
    res.parisTurn = t || 0;
    res.score = R.mode(state) === 'AL' ? R.scoreAL(state) : R.score(state);
    // İki oyunculu oyunda iki tarafın skoru da gösterilir (skor tablosuna yazılmaz)
    if (R.mode(state) === 'both') res.scoreAL = R.scoreAL(state);
    return res;
  };
  // Müttefik oyuncunun gözünden sonuç: Paris'i tutmak zaferdir
  R.alView = function (state, res, vp, t) {
    const day = t ? R.dayLabel(t) : '';
    if (t && state.parisContinued && !R.parisTaken(state)) return { winner: 'draw', title: 'Paris geri alındı', text: 'Paris ' + day + '\'da düştü ama birlikleriniz şehri geri aldı. Harekât sonunda Paris Fransız elinde.' };
    if (t && t <= 9) return { winner: 'DE', title: 'Ağır yenilgi: Paris ' + day + '\'da düştü', text: 'Fransız ordusu tarihtekinden de hızlı çöktü. Tarihte Alman birlikleri Paris\'e 14 Haziran 1940\'ta girdi.' };
    if (t && t <= O.HISTORICAL_PARIS_TURN) return { winner: 'DE', title: 'Yenilgi: Paris ' + day + '\'da düştü', text: 'Paris tarihtekine yakın bir tarihte düştü. Tarihte Alman birlikleri Paris\'e 14 Haziran 1940\'ta girdi.' };
    if (t) return { winner: 'DE', title: 'Onurlu yenilgi: Paris ' + day + '\'da düştü', text: 'Paris düştü ama tarihteki tarihten (14 Haziran) sonra. Weygand Hattı beklenenden uzun direndi.' };
    if (vp >= 45) return { winner: 'AL', title: 'Zafer: Paris dayandı', text: 'Kuzey Fransa ve Benelüks büyük ölçüde düştü ama Alman taarruzu Paris önünde durdu. Fransa savaşa devam ediyor; tarihte bu başarılamadı.' };
    return { winner: 'AL', title: 'Büyük zafer: Alman taarruzu durdu', text: 'Müttefik orduları cepheyi tuttu; Alman taarruzu hedeflerinin çoğuna ulaşamadı. Tarihin akışı değişti.' };
  };

  // ------------------------------------------------------------------- skor
  R.SCORE_MULT = { kolay: 0.75, normal: 1, zor: 1.3 };
  R.RANKS = [
    { min: 2100, title: 'Mareşal' },
    { min: 1750, title: 'Orgeneral' },
    { min: 1450, title: 'Korgeneral' },
    { min: 1150, title: 'Tümgeneral' },
    { min: 850, title: 'Tuğgeneral' },
    { min: -Infinity, title: 'Albay' },
  ];
  R.RANKS_AL = [
    { min: 1700, title: 'Mareşal' },
    { min: 1400, title: 'Orgeneral' },
    { min: 1100, title: 'Korgeneral' },
    { min: 800, title: 'Tümgeneral' },
    { min: 500, title: 'Tuğgeneral' },
    { min: -Infinity, title: 'Albay' },
  ];
  R.scoreAL = function (state) {
    const vp = R.germanVP(state);
    const paris = R.parisTaken(state);
    const pvp = O.MAP.cityByName.Paris.vp;
    const kept = R.maxVP() - vp - (paris ? 0 : pvp);
    const t = state.parisTurn;
    const held = t ? t - 1 : state.turn;
    const parts = [
      { label: 'Paris\'in dayandığı süre (' + held + ' tur × 30)', value: held * 30 },
      { label: paris ? 'Paris düştü' : 'Paris elinizde', value: paris ? 0 : 700 },
      { label: 'Elde tutulan diğer hedefler (' + kept + ' puan × 5)', value: kept * 5 },
      { label: 'Alman kayıpları (' + state.stats.lost.DE + ' kademe × 4)', value: state.stats.lost.DE * 4 },
      { label: 'Müttefik kayıpları (' + state.stats.lost.AL + ' kademe × −3)', value: -state.stats.lost.AL * 3 },
      { label: 'Esir verilen (' + state.stats.captured + ' kademe × −1)', value: -state.stats.captured },
      { label: 'Dunkerque\'den tahliye (' + state.stats.evac + ' kademe × 4)', value: state.stats.evac * 4 },
    ];
    const base = parts.reduce(function (a, p) { return a + p.value; }, 0);
    const mult = R.SCORE_MULT[state.difficulty] || 1;
    const total = Math.max(0, Math.round(base * mult));
    let rank = R.RANKS_AL[R.RANKS_AL.length - 1].title;
    for (const r of R.RANKS_AL) if (total >= r.min) { rank = r.title; break; }
    return { parts: parts, base: base, mult: mult, total: total, rank: rank };
  };
  R.score = function (state) {
    const vp = R.germanVP(state);
    const paris = R.parisTaken(state);
    const other = vp - (paris ? O.MAP.cityByName.Paris.vp : 0);
    const t = state.parisTurn;
    const parts = [
      { label: 'Diğer hedefler (' + other + ' puan × 15)', value: other * 15 },
      { label: paris ? 'Paris alındı (' + R.dayLabel(t) + ')' : 'Paris alınamadı', value: paris ? 500 : 0 },
      { label: paris ? 'Hız primi (' + Math.max(0, R.MAX_TURNS - t) + ' tur erken × 60)' : 'Hız primi', value: paris ? Math.max(0, R.MAX_TURNS - t) * 60 : 0 },
      { label: 'Müttefik kayıpları (' + state.stats.lost.AL + ' kademe × 3)', value: state.stats.lost.AL * 3 },
      { label: 'Esir alınan (' + state.stats.captured + ' kademe × 1)', value: state.stats.captured },
      { label: 'Dunkerque\'den tahliye (' + state.stats.evac + ' kademe × −5)', value: -state.stats.evac * 5 },
      { label: 'Alman kayıpları (' + state.stats.lost.DE + ' kademe × −6)', value: -state.stats.lost.DE * 6 },
    ];
    const extra = state.extended ? Math.max(0, (t || state.turn) - R.MAX_TURNS) : 0;
    if (extra) parts.push({ label: 'Uzatma (' + extra + ' tur × −' + R.EXT_TURN_PENALTY + ')', value: -extra * R.EXT_TURN_PENALTY });
    const base = parts.reduce(function (a, p) { return a + p.value; }, 0);
    const mult = R.SCORE_MULT[state.difficulty] || 1;
    const total = Math.max(0, Math.round(base * mult));
    let rank = R.RANKS[R.RANKS.length - 1].title;
    for (const r of R.RANKS) if (total >= r.min) { rank = r.title; break; }
    return { parts: parts, base: base, mult: mult, total: total, rank: rank };
  };
})(Oyun);
