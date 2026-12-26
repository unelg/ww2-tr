// Fransa 1940 — kural testleri ve denge simülasyonu.
// Kullanım: node tests/sim.js [oyun_sayısı] [iz]
// Alman tarafını basit bir saldırı yapay zekâsı oynar; gerçek bir oyuncu daha iyisini yapabilmelidir.
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const assert = require('assert');

const ctx = vm.createContext({ console });
for (const f of ['geo.js', 'data.js', 'rules.js', 'ai.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8'), ctx, { filename: f });
}
const O = vm.runInContext('Oyun', ctx);
const R = O.Rules, M = O.MAP;

function structuralTests() {
  for (const c of M.cities) assert.ok(c.hex >= 0, 'şehir yerleşmedi: ' + c.name);
  for (const c of M.cities) assert.strictEqual(M.hexes[c.hex].country, c.country, 'şehir yanlış ülkede: ' + c.name);
  assert.ok(M.hexes.some((h) => h.fort === 2), 'Maginot yok');
  assert.ok(M.hexes.some((h) => h.drop), 'iniş bölgesi yok');
  assert.ok(M.hexes.some((h) => h.bridge), 'Albert Kanalı köprüsü yok');
  for (const n of ['Meuse', 'Somme', 'Seine', 'Ren', 'Albert Kanalı', 'Dyle']) assert.ok(M.hexes.some((h) => h.river === n), 'nehir yok: ' + n);
  // Kıta kara parçası tek parça olmalı
  const land = new Set(M.hexes.filter((h) => R.passable(h)).map((h) => h.i));
  const first = R.cityHex('Paris');
  const seen = new Set([first]); const q = [first];
  while (q.length) { const c = q.pop(); for (const nb of M.hexes[c].nbrs) if (land.has(nb) && !seen.has(nb)) { seen.add(nb); q.push(nb); } }
  const lost = [...land].filter((i) => !seen.has(i));
  assert.ok(lost.length <= 4, 'kopuk kara parçası: ' + lost.length + ' ' + lost.map((i) => M.hexes[i].lat.toFixed(2) + ',' + M.hexes[i].lon.toFixed(2)).join(' '));

  const st = R.newGame({ seed: 1 });
  const used = new Set();
  for (const u of st.units) {
    assert.ok(u.hex >= 0, 'birlik yerleşmedi: ' + u.name);
    assert.ok(!used.has(u.hex), 'üst üste birlik: ' + u.name);
    used.add(u.hex);
    const h = M.hexes[u.hex];
    if (u.side === 'DE' && !R.type(u).drop) assert.strictEqual(h.country, 'DE', 'Alman birliği sınır dışında: ' + u.name);
    if (u.side === 'AL') assert.notStrictEqual(h.country, 'DE', 'Müttefik birliği Almanya\'da: ' + u.name);
    if (u.nat === 'NL') assert.strictEqual(h.country, 'NL', u.name);
    if (u.nat === 'BE') assert.strictEqual(h.country, 'BE', u.name);
    if (R.type(u).drop) assert.ok(h.drop, 'paraşüt iniş bölgesi dışında');
  }
  const de = st.units.filter((u) => u.side === 'DE'), al = st.units.filter((u) => u.side === 'AL');
  console.log('Birlikler: Alman ' + de.length + ' (' + de.reduce((a, u) => a + u.steps, 0) + ' kademe), Müttefik ' + al.length + ' (' + al.reduce((a, u) => a + u.steps, 0) + ' kademe)');
  R.finishDeploy(st);
  assert.strictEqual(st.phase, 'DE');
  assert.strictEqual(st.turn, 1);
  assert.ok(st.air.DE > 0);
  for (const u of st.units) if (u.side === 'DE') assert.ok(u.inSupply || R.type(u).drop, 'ikmalsiz başlangıç: ' + u.name);
  // Ardennes yürüyüşü: panzer ormanda 1 MP
  const pz = st.units.find((u) => u.type === 'de_pz');
  const forest = M.hexes.find((h) => h.terrain === 'forest' && !h.river);
  assert.strictEqual(R.moveCost(st, pz, forest, forest), 1, 'Ardennes yürüyüşü yok');
  // Eben-Emael köprüleri ilk tur nehir avantajı vermez
  const br = M.hexes.find((h) => h.bridge);
  assert.ok(!R.terrainDefMult(br, st).mods.some((m) => m.indexOf('×1,25') >= 0 && m.indexOf(br.river) >= 0), 'köprü avantajı kalkmadı');
  assert.strictEqual(R.dateLabel(1), '10–12 Mayıs 1940');
  assert.strictEqual(R.dateLabel(8), '31 Mayıs – 2 Haziran 1940');
  assert.strictEqual(R.dateLabel(12), '12–14 Haziran 1940');
  R.endGermanPhase(st);
  assert.strictEqual(st.phase, 'AL');
  const planned = st.units.filter((u) => u.plan);
  assert.ok(planned.length >= 10, 'Dyle planı birlikleri yok');
  assert.ok(planned.every((u) => u.mpLeft >= R.type(u).mp * 2 - 1), 'Dyle yürüyüşü çift hareket değil');
  console.log('Yapı testleri: TAMAM');
}

