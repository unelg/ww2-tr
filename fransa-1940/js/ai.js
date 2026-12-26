// Fransa 1940 — yapay zekâ.
// runEnemyPhase: Müttefik tarafı: Dyle planı yürüyüşü, cepheyi tutma, şehir savunması,
//   elverişli karşı taarruzlar ve kuşatılmış birliklerin Manş limanlarına çekilmesi.
// runAutoGerman: Alman saldırı yapay zekâsı: Müttefik oyuncunun rakibi ve denge testleri.
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';
  const AI = {};
  O.AI = AI;
  const R = function () { return O.Rules; };

  let EXP = null;
  function expectations() {
    if (EXP) return EXP;
    EXP = R().CRT.map(function (row) {
      let a = 0, d = 0, r = 0;
      for (const code of row) { const x = R().RESULTS[code]; a += x.a; d += x.d; r += x.r ? 1 : 0; }
      return { a: a / 6, d: d / 6, r: r / 6 };
    });
    return EXP;
  }
  const NOOP = function () { return Promise.resolve(); };

  // ------------------------------------------------------------ saldırı planlama
  // opts: { minCol, value(state, target), maxRatio, filter(u) }
  AI.planAttack = function (state, side, skip, opts) {
    const Rl = R(), map = O.MAP;
    const occ = Rl.occupancy(state);
    const ready = state.units.filter(function (u) {
      return u.side === side && !u.attacked && !u.acted && Rl.type(u).atk > 1 && (!opts.filter || opts.filter(u));
    });
    if (!ready.length) return null;
    const reach = new Map();
    for (const u of ready) if (u.mpLeft > 0) reach.set(u.id, Rl.reachable(state, u));
    const exp = expectations();
    let best = null;
    for (const t of state.units) {
      if (t.side === side || skip.has(t.id)) continue;
      const nbrs = map.hexes[t.hex].nbrs.filter(function (nb) { return Rl.passable(map.hexes[nb]); });
      const parts = [];
      const used = new Set();
      for (const nb of nbrs) {
        const o = occ[nb];
        if (o && o.side === side && !o.attacked && !o.acted && Rl.type(o).atk > 1 && (!opts.filter || opts.filter(o))) { parts.push({ unit: o, hex: nb }); used.add(nb); }
      }
      const free = nbrs.filter(function (nb) { return !occ[nb]; });
      const D = Rl.defenseStrength(state, t).value;
      const Deff = state.air[side] > 0 && !t.disrupted ? D * 0.8 : D;
      let A = 0;
      for (const p of parts) A += Rl.attackStrength(state, p.unit, t.hex).value;
      if (free.length) {
        const cands = ready
          .filter(function (u) { return reach.has(u.id) && !parts.some(function (p) { return p.unit === u; }); })
          .map(function (u) { return { u: u, v: Rl.attackStrength(state, u, t.hex).value }; })
          .sort(function (a, b) { return b.v - a.v; });
        for (const c of cands) {
          if (A / Deff >= (opts.maxRatio || 4.5)) break;
          const r = reach.get(c.u.id);
          let bh = -1, bc = Infinity;
          for (const nb of free) {
            if (used.has(nb) || !r.dests.has(nb)) continue;
            const h = map.hexes[nb];
            const cost = r.cost[nb] + (Rl.isRough(h) || h.city || h.river ? -0.3 : 0);
            if (cost < bc) { bc = cost; bh = nb; }
          }
          if (bh < 0) continue;
          parts.push({ unit: c.u, hex: bh });
          used.add(bh);
          A += c.v;
        }
      }
      if (!parts.length) continue;
      const col = Rl.oddsCol(A / Deff);
      if (col < opts.minCol) continue;
      const e = exp[col];
      const value = opts.value(state, t);
      const score = value * (e.d + 0.7 * e.r) - 1.3 * e.a - 0.05 * parts.length;
      if (!best || score > best.score) best = { target: t, parts: parts, col: col, score: score };
    }
    return best;
  };

  function chooseAdvancer(state, survivors, hex) {
    const Rl = R();
    const h = O.MAP.hexes[hex];
    let best = null, bs = -Infinity;
    for (const u of survivors) {
      if (!Rl.adjacent(u.hex, hex) || Rl.type(u).static || !Rl.canEnter(state, u, h)) continue;
      const T = Rl.type(u);
      let s = u.steps + T.atk * 0.1;
      if (Rl.isRough(h) && T.armor) s -= 2;
      if (T.armor && u.mpLeft > 1) s += 1.5; // yarma için
      if (s > bs) { bs = s; best = u; }
    }
    return best;
  }

  async function attackLoop(state, side, hooks, opts) {
    const Rl = R();
    const skip = new Set();
    for (let guard = 0; guard < 80; guard++) {
      if (state.phase === 'over') return;
      const plan = AI.planAttack(state, side, skip, opts);
      if (!plan) return;
      const t = plan.target;
      skip.add(t.id);
      for (const p of plan.parts) {
        if (!Rl.alive(state, p.unit) || p.unit.hex === p.hex) continue;
        const r = Rl.reachable(state, p.unit);
        let dest = p.hex;
        if (!r.dests.has(dest) || Rl.unitAt(state, dest)) {
          dest = -1;
          for (const nb of O.MAP.hexes[t.hex].nbrs) if (r.dests.has(nb)) { dest = nb; break; }
        }
        if (dest < 0) continue;
        const mv = Rl.moveUnit(state, p.unit, dest, r);
        if (mv) await hooks.moved(p.unit, mv.path);
        if (state.phase === 'over') return;
      }
      if (!Rl.alive(state, t)) continue;
      const attackers = plan.parts.map(function (p) { return p.unit; }).filter(function (u) {
        return Rl.alive(state, u) && !u.attacked && Rl.adjacent(u.hex, t.hex);
      });
      if (!attackers.length) continue;
      let odds = Rl.attackOdds(state, attackers, t.hex);
      if (odds.col < 5 && state.air[side] > 0 && !t.disrupted) {
        const ar = Rl.airStrike(state, side, t);
        if (ar) await hooks.air(ar);
        if (!Rl.alive(state, t)) continue;
        odds = Rl.attackOdds(state, attackers, t.hex);
      }
      if (odds.col < opts.minCol) continue;
      const res = Rl.resolveAttack(state, attackers, t.hex);
      if (!res) continue;
      skip.delete(t.id);
      await hooks.combat(res);
      if (res.vacated && state.phase !== 'over') {
        const adv = chooseAdvancer(state, res.survivors, t.hex);
        if (adv) {
          const mv = Rl.advance(state, adv, t.hex);
          if (mv) await hooks.moved(adv, mv.path);
        }
      }
    }
  }

  function replacements(state, side) {
    const Rl = R();
    while (state.rep[side] > 0) {
      const cands = state.units.filter(function (u) {
        return u.side === side && Rl.canReplace(state, u) && !Rl.hasAdjacentEnemy(state, u);
      });
      if (!cands.length) return;
      cands.sort(function (a, b) { return (Rl.type(b).steps - b.steps) - (Rl.type(a).steps - a.steps) || Rl.type(b).atk - Rl.type(a).atk; });
      Rl.replace(state, cands[0]);
    }
  }

  // ------------------------------------------------------------ Müttefik savunması
  function alTargetValue(state, t) {
    const Rl = R();
    const h = O.MAP.hexes[t.hex];
    const T = Rl.type(t);
    let v = 2 + (T.steps - t.steps) * 0.8;
    if (t.steps === 1) v += 1;
    if (!t.inSupply) v += 1.5;
    if (T.drop) v += 1.5; // Hollanda kalesine inen paraşütçüler
    if (h.city && h.city.vp) v += 1 + h.city.vp * 0.5; // kaybedilen şehri geri almak
    return v;
  }

  // Alman kontrolündeki alana uzaklık (cephe hattı = 1)
  function frontDistance(state) {
    const Rl = R(), map = O.MAP, n = map.hexes.length;
    const f = new Int32Array(n).fill(999);
    const q = [];
    for (let i = 0; i < n; i++) {
      if (!Rl.passable(map.hexes[i])) continue;
      if (state.owner[i] === 'DE') { f[i] = 0; q.push(i); }
    }
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      for (const nb of map.hexes[c].nbrs) {
        if (!Rl.passable(map.hexes[nb]) || f[nb] <= f[c] + 1) continue;
        f[nb] = f[c] + 1;
        q.push(nb);
      }
    }
    return f;
  }

  function alPositionScore(state, u, hex, ctx) {
    const Rl = R();
    const h = O.MAP.hexes[hex];
    const T = Rl.type(u);
    const fd = ctx.front[hex];
    let s = 1.6 * Math.abs(Math.min(fd, 30) - 1);
    if (fd === 0) s += 1.5;
    if (Rl.isRough(h)) s -= 0.6;
    if (h.river) s -= 0.7;
    if (h.fort) s -= 1;
    if (h.city && h.city.vp) s -= 0.4 + 0.25 * Math.min(h.city.vp, 6);
    if (h.city && h.city.vp && state.owner[hex] === 'AL' && fd <= 3 && !ctx.garrisoned.has(hex)) s -= 2 + Math.min(h.city.vp, 8) * 0.3;
    if (!ctx.sup[hex]) s += 4;
    // Paris'e giden yolu kapatmak: Paris'e yakın cephe daha önemli
    s += 0.06 * Rl.hexDist(hex, ctx.paris);
    // aşırı tehdit altındaki tek birlik olmaktan kaçın
    let threat = 0;
    for (const t of ctx.de) if (Rl.hexDist(t.hex, hex) <= 2) threat += (Rl.type(t).atk * t.steps) / Rl.type(t).steps;
    if (threat > 0) {
      const myDef = ((T.def * u.steps) / T.steps) * Rl.terrainDefMult(h, state).m;
      const r = threat / myDef;
      if (r > 2.5) s += (r - 2.5) * 1.5;
    }
    if (T.armor && Rl.isRough(h)) s += 0.5;
    return s;
  }

  // Dyle–Breda planı: birlikler belirlenen hatta doğru ilerler
  async function planMoves(state, hooks) {
    const Rl = R();
    for (const u of state.units.slice()) {
      if (u.side !== 'AL' || !u.plan || !Rl.alive(state, u)) continue;
      if (state.turn > Rl.DYLE_TURNS || Rl.hasAdjacentEnemy(state, u)) { delete u.plan; continue; }
      const target = Rl.nearestHex(state, u.plan[0], u.plan[1], function () { return true; });
      const tgt = target >= 0 ? target : u.hex;
      const r = Rl.reachable(state, u);
      let best = u.hex, bs = Rl.hexDist(u.hex, tgt);
      for (const hx of r.dests) {
        if (state.owner[hx] !== 'AL') continue;
        const d = Rl.hexDist(hx, tgt) + r.cost[hx] * 0.01;
        if (d < bs) { bs = d; best = hx; }
      }
      if (best !== u.hex) {
        const mv = Rl.moveUnit(state, u, best, r);
        if (mv) await hooks.moved(u, mv.path);
      }
      if (Rl.hexDist(u.hex, tgt) <= 0 || Rl.hasAdjacentEnemy(state, u)) delete u.plan;
    }
  }

  // Kuzeyde kuşatılan birlikler limanlara çekilir (tahliye)
  function pocketPorts(state) {
    const Rl = R();
    if (state.turn < Rl.EVAC_FIRST - 1 || state.turn > Rl.EVAC_LAST) return null;
    const ports = Rl.CHANNEL_PORTS.map(Rl.cityHex).filter(function (h) { return h >= 0 && state.owner[h] === 'AL'; });
    if (!ports.length) return null;
    return { ports: ports, main: Rl.computeSupply(state, 'AL', false, { noPorts: true }) };
  }

  async function alMoveLoop(state, hooks) {
    const Rl = R();
    const ctx = {
      front: frontDistance(state),
      sup: Rl.computeSupply(state, 'AL', true),
      de: state.units.filter(function (t) { return t.side === 'DE'; }),
      garrisoned: new Set(),
      paris: Rl.cityHex('Paris'),
    };
    const pocket = pocketPorts(state);
    for (const u of state.units) if (u.side === 'AL' && O.MAP.hexes[u.hex].city) ctx.garrisoned.add(u.hex);
    const movers = state.units.filter(function (u) {
      return u.side === 'AL' && (!u.attacked || Rl.type(u).armor) && !u.acted && u.mpLeft > 0 && !Rl.type(u).static;
    });
    movers.sort(function (a, b) { return ctx.front[a.hex] - ctx.front[b.hex]; });
    for (const u of movers) {
      if (!Rl.alive(state, u) || u.mpLeft <= 0) continue;
      const here = O.MAP.hexes[u.hex];
      const r = Rl.reachable(state, u);
      // Kuşatılmış birlik: en yakın limana
      if (pocket && (u.nat === 'FR' || u.nat === 'GB') && !pocket.main[u.hex]) {
        const dist = function (hx) { return Math.min.apply(null, pocket.ports.map(function (p) { return Rl.hexDist(p, hx); })); };
        let best = u.hex, bs = dist(u.hex);
        if (bs <= 2) continue;
        for (const hx of r.dests) { const d = dist(hx); if (d < bs) { bs = d; best = hx; } }
        if (best !== u.hex) { const mv = Rl.moveUnit(state, u, best, r); if (mv) await hooks.moved(u, mv.path); }
        continue;
      }
      // Tehdit altındaki hedef şehri tutan birlik yerinde kalır
      if (here.city && here.city.vp && ctx.front[u.hex] <= 2) continue;
      let best = u.hex;
      let bs = alPositionScore(state, u, u.hex, ctx) - 0.2 - 0.4 * u.entrench;
      for (const hx of r.dests) {
        const s = alPositionScore(state, u, hx, ctx);
        if (s < bs) { bs = s; best = hx; }
      }
      if (best !== u.hex) {
        if (here.city) ctx.garrisoned.delete(u.hex);
        const mv = Rl.moveUnit(state, u, best, r);
        if (mv) {
          if (O.MAP.hexes[best].city) ctx.garrisoned.add(best);
          await hooks.moved(u, mv.path);
          ctx.front = frontDistance(state);
        }
      }
    }
  }

  AI.runEnemyPhase = async function (state, hooks) {
    hooks = Object.assign({ moved: NOOP, combat: NOOP, air: NOOP }, hooks || {});
    if (state.phase !== 'AL') return;
    // Müttefik karşı taarruzları ancak açık üstünlükte (3:1; Zor'da 2:1, Kolay'da 4:1)
    const opts = { minCol: { kolay: 6, normal: 5, zor: 4 }[state.difficulty] || 5, value: alTargetValue, maxRatio: 4.5, filter: function (u) { return !u.plan; } };
    replacements(state, 'AL');
    await planMoves(state, hooks);
    await attackLoop(state, 'AL', hooks, opts);
    await alMoveLoop(state, hooks);
    await attackLoop(state, 'AL', hooks, opts);
  };

  // Müttefik oyuncu: 1. turda Dyle–Breda planındaki birlikler otomatik ilerler
  AI.runDylePlan = async function (state, hooks) {
    hooks = Object.assign({ moved: NOOP }, hooks || {});
    if (state.phase !== 'AL') return 0;
    const n = state.units.filter(function (u) { return u.side === 'AL' && u.plan; }).length;
    if (n) await planMoves(state, hooks);
    return n;
  };

  // ------------------------------------------------------------ Alman saldırısı (Müttefik oyuncunun rakibi, denge testleri)
  function deObjectiveField(state) {
    const Rl = R(), map = O.MAP, n = map.hexes.length;
    const occ = Rl.occupancy(state);
    const az = Rl.zoc(state, 'AL');
    const f = new Float64Array(n).fill(Infinity);
    const heap = new Rl.Heap();
    const push = function (i, w) { if (-w < f[i]) { f[i] = -w; heap.push(f[i], i); } };
    // Tarihî planın aşamaları: Sedan → Manş kıyısı → Dunkerque → Paris
    const t = state.turn;
    const stage = AI.stageTargets(t);
    for (const c of O.MAP.cities) {
      if (!c.vp || state.owner[c.hex] === 'DE') continue;
      let w = c.vp * 2;
      if (c.major) w = 20 + t * 3;
      if (stage[c.name]) w = Math.max(w, stage[c.name]);
      push(c.hex, w);
    }
    return finishField(f, heap, occ, az);
  }
  AI.stageTargets = function (t) {
    return t <= 3 ? { Sedan: 30, Charleville: 18, Dinant: 14, Rotterdam: 12, 'Lahey': 10, 'Liège': 8 }
      : t <= 6 ? { Abbeville: 32, Amiens: 22, Arras: 16, 'Saint-Quentin': 14, Boulogne: 12, Calais: 12, Sedan: 20 }
        : t <= 8 ? { Dunkerque: 30, Lille: 18, Calais: 14, Boulogne: 14, Ostende: 12, 'Brüksel': 12, Amiens: 16 }
          : { Paris: 70, Reims: 16, Compiègne: 14, Soissons: 12, Rouen: 10 };
  };
  function finishField(f, heap, occ, az) {
    const Rl = R(), map = O.MAP, n = map.hexes.length;
    const done = new Uint8Array(n);
    while (heap.size()) {
      const top = heap.pop(), d = top[0], cur = top[1];
      if (done[cur]) continue;
      done[cur] = 1;
      const ch = map.hexes[cur];
      let c = Rl.isRough(ch) ? 2 : 1;
      if (ch.river) c += 0.5;
      if (ch.fort === 2) c += 6;
      const o = occ[cur];
      if (o && o.side === 'AL') c += 4; else if (az[cur]) c += 1;
      for (const nb of ch.nbrs) {
        if (!Rl.passable(map.hexes[nb])) continue;
        if (d + c < f[nb]) { f[nb] = d + c; heap.push(f[nb], nb); }
      }
    }
    return f;
  }
  AI.runAutoGerman = async function (state, hooks) {
    hooks = Object.assign({ moved: NOOP, combat: NOOP, air: NOOP }, hooks || {});
    if (state.phase !== 'DE') return;
    const Rl = R();
    // Ağırlık merkezi: bu aşamanın en önemli, henüz alınmamış hedefi
    const st0 = AI.stageTargets(state.turn);
    let focus = -1, fw = -1;
    for (const name in st0) { const h = Rl.cityHex(name); if (h >= 0 && state.owner[h] !== 'DE' && st0[name] > fw) { fw = st0[name]; focus = h; } }
    const opts = { minCol: 4, maxRatio: 5, value: function (st, t) {
      const h = O.MAP.hexes[t.hex];
      let v = 2 + (h.city && h.city.vp ? Math.min(h.city.vp, 8) * 1.2 : 0) + (Rl.type(t).steps - t.steps) * 0.8;
      if (focus >= 0) v += Math.max(0, 8 - Rl.hexDist(t.hex, focus)) * 0.6;
      return v;
    } };
    replacements(state, 'DE');
    const moveAll = async function (filter) {
      const f = deObjectiveField(state);
      const sup = Rl.computeSupply(state, 'DE', true);
      const movers = state.units.filter(function (u) {
        return u.side === 'DE' && (!u.attacked || Rl.type(u).armor) && !u.acted && u.mpLeft > 0 && !Rl.type(u).static && filter(u);
      });
      for (const u of movers) {
        if (!Rl.alive(state, u) || state.phase === 'over') continue;
        const r = Rl.reachable(state, u);
        let best = u.hex, bs = f[u.hex] - 0.05;
        for (const hx of r.dests) {
          const sc = f[hx] + (sup[hx] ? 0 : 3);
          if (sc < bs) { bs = sc; best = hx; }
        }
        if (best !== u.hex) { const mv = Rl.moveUnit(state, u, best, r); if (mv) await hooks.moved(u, mv.path); }
      }
    };
    await moveAll(function (u) { return (Rl.type(u).armor || Rl.type(u).motor) && !Rl.hasAdjacentEnemy(state, u); });
    await attackLoop(state, 'DE', hooks, opts);
    await moveAll(function (u) { return Rl.type(u).armor || Rl.type(u).motor; });
    await attackLoop(state, 'DE', hooks, opts);
    await moveAll(function () { return true; });
    await attackLoop(state, 'DE', hooks, Object.assign({}, opts, { minCol: 3 }));
  };
})(Oyun);
