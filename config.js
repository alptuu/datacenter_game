/*
 * Sunucuyu Ayakta Tut — ayarlar
 * ------------------------------------------------------------
 * Oyunun bütün ayarlanabilir değerleri bu dosyadadır.
 * Bir değeri değiştirdikten sonra sayfayı yenilemek yeterlidir.
 * (Service worker yeni dosyayı bir sonraki açılışta alır; hemen
 *  görmek için Ctrl+Shift+R ile tam yenileme yapın.)
 */
var KONFIG = {
  // Oyun mantığı saniyede kaç adım ilerler. Ekran yenileme hızından bağımsızdır.
  // Değiştirmeyin: skorlar bu değere göre hesaplanır.
  adimHz: 60,

  // ---- Sunucu yükü ----
  // dogruArtis, yanlisArtis ve azalmaHizi admin panelinden de değiştirilebilir.
  // Panelde kaydedilen değerler bu dosyadakilerin önüne geçer; "Varsayılana dön" buradaki değerlere döndürür.
  yuk: {
    dogruArtis: 10,     // Doğru sunucuya giden istek yükü bu kadar artırır (%)
    yanlisArtis: 18,    // Yanlış sunucuya giden istek yükü bu kadar artırır (%)
    azalmaHizi: 6,      // Her sunucunun yükü saniyede bu kadar azalır (%)
    limit: 100,         // Bu değere ulaşan sunucu çöker (%)
    uyariEsigi: 80      // Bu değerden itibaren belirgin uyarı gösterilir (%)
  },

  // ---- İstek gelişi ----
  // Geliş hızı (istek/sn) = tabanHiz + artis × geçen süre
  gelis: {
    tabanHiz: 0.8,
    artis: 0.02,
    grupBoyu: 6         // İstek türleri bu büyüklükte karışık gruplarla gelir (her türden eşit sayıda)
  },

  // ---- Trafik dalgası ----
  dalga: {
    ilk: 30,            // İlk dalganın başladığı saniye
    aralik: 30,         // Dalgalar arası süre (sn)
    sure: 4,            // Bir dalganın süresi (sn)
    carpan: 1.6,        // Dalga sırasında geliş hızı bu katsayıyla çarpılır
    uyariOnce: 2        // Dalgadan kaç saniye önce uyarı çıkar
  },

  // Bekleyen istek sayısı bu değeri GEÇERSE site çöker.
  maxBekleyen: 8,

  // ---- Önbellek (Boşluk tuşu) ----
  onbellek: {
    adet: 1,            // Oyun başına kullanım hakkı
    carpan: 0.5         // Kullanılınca bütün yükler bu katsayıyla çarpılır
  },

  // ---- Akış ve süreler ----
  alistirmaSuresi: 10,      // Alıştırma süresi (sn). Alıştırmada elenme yoktur.
  geriSayim: 3,             // Oyun öncesi ve duraklama sonrası geri sayım (sn)
  cokusSuresi: 2,           // Çöküş gösterisi (sn)
  sonucSuresi: 25,          // Sonuç ekranı bu kadar saniye sonra kendiliğinden kapanışa geçer
  kapanisSuresi: 15,        // Kapanış ekranından bekleme ekranına dönüş (sn)
  kayitZamanAsimi: 120,     // Kayıt/onay ekranında bu kadar saniye işlem olmazsa bekleme ekranına dönülür

  // Alıştırma, öğrencinin ilk oyununda zorunludur; sonraki oyunlarda Enter ile atlanabilir.
  alistirmaTekrardaAtlanabilir: true,

  // ---- Kayıt ----
  kisiBasiOyunSiniri: 0,    // Kişi başı en fazla oyun sayısı. 0 = sınırsız.
  gorunenAdMax: 16,         // Skor tablosundaki görünen adın en fazla uzunluğu
  ogrenciNoKurali: '^\\d{9}$',

  // Görevli onayı tuşu: Ctrl + Enter

  // Sekme bir oyunda bu kadar kez arka plana geçerse skor geçersiz sayılır.
  sekmeIhlalSiniri: 2,

  // ---- Skor tablosu ----
  tabloBoyu: 10,            // Bekleme ekranında ve skor.html'de gösterilen sıra sayısı

  // ---- Ses ----
  sesVarsayilanAcik: true,

  // ---- Kapanış ekranı ----
  kulup: {
    ad: 'Acu Bilişim',
    altBaslik: 'Acıbadem Üniversitesi Bilişim Kulübü',
    // Kapanış ekranında görünen tanıtım metni. Satır başı için \n kullanın.
    tanitim: 'Yazılım, donanım, siber güvenlik ve oyun geliştirme üzerine atölyeler, ' +
             'yarışmalar ve sohbetler düzenliyoruz. Sen de aramıza katıl!',
    qr: 'assets/kulup-qr.png',   // Dosya yoksa QR alanı gizlenir
    qrYazisi: 'Kayıt için okut'
  },

  // ---- Bekleme ekranındaki gösteri oyunu ----
  gosteri: {
    acik: true,
    profil: 'iyi'             // Gösteri botunun oyun düzeyi (tools/denge.js profilleri)
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = KONFIG;
