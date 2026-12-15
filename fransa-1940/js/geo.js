// Fransa 1940 — coğrafya ve altıgen harita üretimi.
// Kıyılar, sınırlar, nehirler, ormanlar ve tahkimat hatları yaklaşık enlem/boylamlardan
// ~16 km genişliğindeki altıgenlere çevrilir. Değerler yaklaşıktır.
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';

  const SQRT3 = Math.sqrt(3);
  const G = {
    LON0: 0.9, LAT1: 53.15, KM_LON: 70.5, KM_LAT: 111.0,
    HEX_W: 16.0, COLS: 33, ROWS: 39,
  };
  G.HEX_SIZE = G.HEX_W / SQRT3;
  G.ROW_H = 1.5 * G.HEX_SIZE;
  G.toKm = function (lat, lon) { return { x: (lon - G.LON0) * G.KM_LON, y: (G.LAT1 - lat) * G.KM_LAT }; };
  G.toLatLon = function (x, y) { return { lat: G.LAT1 - y / G.KM_LAT, lon: G.LON0 + x / G.KM_LON }; };
  G.hexCenterKm = function (c, r) {
    return { x: G.HEX_W * (c + 0.5 * (r & 1)) + G.HEX_W / 2, y: G.ROW_H * r + G.HEX_SIZE };
  };
  const DIRS_EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
  const DIRS_ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];
  G.dirs = function (r) { return (r & 1) ? DIRS_ODD : DIRS_EVEN; };

  // Tüm noktalar [enlem, boylam].
  const DE_BORDER = [
    [53.6, 7.2], [52.65, 7.05], [52.4, 7.07], [52.24, 6.97], [52.1, 6.75], [51.9, 6.8], [51.85, 6.1],
    [51.75, 5.95], [51.55, 6.2], [51.25, 6.08], [51.0, 5.9], [50.9, 6.08], [50.75, 6.02], [50.55, 6.25],
    [50.32, 6.4], [50.13, 6.13], [50.03, 6.13], [49.82, 6.52], [49.47, 6.37], [49.15, 6.85], [49.2, 7.05],
    [49.1, 7.37], [49.05, 7.6], [48.97, 8.2], [48.8, 8.05], [48.6, 7.82], [48.0, 7.6],
  ];
  const GEO = {
    // Kuzey Denizi ve Manş: kıyı boyunca (güneybatıdan kuzeydoğuya), sonra açık denizden kapanır
    SEA: [
      [49.86, 0.0], [49.87, 0.9], [49.93, 1.08], [50.06, 1.38], [50.18, 1.55], [50.38, 1.56], [50.72, 1.59],
      [50.87, 1.58], [50.96, 1.85], [51.04, 2.37], [51.09, 2.55], [51.23, 2.92], [51.35, 3.22], [51.38, 3.40],
      [51.46, 3.52], [51.56, 3.44], [51.70, 3.68], [51.84, 3.88], [51.98, 4.12], [52.10, 4.26], [52.25, 4.43],
      [52.40, 4.56], [52.60, 4.63], [52.80, 4.67], [52.96, 4.73], [52.94, 4.82], [52.93, 5.04], [53.08, 5.33],
      [53.17, 5.42], [53.40, 5.60], [53.70, 5.60], [53.70, -1.0], [49.60, -1.0],
    ],
    // İngiltere (Kent ve Doğu Anglia): oyun dışı
    UK: [
      [50.70, 0.0], [50.77, 0.25], [50.85, 0.60], [50.92, 0.97], [51.08, 1.17], [51.13, 1.38], [51.38, 1.44],
      [51.47, 0.95], [51.50, 0.60], [51.55, 0.80], [51.62, 0.95], [51.78, 1.15], [51.95, 1.35], [52.10, 1.60],
      [52.48, 1.76], [52.65, 1.74], [52.93, 1.30], [52.97, 0.90], [53.10, 0.30], [53.30, 0.0],
    ],
    // IJsselmeer (Zuiderzee; 1940'ta Flevoland henüz kurutulmamıştı)
    LAKES: [[
      [52.93, 5.04], [52.77, 5.10], [52.70, 5.25], [52.64, 5.07], [52.50, 5.07], [52.40, 5.00], [52.33, 5.10],
      [52.30, 5.35], [52.35, 5.55], [52.45, 5.75], [52.56, 5.90], [52.70, 5.85], [52.84, 5.70], [52.88, 5.37],
      [53.05, 5.40], [53.08, 5.33],
    ]],
    DE: DE_BORDER.concat([[48.0, 10.0], [53.6, 10.0]]),
    LU: [[50.18, 6.03], [50.13, 6.13], [50.03, 6.13], [49.82, 6.52], [49.47, 6.37], [49.45, 5.83], [49.55, 5.82], [49.78, 5.75], [50.0, 5.82]],
    BE: [
      [51.37, 3.37], [51.37, 4.2], [51.43, 4.4], [51.48, 4.85], [51.45, 5.05], [51.25, 5.25], [51.15, 5.85],
      [50.76, 5.68], [50.75, 6.02], [50.55, 6.25], [50.32, 6.4], [50.13, 6.13], [50.18, 6.03], [50.0, 5.82],
      [49.78, 5.75], [49.55, 5.82], [49.53, 5.47], [49.70, 5.25], [49.79, 4.86], [50.10, 4.86], [50.15, 4.80],
      [49.98, 4.65], [49.97, 4.40], [50.03, 4.17], [50.30, 4.05], [50.35, 3.70], [50.50, 3.62], [50.70, 3.25],
      [50.80, 2.90], [50.72, 2.62], [50.95, 2.60], [51.09, 2.55], [51.30, 2.50], [51.45, 3.00],
    ],
    NL: [
      [51.45, 3.0], [53.6, 4.0], [53.6, 7.2], [52.65, 7.05], [52.4, 7.07], [52.24, 6.97], [52.1, 6.75], [51.9, 6.8],
      [51.85, 6.1], [51.75, 5.95], [51.55, 6.2], [51.25, 6.08], [51.0, 5.9], [50.9, 6.08], [50.75, 6.02],
      [50.76, 5.68], [51.15, 5.85], [51.25, 5.25], [51.45, 5.05], [51.48, 4.85], [51.43, 4.4], [51.37, 4.2], [51.37, 3.37],
    ],
    FORESTS: [
      // Ardennes ve Eifel
      [[50.45, 4.55], [50.50, 5.0], [50.48, 5.55], [50.55, 6.0], [50.55, 6.6], [50.40, 7.1], [50.10, 7.1],
        [49.95, 6.6], [49.88, 6.05], [49.80, 5.6], [49.73, 5.25], [49.76, 4.95], [49.83, 4.5], [49.93, 4.2], [50.20, 4.3]],
      // Kuzey Vosges
      [[48.35, 6.95], [48.60, 7.05], [48.85, 7.25], [49.05, 7.45], [49.05, 7.85], [48.85, 7.6], [48.60, 7.35], [48.35, 7.25]],
      // Argonne
      [[49.38, 4.88], [49.36, 5.08], [48.98, 5.12], [49.0, 4.92]],
      // Kara Orman (Ren'in doğusu)
      [[48.35, 8.15], [48.75, 8.25], [48.9, 8.55], [48.35, 8.55]],
    ],
    HILLS: [
      // Hunsrück ve Pfalz
      [[49.95, 7.05], [50.05, 7.7], [49.55, 7.95], [49.35, 7.55], [49.6, 7.1]],
      // Meuse sırtları (Verdun)
      [[49.32, 5.30], [49.30, 5.62], [48.85, 5.70], [48.88, 5.42]],
    ],
    // Nehirler: hex şeridi olarak işlenir (girişte +1 hareket, savunma ×1,25)
    RIVERS: [
      { name: 'Meuse', pts: [[48.35, 5.70], [48.76, 5.59], [48.90, 5.54], [49.16, 5.38], [49.49, 5.19], [49.70, 4.94], [49.77, 4.72], [49.88, 4.73], [49.99, 4.71], [50.14, 4.83], [50.26, 4.91], [50.47, 4.87], [50.52, 5.24], [50.63, 5.58], [50.85, 5.69], [51.19, 5.99], [51.37, 6.17], [51.70, 5.98], [51.76, 5.74], [51.76, 5.30], [51.73, 5.14], [51.71, 4.90], [51.68, 4.60], [51.72, 4.35], [51.80, 4.10]] },
      { name: 'Ren', pts: [[48.35, 7.73], [48.58, 7.80], [48.80, 8.00], [48.97, 8.23], [49.20, 8.38], [49.50, 8.45], [49.85, 8.35], [50.00, 8.25], [49.97, 7.90], [50.10, 7.75], [50.36, 7.60], [50.73, 7.10], [50.94, 6.96], [51.23, 6.78], [51.43, 6.75], [51.66, 6.62], [51.83, 6.25], [51.86, 6.10], [51.87, 5.95], [51.85, 5.86], [51.89, 5.43], [51.81, 5.25], [51.83, 4.97], [51.81, 4.67], [51.90, 4.48], [51.97, 4.13]] },
      { name: 'Lek', pts: [[51.89, 6.04], [51.98, 5.90], [51.95, 5.57], [51.99, 5.10], [51.95, 4.85], [51.90, 4.55]] },
      { name: 'IJssel', pts: [[51.96, 6.02], [52.14, 6.20], [52.25, 6.16], [52.51, 6.08], [52.56, 5.90]] },
      { name: 'Escaut', pts: [[50.17, 3.24], [50.36, 3.52], [50.60, 3.39], [50.85, 3.60], [51.05, 3.72], [51.03, 4.10], [51.22, 4.40], [51.35, 4.25], [51.42, 3.80], [51.44, 3.57]] },
      { name: 'Dyle', pts: [[50.68, 4.58], [50.88, 4.70], [51.03, 4.48]] },
      { name: 'Albert Kanalı', pts: [[51.23, 4.43], [51.17, 4.83], [51.07, 5.10], [50.95, 5.32], [50.94, 5.58], [50.82, 5.66], [50.68, 5.63]] },
      { name: 'Sambre', pts: [[50.28, 3.97], [50.41, 4.44], [50.47, 4.87]] },
      { name: 'Somme', pts: [[49.85, 3.29], [49.75, 3.07], [49.93, 2.93], [49.94, 2.72], [49.89, 2.30], [50.10, 1.83], [50.18, 1.63]] },
      { name: 'Oise', pts: [[49.92, 3.95], [49.90, 3.63], [49.66, 3.37], [49.58, 3.00], [49.42, 2.83], [49.26, 2.47], [49.05, 2.10], [48.99, 2.05]] },
      { name: 'Aisne', pts: [[49.09, 4.90], [49.40, 4.70], [49.51, 4.37], [49.43, 4.03], [49.40, 3.90], [49.38, 3.32], [49.42, 2.83]] },
      { name: 'Marne', pts: [[48.35, 5.15], [48.64, 4.95], [48.73, 4.59], [48.96, 4.36], [49.04, 3.95], [49.05, 3.40], [48.96, 2.88], [48.82, 2.42]] },
      { name: 'Seine', pts: [[48.49, 3.50], [48.38, 2.95], [48.54, 2.66], [48.85, 2.35], [48.93, 2.15], [48.99, 1.72], [49.09, 1.49], [49.25, 1.41], [49.44, 1.09], [49.43, 0.90]] },
      { name: 'Moselle', pts: [[48.35, 5.95], [48.68, 5.89], [48.90, 6.05], [49.12, 6.18], [49.36, 6.17], [49.47, 6.37], [49.75, 6.64], [49.92, 7.07], [50.15, 7.17], [50.36, 7.60]] },
      { name: 'Aa Kanalı', pts: [[50.99, 2.13], [50.75, 2.25], [50.64, 2.40], [50.53, 2.64], [50.53, 2.81]] },
    ],
    // Tahkimat hatları: country = yalnız o ülkedeki altıgenler
    FORT_LINES: [
      { name: 'Maginot Hattı', level: 2, country: 'FR', teeth: 1, pts: [[49.52, 5.35], [49.45, 5.65], [49.47, 5.95], [49.43, 6.20], [49.38, 6.45], [49.25, 6.62], [49.15, 6.75]] },
      { name: 'Maginot Hattı (Saar boşluğu)', level: 1, country: 'FR', teeth: 1, pts: [[49.15, 6.75], [49.08, 7.05]] },
      { name: 'Maginot Hattı', level: 2, country: 'FR', teeth: 1, pts: [[49.08, 7.05], [49.08, 7.25], [49.03, 7.60], [48.98, 7.90], [48.96, 8.15]] },
      { name: 'Ren tahkimatı', level: 1, country: 'FR', teeth: 1, pts: [[48.94, 8.12], [48.80, 8.0], [48.58, 7.78], [48.35, 7.70]] },
      { name: 'Grebbe Hattı', level: 1, country: 'NL', teeth: 1, pts: [[51.96, 5.58], [52.15, 5.55], [52.32, 5.52]] },
      { name: 'Peel-Raam Hattı', level: 1, country: 'NL', teeth: 1, pts: [[51.76, 5.72], [51.60, 5.80], [51.40, 5.85]] },
      { name: 'Yeni Hollanda Su Hattı', level: 1, country: 'NL', teeth: 1, pts: [[52.36, 5.06], [52.15, 5.13], [51.98, 5.05], [51.84, 4.97]] },
      { name: 'KW Hattı', level: 1, country: 'BE', teeth: 1, pts: [[51.10, 4.58], [50.88, 4.70], [50.72, 4.60]] },
    ],
    // Şehirler. vp: Alman hedef puanı · port: Müttefik ikmal limanı · fort: kale şehri
    CITIES: [
      { name: 'Paris', lat: 48.86, lon: 2.35, vp: 20, major: true, country: 'FR' },
      { name: 'Brüksel', lat: 50.85, lon: 4.35, vp: 4, country: 'BE', capital: true },
      { name: 'Anvers', lat: 51.22, lon: 4.40, vp: 3, country: 'BE', port: true, fort: 1 },
      { name: 'Amsterdam', lat: 52.37, lon: 4.90, vp: 3, country: 'NL', port: true, capital: true },
      { name: 'Rotterdam', lat: 51.92, lon: 4.48, vp: 2, country: 'NL', port: true },
      { name: 'Lahey', lat: 52.08, lon: 4.30, vp: 2, country: 'NL' },
      { name: 'Utrecht', lat: 52.09, lon: 5.12, vp: 1, country: 'NL' },
      { name: 'Liège', lat: 50.63, lon: 5.57, vp: 2, country: 'BE', fort: 1 },
      { name: 'Namur', lat: 50.47, lon: 4.87, vp: 1, country: 'BE', fort: 1 },
      { name: 'Gent', lat: 51.05, lon: 3.72, vp: 1, country: 'BE' },
      { name: 'Leuven', lat: 50.88, lon: 4.70, vp: 1, country: 'BE' },
      { name: 'Lille', lat: 50.63, lon: 3.06, vp: 2, country: 'FR' },
      { name: 'Dunkerque', lat: 51.03, lon: 2.37, vp: 3, country: 'FR', port: true, evac: true },
      { name: 'Calais', lat: 50.95, lon: 1.86, vp: 1, country: 'FR', port: true },
      { name: 'Boulogne', lat: 50.72, lon: 1.61, vp: 1, country: 'FR', port: true },
      { name: 'Ostende', lat: 51.22, lon: 2.92, vp: 1, country: 'BE', port: true },
      { name: 'Abbeville', lat: 50.10, lon: 1.83, vp: 2, country: 'FR' },
      { name: 'Amiens', lat: 49.89, lon: 2.30, vp: 2, country: 'FR' },
      { name: 'Arras', lat: 50.29, lon: 2.78, vp: 1, country: 'FR' },
      { name: 'Sedan', lat: 49.70, lon: 4.94, vp: 2, country: 'FR' },
      { name: 'Reims', lat: 49.26, lon: 4.03, vp: 2, country: 'FR' },
      { name: 'Laon', lat: 49.56, lon: 3.62, vp: 1, country: 'FR' },
      { name: 'Saint-Quentin', lat: 49.85, lon: 3.29, vp: 1, country: 'FR' },
      { name: 'Compiègne', lat: 49.42, lon: 2.83, vp: 1, country: 'FR' },
      { name: 'Rouen', lat: 49.44, lon: 1.09, vp: 2, country: 'FR' },
      { name: 'Soissons', lat: 49.38, lon: 3.32, vp: 1, country: 'FR' },
      { name: 'Beauvais', lat: 49.43, lon: 2.08, vp: 1, country: 'FR' },
      { name: 'Charleville', lat: 49.77, lon: 4.72, vp: 1, country: 'FR' },
      { name: 'Dinant', lat: 50.26, lon: 4.91, vp: 1, country: 'BE' },
      { name: 'Maastricht', lat: 50.85, lon: 5.69, vp: 1, country: 'NL' },
      { name: 'Breda', lat: 51.59, lon: 4.78, vp: 1, country: 'NL' },
      { name: 'Nijmegen', lat: 51.84, lon: 5.86, vp: 1, country: 'NL' },
      { name: 'Arnhem', lat: 51.98, lon: 5.91, vp: 1, country: 'NL' },
      { name: 'Lüksemburg', lat: 49.61, lon: 6.13, vp: 1, country: 'LU' },
      { name: 'Charleroi', lat: 50.41, lon: 4.44, vp: 1, country: 'BE' },
      { name: 'Mons', lat: 50.45, lon: 3.95, vp: 1, country: 'BE' },
      { name: 'Valenciennes', lat: 50.36, lon: 3.52, vp: 1, country: 'FR' },
      { name: 'Maubeuge', lat: 50.28, lon: 3.97, vp: 1, country: 'FR' },
      { name: 'Cambrai', lat: 50.17, lon: 3.24, vp: 1, country: 'FR' },
      { name: 'Châlons', lat: 48.96, lon: 4.36, vp: 1, country: 'FR' },
      { name: 'Verdun', lat: 49.16, lon: 5.38, vp: 2, country: 'FR', fort: 1 },
      { name: 'Metz', lat: 49.12, lon: 6.18, vp: 2, country: 'FR', fort: 1 },
      { name: 'Nancy', lat: 48.69, lon: 6.18, vp: 1, country: 'FR' },
      { name: 'Strazburg', lat: 48.58, lon: 7.75, vp: 1, country: 'FR' },
      { name: 'Eben-Emael', lat: 50.80, lon: 5.67, vp: 0, country: 'BE', eben: true },
      { name: 'Eindhoven', lat: 51.44, lon: 5.48, vp: 0, country: 'NL' },
      { name: 'Den Helder', lat: 52.95, lon: 4.76, vp: 0, country: 'NL' },
      { name: 'Vlissingen', lat: 51.45, lon: 3.58, vp: 0, country: 'NL' },
      { name: 'Brugge', lat: 51.21, lon: 3.22, vp: 0, country: 'BE' },
      { name: 'Wavre', lat: 50.72, lon: 4.61, vp: 0, country: 'BE' },
      { name: 'Gembloux', lat: 50.56, lon: 4.69, vp: 0, country: 'BE' },
      { name: 'Givet', lat: 50.14, lon: 4.83, vp: 0, country: 'FR' },
      { name: 'Montmédy', lat: 49.52, lon: 5.37, vp: 0, country: 'FR' },
      { name: 'Dieppe', lat: 49.92, lon: 1.08, vp: 0, country: 'FR', port: true },
      { name: 'Saint-Omer', lat: 50.75, lon: 2.25, vp: 0, country: 'FR' },
      { name: 'Château-Thierry', lat: 49.05, lon: 3.40, vp: 0, country: 'FR' },
      { name: 'Épernay', lat: 49.04, lon: 3.95, vp: 0, country: 'FR' },
      { name: 'Évreux', lat: 49.02, lon: 1.15, vp: 0, country: 'FR' },
      { name: 'Chartres', lat: 48.45, lon: 1.49, vp: 0, country: 'FR' },
      { name: 'Melun', lat: 48.54, lon: 2.66, vp: 0, country: 'FR' },
      { name: 'Rethel', lat: 49.51, lon: 4.37, vp: 0, country: 'FR' },
      { name: 'Hirson', lat: 49.92, lon: 4.08, vp: 0, country: 'FR' },
      { name: 'Aachen', lat: 50.78, lon: 6.08, vp: 0, country: 'DE' },
      { name: 'Köln', lat: 50.94, lon: 6.96, vp: 0, country: 'DE' },
      { name: 'Düsseldorf', lat: 51.23, lon: 6.78, vp: 0, country: 'DE' },
      { name: 'Trier', lat: 49.75, lon: 6.64, vp: 0, country: 'DE' },
      { name: 'Koblenz', lat: 50.36, lon: 7.60, vp: 0, country: 'DE' },
      { name: 'Saarbrücken', lat: 49.24, lon: 7.00, vp: 0, country: 'DE' },
      { name: 'Kaiserslautern', lat: 49.44, lon: 7.77, vp: 0, country: 'DE' },
      { name: 'Kleve', lat: 51.79, lon: 6.14, vp: 0, country: 'DE' },
      { name: 'Münster', lat: 51.96, lon: 7.63, vp: 0, country: 'DE' },
      { name: 'Prüm', lat: 50.21, lon: 6.42, vp: 0, country: 'DE' },
    ],
    // Alman hava indirme bölgesi merkezleri (Hollanda kalesi)
    DROP_CENTERS: [[51.92, 4.48], [52.08, 4.30], [51.70, 4.63], [51.81, 4.67]],
    LABELS: [
      { text: 'KUZEY DENİZİ', lat: 52.55, lon: 3.15, kind: 'sea' },
      { text: 'MANŞ', lat: 50.45, lon: 1.15, kind: 'sea', rot: -70 },
      { text: 'İNGİLTERE', lat: 51.85, lon: 1.15, kind: 'uk' },
      { text: 'IJsselmeer', lat: 52.62, lon: 5.45, kind: 'sea-small' },
      { text: 'FRANSA', lat: 48.55, lon: 4.6, kind: 'country' },
      { text: 'BELÇİKA', lat: 50.68, lon: 4.05, kind: 'country' },
      { text: 'HOLLANDA', lat: 52.55, lon: 6.2, kind: 'country' },
      { text: 'ALMANYA', lat: 51.3, lon: 7.7, kind: 'country' },
      { text: 'LÜKS.', lat: 49.85, lon: 6.0, kind: 'country-small' },
      { text: 'ARDENNES', lat: 50.05, lon: 5.25, kind: 'terrain', rot: -12 },
      { text: 'EIFEL', lat: 50.3, lon: 6.85, kind: 'terrain' },
      { text: 'VOSGES', lat: 48.6, lon: 7.15, kind: 'terrain', rot: -55 },
      { text: 'MAGINOT HATTI', lat: 49.32, lon: 6.95, kind: 'fortlabel', rot: -12 },
      { text: 'Somme', lat: 49.98, lon: 2.55, kind: 'river' },
      { text: 'Seine', lat: 49.18, lon: 1.62, kind: 'river' },
      { text: 'Marne', lat: 49.12, lon: 3.65, kind: 'river' },
      { text: 'Aisne', lat: 49.47, lon: 3.70, kind: 'river' },
      { text: 'Oise', lat: 49.72, lon: 3.10, kind: 'river' },
      { text: 'Meuse', lat: 50.05, lon: 4.95, kind: 'river' },
      { text: 'Ren', lat: 51.55, lon: 6.85, kind: 'river' },
      { text: 'Moselle', lat: 49.85, lon: 6.95, kind: 'river' },
      { text: 'Escaut', lat: 50.72, lon: 3.30, kind: 'river' },
    ],
  };
  G.GEO = GEO;

  function toKmList(pts) { return pts.map(function (p) { return G.toKm(p[0], p[1]); }); }
  function inPoly(p, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const a = poly[i], b = poly[j];
      if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
    }
    return inside;
  }
  G.inPoly = inPoly;

  // km koordinatındaki noktayı içeren altıgen (en yakın merkez)
  G.hexAtKm = function (x, y) {
    const r0 = Math.round((y - G.HEX_SIZE) / G.ROW_H);
    let best = -1, bd = Infinity;
    for (let r = r0 - 1; r <= r0 + 1; r++) {
      if (r < 0 || r >= G.ROWS) continue;
      const c0 = Math.round((x - G.HEX_W / 2) / G.HEX_W - 0.5 * (r & 1));
      for (let c = c0 - 1; c <= c0 + 1; c++) {
        if (c < 0 || c >= G.COLS) continue;
        const k = G.hexCenterKm(c, r);
        const d = (k.x - x) * (k.x - x) + (k.y - y) * (k.y - y);
        if (d < bd) { bd = d; best = r * G.COLS + c; }
      }
    }
    return best;
  };
  // Çizginin geçtiği altıgenler: kesintisiz bir şerit
  G.lineHexes = function (pts) {
    const out = [];
    const seen = new Set();
    const km = toKmList(pts);
    for (let i = 1; i < km.length; i++) {
      const a = km[i - 1], b = km[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const n = Math.max(1, Math.ceil(len / 1.5));
      for (let k = 0; k <= n; k++) {
        const hx = G.hexAtKm(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n);
        if (hx >= 0 && !seen.has(hx)) { seen.add(hx); out.push(hx); }
      }
    }
    return out;
  };

  G.buildMap = function () {
    const sea = toKmList(GEO.SEA);
    const uk = toKmList(GEO.UK);
    const lakes = GEO.LAKES.map(toKmList);
    const forests = GEO.FORESTS.map(toKmList);
    const hills = GEO.HILLS.map(toKmList);
    const countries = [['DE', toKmList(GEO.DE)], ['LU', toKmList(GEO.LU)], ['BE', toKmList(GEO.BE)], ['NL', toKmList(GEO.NL)]];

    const hexes = [];
    for (let r = 0; r < G.ROWS; r++) {
      for (let c = 0; c < G.COLS; c++) {
        const k = G.hexCenterKm(c, r);
        const ll = G.toLatLon(k.x, k.y);
        let terrain = 'clear', country = null;
        if (inPoly(k, uk)) terrain = 'uk';
        else if (inPoly(k, sea) || lakes.some(function (p) { return inPoly(k, p); })) terrain = 'sea';
        else {
          country = 'FR';
          for (const cp of countries) if (inPoly(k, cp[1])) { country = cp[0]; break; }
          if (forests.some(function (p) { return inPoly(k, p); })) terrain = 'forest';
          else if (hills.some(function (p) { return inPoly(k, p); })) terrain = 'hills';
        }
        const q = c - (r - (r & 1)) / 2;
        hexes.push({
          i: hexes.length, c: c, r: r, q: q, s: -q - r, x: k.x, y: k.y, lat: ll.lat, lon: ll.lon,
          terrain: terrain, country: country, coastal: false, river: null, fort: 0, fortLine: null,
          city: null, near: null, drop: false, bridge: false, nbrs: [], dirNbrs: [],
        });
      }
    }
    const idx = function (c, r) { return (c < 0 || r < 0 || c >= G.COLS || r >= G.ROWS) ? -1 : r * G.COLS + c; };
    const land = function (h) { return h.terrain !== 'sea' && h.terrain !== 'uk'; };
    for (const h of hexes) {
      h.dirNbrs = G.dirs(h.r).map(function (d) { return idx(h.c + d[0], h.r + d[1]); });
      h.nbrs = h.dirNbrs.filter(function (i) { return i >= 0; });
    }
    for (const h of hexes) {
      if (land(h)) h.coastal = h.nbrs.some(function (i) { return hexes[i].terrain === 'sea'; });
      // harita kenarı: Fransa'nın güney ve batı kenarı Müttefik ikmal kaynağıdır
      if (land(h) && h.country === 'FR' && (h.r >= G.ROWS - 1 || h.c === 0)) h.edge = true;
      if (land(h) && h.country === 'DE' && (h.c >= G.COLS - 1 || h.r === 0)) h.edge = true;
    }
    // Nehirler
    for (const rv of GEO.RIVERS) {
      for (const i of G.lineHexes(rv.pts)) {
        const h = hexes[i];
        if (land(h) && !h.river) h.river = rv.name;
      }
    }
    // Tahkimat hatları
    for (const f of GEO.FORT_LINES) {
      for (const i of G.lineHexes(f.pts)) {
        const h = hexes[i];
        if (!land(h) || h.country !== f.country) continue;
        if (f.level > h.fort) { h.fort = f.level; h.fortLine = f.name; }
      }
    }
    const nearestLand = function (lat, lon, pred) {
      const k = G.toKm(lat, lon);
      let best = null, bd = Infinity;
      for (const h of hexes) {
        if (!land(h) || (pred && !pred(h))) continue;
        const d = Math.hypot(h.x - k.x, h.y - k.y);
        if (d < bd) { bd = d; best = h; }
      }
      return best;
    };
    // Şehirler (önemliler önce)
    const cities = GEO.CITIES.map(function (c) { return Object.assign({}, c); })
      .sort(function (a, b) { return (b.vp - a.vp) || ((b.major ? 1 : 0) - (a.major ? 1 : 0)); });
    for (const city of cities) {
      const h = nearestLand(city.lat, city.lon, function (x) { return !x.city && x.country === city.country; });
      if (!h) continue;
      h.city = city;
      city.hex = h.i;
      if (city.fort && city.fort > h.fort) { h.fort = city.fort; h.fortLine = city.name + ' kaleleri'; }
    }
    // Eben-Emael çevresi: Albert Kanalı köprüleri 10 Mayıs'ta planörlerle ele geçirildi
    const eben = cities.find(function (c) { return c.eben; });
    if (eben) {
      for (const h of hexes) {
        if (land(h) && h.river && (h.i === eben.hex || hexes[eben.hex].nbrs.indexOf(h.i) >= 0)) h.bridge = true;
      }
    }
    // Hava indirme bölgesi
    for (const d of GEO.DROP_CENTERS) {
      const c = nearestLand(d[0], d[1], function (x) { return x.country === 'NL'; });
      for (const h of hexes) {
        if (!land(h) || h.country !== 'NL') continue;
        const dq = Math.max(Math.abs(h.q - c.q), Math.abs(h.r - c.r), Math.abs(h.s - c.s));
        if (dq <= 1) h.drop = true;
      }
    }
    const named = hexes.filter(function (h) { return h.city; });
    for (const h of hexes) {
      if (!land(h) || h.city) continue;
      let best = null, bd = Infinity;
      for (const n of named) {
        const d = Math.hypot(h.x - n.x, h.y - n.y);
        if (d < bd) { bd = d; best = n; }
      }
      if (best && bd < 30) h.near = best.city.name;
    }
    const byName = {};
    for (const c of cities) byName[c.name] = c;
    return { cols: G.COLS, rows: G.ROWS, hexes: hexes, cities: cities, cityByName: byName };
  };

  O.Geo = G;
  O.MAP = G.buildMap();
})(Oyun);