async function eventTests() {
  // Paris'e giren Alman birliği oyunu bitirir
  const st = R.newGame({ seed: 2 });
  R.finishDeploy(st);
  const p = R.cityHex('Paris');
  st.units = st.units.filter((u) => u.hex !== p);
  const pz = st.units.find((u) => u.type === 'de_pz');
  pz.hex = M.hexes[p].nbrs.find((nb) => !R.unitAt(st, nb) && R.passable(M.hexes[nb]));
  pz.mpLeft = 5;
  const mv = R.moveUnit(st, pz, p);
  assert.ok(mv, 'Paris\'e girilemedi');
  assert.strictEqual(st.phase, 'over');
  assert.strictEqual(st.result.parisTurn, 1);
  assert.strictEqual(st.result.winner, 'DE');
  // Hollanda teslimi
  const s2 = R.newGame({ seed: 3 });
  R.finishDeploy(s2);
  // Rotterdam ve Lahey düştü, Almanya'ya kara bağlantısı var (Amsterdam garnizonu hâlâ direniyor)
  s2.units = s2.units.filter((u) => u.nat !== 'NL' || u.hex === R.cityHex('Amsterdam'));
  for (const h of M.hexes) if (h.country === 'NL' && R.hexDist(h.i, R.cityHex('Amsterdam')) > 1) s2.owner[h.i] = 'DE';
  R.endGermanPhase(s2);
  assert.ok(!s2.surrendered.NL, 'Hollanda 1. turda teslim olmamalı');
  s2.phase = 'DE'; s2.turn = 2;
  R.endGermanPhase(s2);
  assert.ok(s2.surrendered.NL, 'Hollanda teslim olmadı');
  assert.ok(!s2.units.some((u) => u.nat === 'NL'), 'Hollanda birlikleri kaldı');
  assert.ok(s2.stats.captured > 0);
  // Tahliye: Dunkerque yanında kuşatılmış İngiliz birliği
  const s3 = R.newGame({ seed: 4 });
  R.finishDeploy(s3);
  s3.turn = 6;
  const dk = R.cityHex('Dunkerque');
  const gb = s3.units.find((u) => u.nat === 'GB');
  s3.units = s3.units.filter((u) => u === gb || R.hexDist(u.hex, dk) > 3 || u.side === 'DE');
  gb.hex = M.hexes[dk].nbrs.find((nb) => R.passable(M.hexes[nb]) && !R.unitAt(s3, nb));
  // Cebi kuşat: Dunkerque çevresi dışındaki her şey Alman
  for (const h of M.hexes) if (R.passable(h) && R.hexDist(h.i, dk) > 2 && h.country !== 'DE') s3.owner[h.i] = 'DE';
  s3.phase = 'AL';
  R.endEnemyPhase(s3);
  assert.ok(!R.alive(s3, gb), 'tahliye edilmedi');
  assert.ok(s3.stats.evac >= 1);
  // Muharebe metni
  assert.strictEqual(R.describeCombat({ destroyed: true, defLost: 2, retreatedTo: -1, attLost: 0 }), 'Savunan imha edildi');
  // Uzatma: 15. tur sonunda Paris düşmediyse oyun sürdürülebilir, Paris düşerse biter
  const sx = R.newGame({ seed: 7 });
  R.finishDeploy(sx);
  sx.turn = sx.maxTurns;
  R.endGermanPhase(sx);
  R.endEnemyPhase(sx);
  assert.strictEqual(sx.phase, 'over', '15. tur sonunda oyun bitmeli');
  assert.ok(R.canContinue(sx), 'uzatma önerilmeli');
  assert.ok(R.continueWar(sx));
  assert.strictEqual(sx.turn, sx.maxTurns + 1);
  assert.strictEqual(sx.phase, 'DE');
  assert.ok(sx.extended && sx.result15);
  R.endGermanPhase(sx);
  assert.ok(sx.units.some((u) => u.name.indexOf('OKH yedeği') >= 0), 'uzatma takviyesi gelmeli');
  R.endEnemyPhase(sx);
  assert.ok(R.endWar(sx));
  assert.strictEqual(sx.phase, 'over');
  assert.ok(sx.result.score.parts.some((q) => q.label.indexOf('Uzatma') === 0), 'uzatma cezası skorda');
  assert.ok(!R.canContinue(sx), 'uzatma bir kez');

  // Hava saldırısı: aynı hedefe tekrar saldırı +1 alır, hamle sonunda sıfırlanır
  const sa = R.newGame({ seed: 9 });
  R.finishDeploy(sa);
  sa.air.DE = 10;
  const tgt = sa.units.find((u) => u.side === 'AL' && !R.type(u).static);
  const m0 = R.airMods(sa, 'DE', tgt).reduce((a, m) => a + m.v, 0);
  R.airStrike(sa, 'DE', tgt);
  const m1 = R.airMods(sa, 'DE', tgt).reduce((a, m) => a + m.v, 0);
  assert.strictEqual(m1, m0 + 1, 'tekrar saldırı +1');
  for (let k = 0; k < 5 && R.alive(sa, tgt); k++) { const r = R.airStrike(sa, 'DE', tgt); if (r.outcome === 'miss') assert.ok(R.AIR_MISS_TEXT[r.reason], 'ıska nedeni'); }
  R.endGermanPhase(sa);
  if (R.alive(sa, tgt)) assert.strictEqual(tgt.airHits, 0, 'hamle sonunda sıfırlanır');

  // İkmal: boş kalan Müttefik şehri yolu kesmez, düşmana komşu boş altıgen keser
  const ss = R.newGame({ seed: 3 });
  R.finishDeploy(ss);
  const sup = R.computeSupply(ss, 'DE');
  const zoc = R.supplyZoc(ss, 'AL');
  for (const h of M.hexes) if (zoc[h.i] && !R.unitAt(ss, h.i)) assert.ok(!sup[h.i], 'düşman kontrol bölgesi ikmali keser');
  // Paris düştükten sonra devam
  const sp = R.newGame({ seed: 11 });
  R.finishDeploy(sp);
  const ph = R.cityHex('Paris');
  sp.units = sp.units.filter((u) => u.hex !== ph);
  const pz2 = sp.units.find((u) => u.type === 'de_pz');
  pz2.hex = ph; R.setOwner(sp, ph, 'DE');
  assert.strictEqual(sp.phase, 'over');
  assert.ok(R.canContinue(sp) && R.canContinueAfterParis(sp), 'Paris sonrası devam önerilmeli');
  const before = sp.result.score.total;
  assert.ok(R.continueWar(sp));
  assert.strictEqual(sp.phase, 'DE');
  assert.ok(sp.resultParis && sp.parisContinued);
  R.endGermanPhase(sp); R.endEnemyPhase(sp);
  assert.strictEqual(sp.parisTurn, 1, 'düşüş tarihi korunur');
  assert.ok(R.endWar(sp));
  assert.strictEqual(sp.phase, 'over');
  assert.ok(!R.canContinue(sp), 'ikinci kez devam yok');
  if (R.parisTaken(sp)) assert.strictEqual(sp.result.winner, 'DE');
  // Müttefikler Paris'i geri alırsa berabere
  const sq = R.newGame({ seed: 12 }); R.finishDeploy(sq);
  sq.units = sq.units.filter((u) => u.hex !== ph); R.setOwner(sq, ph, 'DE'); R.continueWar(sq);
  R.setOwner(sq, ph, 'AL'); R.endWar(sq);
  assert.strictEqual(sq.result.winner, 'draw', 'Paris geri alınınca berabere');
  // Müttefik oyuncu: konuşlanma atlanır, zorluk ters çevrilir, skor Müttefik gözünden
  const sh = R.newGame({ seed: 5, human: 'AL', difficulty: 'kolay' });
  assert.strictEqual(sh.phase, 'DE');
  assert.strictEqual(sh.turn, 1);
  assert.strictEqual(R.diff(sh), R.DIFFICULTY.zor, 'Müttefik oyuncuda kolay = Müttefiklere elverişli');
  assert.strictEqual(R.airFor(sh, 'DE'), 5);
  R.endGermanPhase(sh);
  assert.ok(sh.units.some((u) => u.side === 'AL' && u.plan), 'Dyle planı yok');
  R.endEnemyPhase(sh);
  assert.ok(!sh.units.some((u) => u.plan), 'Müttefik oyuncuda plan 1. turdan sonra sürmemeli');
  sh.turn = 15; R.finish(sh);
  assert.strictEqual(sh.result.winner, 'AL', 'Paris dayanınca Müttefik zaferi');
  assert.ok(sh.result.score.total > 500, 'Müttefik skoru');
  assert.ok(!R.canContinue(sh), 'Müttefik oyuncuya uzatma yok');
  // İki oyuncu: konuşlanma Alman oyuncuda, hamle sahibi faza göre değişir, iki skor
  const s2p = R.newGame({ seed: 6, human: 'both' });
  assert.strictEqual(s2p.phase, 'deploy');
  R.finishDeploy(s2p);
  assert.strictEqual(R.human(s2p), 'DE');
  R.endGermanPhase(s2p);
  assert.strictEqual(R.human(s2p), 'AL');
  assert.ok(R.isHuman(s2p, 'DE') && R.isHuman(s2p, 'AL'));
  R.endEnemyPhase(s2p);
  assert.ok(!s2p.units.some((u) => u.plan), 'iki oyuncuda Dyle planı 1. turdan sonra sürmemeli');
  s2p.turn = 15; R.finish(s2p);
  assert.ok(s2p.result.score && s2p.result.scoreAL, 'iki skor');
  console.log('Olay testleri: TAMAM');
}

