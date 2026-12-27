// Fransa 1940 — arayüz, etkileşim ve oyun akışı.
var Oyun = globalThis.Oyun = globalThis.Oyun || {};
(function (O) {
  'use strict';
  const R = O.Rules, V = O.View;
  const SAVE_KEY = 'fransa-1940-kayit';
  const UI = {
    state: null, sel: null, reach: null, targets: new Set(), mode: 'normal', hover: -1,
    busy: false, speed: 1, lastCombatHex: -1, userZoomed: false, newsSeen: 0,
  };
  O.UI = UI;

  const $ = function (id) { return document.getElementById(id); };
  const esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  const delay = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  const num = function (v) { return (Math.round(v * 10) / 10).toString().replace('.', ','); };

  // ------------------------------------------------------------ yardımcılar
  // Oyuncunun tarafı ve rakip
  const me = function () { return R.human(UI.state); };
  const foe = function () { return R.foe(me()); };
  const myPhase = function (st) { return !!st && st.phase === R.human(st); };
  UI.me = me;
  const twoPlayer = function (st) { return R.mode(st || UI.state) === 'both'; };
  const SIDE_PLAYER = { DE: 'Alman oyuncu', AL: 'Müttefik oyuncu' };
  const SIDE_ARMY = { DE: 'Alman', AL: 'Müttefik' };
  const airName = function () { return me() === 'DE' ? 'Luftwaffe' : 'Müttefik hava kuvvetleri'; };
  // Günlük ve haber renkleri Alman gözünden yazılmıştır; Müttefik oyuncuda iyi/kötü yer değiştirir
  const kindFor = function (k) {
    if (me() !== 'AL') return k;
    return k === 'good' ? 'bad' : k === 'bad' ? 'good' : k;
  };
  UI.isDone = function (u) {
    const st = UI.state;
    if (!st || !myPhase(st) || u.side !== me()) return false;
    if (u.acted) return true;
    const T = R.type(u);
    const canMove = u.mpLeft > 0 && !T.static && (!u.attacked || T.armor);
    const canAttack = !u.attacked && R.hasAdjacentEnemy(st, u);
    return !canMove && !canAttack;
  };
  function readyAttackers(defHex) {
    const st = UI.state;
    return st.units.filter(function (u) {
      return u.side === me() && R.canAttack(st, u) && R.adjacent(u.hex, defHex);
    });
  }
  function computeTargets() {
    UI.targets = new Set();
    const st = UI.state;
    if (!myPhase(st)) return;
    if (UI.mode === 'air') {
      for (const u of st.units) if (u.side === foe()) UI.targets.add(u.id);
      return;
    }
    if (UI.sel && UI.sel.side === me() && R.canAttack(st, UI.sel)) {
      for (const nb of O.MAP.hexes[UI.sel.hex].nbrs) {
        const e = R.unitAt(st, nb);
        if (e && e.side === foe()) UI.targets.add(e.id);
      }
    }
  }
  function selectUnit(u) {
    UI.sel = u;
    const st = UI.state;
    UI.reach = (u && myPhase(st) && u.side === me()) ? R.reachable(st, u) : null;
    computeTargets();
    refresh();
  }
  function deselect() {
    UI.sel = null; UI.reach = null; UI.mode = 'normal';
    computeTargets();
    refresh();
  }
  function toast(msg, ms) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.add('hidden'); }, ms || 2200);
  }

  // ------------------------------------------------------------ modallar
  function openModal(html, onBind, kind) {
    UI.modalKind = kind || null;
    $('modalCard').innerHTML = html;
    $('modal').classList.remove('hidden');
    if (onBind) onBind($('modalCard'));
  }
  function closeModal() {
    UI.modalKind = null;
    $('modal').classList.add('hidden');
    $('modalCard').innerHTML = '';
  }
  UI.closeModal = closeModal;
  UI.showEnd = function () { showEnd(); };
  UI.showBoard = function () { showBoard(); };

  function hasSave() {
    try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; }
  }
  function save(silent) {
    if (!UI.state || UI.state.phase === 'over') return false;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(UI.state));
      if (!silent) toast('Oyun kaydedildi.');
      return true;
    } catch (e) {
      if (!silent) toast('Kayıt yapılamadı (tarayıcı depolaması kapalı olabilir).');
      return false;
    }
  }
  function load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const st = JSON.parse(raw);
      if (!st || st.version !== 1 || !Array.isArray(st.units)) return false;
      startWithState(st);
      toast('Kayıtlı oyun yüklendi.');
      return true;
    } catch (e) {
      toast('Kayıt okunamadı.');
      return false;
    }
  }

  function showIntro() {
    const canLoad = hasSave();
    openModal(
      '<h2>Fransa 1940</h2>' +
      '<p class="sub">Sarı Plan ve Kırmızı Plan · 10 Mayıs – 23 Haziran 1940 · sürüm ' + esc(O.VERSION) + '</p>' +
      '<p>10 Mayıs 1940 şafağında Alman ordusu Hollanda, Belçika ve Lüksemburg sınırlarını geçti. Müttefikler, Alman ana taarruzunun 1914\'teki gibi Belçika ovasından geleceğini düşünerek en iyi birliklerini Dyle hattına ve Breda\'ya gönderdi.</p>' +
      '<h3>Tarafınız</h3>' +
      '<div class="diff side-pick">' +
      '<label><input type="radio" name="side" value="DE" checked>Almanya<small>Hedef Paris. Ne kadar erken alırsanız o kadar yüksek puan; tarihte 14 Haziran\'da (12. tur) düştü. Müttefikleri yapay zekâ yönetir.</small></label>' +
      '<label><input type="radio" name="side" value="AL">Müttefikler<small>Fransız, İngiliz, Belçika ve Hollanda orduları. Paris\'i 15. turun sonuna kadar tutun; tarihte bu başarılamadı. Almanları yapay zekâ yönetir.</small></label>' +
      '<label><input type="radio" name="side" value="both">İki oyuncu<small>Aynı ekranda sırayla: biri Almanları, biri Müttefikleri yönetir. Zorluk Alman tarafına göre uygulanır (Kolay = Almanlar avantajlı). Skor tabloya yazılmaz.</small></label>' +
      '</div>' +
      '<p>Kuzeyde B Ordular Grubu Hollanda ve Belçika\'ya girer; panzer tümenlerinin çoğu ise A Ordular Grubu\'yla Ardennes ormanının arkasında bekler. Ardennes\'i geçip Sedan\'da Meuse\'ü aşmak, Manş kıyısına uzanmak ve kuzeydeki orduları kuşatmak tarihteki yoldur; ama planı siz yaparsınız.</p>' +
      '<p class="hint">Birlik konumları ve güçleri tarihî kaynaklara dayanan yaklaşık değerlerdir. Alman zırhlı ve motorlu tümenleri tek tek, piyade kolordu ölçeğinde gösterilir. Her tur 3 gündür.</p>' +
      '<h3>Zorluk</h3>' +
      '<div class="diff">' +
      '<label><input type="radio" name="diff" value="kolay">Kolay<small>Sizin tarafınız avantajlı (hava desteği, birlik dayanıklılığı)</small></label>' +
      '<label><input type="radio" name="diff" value="normal" checked>Normal<small>Tarihî ölçekte bir mücadele</small></label>' +
      '<label><input type="radio" name="diff" value="zor">Zor<small>Rakip taraf avantajlı</small></label>' +
      '</div>' +
      '<div class="row end">' +
      (canLoad ? '<button id="mLoad">Kayıtlı oyunu yükle</button>' : '') +
      '<button id="mBoard">Skor tablosu</button>' +
      '<button id="mOob">Savaş düzeni</button>' +
      '<button id="mRules">Kurallar</button>' +
      '<button id="mStart" class="primary">Harekâta hazırlan</button>' +
      '</div>',
      function (el) {
        el.querySelector('#mStart').onclick = function () {
          const d = el.querySelector('input[name=diff]:checked').value;
          const side = el.querySelector('input[name=side]:checked').value;
          closeModal();
          newGame(d, side);
        };
        el.querySelector('#mRules').onclick = function () { showHelp(showIntro); };
        el.querySelector('#mOob').onclick = function () { showOob(showIntro); };
        el.querySelector('#mBoard').onclick = function () { showBoard(showIntro); };
        const l = el.querySelector('#mLoad');
        if (l) l.onclick = function () { closeModal(); if (!load()) showIntro(); };
      },
      'intro'
    );
  }

  // 10 Mayıs 1940 kuvvetleri: tarihî rakamlar (yaklaşık) ve oyundaki karşılıkları
  function showOob(back) {
    const st = UI.state || V.state;
    const count = function (pred) {
      let n = 0, k = 0;
      for (const u of st.units) if (pred(u)) { n++; k += u.steps; }
      return n + ' pul · ' + k + ' kademe';
    };
    openModal(
      '<h2>Savaş düzeni: 10 Mayıs 1940</h2>' +
      '<p class="sub">Tarihî rakamlar yaklaşıktır; kaynaklar arasında farklar vardır.</p>' +
      '<table class="oob"><tr><th>Taraf</th><th>Tümen</th><th>Tank</th><th>Asker</th><th>Oyunda</th></tr>' +
      '<tr><td>Almanya</td><td class="num">≈ 141</td><td class="num">≈ 2.440</td><td class="num">≈ 3,3 milyon</td><td>' + esc(count(function (u) { return u.side === 'DE'; })) + '</td></tr>' +
      '<tr><td>Fransa (kuzeydoğu cephesi)</td><td class="num">≈ 104</td><td class="num">≈ 3.000</td><td class="num">≈ 2,2 milyon</td><td>' + esc(count(function (u) { return u.nat === 'FR'; })) + '</td></tr>' +
      '<tr><td>İngiliz Seferi Kuvveti</td><td class="num">10</td><td class="num">≈ 310</td><td class="num">≈ 400.000</td><td>' + esc(count(function (u) { return u.nat === 'GB'; })) + '</td></tr>' +
      '<tr><td>Belçika</td><td class="num">22</td><td class="num">≈ 270</td><td class="num">≈ 600.000</td><td>' + esc(count(function (u) { return u.nat === 'BE'; })) + '</td></tr>' +
      '<tr><td>Hollanda</td><td class="num">≈ 10</td><td class="num">≈ 1</td><td class="num">≈ 280.000</td><td>' + esc(count(function (u) { return u.nat === 'NL'; })) + '</td></tr>' +
      '</table>' +
      '<h3>Alman kuvvetleri</h3><ul>' +
      '<li><b>B Ordular Grubu (von Bock):</b> 18. Ordu Hollanda\'ya, 6. Ordu Maastricht üzerinden Belçika\'ya. 9. Panzer Tümeni Rotterdam\'a, XVI. Panzer Kolordusu (3. ve 4. Panzer) Gembloux\'ya yönelir. 7. Paraşüt ve 22. Hava İndirme tümenleri Hollanda kalesine iner.</li>' +
      '<li><b>A Ordular Grubu (von Rundstedt):</b> 4. Ordu ve Hoth\'un XV. Panzer Kolordusu (5. ve 7. Panzer) Dinant\'a; Kleist Panzer Grubu (Guderian\'ın XIX. Kolordusu: 1., 2., 10. Panzer; Reinhardt\'ın XXXXI. Kolordusu: 6., 8. Panzer) ve XIV. Motorlu Kolordu Sedan ve Monthermé\'ye; 12. ve 16. Ordular arkadan.</li>' +
      '<li><b>C Ordular Grubu (von Leeb):</b> 1. ve 7. Ordular Maginot Hattı karşısında.</li>' +
      '<li><b>Yedekler:</b> 2. ve 9. Ordular (OKH yedeği) 3. turdan itibaren cepheye gelir.</li></ul>' +
      '<h3>Müttefik kuvvetleri</h3><ul>' +
      '<li><b>Fransız 7. Ordu</b> (Giraud) kıyıdan Breda\'ya; <b>İngiliz Seferi Kuvveti</b> (Gort) Leuven–Wavre arasına; <b>Fransız 1. Ordu</b> (Blanchard) ve Süvari Kolordusu (2. ve 3. DLM) Gembloux boşluğuna ilerler (Dyle–Breda planı).</li>' +
      '<li><b>Fransız 9. Ordu</b> (Corap) Namur–Mézières arasında Meuse\'ü, <b>2. Ordu</b> (Huntziger) Sedan\'ı tutar. Sedan\'daki X. Kolordu\'nun tümenleri ikinci sınıf B serisi yedeklerdir.</li>' +
      '<li><b>3., 4. ve 5. Ordular</b> Maginot Hattı\'nda. Genel karargâh yedeğinde 1., 2. ve 3. Zırhlı Tümen (DCR); 4. DCR (de Gaulle) 2. turda kurulur.</li>' +
      '<li><b>Belçika ordusu</b> Albert Kanalı\'nda, Liège ve Namur kalelerinde; <b>Hollanda ordusu</b> Grebbe ve Peel-Raam hatlarında ve Hollanda kalesinde.</li>' +
      '<li>Fransız takviyeleri (6., 7. ve 10. Ordular, Paris Ordusu, İngiliz 1. Zırhlı ve 51. Highland tümenleri) Somme, Aisne ve Paris önüne gelir.</li></ul>' +
      '<div class="row end"><button id="oBack" class="primary">' + (back ? 'Geri' : 'Kapat') + '</button></div>',
      function (el) { el.querySelector('#oBack').onclick = function () { if (back) back(); else closeModal(); }; }
    );
  }

  // ------------------------------------------------------------ ortak skor tablosu
  const Board = O.Board;
  function boardStatusHtml() {
    if (Board.status === 'off') return '<p class="hint">Ortak skor tablosu yalnızca oyunun claude.ai\'deki sayfasında, oturum açıkken çalışır. Bu kopyada skorlar yalnızca bu tarayıcıda saklanır.</p>';
    if (Board.status === 'loading' && !Board.rows.length) return '<p class="hint">Skor tablosu yükleniyor…</p>';
    if (Board.status === 'slow') return '<p class="hint">Skor tablosuna şu an ulaşılamıyor; bağlantı gelince kendiliğinden güncellenecek.</p>';
    if (Board.status === 'error') return '<p class="hint">Skor tablosu açılamadı. Sayfayı daha sonra yeniden açmayı deneyin.</p>';
    return '';
  }
  function boardTableHtml(limit, withDelete) {
    const rows = Board.rows.slice(0, limit);
    if (!rows.length) return Board.status === 'ready' ? '<p class="hint">Henüz skor yok. İlk skoru siz ekleyin.</p>' : '';
    const diff = function (d) { return R.DIFFICULTY[d] ? R.DIFFICULTY[d].label : '—'; };
    const body = rows.map(function (r, i) {
      const me = r.id === Board.myId;
      return '<tr' + (me ? ' class="me"' : '') + '>' +
        '<td class="num">' + (i + 1) + '</td>' +
        '<td>' + esc(Board.nameOf(r.id)) + '</td>' +
        '<td class="num"><b>' + esc(r.total) + '</b></td>' +
        '<td>' + esc(r.rank || '') + '</td>' +
        '<td>' + esc(r.side === 'AL' ? 'Müttefik' : 'Alman') + '</td>' +
        '<td>' + esc(diff(r.difficulty)) + '</td>' +
        '<td class="wide-col">' + esc(r.outcome || '') + '</td>' +
        '<td class="num">' + esc(r.vp != null ? r.vp : '') + '</td>' +
        '<td class="wide-col">' + esc(r.version ? 'v' + r.version : '') + '</td>' +
        '<td class="wide-col">' + esc(String(r.at || '').slice(0, 10)) + '</td>' +
        (withDelete ? '<td>' + (me ? '' : '<button class="mini" data-del="' + esc(r.id) + '">Sil</button>') + '</td>' : '') +
        '</tr>';
    }).join('');
    return '<div class="table-wrap"><table class="board"><thead><tr><th>#</th><th>Oyuncu</th><th>Skor</th><th>Rütbe</th><th>Taraf</th><th>Zorluk</th>' +
      '<th class="wide-col">Sonuç</th><th>Puan</th><th class="wide-col">Sürüm</th><th class="wide-col">Tarih</th>' + (withDelete ? '<th></th>' : '') +
      '</tr></thead><tbody>' + body + '</tbody></table></div>';
  }
  function bindDeletes(el) {
    el.querySelectorAll('button[data-del]').forEach(function (b) {
      b.onclick = async function () {
        if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Emin misiniz?'; return; }
        b.disabled = true;
        if (!(await Board.remove(b.getAttribute('data-del')))) { b.textContent = 'Silinemedi'; }
      };
    });
  }
  function showBoard(back) {
    const mine = Board.myRow();
    openModal(
      '<h2>Ortak skor tablosu</h2>' +
      '<p class="sub">Her oyuncunun en iyi skoru · sürüm ' + esc(O.VERSION) + '</p>' +
      boardStatusHtml() +
      (mine ? '<p class="hint">Sizin en iyi skorunuz: <b>' + esc(mine.total) + '</b> (' + esc(mine.rank || '') + ') · ' + esc(mine.games || 1) + ' oyun</p>' : '') +
      boardTableHtml(100, Board.isOwner) +
      (Board.isOwner && Board.rows.length ? '<p class="hint">Sayfanın sahibi olarak istenmeyen kayıtları silebilirsiniz.</p>' : '') +
      '<div class="row end"><button id="bdBack" class="primary">' + (back ? 'Geri' : 'Kapat') + '</button></div>',
      function (el) {
        el.querySelector('#bdBack').onclick = function () { if (back) back(); else closeModal(); };
        bindDeletes(el);
      },
      'board'
    );
    UI.boardBack = back || null;
  }
  // Sonuç ekranındaki tablo bölümü
  function renderBoardSlot() {
    const slot = document.getElementById('boardSlot');
    const st = UI.state;
    if (!slot || !st || !st.result) return;
    if (twoPlayer(st)) { slot.innerHTML = '<p class="hint">İki oyunculu oyunların skoru ortak tabloya ve rekorlara yazılmaz.</p>'; return; }
    const sc = st.result.score;
    const key = st.seed + ':' + st.turn + ':' + sc.total;
    const sent = UI.boardSent && UI.boardSent[key];
    let action = '';
    if (Board.available()) {
      if (sent) action = '<p class="' + (sent.ok ? 'record' : 'hint') + '">' + esc(sent.text) + '</p>';
      else if (Board.canSubmit()) action = '<button id="bdSend" class="primary">Skoru ortak tabloya ekle</button>';
      else action = '<p class="hint">Skor eklemek için bu sayfada oturum açmış olmanız ve en az "Katkıda bulunan" erişiminiz olması gerekir.</p>';
    }
    slot.innerHTML = '<h3>Ortak skor tablosu</h3>' + boardStatusHtml() + action + boardTableHtml(5, false) +
      (Board.rows.length > 5 ? '<p><button id="bdAll" class="mini">Tüm tabloyu göster</button></p>' : '');
    const send = slot.querySelector('#bdSend');
    if (send) send.onclick = async function () {
      send.disabled = true;
      send.textContent = 'Gönderiliyor…';
      const res = await Board.submit(st);
      UI.boardSent = UI.boardSent || {};
      UI.boardSent[key] = res.ok
        ? { ok: true, text: res.improved ? 'Skorunuz ortak tabloya eklendi.' : 'Kaydedildi. Tablodaki en iyi skorunuz (' + res.best + ') daha yüksek olduğu için o kalıyor.' }
        : { ok: false, text: res.reason === 'denied' ? 'Bu sayfada skor yazma izniniz yok.' : res.reason === 'full' ? 'Skor tablosu dolu.' : 'Skor gönderilemedi, birazdan yeniden deneyin.' };
      if (!res.ok && res.reason === 'error') delete UI.boardSent[key];
      renderBoardSlot();
    };
    const all = slot.querySelector('#bdAll');
    if (all) all.onclick = function () { showBoard(showEnd); };
  }

  function showHelp(back) {
    const crt = R.CRT.map(function (row, i) {
      return '<tr><th>' + R.ODDS_LABEL[i] + '</th>' + row.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
    }).join('');
    openModal(
      '<h2>Kurallar</h2>' +
      '<p class="sub">Her tur 3 gündür (1. tur = 10–12 Mayıs). Her turda önce Almanlar, sonra Müttefikler oynar; siz hangi tarafı seçtiyseniz diğerini yapay zekâ yönetir. Oyun en geç 15. turda (21–23 Haziran) biter; Paris düştüğü anda Almanlar kazanır.</p>' +
      '<h3>Başlangıç</h3><ul>' +
      '<li>Konuşlanmada 7. Paraşüt ve 22. Hava İndirme tümenlerini yeşil iniş bölgesine (Rotterdam, Lahey, Dordrecht ve Moerdijk çevresi) indirin. İsterseniz kara birliklerinizi de sınır bölgesinde (sınıra en çok 5 altıgen) yeniden dizebilirsiniz.</li>' +
      '<li><b>Eben-Emael:</b> Planörle inen öncüler kaleyi ve Albert Kanalı köprülerini ele geçirdi; 1. turda bu köprülerin çevresindeki kanal savunma avantajı sağlamaz.</li></ul>' +
      '<h3>Hareket</h3><ul>' +
      '<li>Birliğinize tıklayın; beyaz altıgenlere gidebilir. Her altıgende tek birlik bulunabilir.</li>' +
      '<li>Maliyet: açık arazi 1, orman ve tepe 2 (motorlu birlikler +1), nehir ya da kanal geçişi +1. Hareket etmemiş birlik her zaman 1 altıgen gidebilir.</li>' +
      '<li><b>Ardennes yürüyüş planı:</b> 1. ve 2. turda Alman motorlu ve zırhlı birlikleri ormanı 1 hareketle geçer (titizlikle hazırlanmış yol ve trafik planı).</li>' +
      '<li><b>Kontrol bölgesi:</b> Düşmana komşu bir altıgene giren birlik o tur durur.</li>' +
      '<li><b>Dyle planı:</b> Müttefik birlikleri 1. ve 2. turda Belçika\'ya çift hızla ilerler. Hollanda ve Belçika birlikleri kendi ülkelerinden çıkmaz; Müttefikler Almanya\'ya girmez.</li></ul>' +
      '<h3>Saldırı</h3><ul>' +
      '<li>Birliğiniz seçiliyken kırmızı halkalı düşmana tıklayın. Düşmana komşu tüm hazır birlikleriniz saldırıya katılabilir. Saldıran birlik o tur bir daha hareket edemez.</li>' +
      '<li><b>Zırhlı yarma:</b> Panzerler saldırdıktan sonra kalan hareketlerinin 1 eksiğiyle ilerlemeye devam edebilir. Savunan çekilirse ya da yok olursa saldıranlardan biri boşalan altıgene ilerleyebilir.</li>' +
      '<li>Toplam saldırı ÷ savunma = oran; oran sütunu ve zar sonucu belirler.</li>' +
      '<li>Savunma çarpanları: orman ×1,4, tepe ×1,3, şehir ×1,25 (Paris ×1,5), nehir/kanal ×1,25, tahkimat ×1,5 (Grebbe, Peel-Raam, Su Hattı, KW hattı, Liège, Namur, Anvers, Verdun, Metz), Maginot Hattı ×2, mevzi ×1,15 / ×1,3.</li>' +
      '<li>Zırhlı birlikler ormana, tepeye ve şehre saldırırken ×0,6.</li></ul>' +
      '<table class="crt"><tr><th>Oran</th><th>1</th><th>2</th><th>3</th><th>4</th><th>5</th><th>6</th></tr>' + crt + '</table>' +
      '<p class="mods">A1/A2: saldıran 1/2 kademe kaybeder · EX: iki taraf 1\'er kademe · DR: savunan çekilir · D1: savunan 1 kademe · D1R/D2R: savunan 1/2 kademe kaybeder ve çekilir · –: sonuç yok</p>' +
      '<h3>İkmal, takviye, hava</h3><ul>' +
      '<li><b>İkmal:</b> Alman birlikleri Almanya\'ya; Müttefik birlikleri Paris\'e, Fransa\'nın güney ya da batı kenarına, Müttefik elindeki bir limana ya da teslim olmamış bir ülkenin başkentine bağlı olmalıdır. İkmal yolu düşman birliğinin bulunduğu altıgenden ve düşmana komşu boş altıgenden (kontrol bölgesi) geçemez; kendi birliğinizin bulunduğu altıgende düşman kontrol bölgesi yolu kesmez. Kale ve garnizonların kontrol bölgesi ikmali kesmez. Altıgenin kimin kontrolünde olduğu ikmal için önemli değildir. İkmal durumu hamle boyunca güncellenir; <b>İkmal haritası</b> düğmesi (S) ağı gösterir. İkmalsiz birlik: saldırı ×0,5, savunma ×0,75, hareket −1; üç tur üst üste ikmalsiz kalırsa her tur 1 kademe kaybeder.</li>' +
      '<li><b>Kontrol:</b> Turunuzun sonunda birliklerinize komşu, Müttefik birliğine komşu olmayan boş altıgenler sizin kontrolünüze geçer (şehirler hariç; şehirlere girmeniz gerekir).</li>' +
      '<li><b>Takviye:</b> Her tur 2 hak; hareket etmemiş, ikmalli, hasarlı birliğe +1 kademe. OKH yedeğindeki kolordular 3. turdan itibaren gelir.</li>' +
      '<li><b>Hava saldırısı (Luftwaffe):</b> Her tur 6 sorti (Kolay 7, Zor 5). Zar: 4–5 hedefi sarsar (saldırı/savunma ×0,7, mevzi −1), 6 ve üstü 1 kademe kaybettirir; 1–3\'te saldırı sonuçsuz kalır (Müttefik avcıları geri çevirir, uçaksavar dağıtır ya da hedef gizlenir). Açık arazi +1, orman ve tahkimat −1. Aynı hedefe aynı turdaki her yeni saldırı +1 alır (en çok +2). Önce hava saldırısı, sonra kara taarruzu yapmak etkilidir. Müttefik hava kuvvetleri de karşı taarruzlardan önce saldırabilir.</li></ul>' +
      '<h3>Tarihî olaylar</h3><ul>' +
      '<li><b>Hollanda teslim olur:</b> 2. turdan itibaren Rotterdam ve Lahey, Amsterdam ya da Utrecht\'ten biri sizdeyse ve Rotterdam\'ın Almanya\'yla kara bağlantısı varsa.</li>' +
      '<li><b>Belçika teslim olur:</b> Brüksel\'le birlikte Anvers, Gent, Brugge ya da Ostende\'den ikisi sizdeyse, 7. turdan sonra Brüksel sizdeyse ya da Belçika ordusu iki birliğe düştüyse. Teslim olan ordunun birlikleri esir sayılır.</li>' +
      '<li><b>Dinamo Harekâtı (6.–9. tur):</b> Ana Müttefik cephesiyle bağı kesilmiş ve Dunkerque, Calais, Boulogne ya da Ostende\'ye en çok 2 altıgen uzaklıktaki Fransız ve İngiliz birlikleri her Müttefik hamlesinin sonunda İngiltere\'ye tahliye edilir. Bu limanları erken almak tahliyeyi önler.</li>' +
      '<li><b>Paris açık şehir:</b> 8. turdan itibaren Paris\'e komşu iki Alman birliği varsa Fransız hükûmeti Paris\'i savunmaz; şehirdeki birlik çekilir ve Müttefikler Paris\'e girmez.</li></ul>' +
      '<h3>Sonuç ve skor</h3><ul>' +
      '<li>Paris\'i 9. tura kadar alırsanız <b>yıldırım zaferi</b>, 10–12. turda <b>zafer</b>, 13–15. turda <b>geç zafer</b>. Paris düşmezse 45 ve üzeri hedef puanı berabere, altı yenilgidir.</li>' +
      '<li><b>Paris\'ten sonra:</b> Paris düşünce oyun biter ve skor hesaplanır; isterseniz harekâtı tur sonuna kadar sürdürebilirsiniz. Paris\'in düşüş tarihi ve hız primi korunur, yeni hedefler ve kayıplar skora eklenir. Müttefikler Paris\'i geri alırsa sonuç berabereliğe döner.</li>' +
      '<li><b>Pervitin:</b> İlk ' + R.PERVITIN_TURNS + ' turda Alman askerleri uyarıcı ilaç Pervitin (metamfetamin) sayesinde neredeyse uykusuz ilerledi: zırhlı ve motorlu birlikler +2, piyade +1 hareket alır.</li>' +
      '<li><b>Kirpi savunması:</b> ' + R.HEDGEHOG_TURN + '. turdan (31 Mayıs) itibaren Weygand\'ın yeni taktiği devreye girer: Fransız birlikleri köy, orman ve nehir hatlarında her yönden savunur. Savunma ×1,2; şehir, orman, tepe ya da nehirde ×1,4. Müttefik takviyeleri tarihî ölçüde sınırlıdır, bu yüzden Fransız ordusu sayıca azalır ama kolay kırılmaz.</li>' +
      '<li><b>Uzatma:</b> 15. turun sonunda Paris düşmediyse isterseniz taarruzu sürdürebilirsiniz (tarih dışı senaryo). İki taraf da düzenli takviye alır; savaş Paris düşene, siz bitirene ya da en geç 30. tura kadar sürer. 15. turdan sonraki her tur skordan 40 puan düşer.</li>' +
      '<li><b>Skor:</b> Paris dışındaki hedef puanı × 15, Paris +500, Paris\'i 15. turdan önce aldığınız her tur +60, Müttefik kayıpları kademe başına +3, esirler kademe başına +1, Dunkerque\'den tahliye edilen her kademe −5, Alman kayıpları kademe başına −6; sonra zorluk çarpanı (Kolay ×0,75, Zor ×1,3). Rütbe: Albay, Tuğgeneral (850), Tümgeneral (1150), Korgeneral (1450), Orgeneral (1750), Mareşal (2100).</li></ul>' +
      '<h3>Fotoğraflar</h3><p class="hint">Büyük bir şehir düştüğünde ve Müttefikler bir şehri geri aldığında haritanın köşesinde birkaç saniye arşiv fotoğrafı görünür. ' + esc(O.PHOTOS.march.credit) + ' · ' + esc(O.PHOTOS.liberation.credit) + '</p>' +
      '<h3>Müttefikleri oynamak</h3><ul>' +
      '<li><b>Görev:</b> Paris\'i 15. turun sonuna kadar tutmak. Paris dayanırsa zafer kazanırsınız. Düşerse ne kadar geç düştüğü önemlidir: tarihten (12. tur) önce düşmesi ağır yenilgi, sonra düşmesi onurlu yenilgidir.</li>' +
      '<li><b>Dyle–Breda planı:</b> 1. turda 7. Ordu, BEF ve 1. Ordu emir gereği Belçika\'ya otomatik ilerler. 2. turdan itibaren bütün birlikleriniz sizin emrinizde.</li>' +
      '<li>Hollanda ve Belçika birlikleri kendi ülkelerinden çıkamaz. Fransız ve İngiliz birlikleri Almanya\'ya giremez. Kale bölgeleri ve garnizonlar yerinden oynamaz.</li>' +
      '<li><b>Hava:</b> Müttefik hava kuvvetleri ilk 4 turda 2, sonra 1 saldırı yapabilir. <b>Takviye:</b> Her tur 1 kademe (Kolay seviyede ilk 8 turda 2), yeni birlikler takvime göre Somme, Aisne ve Paris önüne gelir.</li>' +
      '<li><b>Dunkerque:</b> 6–9. turlarda ikmali kesilmiş Fransız ve İngiliz birliklerinizi elinizdeki bir Manş limanına en çok 2 altıgen yaklaştırın; hamlenizin sonunda İngiltere\'ye tahliye edilirler ve skora eklenirler.</li>' +
      '<li><b>Kirpi savunması</b> 8. turdan itibaren birliklerinizi güçlendirir. Köy, orman ve nehir hatlarında savunmak en iyisidir.</li>' +
      '<li><b>Skor:</b> Paris\'in dayandığı her tur +30, Paris sonuna kadar elinizdeyse +700, elde tutulan diğer hedefler ×5, Alman kademe kaybı ×4, Müttefik kademe kaybı ×−3, esir ×−1, tahliye ×4, zorluk çarpanı.</li></ul>' +
      '<h3>İki oyuncu</h3><p>Aynı ekranda sırayla oynanır. Her hamle değişiminde ekranı devretme perdesi çıkar; diğer oyuncu <b>Hazırım</b>\'a basınca hamlesine başlar. Haritada gizli bilgi yoktur. Zorluk Alman tarafına göre uygulanır. Sonuçta iki tarafın skoru ayrı ayrı hesaplanır; ortak tabloya yazılmaz.</p>' +
      '<h3>Kısayollar</h3><p><kbd>Enter</kbd> turu bitir · <kbd>N</kbd> sıradaki birlik · <kbd>B</kbd> hava saldırısı (bombardıman; tekrar basınca iptal) · <kbd>T</kbd> takviye · <kbd>S</kbd> ikmal haritası · <kbd>Esc</kbd> seçimi bırak · <kbd>+</kbd>/<kbd>−</kbd> yakınlaştır</p>' +
      '<h3>Harita göstergesi</h3><div class="legend">' +
      '<i style="background:#5d646b"></i><span>Alman piyadesi. Pul üzerindeki rakamlar tam güçteki saldırı-savunma-hareket değerleridir; sağdaki noktalar kalan kademeyi gösterir.</span>' +
      '<i style="background:#2f3337"></i><span>Alman panzer ve motorlu tümenleri</span>' +
      '<i style="background:#6f7d8c"></i><span>Luftwaffe hava indirme tümenleri</span>' +
      '<i style="background:#2f58a3"></i><span>Fransız ordusu</span>' +
      '<i style="background:#8c6d3c"></i><span>İngiliz Seferi Kuvveti</span>' +
      '<i style="background:#d1a52a"></i><span>Belçika ordusu</span>' +
      '<i style="background:#e07a2c"></i><span>Hollanda ordusu</span>' +
      '<i style="background:repeating-linear-gradient(45deg,#d6d3cb,#d6d3cb 3px,#9aa0a6 3px,#9aa0a6 5px)"></i><span>Alman kuvvetlerinin aldığı bölge</span>' +
      '<i style="background:#ece3c3;border:2px dashed #3a2e22"></i><span>Tahkimat (kalın kesikli: Maginot Hattı)</span>' +
      '<i style="background:#d4cfc2"></i><span>İngiltere (oyun dışı)</span>' +
      '</div>' +
      '<div class="row end"><button id="mBack" class="primary">Tamam</button></div>',
      function (el) {
        el.querySelector('#mBack').onclick = function () { if (back) back(); else closeModal(); };
      }
    );
  }

  function showMenu() {
    if (UI.busy) return;
    openModal(
      '<h2>Menü</h2>' +
      '<div class="row">' +
      '<button id="mNew" class="primary">Yeni oyun</button>' +
      (hasSave() ? '<button id="mLoad">Kayıtlı oyunu yükle</button>' : '') +
      (UI.state && UI.state.phase !== 'over' ? '<button id="mSave">Kaydet</button>' : '') +
      '<button id="mHelp">Kurallar</button><button id="mBoard">Skor tablosu</button>' +
      '<button id="mSpeed">Rakip hamlesi animasyon hızı: ' + (UI.speed === 1 ? 'Normal' : UI.speed > 1 ? 'Hızlı' : 'Yavaş') + '</button>' +
      '<button id="mClose">Kapat</button></div>',
      function (el) {
        el.querySelector('#mNew').onclick = function () { closeModal(); showIntro(); };
        const l = el.querySelector('#mLoad');
        if (l) l.onclick = function () { closeModal(); load(); };
        el.querySelector('#mSpeed').onclick = function () {
          UI.speed = UI.speed === 1 ? 3 : UI.speed === 3 ? 0.5 : 1;
          showMenu();
        };
        el.querySelector('#mClose').onclick = closeModal;
        const sv = el.querySelector('#mSave');
        if (sv) sv.onclick = function () { closeModal(); save(false); };
        el.querySelector('#mHelp').onclick = function () { showHelp(showMenu); };
        el.querySelector('#mBoard').onclick = function () { showBoard(showMenu); };
      }
    );
  }

  const BEST_KEY = 'fransa-1940-rekor';
  function readBest() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY) || 'null'); } catch (e) { return null; }
  }
  // En iyi skoru bu tarayıcıda saklar; yeni rekor ise true döner
  function recordBest(sc, st) {
    const best = readBest();
    if (best && best.total >= sc.total) return false;
    try {
      localStorage.setItem(BEST_KEY, JSON.stringify({
        total: sc.total, rank: sc.rank, difficulty: st.difficulty, side: R.human(st), turn: st.turn, date: new Date().toISOString().slice(0, 10),
      }));
    } catch (e) { return false; }
    return true;
  }

  function showEnd() {
    const st = UI.state;
    const r = st.result;
    if (!r) return;
    refresh(); // yan paneldeki devam düğmesi de güncellensin
    const sc = r.score || R.score(st);
    const canGoOn = R.canContinue(st);
    try {
      // Devam edilebilecek oyun kayıtlı kalır; biten oyunun kaydı silinir
      if (canGoOn) localStorage.setItem(SAVE_KEY, JSON.stringify(st));
      else localStorage.removeItem(SAVE_KEY);
    } catch (e) { /* yok say */ }
    hideNews();
    if (UI.photo) hidePhotoCard();
    const prevBest = readBest();
    const isRecord = !twoPlayer(st) && recordBest(sc, st);
    const best = readBest();
    const cls = r.winner === 'DE' ? 'DE' : r.winner === 'AL' ? 'AL' : 'draw';
    const parts = sc.parts.map(function (p) {
      return '<dt>' + esc(p.label) + '</dt><dd class="num">' + (p.value > 0 ? '+' : '') + p.value + '</dd>';
    }).join('') +
      (sc.mult !== 1 ? '<dt>Zorluk çarpanı (' + esc(R.DIFFICULTY[st.difficulty].label) + ')</dt><dd class="num">×' + String(sc.mult).replace('.', ',') + '</dd>' : '');
    const bestLine = isRecord
      ? '<p class="record">Yeni rekor!' + (prevBest ? ' Önceki en iyi: ' + prevBest.total : '') + '</p>'
      : best ? '<p class="hint">Bu tarayıcıdaki en iyi skor: <b>' + best.total + '</b> (' + esc(best.rank) + ', ' + esc(R.DIFFICULTY[best.difficulty] ? R.DIFFICULTY[best.difficulty].label : best.difficulty) + ')</p>' : '';
    const objs = R.objectives(st).map(function (o) {
      return '<span class="city-chip ' + (o.held ? 'DE' : 'AL') + (o.major ? ' major' : '') + '">' + (o.held ? '✓ ' : '✗ ') + esc(o.name) + ' ' + o.vp + '</span>';
    }).join('');
    const events = [];
    if (st.surrendered.NL) events.push('Hollanda ' + R.dayLabel(st.surrendered.NL) + ' haftasında teslim oldu (tarihte 14–15 Mayıs).');
    if (st.surrendered.BE) events.push('Belçika ' + R.dayLabel(st.surrendered.BE) + ' haftasında teslim oldu (tarihte 28 Mayıs).');
    if (st.stats.evac) events.push('Dunkerque ve Manş limanlarından ' + st.stats.evacUnits + ' Müttefik birliği (' + st.stats.evac + ' kademe) İngiltere\'ye tahliye edildi.');
    else events.push('Müttefik birliklerinden hiçbiri Manş limanlarından tahliye edilemedi.');
    openModal(
      '<h2>' + (r.parisTurn && !st.parisContinued ? 'Paris düştü: ' + esc(R.dateLabel(r.parisTurn)) : 'Harekât sona erdi: ' + esc(R.dateLabel(st.turn))) + '</h2>' +
      (st.parisContinued && st.resultParis ? '<p class="hint">Paris düştüğündeki sonuç: <b>' + esc(st.resultParis.title) + '</b> · ' + st.resultParis.vp + ' puan · skor ' + (st.resultParis.score ? st.resultParis.score.total : '—') + '</p>' : '') +
      '<p class="sub">' + (twoPlayer(st) ? 'İki oyuncu' : me() === 'AL' ? 'Müttefikler' : 'Almanya') + ' · ' + esc(R.DIFFICULTY[st.difficulty].label) + ' · ' + st.turn + '. tur' + (st.extended ? ' · uzatma (tarih dışı)' : '') + ' · sürüm ' + esc(O.VERSION) + '</p>' +
      (st.extended && st.result15 ? '<p class="hint">15. turun sonundaki sonuç: <b>' + esc(st.result15.title) + '</b> · ' + st.result15.vp + ' puan · skor ' + (st.result15.score ? st.result15.score.total : '—') + '</p>' : '') +
      endPhotoHtml(st, r) +
      '<div class="result-banner ' + cls + '">' + esc(r.title) + ' · ' + r.vp + '/' + R.maxVP() + ' puan</div>' +
      (canGoOn ? '<div class="go-on-top"><span>' + (R.canContinueAfterParis(st) ? (me() === 'AL' ? 'Direnişi ' + st.maxTurns + '. tura kadar sürdürüp Paris\'i geri almayı deneyebilirsiniz.' : 'Harekâtı ' + (st.extended ? R.EXT_MAX_TURNS : st.maxTurns) + '. tura kadar sürdürebilirsin.') : 'Taarruzu uzatmada sürdürebilirsin (tarih dışı).') + '</span>' +
        '<button id="mGoOnTop" class="primary">' + goOnLabel(st) + '</button></div>' : '') +
      '<p>' + esc(r.text) + '</p>' +
      '<ul class="rule-flags">' + events.map(function (e) { return '<li>' + esc(e) + '</li>'; }).join('') + '</ul>' +
      '<div class="cities compact">' + objs + '</div>' +
      (twoPlayer(st) && r.scoreAL ? twoScores(sc, r.scoreAL, parts) :
      '<div class="score-box"><div><div class="mods">Skor</div><div class="score-big">' + sc.total + '</div></div>' +
      '<div><div class="mods">Rütbe</div><div class="score-rank">' + esc(sc.rank) + '</div></div></div>' +
      bestLine +
      '<dl class="stats score-parts">' + parts + '</dl>') +
      '<dl class="stats">' +
      '<dt>Alman kayıpları</dt><dd>' + st.stats.lost.DE + ' kademe, ' + st.stats.destroyed.DE + ' birlik</dd>' +
      '<dt>Müttefik kayıpları</dt><dd>' + st.stats.lost.AL + ' kademe, ' + st.stats.destroyed.AL + ' birlik; ' + st.stats.captured + ' kademe esir</dd>' +
      '</dl>' +
      '<div id="boardSlot" class="board-slot"></div>' +
      '<p class="history">' + esc(R.HISTORY_NOTE) + '</p>' +
      (canGoOn && R.canContinueAfterParis(st) && me() === 'DE' ? '<p class="hint">İstersen harekâtı sürdürebilirsin: Fransız ordusu Loire\'ın güneyinde direnmeye devam ediyor. Harekât ' + (st.extended ? R.EXT_MAX_TURNS : st.maxTurns) + '. turun sonuna kadar sürer. Paris\'in düşüş tarihi ve hız primi korunur; aldığın her yeni hedef ve verdirdiğin kayıplar skoru artırır. Ama Müttefikler Paris\'i geri alırsa zafer berabereliğe döner.</p>' : '') +
      (canGoOn && !R.canContinueAfterParis(st) ? '<p class="hint">İsterseniz taarruzu sürdürebilirsiniz. Tarihte Fransa 22 Haziran\'da ateşkes imzaladı; devam etmek tarih dışı bir senaryodur. İki taraf da düzenli takviye alır; savaş Paris düşene, siz bitirene ya da en geç ' + esc(R.dateLabel(R.EXT_MAX_TURNS)) + '\'a kadar sürer. 15. turdan sonraki her tur skordan ' + R.EXT_TURN_PENALTY + ' puan düşer.</p>' : '') +
      '<div class="row end"><button id="mMap">Haritaya bak</button>' +
      (canGoOn ? '<button id="mGoOn" class="primary">' + goOnLabel(st) + '</button><button id="mNew">Yeni oyun</button>'
        : '<button id="mNew" class="primary">Yeni oyun</button>') + '</div>',
      function (el) {
        el.querySelector('#mNew').onclick = function () { closeModal(); showIntro(); };
        el.querySelector('#mMap').onclick = closeModal;
        el.querySelectorAll('#mGoOn, #mGoOnTop').forEach(function (b) { b.onclick = function () { closeModal(); goOn(); }; });
      },
      'end'
    );
    renderBoardSlot();
  }

  // İki oyunculu oyunda iki tarafın skoru yan yana
  function twoScores(de, al, deParts) {
    const alParts = al.parts.map(function (p) {
      return '<dt>' + esc(p.label) + '</dt><dd class="num">' + (p.value > 0 ? '+' : '') + p.value + '</dd>';
    }).join('');
    return '<div class="score-box">' +
      '<div><div class="mods">Alman oyuncu</div><div class="score-big">' + de.total + '</div><div class="score-rank">' + esc(de.rank) + '</div></div>' +
      '<div><div class="mods">Müttefik oyuncu</div><div class="score-big">' + al.total + '</div><div class="score-rank">' + esc(al.rank) + '</div></div></div>' +
      '<details><summary>Skor ayrıntıları</summary><h3>Alman</h3><dl class="stats score-parts">' + deParts + '</dl>' +
      '<h3>Müttefik</h3><dl class="stats score-parts">' + alParts + '</dl></details>';
  }
  function goOnLabel(st) {
    if (!R.canContinueAfterParis(st)) return 'Taarruza devam et ▶';
    return R.mode(st) === 'AL' ? 'Direnişe devam et ▶' : 'Harekâta devam et ▶';
  }
  function goOn() {
    const st = UI.state;
    if (!R.continueWar(st)) return;
    UI.sel = null; UI.reach = null;
    save(true);
    refresh();
    showNews();
    computeTargets();
    toast(st.turn + '. Tur — ' + R.dateLabel(st.turn) + (st.parisContinued && !st.extended ? (me() === 'AL' ? '. Paris düştü, direniş sürüyor.' : '. Paris alındı, harekât sürüyor.') : '. Taarruz sürüyor.'), 2600);
    // Paris Alman hamlesinde düştü: Müttefik oyuncuda Alman yapay zekâsı hamlesini tamamlar
    if (st.phase === foe()) runEnemy();
  }

  // Cephe haberleri: teslimler, tahliye, açık şehir. Haritanın üzerine değil yan paneldeki kutuya
  // yazılır; haritada yalnızca kısa bir bildirim çıkar. Oyun akışını durdurmaz.
  function showNews(then) {
    const st = UI.state;
    const fresh = st.news.slice(UI.newsSeen);
    UI.newsSeen = st.news.length;
    // Yeni haber yoksa eski haberler kalkar
    UI.newsItems = fresh.length && st.phase !== 'over' ? fresh : [];
    UI.newsTurn = st.turn;
    renderNewsBar(true);
    if (UI.newsItems.length) {
      const sideBelow = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
      toast('Cepheden haber: ' + UI.newsItems.map(function (n) { return n.title; }).join(' · ') + (sideBelow ? ' (ayrıntı haritanın altında)' : ''), 3200);
    }
    if (then) then();
    return false;
  }
  function renderNewsBar(fresh) {
    const bar = $('newsBox');
    const items = UI.newsItems || [];
    if (!items.length || !UI.state) { bar.classList.add('hidden'); bar.classList.remove('fresh'); bar.innerHTML = ''; return; }
    bar.innerHTML = '<div class="news-head"><h3>Cepheden haberler</h3> <span class="mods">' + esc(R.dateLabel(UI.newsTurn)) + '</span>' +
      '<button id="newsX" class="news-x" title="Kapat" aria-label="Kapat">×</button></div>' +
      '<ul class="news-list">' + items.map(function (n) {
        return '<li class="' + esc(kindFor(n.kind)) + '"><b>' + esc(n.title) + '</b>' + esc(n.text) + '</li>';
      }).join('') + '</ul>';
    bar.classList.remove('hidden');
    if (fresh) { bar.classList.remove('fresh'); void bar.offsetWidth; bar.classList.add('fresh'); }
    $('newsX').onclick = hideNews;
  }
  function hideNews() { UI.newsItems = []; renderNewsBar(); }

  // ------------------------------------------------------------ fotoğraf kartı
  // Şehir el değiştirdiğinde haritanın sol alt köşesinde birkaç saniye görünen, tıklamayı
  // engellemeyen arşiv fotoğrafı (yavaş yaklaşma efektiyle). Aynı anda birden çok şehir
  // düşerse kart uzar ve adlar birleşir.
  function showPhotoCard(side, cityName, hex) {
    const card = $('photoCard');
    const ph = O.PHOTOS[side === 'DE' ? 'march' : 'liberation'];
    if (!card || !ph) return;
    const now = Date.now();
    if (UI.photo && UI.photo.side === side && now < UI.photo.until) {
      if (UI.photo.names.indexOf(cityName) < 0) UI.photo.names.push(cityName);
    } else {
      UI.photo = { side: side, names: [cityName] };
      card.innerHTML = '<div class="pc-img"><img src="' + ph.src + '" alt=""' + (ph.pos ? ' style="object-position:' + ph.pos + '"' : '') + '></div><figcaption><b></b><small></small></figcaption>';
      card.className = 'pc-' + side + (ph.portrait ? ' portrait' : '');
      void card.offsetWidth;
      card.classList.add('show');
    }
    const n = UI.photo.names;
    card.querySelector('b').textContent = (n.length > 2 ? n.slice(0, 2).join(', ') + ' ve ' + (n.length - 2) + ' şehir daha' : n.join(' ve ')) +
      (side === 'DE' ? ' alındı' : ' kurtarıldı');
    card.querySelector('small').textContent = ph.caption;
    if (UI.photo.names.length === 1) placePhotoCard(card, hex);
    UI.photo.until = now + 3600;
    clearTimeout(UI.photoTimer);
    UI.photoTimer = setTimeout(hidePhotoCard, 3600);
  }
  // Kartı şehrin yanına koy (sağına, sığmazsa soluna); haritanın görünen alanı içinde tut
  function placePhotoCard(card, hex) {
    const wrap = $('mapWrap').getBoundingClientRect();
    const p = V.hexXY(hex);
    const c = V.logicalToClient(p.x, p.y);
    const w = card.offsetWidth, h = card.offsetHeight, gap = 34, pad = 8;
    let x = c.x + gap;
    if (x + w > wrap.right - pad) x = c.x - gap - w;
    x = Math.max(wrap.left + pad, Math.min(x, wrap.right - w - pad));
    let y = c.y - h / 2;
    y = Math.max(wrap.top + pad, Math.min(y, wrap.bottom - h - pad));
    card.style.left = Math.round(x) + 'px';
    card.style.top = Math.round(y) + 'px';
  }
  function hidePhotoCard() {
    const card = $('photoCard');
    if (!card) return;
    card.classList.remove('show');
    UI.photoTimer = setTimeout(function () { card.className = 'hidden'; card.innerHTML = ''; }, 500);
    UI.photo = null;
  }
  function endPhotoHtml(st, r) {
    const ph = r.parisTurn ? O.PHOTOS.march : r.winner === 'AL' ? O.PHOTOS.liberation : null;
    if (!ph) return '';
    return '<figure class="end-photo' + (ph.portrait ? ' portrait' : '') + '"><div class="pc-img"><img src="' + ph.src + '" alt="' + esc(ph.alt) + '"' + (ph.pos ? ' style="object-position:' + ph.pos + '"' : '') + '></div>' +
      '<figcaption>' + esc(ph.endCaption) + ' <small>' + esc(ph.credit) + '</small></figcaption></figure>';
  }

  // ------------------------------------------------------------ saldırı ekranı
  function openAttack(defHex) {
    const st = UI.state;
    const def = R.unitAt(st, defHex);
    const cands = readyAttackers(defHex);
    if (!def || !cands.length) return;
    const chosen = new Set(cands.map(function (u) { return u.id; }));
    const render = function () {
      const att = cands.filter(function (u) { return chosen.has(u.id); });
      const odds = att.length ? R.attackOdds(st, att, defHex) : null;
      const row = odds ? R.CRT[odds.col] : null;
      const list = cands.map(function (u) {
        const s = R.attackStrength(st, u, defHex);
        return '<li><label><input type="checkbox" data-id="' + u.id + '"' + (chosen.has(u.id) ? ' checked' : '') + '> ' +
          esc(u.name) + '<small>' + esc(s.mods.join(' · ') || 'değiştirici yok') + '</small></label><b>' + num(s.value) + '</b></li>';
      }).join('');
      const crtHtml = row ? '<div class="crt-row">' + row.map(function (c, i) {
        const k = c[0] === 'A' ? 'A' : c === 'EX' ? 'EX' : c[0] === 'D' ? 'D' : '';
        return '<div class="' + k + '"><small>zar ' + (i + 1) + '</small>' + c + '</div>';
      }).join('') + '</div>' : '';
      openModal(
        '<h2>Saldırı</h2>' +
        '<p class="sub">Hedef: <b>' + esc(def.name) + '</b> · ' + esc(R.placeName(defHex)) + '</p>' +
        '<h3>Saldıran birlikler</h3><ul class="att-list">' + list + '</ul>' +
        (odds ?
          '<div class="odds"><div><div class="mods">Saldırı</div><div class="big">' + num(odds.A) + '</div></div>' +
          '<div style="font-size:22px">÷</div>' +
          '<div><div class="mods">Savunma</div><div class="big">' + num(odds.D) + '</div></div>' +
          '<div style="font-size:22px">→</div>' +
          '<div><div class="mods">Oran</div><div class="big">' + odds.label + '</div></div></div>' +
          '<div class="mods">Savunma: ' + esc(odds.defMods.join(' · ')) + '</div>' + crtHtml
          : '<p class="hint">En az bir birlik seçin.</p>') +
        '<div class="row end"><button id="aCancel">Vazgeç</button><button id="aGo" class="primary"' + (odds ? '' : ' disabled') + '>Saldır!</button></div>',
        function (el) {
          el.querySelectorAll('input[type=checkbox]').forEach(function (cb) {
            cb.onchange = function () {
              const id = Number(cb.getAttribute('data-id'));
              if (cb.checked) chosen.add(id); else chosen.delete(id);
              render();
            };
          });
          el.querySelector('#aCancel').onclick = closeModal;
          el.querySelector('#aGo').onclick = function () {
            closeModal();
            doAttack(att, defHex);
          };
        }
      );
    };
    render();
  }

  async function doAttack(attackers, defHex) {
    const st = UI.state;
    const res = R.resolveAttack(st, attackers, defHex);
    if (!res) return;
    fxCombat(res);
    UI.lastCombatHex = defHex;
    if (st.phase === 'over') { refresh(); return showEnd(); }
    const adv = res.vacated ? res.survivors.filter(function (u) { return R.adjacent(u.hex, defHex) && !R.type(u).static; }) : [];
    if (adv.length) {
      // Haritayı kapatmayan ilerleme seçimi: alt çubuk + haritada yeşil halka ve oklar
      UI.advance = { hex: defHex, ids: adv.map(function (u) { return u.id; }), title: res.text, odds: res.odds.label, die: res.die, hoverId: null };
      UI.sel = null; UI.reach = null;
      afterAction();
      renderAdvanceBar();
      return;
    }
    toast(res.text + ' (oran ' + res.odds.label + ', zar ' + res.die + ')', 2800);
    afterAction();
  }

  function renderAdvanceBar() {
    const bar = $('advBar');
    const a = UI.advance;
    const st = UI.state;
    V.dirty = true;
    if (!a || !st) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
    const units = a.ids.map(function (id) { return R.unitById(st, id); }).filter(Boolean);
    bar.innerHTML =
      '<div class="adv-head"><b>' + esc(a.title) + '</b> <span class="mods">oran ' + esc(a.odds) + ', zar ' + a.die + '</span></div>' +
      '<div class="adv-text">' + esc(R.placeName(a.hex)) + ' boşaldı. İlerlemek için bir birlik seçin; haritada yeşil halkalı birliğe de tıklayabilirsiniz.</div>' +
      '<div class="adv-row">' + units.map(function (u) {
        return '<button data-id="' + u.id + '"><span class="unit-swatch" style="background:' + O.NATION[u.nat].fill + '"></span>' + esc(u.name) + ' ilerlesin</button>';
      }).join('') + '<button id="advNo">Yerinde kal</button></div>';
    bar.classList.remove('hidden');
    bar.querySelectorAll('button[data-id]').forEach(function (b) {
      const id = Number(b.getAttribute('data-id'));
      const on = function () { if (UI.advance) { UI.advance.hoverId = id; V.dirty = true; } };
      const off = function () { if (UI.advance && UI.advance.hoverId === id) { UI.advance.hoverId = null; V.dirty = true; } };
      b.onmouseenter = on; b.onfocus = on; b.onmouseleave = off; b.onblur = off;
      b.onclick = function () { doAdvance(id); };
    });
    $('advNo').onclick = cancelAdvance;
  }
  async function doAdvance(id) {
    const st = UI.state;
    const a = UI.advance;
    if (!a || UI.busy) return;
    const u = R.unitById(st, id);
    UI.advance = null;
    renderAdvanceBar();
    const mv = u ? R.advance(st, u, a.hex) : null;
    if (mv) { UI.busy = true; await V.animate(u.id, mv.path, 140); UI.busy = false; }
    // Yarma hakkı olan tank seçili kalsın
    if (u && R.alive(st, u) && u.mpLeft > 0 && R.type(u).armor) UI.sel = u;
    afterAction();
    if (st.phase === 'over') showEnd();
  }
  function cancelAdvance() {
    if (!UI.advance) return;
    UI.advance = null;
    renderAdvanceBar();
    afterAction();
  }

  function fxCombat(res) {
    V.effect(res.defHex, '', null, 'boom');
    const parts = [];
    if (res.defLost) parts.push('−' + res.defLost);
    if (res.retreatedTo >= 0) parts.push('çekildi');
    if (res.destroyed) parts.push('imha');
    V.effect(res.defHex, parts.length ? parts.join(' ') : res.code === '-' ? 'sonuçsuz' : 'tutundu', res.side === me() ? '#1d6b2a' : '#8b1a1a');
    if (res.attLost) {
      const h = res.survivors[0] ? res.survivors[0].hex : res.defHex;
      V.effect(h, 'saldıran −' + res.attLost, res.side === me() ? '#8b1a1a' : '#1d6b2a');
    }
    V.dirty = true;
  }
  function fxAir(res) {
    V.effect(res.hex, '', null, 'boom');
    V.effect(res.hex, '✈ ' + (res.outcome === 'miss' ? R.AIR_MISS_SHORT[res.reason] : { disrupt: 'sarsıldı', loss: '−1 kademe' }[res.outcome]), res.side === me() ? '#1d6b2a' : '#8b1a1a');
    V.dirty = true;
  }

  function doAir(target) {
    const st = UI.state;
    const res = R.airStrike(st, me(), target);
    UI.mode = 'normal';
    if (res) {
      fxAir(res);
      const what = res.outcome === 'miss' ? R.AIR_MISS_TEXT[res.reason] : res.outcome === 'disrupt' ? target.name + ' sarsıldı' : target.name + ' 1 kademe kaybetti';
      const again = R.alive(st, target) && res.outcome !== 'loss' ? ' · aynı hedefe yeni saldırı +' + Math.min(2, target.airHits) : '';
      toast(airName() + ': ' + what + ' (zar ' + res.die + (res.mod ? (res.mod > 0 ? '+' : '') + res.mod : '') + ')' + again, 3000);
    }
    afterAction();
    if (st.phase === 'over') showEnd();
  }

  function afterAction() {
    const st = UI.state;
    if (UI.sel && !R.alive(st, UI.sel)) UI.sel = null;
    UI.reach = UI.sel && myPhase(st) && UI.sel.side === me() ? R.reachable(st, UI.sel) : null;
    computeTargets();
    refresh();
  }

  // ------------------------------------------------------------ tıklama
  async function onHexClick(i) {
    const st = UI.state;
    if (!st || UI.busy || i < 0) return;
    if (UI.advance) {
      const c = R.unitAt(st, i);
      if (c && UI.advance.ids.indexOf(c.id) >= 0) { doAdvance(c.id); return; }
      if (i === UI.advance.hex) {
        if (UI.advance.ids.length === 1) doAdvance(UI.advance.ids[0]);
        else toast('Hangi birliğin ilerleyeceğini seçin: yeşil halkalı birliğe tıklayın.');
        return;
      }
      cancelAdvance();
    }
    const u = R.unitAt(st, i);
    if (st.phase === 'deploy') {
      if (u && u.side === 'DE') { selectUnit(UI.sel === u ? null : u); return; }
      if (UI.sel && R.canDeployTo(st, UI.sel, i)) {
        R.deployMove(st, UI.sel, i);
        refresh();
        return;
      }
      if (UI.sel && !u) toast(R.type(UI.sel).drop ? 'Hava indirme tümenleri yalnızca yeşil iniş bölgesine inebilir.' : 'Kara birlikleri yalnızca Almanya\'da, sınıra en çok ' + R.DEPLOY_DEPTH + ' altıgen uzaklıktaki yeşil altıgenlere yerleşebilir.');
      deselect();
      return;
    }
    if (!myPhase(st)) return;
    if (UI.mode === 'air') {
      if (u && u.side === foe()) doAir(u);
      else { UI.mode = 'normal'; computeTargets(); refresh(); }
      return;
    }
    if (u && u.side === me()) { selectUnit(UI.sel === u ? null : u); return; }
    if (u && u.side === foe()) {
      if (readyAttackers(i).length) openAttack(i);
      else { selectUnit(null); toast(u.name + ': saldırabilecek komşu birliğiniz yok.'); }
      return;
    }
    if (UI.sel && UI.reach && UI.reach.dests.has(i)) {
      const mover = UI.sel;
      const mv = R.moveUnit(st, mover, i, UI.reach);
      if (!mv) return;
      UI.busy = true;
      UI.reach = null;
      refresh();
      await V.animate(mover.id, mv.path, 60);
      UI.busy = false;
      afterAction();
      if (st.phase === 'over') showEnd();
      return;
    }
    deselect();
  }

  function nextUnit() {
    const st = UI.state;
    if (!myPhase(st) || UI.busy) return;
    const list = st.units.filter(function (u) { return u.side === me() && !UI.isDone(u) && !R.type(u).static; });
    if (!list.length) { toast('Hareket edecek birlik kalmadı.'); return; }
    const k = UI.sel ? list.indexOf(UI.sel) : -1;
    const u = list[(k + 1) % list.length];
    selectUnit(u);
    scrollToHex(u.hex);
  }
  function scrollToHex(i) {
    const wrap = $('mapWrap');
    const p = V.hexXY(i);
    const x = p.x * V.zoom, y = p.y * V.zoom;
    const offX = Math.max(0, (wrap.clientWidth - V.WIDTH * V.zoom) / 2);
    const left = x + offX - wrap.clientWidth / 2, top = y - wrap.clientHeight / 2;
    if (x + offX < wrap.scrollLeft + 40 || x + offX > wrap.scrollLeft + wrap.clientWidth - 40 ||
      y < wrap.scrollTop + 40 || y > wrap.scrollTop + wrap.clientHeight - 40) {
      wrap.scrollTo({ left: left, top: top, behavior: 'smooth' });
    }
  }

  // ------------------------------------------------------------ tur akışı
  function newGame(diff, side) {
    const st = R.newGame({ difficulty: diff, human: side });
    startWithState(st);
    if (st.phase === 'deploy') toast('Hava indirme tümenlerini Hollanda kalesine indirin, sonra "Taarruzu başlat"a basın.', 3800);
  }
  function startWithState(st) {
    UI.state = st;
    V.state = st;
    UI.sel = null; UI.reach = null; UI.mode = 'normal'; UI.lastCombatHex = -1; UI.busy = false;
    UI.advance = null;
    UI.newsSeen = st.news ? st.news.length : 0;
    UI.newsItems = [];
    renderNewsBar();
    renderAdvanceBar();
    V.anims.clear(); V.effects = [];
    computeTargets();
    refresh();
    // Oyun iki kademe yakınlaştırılmış başlar (+ düğmesine iki kez basılmış gibi)
    UI.fitZoom();
    V.setZoom(V.zoom * 1.2 * 1.2);
    UI.userZoomed = true;
    requestAnimationFrame(function () { UI.centerOn(R.cityHex(st.phase === 'deploy' ? 'Maastricht' : R.human(st) === 'AL' ? 'Namur' : 'Sedan')); });
    if (st.phase === R.foe(R.human(st))) runEnemy();
    else if (st.phase === 'over') showEnd();
    else if (myPhase(st)) startMyPhase();
  }

  function aiHooks() {
    return {
      moved: async function (u, path) {
        refreshLight();
        if (UI.speed >= 3) { V.dirty = true; return; }
        await V.animate(u.id, path, 70 / UI.speed);
      },
      combat: async function (res) {
        fxCombat(res);
        UI.lastCombatHex = res.defHex;
        refreshLight();
        await delay(600 / UI.speed);
      },
      air: async function (res) {
        fxAir(res);
        refreshLight();
        await delay(400 / UI.speed);
      },
    };
  }
  // Rakibin hamlesi (yapay zekâ): Alman oyuncuda Müttefikler, Müttefik oyuncuda Almanlar
  async function runEnemy() {
    const st = UI.state;
    const side = R.foe(R.human(st));
    UI.busy = true;
    UI.sel = null; UI.reach = null; UI.mode = 'normal';
    computeTargets();
    refresh();
    toast(st.turn + '. Tur — ' + SIDE_ARMY[side] + ' hamlesi', 1600);
    await delay(450 / UI.speed);
    try {
      if (side === 'AL') await O.AI.runEnemyPhase(st, aiHooks());
      else await O.AI.runAutoGerman(st, aiHooks());
    } catch (e) {
      console.error(e);
      R.log(st, 'Yapay zekâ hatası: ' + e.message, 'bad');
    }
    if (UI.state !== st) return; // bu arada yeni oyun başlatıldı
    UI.busy = false;
    UI.lastCombatHex = -1;
    if (st.phase === 'over') { refresh(); showEnd(); return; }
    if (side === 'AL') R.endEnemyPhase(st); else R.endGermanPhase(st);
    refresh();
    if (st.phase === 'over') { showEnd(); return; }
    startMyPhase();
  }
  // Oyuncunun hamlesi başlarken: Müttefik oyuncuda 1. tur Dyle planı otomatik yürür
  // İki oyunculu oyunda hamle değişince ekranı devretme perdesi
  function handover(st) {
    return new Promise(function (resolve) {
      const side = R.human(st);
      openModal(
        '<div class="handover ' + side + '"><h2>Sıra ' + esc(SIDE_PLAYER[side]) + 'da</h2>' +
        '<p class="sub">' + st.turn + '. Tur · ' + esc(R.dateLabel(st.turn)) + '</p>' +
        '<p>Ekranı ' + (side === 'DE' ? 'Alman' : 'Müttefik') + ' tarafını oynayan kişiye verin.</p>' +
        '<div class="row end"><button id="hoGo" class="primary">Hazırım ▶</button></div></div>',
        function (el) { const b = el.querySelector('#hoGo'); b.onclick = function () { closeModal(); resolve(); }; setTimeout(function () { b.focus(); }, 50); },
        'handover'
      );
    });
  }
  async function startMyPhase() {
    const st = UI.state;
    if (twoPlayer(st)) {
      UI.busy = true;
      refresh();
      await handover(st);
      if (UI.state !== st) return;
      UI.busy = false;
    }
    if (R.human(st) === 'AL' && st.turn <= R.DYLE_AUTO_TURNS && st.dyleDone !== st.turn &&
        st.units.some(function (u) { return u.side === 'AL' && u.plan; })) {
      st.dyleDone = st.turn;
      UI.busy = true;
      refresh();
      toast('Dyle–Breda planı: Belçika\'ya giden birlikleriniz emir gereği ilerliyor…', 2400);
      await delay(500 / UI.speed);
      try { await O.AI.runDylePlan(st, aiHooks()); } catch (e) { console.error(e); }
      if (UI.state !== st) return;
      UI.busy = false;
      R.log(st, 'Dyle–Breda planı yürütüldü: 7. Ordu, BEF ve 1. Ordu Belçika\'ya ilerledi. Bundan sonra birlikleriniz serbest.', 'phase');
    }
    UI.busy = false;
    computeTargets();
    refresh();
    save(true);
    showNews();
    toast(st.turn + '. Tur — ' + R.dateLabel(st.turn) + (twoPlayer(st) ? '. Sıra ' + SIDE_PLAYER[R.human(st)] + 'da.' : '. Sıra sizde.'), 2600);
  }

  function endTurn() {
    const st = UI.state;
    if (!st || UI.busy) return;
    if (UI.advance) cancelAdvance();
    if (st.phase === 'deploy') {
      R.finishDeploy(st);
      UI.sel = null; UI.reach = null;
      save(true);
      refresh();
      showNews();
      toast('1. Tur — ' + R.dateLabel(1) + '. Taarruz başladı.', 2600);
      return;
    }
    if (!myPhase(st)) return;
    UI.sel = null; UI.reach = null; UI.mode = 'normal';
    if (me() === 'DE') R.endGermanPhase(st); else R.endEnemyPhase(st);
    refresh();
    if (st.phase === 'over') { showEnd(); return; }
    showNews(st.phase === foe() ? runEnemy : startMyPhase);
  }

  // ------------------------------------------------------------ paneller
  function phaseLabel(st) {
    return { deploy: 'Konuşlanma', DE: 'Alman Hamlesi', AL: 'Müttefik Hamlesi', over: 'Harekât Bitti' }[st.phase];
  }
  // Harita altı: iki tarafın elindeki kuvvet ve kayıplar (kademe ≈ tümen/kolordu gücünün üçte biri)
  function renderStats() {
    const st = UI.state, bar = $('statsBar');
    if (!bar) return;
    if (!st) { bar.innerHTML = ''; return; }
    const sum = function (f) { let n = 0, k = 0; for (const u of st.units) if (f(u)) { n++; k += u.steps; } return { n: n, k: k }; };
    const de = sum(function (u) { return u.side === 'DE'; });
    const al = sum(function (u) { return u.side === 'AL'; });
    const nats = ['FR', 'GB', 'BE', 'NL'].map(function (c) {
      const x = sum(function (u) { return u.nat === c; });
      const gone = c === 'NL' && st.surrendered.NL ? 'teslim' : c === 'BE' && st.surrendered.BE ? 'teslim' : null;
      return '<span class="sb-nat">' + esc(O.NATION[c].label) + ' ' + (gone || '<b>' + x.n + '</b>') + '</span>';
    }).join('');
    const S = st.stats;
    bar.innerHTML =
      '<div class="sb-side" style="--c:' + O.NATION.DE.fill + '"><span class="sb-name">Almanya</span>' +
        '<span><b>' + de.n + '</b> birlik · <b>' + de.k + '</b> kademe</span>' +
        '<span class="sb-loss">kayıp <b>' + S.lost.DE + '</b> kademe · <b>' + S.destroyed.DE + '</b> birlik yok edildi</span></div>' +
      '<div class="sb-side" style="--c:' + O.NATION.FR.fill + '"><span class="sb-name">Müttefikler</span>' +
        '<span><b>' + al.n + '</b> birlik · <b>' + al.k + '</b> kademe</span>' + nats +
        '<span class="sb-loss">kayıp <b>' + S.lost.AL + '</b> kademe · <b>' + S.destroyed.AL + '</b> birlik yok edildi</span>' +
        '<span>esir <b>' + S.captured + '</b> · tahliye <b>' + S.evac + '</b> kademe</span></div>' +
      '<div class="sb-key"><span class="sb-name sb-plain">Gösterge</span>' + STAT_KEY.map(function (k) {
        return '<span><i style="background:' + O.NATION[k[0]].fill + '"></i>' + esc(k[1]) + '</span>';
      }).join('') + '</div>';
  }
  const STAT_KEY = [['DP', 'Alman panzer ve motorlu'], ['DE', 'Alman piyadesi ve süvarisi'], ['DL', 'Alman hava indirme'],
    ['FR', 'Fransız'], ['GB', 'İngiliz'], ['BE', 'Belçika'], ['NL', 'Hollanda']];
  function refreshLight() {
    renderLog();
    renderVP();
    renderStats();
    V.dirty = true;
  }
  function ruleFlags(st) {
    const f = [];
    if (st.turn === 1) f.push('Eben-Emael düştü: Albert Kanalı köprülerinin çevresinde kanal savunma avantajı yok.');
    if (st.turn <= R.ARDENNES_TURNS) f.push('Ardennes yürüyüş planı: motorlu ve zırhlı birlikler ormanda 1 hareket harcar (' + R.ARDENNES_TURNS + '. tura kadar).');
    if (st.turn <= R.PERVITIN_TURNS) f.push('Pervitin: Alman birlikleri gece gündüz ilerliyor; zırhlı ve motorlu +2, piyade +1 hareket (' + R.PERVITIN_TURNS + '. tura kadar).');
    if (st.turn >= R.HEDGEHOG_TURN) f.push('Weygand Hattı \'kirpi\' savunması: Fransız birlikleri savunmada ×1,2 (şehir, orman, tepe ve nehirde ×1,4).');
    else if (st.turn >= R.HEDGEHOG_TURN - 2) f.push('Weygand Hattı kuruluyor: ' + R.HEDGEHOG_TURN + '. turdan itibaren Fransız birlikleri çok daha dirençli olacak.');
    if (R.human(st) === 'AL') {
      if (st.turn <= R.DYLE_AUTO_TURNS) f.push('Dyle–Breda planı: 1. turda planlı birlikleriniz Belçika\'ya otomatik ve çift hızla ilerler; sonra serbestsiniz.');
      if (st.turn <= 4) f.push('İpucu: Alman ana darbesi Ardennes\'ten, Sedan ve Dinant üzerinden gelir. Meuse hattını ve yedek zırhlılarınızı hazır tutun.');
    } else if (st.turn <= (R.isHuman(st, 'AL') ? R.DYLE_AUTO_TURNS : R.DYLE_TURNS)) f.push('Dyle planı: Müttefik birlikleri Belçika\'ya çift hızla ilerliyor.');
    if (!st.surrendered.NL) f.push('Hollanda direniyor (Rotterdam + bir kale şehri ve kara bağlantısı = teslim).');
    if (!st.surrendered.BE) f.push('Belçika direniyor.');
    if (st.turn >= R.EVAC_FIRST - 1 && st.turn <= R.EVAC_LAST) f.push('Dinamo Harekâtı ' + (R.canEvacuate(st) ? 'sürüyor' : 'yaklaşıyor') + ': kuşatılmış birlikler Manş limanlarından tahliye edilebilir.' +
      (R.human(st) === 'AL' ? ' İkmali kesilmiş Fransız ve İngiliz birliklerinizi elinizdeki bir Manş limanına en çok 2 altıgen yaklaştırın; hamlenizin sonunda İngiltere\'ye taşınırlar.' : ''));
    if (st.parisOpen) f.push('Paris açık şehir ilan edildi.');
    else if (st.turn >= R.OPEN_CITY_TURN) f.push('Paris\'e komşu iki Alman birliği olursa Paris açık şehir ilan edilir.');
    return '<ul class="rule-flags">' + f.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
  }
  // İkmal haritası yalnızca oyuncunun birliklerinin çevresinde (3 altıgen) gösterilir
  function supplyView(st) {
    const n = O.MAP.hexes.length;
    const near = new Uint8Array(n);
    const q = [];
    const dist = new Int16Array(n).fill(-1);
    const s = me();
    for (const u of st.units) if (u.side === s) { dist[u.hex] = 0; q.push(u.hex); }
    for (let k = 0; k < q.length; k++) {
      const c = q[k];
      near[c] = 1;
      if (dist[c] >= 3) continue;
      for (const nb of O.MAP.hexes[c].nbrs) if (dist[nb] < 0) { dist[nb] = dist[c] + 1; q.push(nb); }
    }
    return { sup: R.computeSupply(st, s), zoc: R.supplyZoc(st, R.foe(s)), near: near };
  }
  function toggleSupplyMap() {
    if (!UI.state) return;
    UI.supplyMap = !UI.supplyMap;
    if (UI.supplyMap) toast('İkmal haritası: yeşil altıgenler ' + SIDE_ARMY[me()] + ' ikmal ağı; kırmızı çizgili altıgenler düşmana komşu olduğu için ikmal yolunu keser.', 4200);
    refresh();
  }
  function refresh() {
    const st = UI.state;
    V.ui = UI;
    V.dirty = true;
    if (!st) return;
    UI.supply = UI.supplyMap && st.phase !== 'deploy' ? supplyView(st) : null;
    // Telefonda tarih gizlenir, yerine kimin hamlesi olduğu kısa yazılır
    const tiPhase = st.phase === 'DE' || st.phase === 'AL' ? ' <span class="ti-phase ' + st.phase + '">' + (st.phase === 'DE' ? 'Alman' : 'Müttefik') + '</span>' : '';
    $('turnInfo').innerHTML = st.phase === 'deploy'
      ? '<b>Konuşlanma</b><span class="ti-date"> · 10 Mayıs 1940, şafak</span>'
      : st.extended ? '<b>' + st.turn + '. Tur</b><span class="ti-date"> · Uzatma (tarih dışı) · ' + esc(R.dateLabel(st.turn)) + '</span>' + tiPhase
        : '<b>' + st.turn + '/' + st.maxTurns + '. Tur</b><span class="ti-date"> · ' + esc(R.dateLabel(st.turn)) + '</span>' + tiPhase;

    let ph = '<span class="phase-tag ' + st.phase + '">' + phaseLabel(st) + '</span>';
    if (st.phase === 'deploy') {
      ph += '<p class="hint">10 Mayıs 1940, şafak. 7. Paraşüt ve 22. Hava İndirme tümenlerini Hollanda kalesindeki yeşil iniş bölgesine indirin (Rotterdam, Lahey, Dordrecht, Moerdijk köprüleri). Kara birliklerinizi isterseniz sınır bölgesinde yeniden dizebilirsiniz.</p>' +
        '<p class="hint">İpucu: Panzerlerin çoğu Eifel\'de, Ardennes\'in arkasında. İlk iki tur ormanı hızla geçebilirler; Meuse\'ü Sedan, Monthermé ya da Dinant\'da aşmak tarihteki yoldur.</p>';
    } else if (st.phase !== 'over') {
      ph += ruleFlags(st);
      if (st.phase === foe()) ph += '<p class="hint">' + SIDE_ARMY[foe()] + ' kuvvetleri harekette…</p>';
    } else if (st.result) {
      ph += '<p><b>' + esc(st.result.title) + '</b></p>';
    }
    $('phaseBox').innerHTML = ph;

    renderUnit();
    renderActions();
    renderHover();
    renderStats();
    renderVP();
    renderLog();
  }

  function renderUnit() {
    const st = UI.state, u = UI.sel;
    const box = $('unitBox');
    if (!u || !R.alive(st, u)) {
      box.innerHTML = '<h3>Birlik</h3><p class="hint">' + (myPhase(st)
        ? 'Bir birliğe tıklayın. Beyaz altıgenler gidilebilecek yerleri, kırmızı halkalar saldırılabilecek düşmanları gösterir.'
        : st.phase === 'deploy' ? 'Yerleştirmek için bir birliğe tıklayın.' : 'Bilgi için bir birliğin üzerine gelin.') + '</p>';
      return;
    }
    const T = R.type(u), nat = O.NATION[u.nat];
    const d = R.defenseStrength(st, u);
    const tags = [];
    if (!u.inSupply) tags.push('<span class="tag warn">' + (u.oos ? 'İkmalsiz (' + u.oos + '. tur' + (u.oos >= 2 ? '; 3. turda erimeye başlar' : '') + ')' : 'İkmal yolu kesik') + '</span>');
    if (u.disrupted) tags.push('<span class="tag bad">Sarsılmış</span>');
    if (u.attacked) tags.push('<span class="tag">Saldırdı</span>');
    if (u.acted) tags.push('<span class="tag">Takviye aldı</span>');
    if (T.static) tags.push('<span class="tag">Sabit garnizon</span>');
    if (T.armor) tags.push('<span class="tag">Zırhlı yarma</span>');
    if (R.ardennesMarch(st, u)) tags.push('<span class="tag">Ardennes yürüyüşü</span>');
    box.innerHTML = '<h3>Birlik</h3>' +
      '<div class="unit-head"><span class="unit-swatch" style="background:' + nat.fill + '"></span><div><div class="unit-name">' + esc(u.name) + '</div>' +
      '<div class="unit-type">' + esc(nat.label + ' ' + T.label) + ' · ' + esc(R.placeName(u.hex)) + '</div></div></div>' +
      '<dl class="stats">' +
      '<dt>Kademe</dt><dd class="pips">' + '●'.repeat(u.steps) + '○'.repeat(T.steps - u.steps) + '</dd>' +
      '<dt>Saldırı</dt><dd>' + num((T.atk * u.steps) / T.steps) + '</dd>' +
      '<dt>Savunma</dt><dd>' + num(d.value) + ' <span class="mods">(' + esc(d.mods.slice(1).join(', ') || 'açık arazi') + ')</span></dd>' +
      '<dt>Hareket</dt><dd>' + (T.static ? '—' : (u.side === st.phase ? u.mpLeft + ' / ' : '') + R.unitMP(st, u)) + '</dd>' +
      '<dt>Mevzi</dt><dd>' + (u.entrench ? u.entrench + '. seviye' : 'yok') + '</dd>' +
      '</dl>' + tags.join('');
  }

  function renderActions() {
    const st = UI.state;
    const box = $('actions');
    if (st.phase === 'deploy') {
      box.innerHTML = '<button id="bReset">Başlangıç dizilişi</button><button id="bStart" class="primary">Taarruzu başlat ▶</button>';
      $('bReset').onclick = function () { R.resetDeploy(st); deselect(); };
      $('bStart').onclick = endTurn;
      return;
    }
    if (st.phase === 'over') {
      const go = R.canContinue(st);
      box.innerHTML = (go ? '<button id="bGoOn" class="wide primary">' + goOnLabel(st) + '</button>' : '') +
        '<button id="bRes" class="wide' + (go ? '' : ' primary') + '">Sonucu göster</button>';
      $('bRes').onclick = showEnd;
      if (go) $('bGoOn').onclick = goOn;
      return;
    }
    const my = myPhase(st) && !UI.busy;
    const s = me();
    const canRep = my && UI.sel && R.canReplace(st, UI.sel);
    box.innerHTML =
      '<button id="bAir"' + (my && st.air[s] > 0 ? '' : ' disabled') + (UI.mode === 'air' ? ' class="active"' : '') + ' title="Hava saldırısı · Kısayol: B">✈ <span class="ml">' + (s === 'DE' ? 'Luftwaffe' : 'Hava') + ' </span>(' + st.air[s] + ') <kbd>B</kbd></button>' +
      '<button id="bRep"' + (canRep ? '' : ' disabled') + ' title="Seçili hasarlı birliğe +1 kademe · Kısayol: T">⟲ <span class="ml">Takviye </span>(' + st.rep[s] + ') <kbd>T</kbd></button>' +
      '<button id="bNext"' + (my ? '' : ' disabled') + ' title="Kısayol: N"><span class="ml">Sıradaki birlik</span><span class="ms">Sıradaki</span></button>' +
      '<button id="bEnd" class="primary"' + (my ? '' : ' disabled') + ' title="Kısayol: Enter"><span class="ml">Turu bitir</span><span class="ms">Bitir</span> ⏭</button>' +
      '<button id="bSup" class="wide' + (UI.supplyMap ? ' active' : '') + '" title="Kısayol: S"><span class="ml">' + (UI.supplyMap ? 'İkmal haritasını gizle' : 'İkmal haritası') + '</span><span class="ms">İkmal</span></button>' +
      (st.extended || st.parisContinued ? '<button id="bStop" class="wide"' + (my ? '' : ' disabled') + '>Savaşı burada bitir ve skoru al</button>' : '');
    $('bSup').onclick = toggleSupplyMap;
    const stop = $('bStop');
    if (stop) {
      stop.onclick = function () {
        // confirm() artifakt içinde çalışmaz; iki tıklamalı onay
        if (!stop.dataset.armed) {
          stop.dataset.armed = '1';
          stop.textContent = 'Emin misiniz? Bitirmek için tekrar tıklayın';
          setTimeout(function () { if (stop.isConnected) { delete stop.dataset.armed; stop.textContent = 'Savaşı burada bitir ve skoru al'; } }, 4000);
          return;
        }
        if (R.endWar(st)) { refresh(); showEnd(); }
      };
    }
    $('bAir').onclick = function () {
      UI.mode = UI.mode === 'air' ? 'normal' : 'air';
      if (UI.mode === 'air') { UI.sel = null; UI.reach = null; toast('Hava saldırısı: bir düşman birliğine tıklayın.'); }
      computeTargets();
      refresh();
    };
    $('bRep').onclick = function () { if (UI.sel && R.replace(st, UI.sel)) { toast(UI.sel.name + ' takviye edildi.'); afterAction(); } };
    $('bNext').onclick = nextUnit;
    $('bEnd').onclick = endTurn;
  }

  function renderVP() {
    const st = UI.state;
    const vp = R.germanVP(st);
    const max = R.maxVP();
    const paris = R.parisTaken(st);
    const objs = R.objectives(st).filter(function (o) { return o.vp >= 2 || o.held; }).map(function (o) {
      return '<span class="city-chip ' + (o.held ? 'DE' : 'AL') + (o.major ? ' major' : '') + '" title="' + esc(R.COUNTRY_LABEL[o.country]) + '">' + (o.held ? '✓ ' : '') + esc(o.name) + ' ' + o.vp + '</span>';
    }).join('');
    const turnsLeft = st.maxTurns - st.turn;
    const alNote = me() === 'AL' ? '<div class="hint"><b>Göreviniz:</b> Paris\'i ' + st.maxTurns + '. turun sonuna kadar tutun. Elinizde kalan her hedef ve Almanlara verdirdiğiniz her kayıp skoru artırır.</div>' : '';
    $('vpBox').innerHTML = '<h3>Hedefler</h3>' + alNote +
      '<div class="vp-line"><span>Alman hedef puanı</span><span class="vp-big">' + vp + ' <small class="mods">/ ' + max + '</small></span></div>' +
      '<div class="hint">' + (paris ? '<b>Paris alındı.</b>' : '<b>Paris</b> henüz alınmadı · ' + (st.extended ? 'uzatma: en geç ' + (R.EXT_MAX_TURNS - st.turn + 1) + ' tur daha' : (st.phase === 'deploy' ? 15 : turnsLeft + 1) + ' tur kaldı') + ' · tarihte 12. tur (14 Haziran).') + '</div>' +
      '<div class="cities compact">' + objs + '</div>' +
      '<div class="hint">Diğer 1 puanlık şehirler haritada. Esir: ' + st.stats.captured + ' kademe · tahliye: ' + st.stats.evac + ' kademe</div>';
  }

  function renderLog() {
    const st = UI.state;
    const items = st.log.slice(-140).reverse();
    $('log').innerHTML = items.map(function (l) { return '<li class="' + esc(kindFor(l.kind)) + '">' + esc(l.text) + '</li>'; }).join('');
  }

  // ------------------------------------------------------------ imleç bilgisi
  // Fare altındaki altıgenin bilgisi haritanın üzerinde değil, yan paneldeki kutuda gösterilir
  function renderHover() {
    const box = $('hoverBox');
    if (!box) return;
    const st = UI.state;
    const i = UI.hover;
    if (!st || i == null || i < 0) {
      box.innerHTML = '<h3>İmleç</h3><p class="hint">' + (window.matchMedia && window.matchMedia('(hover: none)').matches
        ? 'Bilgi için bir birliğe ya da altıgene dokunun.'
        : 'Haritada bir altıgenin üzerine gelin; arazi, kontrol ve birlik bilgisi burada görünür.') + '</p>';
      return;
    }
    box.innerHTML = '<h3>İmleç</h3><div class="hover-info">' + tooltipFor(i) + '</div>';
  }
  function tooltipFor(i) {
    const st = UI.state;
    const h = O.MAP.hexes[i];
    if (!st || !h) return '';
    let s = '';
    if (h.terrain === 'sea') return '<span class="muted">Deniz</span>';
    if (h.terrain === 'uk') return '<b>İngiltere</b><br><span class="muted">Oyun dışı.</span>';
    s += '<b>' + esc(h.city ? h.city.name : (h.near ? h.near + ' yakını' : R.TERRAIN_LABEL[h.terrain])) + '</b>';
    if (h.city && h.city.vp) s += ' <span class="muted">· ' + (h.city.major ? 'ana hedef' : h.city.vp + ' hedef puanı') + '</span>';
    s += '<br>' + esc(R.TERRAIN_LABEL[h.terrain]) + ' · ' + esc(R.COUNTRY_LABEL[h.country]);
    if (h.river) s += ' · ' + esc(h.river);
    if (h.fort) s += ' · <b>' + esc(h.fortLine) + '</b>';
    if (h.city && h.city.port) s += ' · liman';
    s += '<br><span class="muted">' + (h.drop && st.phase === 'deploy' ? 'İniş bölgesi · ' : '') + (st.owner[i] === 'DE' ? 'Alman kontrolünde' : 'Müttefik kontrolünde') + (h.coastal ? ' · kıyı' : '') + '</span>';
    s += '<br><span class="muted">Savunma çarpanı ×' + num(R.terrainDefMult(h, st).m) + '</span>';
    const u = R.unitAt(st, i);
    if (u) {
      const T = R.type(u);
      s += '<hr style="border:none;border-top:1px solid #444;margin:5px 0">' + '<b>' + esc(u.name) + '</b><br>' +
        esc(O.NATION[u.nat].label + ' ' + T.label) + ' · ' + u.steps + '/' + T.steps + ' kademe<br>' +
        'Savunma ' + num(R.defenseStrength(st, u).value) + (u.entrench ? ' · mevzi ' + u.entrench : '') +
        (!u.inSupply ? ' · <span style="color:#ffd84d">ikmalsiz</span>' : '') + (u.disrupted ? ' · <span style="color:#ff9b21">sarsılmış</span>' : '');
      if (myPhase(st) && u.side === foe()) {
        const att = readyAttackers(i);
        if (att.length) {
          const o = R.attackOdds(st, att, i);
          s += '<br><span style="color:#ffb3a8">Tüm komşularla saldırı: ' + o.label + '</span>';
        }
      }
    } else if (UI.reach && UI.reach.dests.has(i)) {
      s += '<br><span style="color:#cfe8ff">Hareket maliyeti: ' + UI.reach.cost[i] + '</span>';
    }
    return s;
  }

  // ------------------------------------------------------------ başlangıç
  UI.fitZoom = function () {
    const wrap = $('mapWrap');
    const z = Math.min(wrap.clientWidth / V.WIDTH, wrap.clientHeight / V.HEIGHT);
    V.setZoom(Math.max(window.innerWidth < 700 ? 0.55 : 0.75, Math.min(1.5, z)));
  };
  UI.centerOn = function (i) {
    const wrap = $('mapWrap');
    const p = V.hexXY(i);
    const offX = Math.max(0, (wrap.clientWidth - V.WIDTH * V.zoom) / 2);
    wrap.scrollTo({ left: p.x * V.zoom + offX - wrap.clientWidth / 2, top: p.y * V.zoom - wrap.clientHeight / 2 });
  };

  UI.init = function () {
    V.init($('map'));
    V.ui = UI;
    const canvas = $('map');
    canvas.addEventListener('mousemove', function (e) {
      const p = V.clientToLogical(e.clientX, e.clientY);
      const i = V.pick(p.x, p.y);
      if (i !== UI.hover) { UI.hover = i; V.dirty = true; renderHover(); }
      if (UI.advance && UI.state) {
        const c = i >= 0 ? R.unitAt(UI.state, i) : null;
        const hid = c && UI.advance.ids.indexOf(c.id) >= 0 ? c.id : null;
        if (hid !== UI.advance.hoverId) { UI.advance.hoverId = hid; V.dirty = true; }
      }
    });
    canvas.addEventListener('mouseleave', function () { UI.hover = -1; V.dirty = true; renderHover(); });
    canvas.addEventListener('click', function (e) {
      const p = V.clientToLogical(e.clientX, e.clientY);
      const i = V.pick(p.x, p.y);
      onHexClick(i);
      // Dokunmatik ekranda üzerine gelme yok: dokunulan altıgenin bilgisi gösterilir
      if (UI.hover !== i) { UI.hover = i; V.dirty = true; }
      renderHover();
    });
    canvas.addEventListener('contextmenu', function (e) { e.preventDefault(); deselect(); });

    $('btnZoomIn').onclick = function () { UI.userZoomed = true; V.setZoom(V.zoom * 1.2); };
    $('btnZoomOut').onclick = function () { UI.userZoomed = true; V.setZoom(V.zoom / 1.2); };
    $('btnZoomFit').onclick = function () { UI.userZoomed = false; UI.fitZoom(); };
    $('btnHelp').onclick = function () { showHelp(); };
    $('btnSave').onclick = function () { if (!UI.busy) save(false); };
    $('btnMenu').onclick = showMenu;
    $('btnBoard').onclick = function () { showBoard(); };
    $('ver').textContent = 'v' + O.VERSION;
    Board.onChange(function () {
      if (UI.modalKind === 'board') showBoard(UI.boardBack);
      else if (UI.modalKind === 'end') renderBoardSlot();
    });
    Board.init();
    // Şehir el değiştirdiğinde haritada kısa animasyon (alındı / kurtarıldı)
    R.onCityChange = function (st, hex, side) {
      if (st !== UI.state) return;
      const c = O.MAP.hexes[hex].city;
      V.cityEffect(hex, side, c.name + (side === 'DE' ? ' alındı' : ' kurtarıldı'));
      // Büyük şehir düşünce geçit fotoğrafı, Müttefikler şehir geri alınca kutlama fotoğrafı
      if (st.phase !== 'over' && !c.major && (side === 'AL' || c.vp >= 3)) showPhotoCard(side, c.name, hex);
    };
    $('modal').addEventListener('click', function (e) {
      if (e.target === $('modal') && UI.state && !$('modalCard').querySelector('#mStart') && UI.modalKind !== 'news' && UI.modalKind !== 'handover') closeModal();
    });
    // Telefonda komut düğmeleri haritanın hemen üstüne taşınır (yan panel haritanın altına düşer)
    const placeActions = function () {
      const a = $('actions');
      const mobile = window.matchMedia && window.matchMedia('(max-width: 900px)').matches;
      if (mobile && a.parentNode.id !== 'mapCol') $('mapCol').insertBefore(a, $('mapWrap'));
      else if (!mobile && a.parentNode.id !== 'side') $('side').insertBefore(a, $('hoverBox'));
    };
    placeActions();
    window.addEventListener('resize', function () { placeActions(); if (!UI.userZoomed) UI.fitZoom(); });
    window.addEventListener('keydown', function (e) {
      if (!$('modal').classList.contains('hidden')) {
        if (e.key === 'Escape' && UI.state && !$('modalCard').querySelector('#mStart') && UI.modalKind !== 'news' && UI.modalKind !== 'handover') closeModal();
        return;
      }
      if (e.key === 'Escape') { if (UI.advance) cancelAdvance(); else if (UI.newsItems && UI.newsItems.length) hideNews(); else deselect(); }
      else if (e.key === 's' || e.key === 'S') toggleSupplyMap();
      else if (e.key === 'Enter') endTurn();
      else if (e.key === 'n' || e.key === 'N') nextUnit();
      else if ('bBhH'.indexOf(e.key) >= 0) {
        if (UI.mode === 'air') { deselect(); toast('Hava saldırısı iptal edildi.'); }
        else if (myPhase(UI.state) && !UI.busy) {
          if (UI.state.air[me()] > 0) { UI.mode = 'air'; UI.sel = null; UI.reach = null; computeTargets(); refresh(); toast('Hava saldırısı: bir düşman birliğine tıklayın (B ile iptal).'); }
          else toast('Bu tur hava saldırısı hakkı kalmadı.');
        }
      } else if ((e.key === 't' || e.key === 'T') && myPhase(UI.state) && !UI.busy) {
        if (UI.sel && R.canReplace(UI.state, UI.sel)) { R.replace(UI.state, UI.sel); toast(UI.sel.name + ' takviye edildi.'); afterAction(); }
        else toast(UI.state.rep[me()] > 0 ? 'Takviye için önce kademe kaybetmiş, ikmaldeki bir birliğinizi seçin.' : 'Bu tur takviye hakkı kalmadı.');
      } else if (e.key === '+' || e.key === '=') { UI.userZoomed = true; V.setZoom(V.zoom * 1.2); }
      else if (e.key === '-') { UI.userZoomed = true; V.setZoom(V.zoom / 1.2); }
    });

    UI.fitZoom();
    V.state = R.newGame({ seed: 7 });
    UI.state = null;
    showIntro();
  };

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', UI.init);
    else UI.init();
  }
})(Oyun);
