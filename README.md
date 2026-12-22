# Sunucuyu Ayakta Tut

**Acu Bilişim** (Acıbadem Üniversitesi Bilişim Kulübü) yılbaşı standı için tarayıcı oyunu.
Oyuncu gelen istekleri aynı simgeli sunucuya gönderir; trafik artar ve site sonunda çöker.
**Skor, sitenin ayakta kaldığı süredir.**

> İsteği aynı simgeli sunucuya gönder, hiçbir sunucuyu %100'e ulaştırma!

| Sunucu | Simge | Tuş |
| --- | --- | --- |
| Web | Daire | Sol ok |
| Veri | Kare | Aşağı ok |
| Görsel | Üçgen | Sağ ok |

Boşluk tuşu, oyun başına bir kez bütün yükleri yarıya indirir (önbellek).

Yalnızca HTML, CSS, JavaScript ve Canvas 2D kullanılır. Derleme adımı, sunucu, CDN ya da harici kütüphane yoktur.

---

## ⚠️ Önemli: skorlar tarayıcıya ve adrese bağlıdır

Bütün kayıtlar tarayıcının `localStorage` alanında `sunucu:` önekiyle tutulur. Bu nedenle:

- Etkinlik boyunca **aynı bilgisayar, aynı tarayıcı ve aynı adres** kullanılmalıdır.
  `https://kullanici.github.io/repo-adi/` ile `http://localhost:8000/` farklı adreslerdir ve skorları birbirini görmez.
- **Gizli sekme (Incognito / InPrivate) kullanmayın.** Pencere kapanınca bütün skorlar silinir.
- Tarayıcıda "site verilerini temizle" veya "geçmişi temizle" komutu skorları siler.
- Gün içinde düzenli olarak **JSON yedek** alın (aşağıya bakın).

---

## Dosyalar

```
index.html          Oyun
skor.html           İkinci ekran için tam ekran skor tablosu
config.js           Bütün ayarlar (Türkçe açıklamalı)
sw.js               Service worker: dosyaları önbelleğe alır, internetsiz çalışma
css/                Stiller
js/logic.js         Oyun mantığı (çizimden ayrı, sabit 60 adım/sn)
js/render.js        Canvas çizimi
js/audio.js         Web Audio sesleri
js/storage.js       Kayıtlar (localStorage)
js/main.js          Ekran akışı, döngü, klavye
js/admin.js         Admin paneli
js/bot.js           Bot oyuncu (gösteri ve denge denemesi)
js/skor-sayfa.js    skor.html mantığı
assets/             Logo (ve isteğe bağlı kulup-qr.png)
tools/              Geliştirme araçları (denge ve kare hızı denemesi, çizim önizleme)
```

Kapanış ekranında kulüp kayıt QR kodu göstermek için `assets/kulup-qr.png` dosyasını ekleyin.
Dosya yoksa QR alanı kendiliğinden gizlenir. Eklerseniz `sw.js` içindeki `SURUM` değerini bir artırın.

---

## Yerelde çalıştırma

Dosyayı çift tıklayıp açmak (`file://`) **yeterli değildir**: service worker ve PIN özeti güvenli bağlam ister.
Proje klasöründe:

```bash
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000/` adresini açın.

---

## GitHub Pages'te yayınlama

1. GitHub'da yeni bir depo açın (örn. `sunucuyu-ayakta-tut`).
2. Bu klasördeki dosyaları depoya yükleyin. `.gitignore`, CSV ve JSON yedeklerinin depoya girmesini engeller.
   **Dışa aktardığınız CSV/JSON dosyalarını asla depoya eklemeyin**, çünkü kişisel veri içerirler.
3. Depoda **Settings → Pages** bölümüne gidin. **Source** olarak *Deploy from a branch* seçin.
   Dal olarak `main`, klasör olarak `/ (root)` seçip kaydedin.
