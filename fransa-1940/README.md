# Fransa 1940

1940 Batı Seferi'ni (Sarı Plan / *Fall Gelb*) konu alan, altıgen haritalı, sıra tabanlı bir harekât oyunu.
Oyunun başında tarafınızı seçersiniz; diğer tarafı yapay zekâ yönetir.
- **Almanya:** Hedef Paris'i almak, ne kadar erken o kadar iyi.
- **Müttefikler** (Fransız, İngiliz BEF, Belçika, Hollanda): Hedef Paris'i 15. turun sonuna kadar tutmak.
- **İki oyuncu:** Aynı ekranda sırayla; biri Almanları, biri Müttefikleri yönetir.

> **Arka plan:** 10 Mayıs 1940 şafağında Almanya Hollanda, Belçika ve Lüksemburg'a saldırdı.
> Müttefikler, kuzeydeki taarruzu ana darbe sanarak Dyle–Breda planına göre en iyi ordularını Belçika'ya
> sürdü. Asıl darbe "geçilmez" sanılan Ardennes ormanından geldi: Kleist Panzer Grubu 13 Mayıs'ta
> Sedan'da Meuse'ü geçti, 20 Mayıs'ta Abbeville'de Manş kıyısına ulaşarak kuzeydeki Müttefik
> ordularını kuşattı. Dunkerque'den yaklaşık 338.000 asker tahliye edildi. 5 Haziran'da başlayan
> Kırmızı Plan'la Somme ve Aisne hatları yarıldı; Paris 14 Haziran'da alındı, Fransa 22 Haziran'da
> Compiègne'de ateşkes imzaladı.

Oyun, seferi kolordu ve tümen ölçeğinde canlandırır. Başlangıç konumları ve birliklerin kuvvet
oranları 10 Mayıs 1940 savaş düzenine dayanır (bütün Panzer tümenleri adıyla, Müttefik ordu ve
kolorduları gerçek bölgelerinde), ancak birlik değerleri, takviye takvimi ve bazı kurallar oyun
dengesi için **yaklaşık ve sadeleştirilmiştir**. Harita gerçek kıyı ve sınırlardan ~16 km'lik
altıgenlere dönüştürülmüştür; nehir ve tahkimat hatlarının güzergâhları yaklaşıktır.

## Nasıl oynanır

`index.html` dosyasını bir tarayıcıda açmanız yeterli; kurulum gerekmez.

1. **Konuşlanma (10 Mayıs şafak):** 7. Paraşüt ve 22. Hava İndirme tümenlerini Hollanda kalesindeki
   yeşil iniş bölgelerine (Rotterdam, Lahey, Moerdijk ve Dordrecht köprüleri) indirin. Kara
   birliklerinizi isterseniz sınır bölgesinde yeniden dizin.
2. **Alman hamlesi:** Birliğe tıklayın → beyaz altıgenlere hareket edin, kırmızı halkalı düşmanlara
   saldırın. Hava saldırısı (**B**) ve takviye (**T**) düğmelerini kullanın, sonra **Turu bitir** (**Enter**). Diğer kısayollar: **N** sıradaki birlik, **S** ikmal haritası, **Esc** seçimi bırak.
3. **Müttefik hamlesi:** Yapay zekâ ilk iki turda Dyle–Breda planına göre Belçika'ya ilerler, sonra
   nehir ve şehir hatlarında savunma kurar, fırsat bulursa karşı taarruz yapar.
