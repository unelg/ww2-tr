# Kararan Murat

Bir saray oğlanının “kararış” hikâyesi: Osmanlı sarayında geçen, haritalı ve seçimli bir macera oyunu.
Enderun'un bembeyaz yüzlü oğlanı Murat olarak Vezir Hüsrev Paşa'nın görevlerini yaparsınız;
fermanlar, vergiler, eşkıyalar ve saray entrikaları arasında ne kadar “kararacağınıza” siz karar verirsiniz.
Birden çok son ve bir şeref defteri vardır.

## Nasıl oynanır

`index.html` dosyasını bir tarayıcıda açın; kurulum ve internet gerekmez (tek bir HTML dosyası).

- Haritada yolu olan yerlere tıklayarak gezin; yolculuk stamina harcar, yolda olaylar çıkabilir.
- Saraydaki Vezir'den görev alın; altın halka görev hedefini gösterir.
- Dövüşlerde kirli hamleler güç verir ama karanlığı artırır.
- Skor = 10 × (100 − karanlık) + akçe − 50 × (gün − 14): 14. günden sonra her gün 50 puan düşer.

Kayıt ve “Bu cihaz” skor listesi tarayıcıda saklanır. Oyun claude.ai'de yayınlanmış
sayfasında açıldığında “Herkes” sekmesi ortak şeref defterini gösterir.

Kaynak dosya: `index_v1.html` (sürüm 1).

## Değişiklikler

- **v1.3** — Telefon ekranında şeref listesi ve açıklama kutusu harita ile hikâyenin altına indi; portre, değerler ve görev üstte kalıyor.
- **v1.2** — Hızlı bitirme avantajı: 14. günden sonra biten oyunda aşan her gün için skordan 50 puan düşülüyor (en az 0). Gün sayacı “9. gün / 14” biçiminde, 14'ü aşınca birikmiş cezayı kırmızıyla gösteriyor; sonuç ekranındaki formülde gecikme ayrıca yazıyor.
- **v1.1** — Deli Hasan'a pusu kurulduğunda can çubuğu yaralı hâliyle (17/32) gösteriliyor; daha önce
  tam dolu görünüyordu. Pusuda Hasan şaşkın başlıyor (güç 7 → 5), böylece Leyla'nın uyarısını dinleyen
  oyuncu kirli dövüşe başvurmadan da kazanabiliyor. Yüz yüze dövüş değişmedi.
