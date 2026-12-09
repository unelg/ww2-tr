# Kararan Murat — V2

[Kararan Murat](../kararan-murat/README.md)'ın ikinci sürümü. Temel fark **karar hafızası**:
bazı seçimler hemen değil, birkaç gün sonra ya da son görev yaklaşırken bir olay olarak geri döner
ve son gecede yeni yollar açar ya da kapatır.

`index.html` dosyasını bir tarayıcıda açmanız yeterli (tek dosya, internet gerekmez).
Kayıtları ve “Bu cihaz” skorları v1'den ayrıdır.

## Gecikmeli sonuçlar

| Ne yaptıysanız | Sonra ne olur |
|---|---|
| Ali Ağa'yı uyardınız | Habercisi gelir; son gecede Ali'nin adamlarıyla Padişah'a ulaşma yolu açılır (kısa, kolay bir dövüş). Ayrıca Kızılhisar yan görevi açılır (aşağıda) |
| Fermanı dizdara teslim ettiniz | Yeni dizdar Bayram Ağa sizi kaleye çağırır: Kızılhisar yan görevi (aşağıda) |
| Ali Ağa'ya şantaj yapıp öldürdünüz | Oğlu Ömer kan davası için karşınıza çıkar: dövüş ya da kan bedeli |
| Köyün vergisine iyilik yaptınız | Köylüler yiyecek getirir; son gecede gizli yolu gösterip zorbaları zayıflatırlar |
| Köyün ambarını zorla açtınız | Şikâyet dilekçesi: kâtibe rüşvet ya da kayda geçer ve Vezir sizden şüphelenir |
| Kel Yusuf'u dövdünüz | Zararı ödersiniz ya da kin tutar (oda iki kat, Leyla konuşmaz) |
| Hasan'la kan kardeşi oldunuz | Adamları için para ister; verirseniz son gecede onlarla kaçarsınız (“Hasan'ın Yoldaşı” sonu), vermezseniz dağda yolunuzu keser |
| Leyla'yla dost oldunuz ya da gönlünü çaldınız | Son görevden önce mektup yazar; cevap verirseniz “Handaki Murat” sonu açılır |
| Kâtip Selim'i defterle kaçırdınız | Tanıklık edeceğini haber verir; son gecede zorbaları zayıflatır |
| Selim'den rüşvet aldınız | Defterin bir suretini teklif eder: rüşveti geri verirseniz defter sizindir |
| Kör dilenciyi soydunuz | Torunu kesenize uzanır: tokat ya da borcunu ödemek |

## Kızılhisar yan görevi (isteğe bağlı)

Kaleye ikinci bir ziyaret; gitmeyen oyuncu için oyun uzamaz. Görev açıkken haritada kalenin
etrafında yeşil kesik bir halka, görev panelinde de bir not görünür.

- **Ali Ağa'nın çağrısıyla:** Cebeci Mahmut gece arka kapıyı açar. Hazineye gizlice girersiniz
  (yakalanırsanız muhafızlarla dövüşürsünüz) ve yeni dizdarın gizli hesap defterini alırsınız.
  İsterseniz hazineden kendinize de pay ayırırsınız (+40 akçe, karanlık +8).
- **Dizdarın çağrısıyla:** Bayram Ağa köylerden “ek vergi” toplama işi teklif eder. Kabul edersiniz
  (+50 akçe, karanlık +10; son gecede Vezir'e katılırsanız Bostancıbaşı zayıflar), reddedersiniz ya da
  kabul ediyormuş gibi yapıp defterini gizlice kopyalarsınız.
- **Kale hesap defteri** son gecede kanıttır: Selim'in defteri yoksa onu Padişah'a götürürsünüz;
  varsa ikisi birbirini doğrular ve Vezir'in zorbaları zayıflar.

## Değişiklikler

- **V2.4** — Telefon ekranında şeref listesi ve açıklama kutusu harita ile hikâyenin altına indi; portre, değerler ve görev üstte kalıyor.
- **V2.3** — Hızlı bitirme avantajı: 14. günden sonra biten oyunda aşan her gün için skordan 50 puan düşülüyor (en az 0). Gün sayacı “9. gün / 14” biçiminde, 14'ü aşınca birikmiş cezayı kırmızıyla gösteriyor; sonuç ekranındaki formülde gecikme ayrıca yazıyor.
- **V2.2** — İsteğe bağlı Kızılhisar yan görevi (kaleye ikinci ziyaret): Ali Ağa'nın ya da yeni dizdarın
  çağrısı, gizli hesap defteri, dizdarla ortaklık; haritada ve görev panelinde yan görev işareti.
- **V2.1** — Yeni gecikmeli sonuçlar: Leyla'nın mektubu, Selim'in tanıklığı ve defter sureti,
  Ali Ağa'nın oğlunun kan davası, dilencinin torunu. Köyün desteği ve Selim'in tanıklığı son gecedeki
  zorbaları zayıflatıyor. Hasan'a küsmek dağ sonunu değiştiriyor; Hasan'la kaçışın ve Leyla'ya dönüşün
  kendi sonları var. Ali Ağa yolu dövüşü tamamen atlamak yerine kısa bir dövüş. v1'deki Deli Hasan pusu
  düzeltmesi taşındı. Skor kaydında takma ad güvenli yazılıyor.
- **V2** — Karar hafızası ve ilk beş gecikmeli sonuç (yüklenen `kararan_murat_v2.html`).