4. Bir iki dakika sonra site `https://KULLANICI.github.io/DEPO-ADI/` adresinde yayında olur.
   Bütün yollar göreli olduğu için alt klasörde sorunsuz çalışır.
5. Etkinlikte kullanılacak bilgisayarda bu adresi **internet varken en az bir kez** açın.
   Service worker bütün dosyaları önbelleğe alır; sonrasında internet kesilse de oyun ve `skor.html` açılır.

**Güncelleme yaparken:** Dosyaları değiştirip yükledikten sonra `sw.js` içindeki `SURUM` değerini artırın
(örn. `sunucu-v3`). İnternet varken sayfayı yenilemek yeni dosyaları getirir.

---

## İlk kurulum

1. Oyunu açın. Bekleme ekranında sağ üstteki **ayar simgesine** tıklayın veya `Ctrl+Shift+Y` tuşlarına basın.
2. İlk açılışta admin PIN'i belirlenir (4-12 rakam). PIN düz metin saklanmaz: PBKDF2-SHA256 özeti ve rastgele tuz tutulur.
3. **PIN unutulursa:** Tarayıcıda F12 → *Application* → *Local Storage* → site adresi altında `sunucu:admin`
   anahtarını silin. Skorlar silinmez; panel bir sonraki açılışta yeniden PIN belirlemenizi ister.

---

## İkinci ekranı (skor tablosu) kurma

1. Oyunla **aynı tarayıcıda** yeni bir pencere açın (`Ctrl+N`, gizli pencere değil) ve
   `https://KULLANICI.github.io/DEPO-ADI/skor.html` adresine gidin.