4. Haritanın altındaki çubuk iki tarafın elindeki birlik ve kademe sayısını, kayıpları, yok edilen birlikleri, esirleri ve tahliyeyi gösterir; en altta birlik renklerinin göstergesi vardır (siyah: Alman panzer ve motorlu, gri: Alman piyadesi, mavi-gri: hava indirme).
5. **Müttefikleri oynarken** konuşlanma yoktur; Almanlar tarihî dizilişle taarruza başlar ve her turda önce Alman yapay zekâsı oynar. 1. turda Dyle–Breda planındaki birlikleriniz (7. Ordu, BEF, 1. Ordu) Belçika'ya otomatik ilerler, sonra bütün birlikler sizin emrinizdedir. Ayrıntılar aşağıda.
6. **İki oyunculu oyunda** her hamle değişiminde "Sıra Müttefik/Alman oyuncuda" perdesi çıkar; ekranı diğer kişiye verip **Hazırım**'a basın. Alman oyuncu konuşlanmayı yapar, Müttefik tarafında Dyle–Breda planı 1. turda otomatik yürür. Zorluk Alman tarafına göre uygulanır (Kolay = Almanlar avantajlı). Sonuç ekranında iki tarafın skoru ve rütbesi yan yana gösterilir; bu skorlar ortak tabloya ve rekorlara yazılmaz.
7. Önemli olaylar (teslimler, tahliye, açık şehir) yan paneldeki **Cepheden haberler** kutusunda görünür; haritanın üzerine pencere açılmaz, yalnızca kısa bir bildirim çıkar. Bir şehir el değiştirdiğinde haritada kısa bir animasyon (yayılan halkalar, dikilen bayrak, "alındı" / "kurtarıldı" yazısı) oynar.

### Temel kurallar

| Konu | Kural |
|---|---|
| Tur | 1 tur = 3 gün, 15 tur (10 Mayıs – 24 Haziran 1940) |
| İstif ve kontrol bölgesi | Her altıgende 1 birlik; düşmana komşu altıgene giren birlik durur |
| Muharebe | Saldırı ÷ savunma oranı (<1:2 … 5:1) + 1d6 → sonuç tablosu; geri çekilme ve ilerleme |
| Savunma çarpanları | Maginot ×2 (Saar boşluğu ×1,5), orman ×1,4, tepe ×1,3, şehir ×1,25 (büyük şehir ×1,5), nehir ×1,25 |
| Zırhlı yarma | Panzerler saldırıdan sonra kalan hareketlerinin 1 eksiğiyle yeniden hareket edebilir; ormana, tepeye ya da şehre saldıran zırhlının gücü ×0,6 |
| Ardennes yürüyüşü | İlk 2 turda Alman motorlu birlikleri ormanda yalnızca 1 hareket harcar |
| Pervitin | İlk 3 turda Alman birlikleri Pervitin (metamfetamin) etkisiyle neredeyse uykusuz ilerler: zırhlı ve motorlu +2, piyade +1 hareket |
| Kirpi savunması | 8. turdan (31 Mayıs) itibaren Weygand'ın "kirpi" taktiği: Fransız birlikleri savunmada ×1,2; şehir, orman, tepe ve nehirde ×1,4 |
| Takviye | Müttefik takviyeleri tarihî ölçüde: 11 tur boyunca toplam 32 kademe (12 birlik), tarihte gelen ~25–30 tümene yakın; tur başına 1 kademe yenileme (Zor seviyede ilk 8 turda 2) |
| Eben-Emael | 1. turda Albert Kanalı köprüleri (Eben-Emael çevresi) nehir bonusu vermez |
| Hava | Luftwaffe her tur 6 (zorluğa göre değişir) hava saldırısı yapar. Zar 1–3'te saldırı sonuçsuz kalır (Müttefik avcıları geri çevirir, uçaksavar dağıtır ya da hedef gizlenir), 4–5 hedefi sarsar, 6+ bir kademe kaybettirir. Aynı hedefe aynı turdaki her yeni saldırı +1 alır (en çok +2). Müttefik hava gücü ilk 4 turdan sonra azalır |
| İkmal | Almanlar Alman topraklarına, Müttefikler Fransa'nın güney ve batı kenarına, Paris'e ya da bir limana bağlanmalı. Yol düşman birliğinden ve düşmana komşu boş altıgenden geçemez; kendi birliğinizin durduğu altıgen yolu açık tutar. Kale/garnizon komşuluğu ve altıgenin kimin kontrolünde olduğu yolu kesmez. Durum hamle boyunca güncellenir; **İkmal haritası** (S) ağı gösterir. İkmalsiz birlik zayıflar, 3 tur sonra erir |
| Teslim olma | Hollanda: 2. turdan itibaren Rotterdam ve bir başka büyük şehir Alman elinde, Rotterdam'a kara ikmali varsa. Belçika: Brüksel ve iki büyük şehir düşünce (ya da 7. turdan sonra Brüksel düşünce) |
| Dunkerque | 6–9. turlarda ikmali kesilmiş ve Manş limanlarına yakın Fransız/İngiliz birlikleri İngiltere'ye tahliye edilir (skordan düşülür) |
| Açık şehir | 8. turdan itibaren Paris'e iki Alman birliği komşuysa Fransa Paris'i açık şehir ilan edebilir |
| Zafer | Paris'e giren ilk Alman birliği oyunu anında kazandırır. 9. tura kadar yıldırım zaferi, 12. tura kadar (tarihî tarih) zafer, sonra geç zafer. Paris alınamazsa 45+ puan berabere, aksi halde Müttefik zaferi |
| Paris'ten sonra | Paris düşünce isterseniz harekât 15. turun sonuna kadar sürer; düşüş tarihi ve hız primi korunur, yeni hedefler ve kayıplar skora eklenir. Müttefikler Paris'i geri alırsa sonuç berabere olur |
| Uzatma | 15. turun sonunda Paris düşmediyse isterseniz taarruz sürer (tarih dışı): iki taraf düzenli takviye alır; Paris düşene, siz bitirene ya da en geç 30. tura kadar. 15. turdan sonraki her tur −40 puan |
| Skor | Diğer hedefler ×15, Paris +500, erken bitirilen her tur +60, Müttefik kademe kaybı ×3, esir ×1, tahliye ×−5, Alman kademe kaybı ×−6, zorluk çarpanı. Rütbe: Albay → Tuğgeneral (850) → Tümgeneral (1150) → Korgeneral (1450) → Orgeneral (1750) → Mareşal (2100) |

