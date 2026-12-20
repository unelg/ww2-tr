// Fransa 1940 — birlik türleri, 10 Mayıs 1940 savaş düzeni ve takviyeler.
// Alman zırhlı ve motorlu tümenleri tek tek, piyade kolordu ölçeğinde (2–3 tümen) gösterilir.
// Müttefik tarafında Fransız/İngiliz/Belçika kolorduları, mekanize ve zırhlı tümenler ayrıdır.
// Konumlar ve güçler tarihî kaynaklara dayanan yaklaşık değerlerdir.
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';

  O.VERSION = '0.3.1';
  O.GAME_ID = 'fransa-1940';

  // Her tur 3 gün: 1. tur = 10–12 Mayıs 1940
  O.START = { day: 10, month: 4, year: 1940 };
  O.DAYS_PER_TURN = 3;

  // drop: hava indirme · static: yerinden oynamaz · plan: Dyle planı yürüyüşü
  O.UNIT_TYPES = {
    de_inf: { side: 'DE', nat: 'DE', label: 'Piyade Kolordusu', atk: 6, def: 6, mp: 4, steps: 3, sym: 'inf' },
    de_agc: { side: 'DE', nat: 'DE', label: 'Piyade Kolordusu (C Ordular Grubu)', atk: 4, def: 6, mp: 3, steps: 3, sym: 'inf' },
    de_pz: { side: 'DE', nat: 'DP', label: 'Panzer Tümeni', atk: 6, def: 5, mp: 7, steps: 3, sym: 'arm', motor: true, armor: true },
    de_mot: { side: 'DE', nat: 'DP', label: 'Motorlu Piyade Tümeni', atk: 4, def: 4, mp: 6, steps: 2, sym: 'mech', motor: true },
    de_cav: { side: 'DE', nat: 'DE', label: 'Süvari Tümeni', atk: 3, def: 3, mp: 5, steps: 2, sym: 'cav' },
    de_fj: { side: 'DE', nat: 'DL', label: 'Paraşüt Tümeni', atk: 4, def: 3, mp: 3, steps: 2, sym: 'para', drop: true },
    de_ll: { side: 'DE', nat: 'DL', label: 'Hava İndirme Tümeni', atk: 3, def: 3, mp: 3, steps: 2, sym: 'para', drop: true },

    fr_inf: { side: 'AL', nat: 'FR', label: 'Kolordu', atk: 4, def: 6, mp: 3, steps: 3, sym: 'inf' },
    fr_b: { side: 'AL', nat: 'FR', label: 'Kolordu (B serisi yedek tümenler)', atk: 3, def: 4, mp: 3, steps: 3, sym: 'inf' },
    fr_dlm: { side: 'AL', nat: 'FR', label: 'Hafif Mekanize Tümen (DLM)', atk: 5, def: 4, mp: 6, steps: 2, sym: 'arm', motor: true, armor: true },
    fr_dcr: { side: 'AL', nat: 'FR', label: 'Zırhlı Tümen (DCR)', atk: 6, def: 4, mp: 5, steps: 2, sym: 'arm', motor: true, armor: true },
    fr_dlc: { side: 'AL', nat: 'FR', label: 'Hafif Süvari Tümeni (DLC)', atk: 3, def: 3, mp: 5, steps: 2, sym: 'cav' },
    fr_fort: { side: 'AL', nat: 'FR', label: 'Kale Bölgesi', atk: 1, def: 7, mp: 0, steps: 3, sym: 'gar', static: true },
    fr_gar: { side: 'AL', nat: 'FR', label: 'Garnizon', atk: 2, def: 5, mp: 0, steps: 2, sym: 'gar', static: true },
    gb_inf: { side: 'AL', nat: 'GB', label: 'Kolordu (BEF)', atk: 5, def: 6, mp: 4, steps: 3, sym: 'inf' },
    gb_div: { side: 'AL', nat: 'GB', label: 'Piyade Tümeni', atk: 3, def: 4, mp: 3, steps: 2, sym: 'inf' },
    gb_arm: { side: 'AL', nat: 'GB', label: 'Zırhlı Tümen', atk: 5, def: 3, mp: 6, steps: 2, sym: 'arm', motor: true, armor: true },
    be_inf: { side: 'AL', nat: 'BE', label: 'Kolordu', atk: 3, def: 5, mp: 3, steps: 3, sym: 'inf' },
    be_ca: { side: 'AL', nat: 'BE', label: 'Ardennes Avcıları', atk: 2, def: 4, mp: 3, steps: 2, sym: 'mtn', mountain: true },
    be_cav: { side: 'AL', nat: 'BE', label: 'Süvari Kolordusu', atk: 3, def: 3, mp: 5, steps: 2, sym: 'cav' },
    nl_inf: { side: 'AL', nat: 'NL', label: 'Kolordu', atk: 2, def: 4, mp: 3, steps: 3, sym: 'inf' },
    nl_lt: { side: 'AL', nat: 'NL', label: 'Hafif Tümen', atk: 2, def: 3, mp: 4, steps: 2, sym: 'cav' },
    nl_gar: { side: 'AL', nat: 'NL', label: 'Garnizon', atk: 1, def: 4, mp: 0, steps: 2, sym: 'gar', static: true },
  };

  O.NATION = {
    DE: { label: 'Alman', fill: '#5d646b', edge: '#2e3236', fg: '#ffffff' },
    DP: { label: 'Alman', fill: '#2f3337', edge: '#111315', fg: '#ffffff' },
    DL: { label: 'Alman (Luftwaffe)', fill: '#6f7d8c', edge: '#36404a', fg: '#ffffff' },
    FR: { label: 'Fransız', fill: '#2f58a3', edge: '#162c57', fg: '#ffffff' },
    GB: { label: 'İngiliz', fill: '#8c6d3c', edge: '#4a3818', fg: '#ffffff' },
    BE: { label: 'Belçika', fill: '#d1a52a', edge: '#6e5410', fg: '#1a1a1a' },
    NL: { label: 'Hollanda', fill: '#e07a2c', edge: '#7a3a0c', fg: '#ffffff' },
  };
  O.SIDE_NAME = { DE: 'Alman kuvvetleri', AL: 'Müttefik kuvvetleri' };

  // Alman başlangıç kuvvetleri (10 Mayıs 1940 şafak). drop birlikleri konuşlanmada yerleştirilir.
  O.DE_START = [
    // B Ordular Grubu — 18. Ordu (Hollanda)
    { type: 'de_cav', name: '1. Süvari Tümeni', lat: 52.62, lon: 7.25 },
    { type: 'de_inf', name: 'X. Kolordu (18. Ordu)', lat: 52.05, lon: 6.95 },
    { type: 'de_mot', name: 'SS-Verfügungs Tümeni', lat: 51.88, lon: 6.45 },
    { type: 'de_inf', name: 'XXVI. Kolordu (18. Ordu)', lat: 51.70, lon: 6.25 },
    { type: 'de_pz', name: '9. Panzer Tümeni', lat: 51.55, lon: 6.40 },
    { type: 'de_fj', name: '7. Paraşüt Tümeni', lat: 51.75, lon: 4.65 },
    { type: 'de_ll', name: '22. Hava İndirme Tümeni', lat: 52.05, lon: 4.35 },
    // B Ordular Grubu — 6. Ordu (Belçika, Maastricht geçidi)
    { type: 'de_inf', name: 'IV. Kolordu (6. Ordu)', lat: 51.30, lon: 6.30 },
    { type: 'de_inf', name: 'XI. Kolordu (6. Ordu)', lat: 51.05, lon: 6.20 },
    { type: 'de_pz', name: '3. Panzer Tümeni', lat: 50.95, lon: 6.35 },
    { type: 'de_pz', name: '4. Panzer Tümeni', lat: 50.85, lon: 6.20 },
    { type: 'de_mot', name: '20. Motorlu Tümen', lat: 51.05, lon: 6.55 },
    { type: 'de_inf', name: 'XXVII. Kolordu (6. Ordu)', lat: 50.75, lon: 6.35 },
    { type: 'de_inf', name: 'IX. Kolordu (6. Ordu)', lat: 50.60, lon: 6.40 },
    // A Ordular Grubu — 4. Ordu ve XV. Panzer Kolordusu (Hoth)
    { type: 'de_pz', name: '7. Panzer Tümeni (Rommel)', lat: 50.40, lon: 6.45 },
    { type: 'de_pz', name: '5. Panzer Tümeni', lat: 50.30, lon: 6.55 },
    { type: 'de_inf', name: 'II. Kolordu (4. Ordu)', lat: 50.50, lon: 6.60 },
    { type: 'de_inf', name: 'V. Kolordu (4. Ordu)', lat: 50.35, lon: 6.75 },
    { type: 'de_inf', name: 'VIII. Kolordu (4. Ordu)', lat: 50.20, lon: 6.85 },
    // A Ordular Grubu — Kleist Panzer Grubu ve 12. Ordu
    { type: 'de_pz', name: '6. Panzer Tümeni', lat: 50.15, lon: 6.35 },
    { type: 'de_pz', name: '8. Panzer Tümeni', lat: 50.05, lon: 6.50 },
    { type: 'de_pz', name: '2. Panzer Tümeni', lat: 49.95, lon: 6.40 },
    { type: 'de_pz', name: '1. Panzer Tümeni (Guderian)', lat: 49.85, lon: 6.50 },
    { type: 'de_pz', name: '10. Panzer Tümeni', lat: 49.75, lon: 6.55 },
    { type: 'de_mot', name: 'Großdeutschland Alayı', lat: 49.90, lon: 6.70 },
    { type: 'de_mot', name: '29. Motorlu Tümen', lat: 49.95, lon: 6.95 },
    { type: 'de_mot', name: '13. Motorlu Tümen', lat: 50.05, lon: 7.05 },
    { type: 'de_inf', name: 'III. Kolordu (12. Ordu)', lat: 50.10, lon: 6.75 },
    { type: 'de_inf', name: 'VI. Kolordu (12. Ordu)', lat: 49.80, lon: 6.80 },
    { type: 'de_inf', name: 'XVIII. Kolordu (12. Ordu)', lat: 50.05, lon: 7.30 },
    // A Ordular Grubu — 16. Ordu (Lüksemburg güneyi, Maginot karşısı)
    { type: 'de_inf', name: 'VII. Kolordu (16. Ordu)', lat: 49.65, lon: 6.65 },
    { type: 'de_inf', name: 'XIII. Kolordu (16. Ordu)', lat: 49.55, lon: 6.75 },
    { type: 'de_inf', name: 'XXIII. Kolordu (16. Ordu)', lat: 49.45, lon: 6.90 },
    // C Ordular Grubu — 1. ve 7. Ordu (Saar ve Ren)
    { type: 'de_agc', name: 'XII. Kolordu (1. Ordu)', lat: 49.25, lon: 7.00 },
    { type: 'de_agc', name: 'XXIV. Kolordu (1. Ordu)', lat: 49.20, lon: 7.40 },
    { type: 'de_agc', name: 'XXX. Kolordu (1. Ordu)', lat: 49.15, lon: 7.80 },
    { type: 'de_agc', name: 'XXV. Kolordu (7. Ordu)', lat: 48.70, lon: 8.15 },
  ];

  // Müttefik başlangıç kuvvetleri. plan: Dyle–Breda planında ilerleyeceği yer (1–2. tur).
  O.AL_START = [
    // Hollanda
    { type: 'nl_inf', name: 'II. Kolordu (Grebbe Hattı)', lat: 52.10, lon: 5.55 },
    { type: 'nl_inf', name: 'IV. Kolordu (Grebbe Hattı)', lat: 51.98, lon: 5.60 },
    { type: 'nl_inf', name: 'III. Kolordu (Peel-Raam)', lat: 51.62, lon: 5.80 },
    { type: 'nl_lt', name: 'Hafif Tümen', lat: 51.75, lon: 5.10 },
    { type: 'nl_inf', name: 'I. Kolordu (Hollanda kalesi)', lat: 52.15, lon: 4.50 },
    { type: 'nl_gar', name: 'Amsterdam garnizonu', at: 'Amsterdam' },
    { type: 'nl_gar', name: 'Rotterdam garnizonu', at: 'Rotterdam' },
    { type: 'nl_gar', name: 'Lahey garnizonu', at: 'Lahey' },
    // Belçika
    { type: 'be_inf', name: 'I. Kolordu (Albert Kanalı)', lat: 50.95, lon: 5.45 },
    { type: 'be_inf', name: 'II. Kolordu (Albert Kanalı)', lat: 51.10, lon: 5.05 },
    { type: 'be_inf', name: 'V. Kolordu (Albert Kanalı)', lat: 51.18, lon: 4.70 },
    { type: 'be_inf', name: 'III. Kolordu (Liège)', at: 'Liège' },
    { type: 'be_inf', name: 'VII. Kolordu (Namur)', at: 'Namur' },
    { type: 'be_inf', name: 'IV. Kolordu (Anvers)', at: 'Anvers' },
    { type: 'be_inf', name: 'VI. Kolordu (Gent)', at: 'Gent' },
    { type: 'be_cav', name: 'Süvari Kolordusu', lat: 50.95, lon: 4.70 },
    { type: 'be_ca', name: 'Ardennes Avcıları', lat: 50.20, lon: 5.65 },
    // Fransız 7. Ordu (Giraud) — Breda'ya
    { type: 'fr_dlm', name: '1. DLM (7. Ordu)', lat: 50.95, lon: 2.45, plan: [51.58, 4.95] },
    { type: 'fr_inf', name: 'XVI. Kolordu (7. Ordu)', lat: 50.95, lon: 2.80, plan: [51.35, 4.45] },
    { type: 'fr_inf', name: 'I. Kolordu (7. Ordu)', lat: 50.80, lon: 2.55, plan: [51.45, 4.65] },
    // İngiliz Seferi Kuvveti (Gort) — Dyle'a
    { type: 'gb_inf', name: 'İngiliz II. Kolordusu', lat: 50.70, lon: 3.15, plan: [50.92, 4.68] },
    { type: 'gb_inf', name: 'İngiliz I. Kolordusu', lat: 50.55, lon: 3.10, plan: [50.75, 4.62] },
    { type: 'gb_inf', name: 'İngiliz III. Kolordusu', lat: 50.60, lon: 2.85, plan: [50.85, 4.30] },
    // Fransız 1. Ordu (Blanchard) — Gembloux boşluğu
    { type: 'fr_dlm', name: '2. DLM (Süvari Kolordusu)', lat: 50.35, lon: 3.70, plan: [50.68, 5.05] },
    { type: 'fr_dlm', name: '3. DLM (Süvari Kolordusu)', lat: 50.25, lon: 3.85, plan: [50.58, 5.00] },
    { type: 'fr_inf', name: 'III. Kolordu (1. Ordu)', lat: 50.40, lon: 3.45, plan: [50.65, 4.68] },
    { type: 'fr_inf', name: 'IV. Kolordu (1. Ordu)', lat: 50.25, lon: 3.60, plan: [50.55, 4.72] },
    { type: 'fr_inf', name: 'V. Kolordu (1. Ordu)', lat: 50.15, lon: 3.75, plan: [50.45, 4.65] },
    // Fransız 9. Ordu (Corap) — Meuse (Namur–Givet–Mézières)
    { type: 'fr_inf', name: 'II. Kolordu (9. Ordu)', lat: 50.10, lon: 4.10, plan: [50.33, 4.88] },
    { type: 'fr_inf', name: 'XI. Kolordu (9. Ordu)', lat: 50.00, lon: 4.25, plan: [50.18, 4.86] },
    { type: 'fr_b', name: 'XLI. Kolordu (9. Ordu)', lat: 49.85, lon: 4.72 },
    { type: 'fr_dlc', name: '1. DLC (9. Ordu)', lat: 50.05, lon: 4.40, plan: [50.22, 5.30] },
    { type: 'fr_dlc', name: '4. DLC (9. Ordu)', lat: 49.95, lon: 4.55, plan: [50.00, 5.35] },
    { type: 'fr_dcr', name: '1. DCR', lat: 50.05, lon: 3.90 },
    // Fransız 2. Ordu (Huntziger) — Sedan
    { type: 'fr_b', name: 'X. Kolordu (2. Ordu, Sedan)', at: 'Sedan' },
    { type: 'fr_inf', name: 'XVIII. Kolordu (2. Ordu)', lat: 49.62, lon: 5.15 },
    { type: 'fr_inf', name: 'Sömürge Kolordusu (2. Ordu)', at: 'Montmédy' },
    { type: 'fr_dlc', name: '2. DLC (2. Ordu)', lat: 49.60, lon: 4.95, plan: [49.82, 5.45] },
    { type: 'fr_dlc', name: '5. DLC (2. Ordu)', lat: 49.50, lon: 5.20, plan: [49.72, 5.68] },
    // Genel karargâh yedekleri
    { type: 'fr_inf', name: 'XXI. Kolordu (3. DIM)', lat: 49.40, lon: 4.65 },
    { type: 'fr_dcr', name: '3. DCR', lat: 49.25, lon: 4.25 },
    { type: 'fr_dcr', name: '2. DCR', lat: 48.95, lon: 4.40 },
    { type: 'fr_gar', name: 'Paris Askerî Valiliği', at: 'Paris' },
    // 3., 4. ve 5. Ordu — Maginot Hattı kale bölgeleri ve arkadaki kolordular
    { type: 'fr_fort', name: 'Crusnes Kale Bölgesi', lat: 49.45, lon: 5.70 },
    { type: 'fr_fort', name: 'Thionville Kale Bölgesi', lat: 49.43, lon: 6.20 },
    { type: 'fr_fort', name: 'Boulay Kale Bölgesi', lat: 49.25, lon: 6.60 },
    { type: 'fr_fort', name: 'Saar Kale Bölgesi', lat: 49.10, lon: 7.00 },
    { type: 'fr_fort', name: 'Rohrbach Kale Bölgesi', lat: 49.08, lon: 7.25 },
    { type: 'fr_fort', name: 'Vosges Kale Bölgesi', lat: 49.03, lon: 7.60 },
    { type: 'fr_fort', name: 'Haguenau Kale Bölgesi', lat: 48.97, lon: 7.95 },
    { type: 'fr_fort', name: 'Ren Kale Bölgesi', lat: 48.60, lon: 7.75 },
    { type: 'fr_inf', name: 'XXIV. Kolordu (3. Ordu)', lat: 49.25, lon: 5.95 },
    { type: 'fr_inf', name: 'XLII. Kolordu (3. Ordu)', lat: 49.20, lon: 6.30 },
    { type: 'fr_inf', name: 'XX. Kolordu (4. Ordu)', lat: 48.95, lon: 6.75 },
    { type: 'fr_inf', name: 'XII. Kolordu (5. Ordu)', lat: 48.75, lon: 7.35 },
  ];

  // Takviyeler: turn o turun başında gelir. at: şehir adı (o taraf tutuyorsa) ya da lat/lon.
  // Alman takviyeleri doğu kenarından (Almanya'dan) ya da 'front' ile cepheye yakın ikmalli bir altıgene gelir.
  O.DE_REINF = [
    { turn: 3, type: 'de_inf', name: 'XXXVIII. Kolordu (Manstein)', at: 'front' },
    { turn: 3, type: 'de_inf', name: 'XXXX. Kolordu (2. Ordu)', at: 'front' },
    { turn: 4, type: 'de_inf', name: 'XXXXIV. Kolordu (2. Ordu)', at: 'front' },
    { turn: 5, type: 'de_inf', name: 'XXXXIII. Kolordu (9. Ordu)', at: 'front' },
    { turn: 6, type: 'de_inf', name: 'XXXXII. Kolordu (9. Ordu)', at: 'front' },
    { turn: 7, type: 'de_inf', name: 'XVII. Kolordu (OKH yedeği)', at: 'front' },
    { turn: 8, type: 'de_mot', name: 'SS-Totenkopf Tümeni', at: 'front' },
    { turn: 9, type: 'de_inf', name: 'I. Kolordu (OKH yedeği)', at: 'front' },
  ];
  O.AL_REINF = [
    { turn: 2, type: 'fr_dcr', name: '4. DCR (de Gaulle)', at: 'Laon' },
    { turn: 2, type: 'fr_inf', name: 'XXIII. Kolordu (6. Ordu)', lat: 49.42, lon: 4.00 },
    { turn: 3, type: 'fr_inf', name: 'VII. Kolordu (6. Ordu)', at: 'Soissons' },
    { turn: 3, type: 'fr_inf', name: '7. Ordu (Somme) kolordusu', at: 'Péronne', lat: 49.93, lon: 2.93 },
    { turn: 3, type: 'fr_gar', name: 'Paris savunma birlikleri', lat: 49.05, lon: 2.45 },
    { turn: 4, type: 'fr_inf', name: '7. Ordu (Amiens) kolordusu', at: 'Amiens' },
    { turn: 4, type: 'gb_arm', name: 'İngiliz 1. Zırhlı Tümeni', at: 'Rouen' },
    { turn: 5, type: 'fr_inf', name: '6. Ordu (Aisne) kolordusu', lat: 49.45, lon: 3.60 },
    { turn: 5, type: 'fr_inf', name: '10. Ordu (Abbeville) kolordusu', lat: 49.90, lon: 1.60 },
    { turn: 6, type: 'fr_inf', name: '4. Ordu (Champagne) kolordusu', lat: 49.30, lon: 4.40 },
    { turn: 6, type: 'fr_dcr', name: '2. DCR (yeniden kurulan)', lat: 49.35, lon: 2.40 },
    { turn: 7, type: 'fr_inf', name: 'Weygand Hattı: Oise kolordusu', lat: 49.50, lon: 2.95 },
    { turn: 8, type: 'gb_div', name: '51. (Highland) Tümeni', lat: 49.95, lon: 1.40 },
    { turn: 8, type: 'fr_inf', name: 'Kuzey Afrika tümenleri (Somme)', lat: 49.80, lon: 2.60 },
    { turn: 9, type: 'fr_inf', name: 'Paris Ordusu', at: 'Paris' },
    { turn: 9, type: 'fr_dlm', name: '2./3. DLM (yeniden kurulan)', lat: 49.10, lon: 2.20 },
    { turn: 10, type: 'fr_inf', name: 'Paris Ordusu (2. kolordu)', lat: 48.95, lon: 2.70 },
    { turn: 11, type: 'fr_inf', name: 'Loire\'dan gelen kolordu', lat: 48.50, lon: 2.20 },
  ];

  // Arşiv fotoğrafları (lisans ve kaynaklar README'de)
  O.PHOTOS = {
    march: {
      src: 'img/paris-1940.jpg',
      alt: 'Alman birlikleri Zafer Takı önünde, Paris, Haziran 1940',
      caption: 'Alman birlikleri Paris\'te, Haziran 1940',
      endCaption: '14 Haziran 1940: Alman birlikleri Zafer Takı önünde.',
      credit: 'Foto: Bundesarchiv, Bild 101I-126-0350-26A / Heinz Fremke / CC BY-SA 3.0 DE',
    },
    liberation: {
      src: 'img/kurtulus.jpg',
      alt: 'Paris halkı kurtarıcı askerleri karşılıyor',
      caption: 'Kurtuluş sevinci, Paris',
      endCaption: 'Paris düşmedi: şehir kurtarıcılarını sevinçle karşılıyor.',
      credit: 'Foto: Paris\'in kurtuluşu, Ağustos 1944 (kaynak doğrulanmadı)',
      pos: 'center 40%',
      portrait: true,
    },
  };
  O.MAX_TURNS = 15;           // 21–23 Haziran 1940
  O.HISTORICAL_PARIS_TURN = 12; // Paris 14 Haziran 1940'ta alındı
})(Oyun);