2. Pencereyi ikinci monitöre taşıyın (Windows'ta `Win+Shift+→`).
3. Skor sayfasında `F` tuşuna basın veya bir yere tıklayın; sayfa tam ekran olur.
4. Oyun penceresine dönüp `F11` ile onu da tam ekran yapın.
5. **Son olarak oyun penceresine bir kez tıklayın.** Klavye odağı oyunda olmalıdır.
   Görevli yanlışlıkla skor ekranına tıklarsa tuşlar oraya gider; oyun penceresine tekrar tıklamak yeterlidir.

Skor sayfası yeni skorları sayfa yenilenmeden gösterir. Yeni giren isim yerine kayar ve kısa süre parlar.
Birinciye taç verilir, ilk sıra el değiştirince ekranda "YENİ LİDER" duyurusu çıkar.

---

## Stand akışı ve görevli tuşları

1. **Bekleme ekranı:** arkada gösteri oyunu döner. Oyuncu `Enter`'a basar.
2. **Kayıt:** öğrenci numarası (9 hane), ad soyad, görünen ad. Numara daha önce kayıtlıysa bilgiler kendiliğinden dolar.
3. **Görevli onayı:** görevli kimlik kartını kontrol eder ve **`Ctrl + Enter`** ile başlatır (`Esc` ile düzeltmeye döner).
4. **Alıştırma:** 10 saniye, elenmesiz. İlk oyunda zorunludur; tekrar oynayanlar `Enter` ile atlayabilir.
5. 3-2-1 ve **oyun**.
6. **Sonuç** → **kapanış** (kulüp tanıtımı ve QR). İkisi de `Enter` ile geçilir ya da kendiliğinden kapanır.

| Tuş | Ne yapar |
| --- | --- |
| `Enter` | Bekleme ekranından kayda geçer, sonuç ve kapanışı geçer |
| `Ctrl + Enter` | Görevli onayı |
| `Esc` | Kayıttan veya onaydan geri döner, admin panelini kapatır |
| `M` | Sesi açar/kapatır (sağ üstteki düğme de aynı işi yapar) |
| `Ctrl + Shift + Y` | Admin paneli (yalnızca bekleme ekranında) |

**Kurallar:**

- Aynı öğrenci tekrar oynayabilir; tabloda yalnızca en iyi skoru durur. Kişi başı sınır için `config.js` → `kisiBasiOyunSiniri` (0 = sınırsız).
- Oyun sırasında sayfa yenilenirse o oyun geçersiz sayılır; önceki skorlar korunur.
- Sekme arka plana geçerse oyun durur ve geri sayımla devam eder. Aynı oyunda ikinci kez olursa skor geçersiz olur.
- Sıralama: süre çok olan üstte. Eşitlikte daha çok istek işleyen, o da eşitse skoru önce yapan üstte.

---

## Admin paneli

- **Deneme oyunu:** kayıtsız ve skorsuz oyun. Ekranda "DENEME" yazar; görevlilerin ısınması içindir.
- **Görünen ad düzeltme**, skoru **gizleme/gösterme** veya **silme**.
- Toplam oyuncu ve oyun sayıları.
- **CSV dışa aktar:** Excel'de Türkçe karakterler bozulmadan açılır (UTF-8 BOM, `;` ayırıcı). Öğrenci numaraları baştaki sıfırlarla birlikte metin olarak yazılır.
- **JSON yedek al / yedekten geri yükle.** Geri yükleme mevcut kayıtların yerine geçer. Yedekte PIN yer almaz.
- **Oyun ayarları:** doğru sunucuya giden isteğin yük artışı, yanlış sunucuya giden isteğin yük artışı ve
  saniyelik yük azalması panelden değiştirilebilir. Değerler bu tarayıcıda saklanır, `config.js` değerlerinin önüne geçer
  ve bir sonraki oyundan itibaren geçerli olur. **Dengeyi hesapla** düğmesi botları yeni değerlerle oynatıp tahmini
  süreleri gösterir; acemi 25 saniyeden önce eleniyorsa ya da 150 saniyeyi geçen oyun varsa uyarır.
  **Varsayılana dön** `config.js` değerlerine döndürür. Etkinlik başladıktan sonra değiştirmek, yeni skorların
  eskilerle karşılaştırılmasını bozar; bu yüzden değerleri son denemede belirleyip etkinlik boyunca sabit tutun.
  Her oyun kaydında o oyunun hangi değerlerle oynandığı da saklanır (JSON yedekte görünür).
  Ayarlar JSON yedeğe dahil değildir ve "Bütün verileri sil" ile silinmez.
- **Bütün verileri sil:** iki aşamalıdır. Önce düğmeye basılır, sonra kutuya `SİL` yazılıp onaylanır.
  Oyuncu, skor ve oyun kayıtları silinir; PIN ve ses ayarı kalır.

---

## Yedek alma

- Admin paneli → **JSON yedek al**. Dosya `sunucu-yedek-YYYY-AA-GG-SSDD.json` adıyla iner.
- Önerilen sıklık: etkinlik başında, her 1-2 saatte bir ve kapanışta.
- Yedekleri yalnızca kulübün güvenli bir yerinde tutun. **GitHub deposuna eklemeyin.**
- Başka bir bilgisayara taşımak için yeni bilgisayarda aynı adresi açın, admin PIN'i belirleyin ve **Yedekten geri yükle** ile dosyayı seçin.

## Verileri silme (etkinlikten sonra)

Kayıt formunda oyunculara verilerin etkinlikten sonra silineceği söylenmektedir. Etkinlik bitince:

1. Gerekirse son bir **CSV** ve **JSON** alın (ör. ödül/duyuru için), işiniz bitince bu dosyaları da silin.
2. Admin paneli → **Bütün verileri sil** → `SİL` → **Kalıcı olarak sil**.
3. Tamamen temizlemek için tarayıcıda F12 → *Application* → *Storage* → **Clear site data**
   (PIN ve önbellek de silinir).

---

## Etkinlik günü kontrol listesi

**Bir gün önce (23 Aralık, son deneme):**

- [ ] Etkinlik bilgisayarında, etkinlikte kullanılacak tarayıcıyla (güncel Chrome veya Edge) site adresini açtınız.
- [ ] Admin PIN'i belirlendi ve görevlilerle paylaşıldı.
- [ ] Oyun ayarları kararlaştırıldı. Panelde "ÖZEL AYAR ETKİN" yazıyorsa değerlerin bilerek seçildiğinden emin olun.
- [ ] İkinci ekranda `skor.html` tam ekran açıldı; bir deneme oyunu oynandı (deneme skor yazmaz).
- [ ] Gerçek bir test kaydıyla bir oyun oynandı ve skor ikinci ekranda yenilenmeden göründü. Ardından bu skor admin panelinden silindi.
- [ ] İnternet kapatılıp sayfa yenilendi; oyun ve skor tablosu açıldı.
- [ ] Ses açık, hoparlör seviyesi ayarlı.
- [ ] Ekran koruyucu ve uyku modu kapalı. Windows güncellemeleri ertelendi.
- [ ] `assets/kulup-qr.png` eklendiyse kapanış ekranında görünüyor.

**Etkinlik sabahı:**

- [ ] Aynı bilgisayar, aynı tarayıcı, aynı adres. **Gizli sekme değil.**
- [ ] Oyun penceresi `F11` ile tam ekran, skor penceresi ikinci ekranda tam ekran.
- [ ] Klavye odağı oyun penceresinde (bir kez tıklayın).
- [ ] Bir **deneme oyunu** ile her şeyin çalıştığı doğrulandı.
- [ ] Başlangıç **JSON yedeği** alındı.

**Gün boyunca:**

- [ ] 1-2 saatte bir JSON yedek.
- [ ] Uygunsuz görünen ad çıkarsa admin panelinden düzeltin veya gizleyin.

**Kapanışta:**

- [ ] Son JSON yedeği ve gerekiyorsa CSV.
- [ ] Etkinlikten sonra verileri silin (yukarıdaki bölüm).

---

## Ayarlar ve denge

Yük artışları ve azalma hızı admin panelinden de değiştirilebilir (yukarıya bakın). Bütün değerlerin varsayılanları `config.js` içindedir: yük artışları, azalma hızı, geliş hızı, dalgalar, kuyruk sınırı,
alıştırma süresi, kişi başı oyun sınırı, kapanış metni vb.

Oyun mantığı ekran yenileme hızından bağımsızdır: saniyede sabit 60 adım ilerler ve skor adım sayısından hesaplanır.
Denge ve kare hızı denemeleri (Node.js gerekir):

```bash
node tools/denge.js
```

```bash
node tools/kare-hizi.js
```

Varsayılan değerlerle bot denemesi (her profil için 1000 oyun, ortanca süre):

| Profil | Ortanca | Aralık (en az / en çok) |
| --- | --- | --- |
| Acemi | 34,5 sn | 32,2 / 46,4 |
| Orta | 60,5 sn | 49,2 / 63,0 |
| İyi | 91,8 sn | 72,8 / 93,7 |
| Kusursuza yakın | 105,8 sn | 103,7 / 108,9 |

0,12 saniyelik insanüstü tepki süresiyle bile en uzun oyun 107 saniyede bitti. 25 saniyeden kısa süren oyun çıkmadı.

`tools/onizleme.html?mod=oyun` (ayrıca `alistirma`, `cokus`, `lider`, `geri`) çizimi sabit bir oyun durumuyla gösterir.
Bu sayfa yalnızca geliştirme içindir.

---

## Kişisel veriler

- Ad soyad ve öğrenci numarası yalnızca bu bilgisayarın tarayıcısında saklanır, hiçbir yere gönderilmez ve GitHub deposuna eklenmez.
- Herkese açık ekranlarda yalnızca oyuncunun seçtiği **görünen ad** görünür. Öğrenci numarası hiçbir ekranda yazılmaz;
  görevli onay ekranında yalnızca son 4 hanesi görünür.
- Kayıt formunda verinin neden alındığı, görünen adın herkese açık olduğu ve verilerin etkinlikten sonra silineceği yazılıdır.