### Müttefikleri oynamak

| Konu | Kural |
|---|---|
| Sonuç | Paris 15. turun sonunda elinizdeyse zafer (Alman taarruzu 45 puanın altında kaldıysa büyük zafer). Paris düşerse: 9. turdan önce ağır yenilgi, 12. tura kadar yenilgi, sonra onurlu yenilgi. Paris düştükten sonra isterseniz direniş 15. tura kadar sürer; şehri geri alırsanız berabere |
| Dyle–Breda planı | Yalnızca 1. turda otomatik ve çift hızla yürür; 2. turdan itibaren serbestsiniz |
| Zorluk | Oyuncunun tarafına göre: Kolay'da Müttefik birlikleri daha dayanıklı ve takviyesi bol, Luftwaffe zayıf; Zor'da tersi |
| Hava ve takviye | İlk 4 turda 2, sonra 1 hava saldırısı; tur başına 1 kademe takviye (Kolay'da ilk 8 turda 2) |
| Dunkerque | 6–9. turlarda ikmali kesilmiş Fransız/İngiliz birliklerini elinizdeki bir Manş limanına en çok 2 altıgen yaklaştırırsanız hamlenizin sonunda İngiltere'ye taşınırlar |
| Skor | Paris'in dayandığı her tur +30, Paris sonuna kadar elinizdeyse +700, elde tutulan diğer hedefler ×5, Alman kademe kaybı ×4, Müttefik kademe kaybı ×−3, esir ×−1, tahliye ×4, zorluk çarpanı. Rütbe: Albay → Tuğgeneral (500) → Tümgeneral (800) → Korgeneral (1100) → Orgeneral (1400) → Mareşal (1700) |
| Skor tablosu | Ortak tabloda her oyuncunun tek (en iyi) kaydı tutulur; hangi tarafla alındığı "Taraf" sütununda görünür |

### Savaş düzeni (başlangıç, yaklaşık)

| Taraf | Kuvvet |
|---|---|
| **B Ordular Grubu** (Bock) | 18. Ordu (Hollanda), 6. Ordu (Belçika), 9. ve 3./4. Panzer, 7. Paraşüt ve 22. Hava İndirme |
| **A Ordular Grubu** (Rundstedt) | 4., 12., 16. Ordular; Kleist Grubu (1., 2., 10. Panzer – Guderian; 6., 8. Panzer – Reinhardt), 5. ve 7. Panzer (Hoth), Großdeutschland, motorlu tümenler |
| **C Ordular Grubu** (Leeb) | 1. ve 7. Ordular, Maginot Hattı karşısında |
| **Fransa** | 7. Ordu (Breda), 1. Ordu ve Süvari Kolordusu (Gembloux), 9. Ordu (Meuse), 2. Ordu (Sedan), 3./4./5./8. Ordular (Maginot), 1./2./3. DCR, kale bölgeleri, sonradan 4. DCR (de Gaulle), 6./7./10. Ordular ve Paris Ordusu |
| **BEF** (Gort) | I., II., III. Kolordular (Dyle), sonradan 1. Zırhlı ve 51. Highland tümenleri |
| **Belçika** | Albert Kanalı, Liège, Namur, Anvers, Gent kolorduları, Süvari Kolordusu, Ardennes Avcıları |
| **Hollanda** | Grebbe Hattı, Peel-Raam, Hollanda kalesi kolorduları, Hafif Tümen, şehir garnizonları |

Oyun içindeki **Savaş düzeni** düğmesi tam listeyi gösterir.

### Ortak skor tablosu

Oyun claude.ai'de yayınlanan sayfasında açıldığında, sonuç ekranındaki **Skoru ortak tabloya ekle**
düğmesi skoru paylaşılan tabloya yazar. Yerel dosyada ve GitHub Pages'te skorlar yalnızca o
tarayıcıda saklanır.

## Fotoğraflar

Büyük bir şehir (3+ hedef puanı) Alman eline geçtiğinde ve Müttefikler bir şehri geri aldığında
haritanın sol alt köşesinde birkaç saniye, tıklamayı engellemeyen bir arşiv fotoğrafı görünür;
Paris düşünce ya da Müttefikler kazanınca fotoğraf sonuç ekranında yer alır.

| Dosya | Kaynak | Lisans |
|---|---|---|
| `img/paris-1940.jpg` | [Bundesarchiv, Bild 101I-126-0350-26A](https://commons.wikimedia.org/wiki/File:Bundesarchiv_Bild_101I-126-0350-26A,_Paris,_Einmarsch,_Parade_deutscher_Truppen.jpg), Foto: Heinz Fremke | CC BY-SA 3.0 DE |
| `img/kurtulus.jpg` | Paris'in kurtuluşu, Ağustos 1944; oyuncunun sağladığı kopya | Kaynak ve lisans doğrulanmadı; yayımlamadan önce kontrol edilmeli ya da serbest bir fotoğrafla değiştirilmeli (ör. ABD Ordusu Sinyal Birliği'nin kamu malı SC 192997 fotoğrafı) |

## Geliştirme

```bash
node fransa-1940/tests/sim.js 4      # yapı ve olay testleri + her zorlukta 4 otomatik oyun
node fransa-1940/tests/print-map.js  # haritayı ASCII olarak yazdırır
```

Dosyalar: `js/geo.js` (harita ve altıgenler), `js/data.js` (birlikler, savaş düzeni, takviyeler),
`js/rules.js` (kurallar), `js/ai.js` (yapay zekâ), `js/render.js` (çizim), `js/ui.js` (arayüz),
`js/board.js` (ortak skor tablosu).