async function playGame(seed, difficulty, trace, human) {
  const st = R.newGame({ seed, difficulty, human });
  R.finishDeploy(st);
  let guard = 0;
  while (st.phase !== 'over' && guard++ < 40) {
    if (st.phase === 'DE') { await O.AI.runAutoGerman(st, {}); if (st.phase === 'DE') R.endGermanPhase(st); }
    if (st.phase === 'AL') { await O.AI.runEnemyPhase(st, {}); R.endEnemyPhase(st); }
    if (trace && st.phase !== 'over') {
      const cities = ['Sedan', 'Brüksel', 'Abbeville', 'Dunkerque', 'Amiens', 'Reims', 'Paris'].map((n) => n.slice(0, 4) + (st.owner[R.cityHex(n)] === 'DE' ? '✓' : '·')).join(' ');
      console.log(`  T${st.turn} VP=${R.germanVP(st)} DE=${st.units.filter((u) => u.side === 'DE').length} AL=${st.units.filter((u) => u.side === 'AL').length} kayıp DE/AL=${st.stats.lost.DE}/${st.stats.lost.AL} tahliye=${st.stats.evac} ${cities} NL=${st.surrendered.NL || '-'} BE=${st.surrendered.BE || '-'}`);
    }
  }
  return st;
}

async function balance(n, trace, human) {
  if (human === 'AL') console.log('Müttefik oyuncu ayarları (Müttefikleri yine yapay zekâ oynar):');
  for (const diff of ['kolay', 'normal', 'zor']) {
    const res = { DE: 0, AL: 0, draw: 0 };
    let vp = 0, sc = 0, pt = 0, pn = 0, nl = 0, be = 0, ev = 0, ld = 0, la = 0;
    const t0 = Date.now();
    for (let i = 0; i < n; i++) {
      const st = await playGame(700 + i, diff, trace && i === 0, human);
      assert.ok(st.result, 'sonuç yok');
      res[st.result.winner]++;
      vp += st.result.vp; sc += st.result.score.total;
      if (st.result.parisTurn) { pt += st.result.parisTurn; pn++; }
      nl += st.surrendered.NL || 16; be += st.surrendered.BE || 16; ev += st.stats.evac;
      ld += st.stats.lost.DE; la += st.stats.lost.AL;
    }
    console.log(`${diff}: Paris ${pn}/${n} (ort. tur ${pn ? (pt / pn).toFixed(1) : '-'}) · sonuç DE ${res.DE} / berabere ${res.draw} / AL ${res.AL} · VP ${(vp / n).toFixed(1)} · skor ${(sc / n).toFixed(0)} · NL teslim T${(nl / n).toFixed(1)} · BE teslim T${(be / n).toFixed(1)} · tahliye ${(ev / n).toFixed(1)} · kayıp DE ${(ld / n).toFixed(0)} AL ${(la / n).toFixed(0)} · ${((Date.now() - t0) / n / 1000).toFixed(2)} sn/oyun`);
  }
}

(async () => {
  structuralTests();
  await eventTests();
  const n = Number(process.argv[2] || 3);
  if (n > 0) await balance(n, process.argv[3] === 'iz');
  if (n > 0) await balance(n, process.argv[3] === 'iz', 'AL');
})().catch((e) => { console.error(e); process.exit(1); });
