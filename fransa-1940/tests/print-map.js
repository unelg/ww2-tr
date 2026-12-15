// Fransa 1940 — haritayı ASCII olarak yazdırır (geliştirme aracı).
'use strict';
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'geo.js'), 'utf8'), ctx);
const O = vm.runInContext('Oyun', ctx);
const M = O.MAP;
const mode = process.argv[2] || 'terrain';
for (let r = 0; r < M.rows; r++) {
  let line = r % 2 ? ' ' : '';
  for (let c = 0; c < M.cols; c++) {
    const h = M.hexes[r * M.cols + c];
    let ch = '.';
    if (h.terrain === 'sea') ch = '~';
    else if (h.terrain === 'uk') ch = 'E';
    else if (mode === 'country') ch = { FR: 'f', BE: 'b', NL: 'n', LU: 'l', DE: 'd' }[h.country];
    else {
      ch = h.terrain === 'forest' ? 'T' : h.terrain === 'hills' ? 'h' : '.';
      if (h.river) ch = h.terrain === 'forest' ? 'W' : '=';
      if (h.fort) ch = h.fort === 2 ? '#' : '+';
      if (h.drop) ch = 'p';
    }
    if (h.city && h.city.vp) ch = h.city.major ? '@' : 'o';
    line += ch + ' ';
  }
  console.log(String(r).padStart(2) + ' ' + line);
}
console.log('kara altıgen:', M.hexes.filter((h) => h.terrain !== 'sea' && h.terrain !== 'uk').length, 'toplam', M.hexes.length);
