/*
 * Ana akış: ekranlar, oyun döngüsü (sabit adım), klavye, sekme kuralları.
 */
(function () {
  'use strict';
  var K = window.KONFIG;
  var ADIM = 1 / K.adimHz;
  var $ = function (id) { return document.getElementById(id); };

  var kapsayici = $('kapsayici'), tuval = $('sahne');
  Cizim.baslat(tuval);

  // ---------------- Durum ----------------
  var durum = 'bekleme';
  var m = null, bot = null;               // aktif oyun mantığı; gösteri botu
  var birikim = 0, zaman = 0, onceki = performance.now();
  var geriSayim = null, geriSayimSonra = null, geriSayimYazi = '', sonSayi = 0;
  var duraklatildi = false, ihlal = 0;
  var cokusT = null, gosteriBekle = 0;
  var oturum = null;                      // { no, adSoyad, gorunenAd, deneme, ilkOyun }
  var digerleri = [], liderGecildi = false, oncekiLiderAdim = null;
  var ekranAcilis = 0, ekranSayac = 0, sonEtkinlik = 0;
  var sonucBilgi = null;

  var ayar = Depo.ayar();
  Ses.ayarla(ayar.ses);

  // ---------------- Ölçekleme ----------------
  function olcekle() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var ox = (window.innerWidth - 1920 * s) / 2, oy = (window.innerHeight - 1080 * s) / 2;
    kapsayici.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
    Cizim.boyutla(tuval, s, window.devicePixelRatio || 1);
  }
  window.addEventListener('resize', olcekle);
  olcekle();

  // ---------------- Yardımcılar ----------------
  function ekranGoster(ad) {
    document.querySelectorAll('.ekran').forEach(function (e) { e.classList.remove('aktif'); });
    if (ad) $('ekran-' + ad).classList.add('aktif');
    if (document.activeElement && document.activeElement !== document.body && ad !== 'kayit' && ad !== 'admin') document.activeElement.blur();
    $('d-ayar').classList.toggle('gizli', ad !== 'bekleme');
    ekranAcilis = zaman;
    sonEtkinlik = zaman;
  }

  var bildirimZaman = null;
  function bildir(metin, ms) {
    var b = $('bildirim');
    b.textContent = metin; b.classList.add('gorunur');
    clearTimeout(bildirimZaman);
    bildirimZaman = setTimeout(function () { b.classList.remove('gorunur'); }, ms || 3500);
  }

  function sureMetni(adim) { return Depo.bicimSure(adim); }

  var TAC_SVG = '<svg class="tac" viewBox="-40 -32 80 56"><path d="M-30 18 L-34 -16 L-15 0 L0 -24 L15 0 L34 -16 L30 18 Z" fill="#f8f6f0" stroke="#1c1c28" stroke-width="3"/><circle cx="-34" cy="-16" r="5" fill="#91bfe5"/><circle cx="0" cy="-24" r="5" fill="#91bfe5"/><circle cx="34" cy="-16" r="5" fill="#91bfe5"/></svg>';

  function kacis(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function tabloYenile() {
    var liste = Depo.tablo().slice(0, K.tabloBoyu);
    var ol = $('bekleme-tablo');
    if (liste.length === 0) { ol.innerHTML = '<li class="bos">Henüz skor yok. İlk sen ol!</li>'; return; }
    ol.innerHTML = liste.map(function (k, i) {
      return '<li class="' + (i === 0 ? 'birinci' : '') + '"><span class="sira">' + (i + 1) + '</span>' +
        '<span class="ad">' + (i === 0 ? TAC_SVG : '') + kacis(k.ad) + '</span>' +
        '<span class="sure">' + sureMetni(k.adim) + ' sn</span><span class="istek">' + k.islenen + ' istek</span></li>';
    }).join('');
  }

  function sesDugmesi() {
    var a = Ses.acikMi();
    $('d-ses').innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28"><path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4z"/>' +
      (a ? '<path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/>'
         : '<path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>') + '</svg>';
    $('d-ses').title = a ? 'Sesi kapat (M)' : 'Sesi aç (M)';
  }
  function sesDegistir() {
    Ses.ayarla(!Ses.acikMi());
    ayar.ses = Ses.acikMi(); Depo.ayarYaz(ayar);
    sesDugmesi();
  }

  // ---------------- Bekleme ----------------
  function gosteriBaslat() {
    m = new OyunMantigi();
    bot = new BotOyuncu(K.gosteri.profil);
    Cizim.sifirla();
    cokusT = null;
  }

  function beklemeyeDon() {
    durum = 'bekleme';
    oturum = null; geriSayim = null; duraklatildi = false;
    Ses.ritim(false);
    tabloYenile();
    ekranGoster('bekleme');
    if (K.gosteri.acik) gosteriBaslat(); else { m = null; bot = null; }
  }

  // ---------------- Kayıt ----------------
  var gorunenElle = false;
  var noKurali = new RegExp(K.ogrenciNoKurali);
  $('k-max').textContent = K.gorunenAdMax;
  $('k-gorunen').maxLength = K.gorunenAdMax;

  function kayitAc(onDoldur) {
    durum = 'kayit';
    m = null; bot = null; Cizim.sifirla();
    ekranGoster('kayit');
    $('k-hata').textContent = '';
    $('k-hosgeldin').classList.add('gizli');
    if (onDoldur) {
      $('k-no').value = onDoldur.no; $('k-ad').value = onDoldur.adSoyad; $('k-gorunen').value = onDoldur.gorunenAd;
      gorunenElle = true;
    } else {
      $('k-no').value = ''; $('k-ad').value = ''; $('k-gorunen').value = '';
      gorunenElle = false;
    }
    setTimeout(function () { $('k-no').focus(); }, 30);
  }

  $('k-no').addEventListener('input', function () {
    var v = this.value.replace(/\D/g, '').slice(0, 9);
    if (v !== this.value) this.value = v;
    var hos = $('k-hosgeldin');
    hos.classList.add('gizli');
    if (noKurali.test(v)) {
      var o = Depo.oyuncu(v);
      if (o) {
        $('k-ad').value = o.adSoyad; $('k-gorunen').value = o.gorunenAd; gorunenElle = true;
        var s = Depo.skorlar()[v];
        hos.textContent = 'Tekrar hoş geldin! ' + (s ? 'En iyi süren: ' + sureMetni(s.adim) + ' sn' : 'Bilgilerin dolduruldu.');
        hos.classList.remove('gizli');
      }
    }
  });
  $('k-ad').addEventListener('input', function () {
    if (!gorunenElle) $('k-gorunen').value = Depo.varsayilanGorunenAd(this.value);
  });
  $('k-gorunen').addEventListener('input', function () { gorunenElle = this.value.trim() !== ''; });

  $('kayit-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var no = $('k-no').value.trim(), ad = Depo.basHarfBuyut($('k-ad').value), gor = $('k-gorunen').value.trim().replace(/\s+/g, ' ');
    var hata = '';
    ['k-no', 'k-ad', 'k-gorunen'].forEach(function (id) { $(id).classList.remove('gecersiz'); });
    if (!noKurali.test(no)) { hata = 'Öğrenci numarası 9 haneli olmalı.'; $('k-no').classList.add('gecersiz'); $('k-no').focus(); }
    else if (ad.length < 3) { hata = 'Ad soyadını yaz.'; $('k-ad').classList.add('gecersiz'); $('k-ad').focus(); }
    else if (!gor) { hata = 'Skor tablosunda görünecek bir ad seç.'; $('k-gorunen').classList.add('gecersiz'); $('k-gorunen').focus(); }
    else if (gor.length > K.gorunenAdMax) { hata = 'Görünen ad en fazla ' + K.gorunenAdMax + ' karakter olabilir.'; $('k-gorunen').focus(); }
    else {
      var o = Depo.oyuncu(no);
      if (K.kisiBasiOyunSiniri > 0 && o && o.oyunSayisi >= K.kisiBasiOyunSiniri) hata = 'Bu numara için oyun hakkı doldu (' + K.kisiBasiOyunSiniri + ' oyun).';
    }
    $('k-hata').textContent = hata;
    if (hata) return;
    oturum = { no: no, adSoyad: ad, gorunenAd: gor, deneme: false };
    onayAc();
  });
  $('k-iptal').addEventListener('click', beklemeyeDon);

  // ---------------- Görevli onayı ----------------
  function onayAc() {
    durum = 'onay';
    $('o-ad').textContent = oturum.adSoyad;
    $('o-no').textContent = '•••••' + oturum.no.slice(-4);
    $('o-gorunen').textContent = oturum.gorunenAd;
    ekranGoster('onay');
  }

  function onaylandi() {
    var onceki = Depo.oyuncu(oturum.no);
    oturum.ilkOyun = !onceki || !onceki.oyunSayisi;
    Depo.oyuncuKaydet(oturum.no, oturum.adSoyad, oturum.gorunenAd);
    alistirmaBaslat();
  }

  // ---------------- Alıştırma ----------------
  function alistirmaBaslat() {
    durum = 'alistirma';
    ekranGoster(null);
    m = new OyunMantigi({ alistirma: true }); bot = null;
    Cizim.sifirla();
    birikim = 0;
  }

  // ---------------- Oyun ----------------
  function oyunHazirla() {
    durum = 'oyun';
    ekranGoster(null);
    m = new OyunMantigi(); bot = null;
    Cizim.sifirla();
    ihlal = 0; liderGecildi = false; cokusT = null;
    var tablo = Depo.tablo();
    digerleri = oturum.deneme ? tablo : tablo.filter(function (k) { return k.no !== oturum.no; });
    oncekiLiderAdim = tablo.length ? tablo[0].adim : null;
    // kendisi zaten liderse "yeni lider" duyurulmaz
    if (!oturum.deneme && tablo.length && tablo[0].no === oturum.no) liderGecildi = true;
    if (oturum.deneme) liderGecildi = true;
    geriSayimBaslat('Hazır ol!', function () {
      if (!oturum.deneme) Depo.oyunBasladi(oturum.no);
      Ses.cal('basla');
      Ses.ritim(true, m.gelisHizi(0));
    });
  }

  function geriSayimBaslat(yazi, sonra) {
    geriSayim = K.geriSayim; geriSayimYazi = yazi; geriSayimSonra = sonra; sonSayi = Math.ceil(geriSayim) + 1;
  }

  function canliSira(adim) {
    var n = 0;
    for (var i = 0; i < digerleri.length; i++) if (digerleri[i].adim > adim) n++; else break;
    return n + 1;
  }

  function oyunBitti() {
    durum = 'cokus';
    cokusT = 0;
    Ses.ritim(false);
    Ses.cal('cokus');
    var kayit = { adim: m.adimSayisi, islenen: m.islenen, dogru: m.dogru, yanlis: m.yanlis, zaman: Date.now(), gecerli: true, neden: m.neden.metin };
    sonucBilgi = { kayit: kayit, gecersiz: null, sonuc: null };
    if (!oturum.deneme) sonucBilgi.sonuc = Depo.oyunBitti(oturum.no, kayit);
  }

  function gecersizBitir(neden) {
    var kayit = { adim: m.adimSayisi, islenen: m.islenen, dogru: m.dogru, yanlis: m.yanlis, zaman: Date.now(), gecerli: false, neden: neden };
    if (!oturum.deneme) Depo.oyunBitti(oturum.no, kayit);
    Ses.ritim(false);
    m.bitti = true;
    sonucBilgi = { kayit: kayit, gecersiz: neden, sonuc: null };
    duraklatildi = false; geriSayim = null;
    sonucGoster();
  }

  // ---------------- Sonuç ----------------
  function sonucGoster() {
    durum = 'sonuc';
    cokusT = null;
    var k = sonucBilgi.kayit;
    var nedenEl = $('s-neden'), kutEl = $('s-kutlama'), ayr = $('s-ayrinti');
    nedenEl.classList.remove('temiz');
    $('s-sure').innerHTML = sureMetni(k.adim) + '<small>sn</small>';
    kutEl.className = 'kutlama'; kutEl.textContent = '';

    if (sonucBilgi.gecersiz) {
      nedenEl.textContent = 'Skor geçersiz: ' + sonucBilgi.gecersiz;
      ayr.innerHTML = '<div class="genis">Oyun sırasında sekme ikinci kez arka plana geçtiği için bu oyun sayılmadı.</div>';
    } else if (oturum.deneme) {
      nedenEl.textContent = k.neden;
      kutEl.textContent = 'DENEME OYUNU · skor kaydedilmedi';
      ayr.innerHTML = '<div><b>' + k.islenen + '</b><span>İşlenen istek</span></div><div><b>' + k.dogru + '</b><span>Doğru sunucu</span></div><div><b>' + k.yanlis + '</b><span>Başka sunucu</span></div>';
    } else {
      nedenEl.textContent = k.neden;
      var tablo = Depo.tablo();
      var idx = -1;
      for (var i = 0; i < tablo.length; i++) if (tablo[i].no === oturum.no) { idx = i; break; }
      var rekor = Depo.skorlar()[oturum.no];
      var yeni = sonucBilgi.sonuc && sonucBilgi.sonuc.yeniRekor;
      var fark = '';
      if (idx > 0) {
        var ust = tablo[idx - 1];
        var f = Math.floor((ust.adim - rekor.adim) / K.adimHz * 100) / 100;
        fark = f < 0.01 ? idx + '. sırayla aynı süre! Eşitlikte işlenen istek sayısı belirler.'
                        : idx + '. sıraya ' + f.toFixed(2).replace('.', ',') + ' saniye kaldı';
      } else if (idx === 0) fark = 'Zirvedesin! Herkes seni geçmeye çalışacak.';
      else fark = 'Skorun tabloda gizlenmiş.';

      ayr.innerHTML =
        '<div><b>' + (idx >= 0 ? idx + 1 + '.' : '—') + '</b><span>Sıralama</span></div>' +
        '<div><b>' + (rekor ? sureMetni(rekor.adim) : '—') + '</b><span>Kişisel rekor' + (yeni && sonucBilgi.sonuc.onceki ? ' (yeni!)' : '') + '</span></div>' +
        '<div><b>' + k.islenen + '</b><span>İşlenen istek</span></div>' +
        '<div class="genis">' + kacis(fark) + '</div>';

      if (yeni && idx === 0) {
        kutEl.className = 'kutlama birinci'; kutEl.textContent = 'BİRİNCİSİN!';
        Cizim.kutlama(true); Ses.cal('birinci');
      } else if (yeni && idx >= 0 && idx < K.tabloBoyu) {
        kutEl.textContent = 'İLK ' + K.tabloBoyu + "'A GİRDİN!";
        Cizim.kutlama(false); Ses.cal('kutlama');
      } else if (yeni && sonucBilgi.sonuc.onceki) {
        kutEl.textContent = 'YENİ KİŞİSEL REKOR!';
        Ses.cal('kutlama');
      }
    }
    ekranGoster('sonuc');
    ekranSayac = K.sonucSuresi;
  }

  // ---------------- Kapanış ----------------
  $('kp-ad').textContent = K.kulup.ad;
  $('kp-alt').textContent = K.kulup.altBaslik;
  $('kp-tanitim').textContent = K.kulup.tanitim;
  $('kp-qr-yazi').textContent = K.kulup.qrYazisi;
  var qr = $('kp-qr');
  qr.onerror = function () { $('kp-qr-alan').classList.add('gizli'); };
  qr.onload = function () { $('kp-qr-alan').classList.remove('gizli'); };
  qr.src = K.kulup.qr;

  function kapanisAc() {
    if (oturum && oturum.deneme) { beklemeyeDon(); return; }
    durum = 'kapanis';
    ekranGoster('kapanis');
    ekranSayac = K.kapanisSuresi;
  }

  // ---------------- Deneme oyunu (admin) ----------------
  function denemeBaslat() {
    oturum = { no: null, adSoyad: '', gorunenAd: 'DENEME', deneme: true, ilkOyun: false };
    oyunHazirla();
  }

  // ---------------- Döngü ----------------
  function olaylariIsle(sesli) {
    var ol = m.olaylariAl();
    for (var i = 0; i < ol.length; i++) {
      var e = ol[i];
      Cizim.olay(e);
      if (!sesli) continue;
      if (e.tur === 'gonderildi') Ses.cal(e.dogru ? 'dogru' : 'yanlis', e.hedef);
      else if (e.tur === 'dalgaUyari') Ses.cal('dalgaUyari');
      else if (e.tur === 'onbellek') Ses.cal('onbellek');
    }
  }

  function guncelle(dt) {
    if (duraklatildi) return;

    if (geriSayim != null) {
      geriSayim -= dt;
      var s = Math.ceil(geriSayim);
      if (s < sonSayi && s > 0) { sonSayi = s; Ses.cal('geriSayim'); }
      if (geriSayim <= 0) {
        geriSayim = null;
        var f = geriSayimSonra; geriSayimSonra = null;
        if (f) f();
      }
      return;
    }

    if (durum === 'bekleme' && m) {
      if (m.bitti) {
        cokusT = cokusT == null ? 0 : cokusT + dt;
        if (cokusT > 2.5) gosteriBaslat();
        return;
      }
      birikim += dt;
      while (birikim >= ADIM && !m.bitti) { bot.adim(m); m.adim(); birikim -= ADIM; }
      olaylariIsle(false);
      return;
    }

    if (durum === 'alistirma' || durum === 'oyun') {
      birikim += dt;
      while (birikim >= ADIM && !m.bitti) { m.adim(); birikim -= ADIM; }
      olaylariIsle(true);
      if (durum === 'oyun') {
        Ses.ritim(true, m.gelisHizi(m.sure()));
        if (!liderGecildi && oncekiLiderAdim != null && m.adimSayisi > oncekiLiderAdim) {
          liderGecildi = true; Cizim.yeniLider(); Ses.cal('lider');
        }
        if (m.bitti) oyunBitti();
      } else if (m.sure() >= K.alistirmaSuresi) {
        oyunHazirla();
      }
      return;
    }

    if (durum === 'cokus') {
      cokusT += dt;
      if (cokusT >= K.cokusSuresi) sonucGoster();
      return;
    }

    if (durum === 'sonuc' || durum === 'kapanis') {
      ekranSayac -= dt;
      if (durum === 'kapanis') $('kp-sayac').textContent = '(' + Math.max(0, Math.ceil(ekranSayac)) + ')';
      if (ekranSayac <= 0) { if (durum === 'sonuc') kapanisAc(); else beklemeyeDon(); }
      return;
    }

    if ((durum === 'kayit' || durum === 'onay') && zaman - sonEtkinlik > K.kayitZamanAsimi) beklemeyeDon();
  }

  function hudBilgisi() {
    var g = { m: m, zaman: zaman, mod: durum === 'cokus' ? 'oyun' : durum, geriSayim: geriSayim, geriSayimYazi: geriSayimYazi,
              duraklatildi: duraklatildi, cokusT: cokusT, sureMetni: m ? sureMetni(m.adimSayisi) : '0,00' };
    if (durum === 'bekleme') { g.mod = 'bekleme'; return g; }
    if (durum === 'alistirma') {
      g.etiket = 'ALIŞTIRMA';
      var kalan = Math.max(0, Math.ceil(K.alistirmaSuresi - m.sure()));
      g.sureMetni = String(kalan);
      g.altBilgi = 'Alıştırma: elenme yok · ' + kalan + ' sn kaldı';
      g.alistirmaAlt = 'Sol / Aşağı / Sağ ok ile gönder · Boşluk: önbellek, bütün yükleri yarıya indirir (oyunda bir kez)' +
        (K.alistirmaTekrardaAtlanabilir && oturum && !oturum.ilkOyun ? ' · Atlamak için Enter' : '');
    } else if (oturum && oturum.deneme) {
      g.etiket = 'DENEME';
      g.altBilgi = 'Deneme oyunu · skor kaydedilmez';
    } else if (m && (durum === 'oyun' || durum === 'cokus')) {
      var sira = canliSira(m.adimSayisi);
      g.altBilgi = 'Şu an ' + sira + '. sıradasın' + (digerleri.length ? ' · Lider: ' + sureMetni(Math.max(digerleri[0].adim, liderGecildi ? m.adimSayisi : 0)) + ' sn' : '');
      if (sira === 1 && digerleri.length) g.altBilgi = 'Şu an LİDERSİN!';
    }
    return g;
  }

  function kare(simdi) {
    var dt = Math.min(0.25, Math.max(0, (simdi - onceki) / 1000));
    onceki = simdi;
    zaman += dt;
    guncelle(dt);
    var g = hudBilgisi(); g.dt = dt;
    Cizim.ciz(g);
    requestAnimationFrame(kare);
  }

  // ---------------- Klavye ----------------
  var OYUN_TUSLARI = { ArrowLeft: 0, ArrowDown: 1, ArrowRight: 2 };

  window.addEventListener('keydown', function (e) {
    Ses.baslat();
    sonEtkinlik = zaman;
    var girdide = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');

    if (e.ctrlKey && e.shiftKey && e.code === 'KeyY') {
      e.preventDefault();
      if (durum === 'bekleme' && !Admin.acikMi()) Admin.ac();
      return;
    }
    if (Admin.acikMi()) { Admin.tus(e); return; }

    // ok ve boşluk tuşları sayfayı asla kaydırmasın
    if (!girdide && (e.code in OYUN_TUSLARI || e.code === 'Space' || e.code === 'ArrowUp')) e.preventDefault();

    if (!girdide && e.code === 'KeyM') { sesDegistir(); return; }

    var oyunda = (durum === 'oyun' || durum === 'alistirma') && geriSayim == null && !duraklatildi && m && !m.bitti;
    if (oyunda && (e.code in OYUN_TUSLARI || e.code === 'Space')) {
      if (e.repeat) return;            // basılı tutmak ardışık istek göndermez
      if (e.code === 'Space') m.onbellekKullan();
      else m.gonder(OYUN_TUSLARI[e.code]);
      return;
    }
    if (e.repeat) return;
    var guvenli = zaman - ekranAcilis > 1.5; // telaşlı basışlar ekranı atlamasın

    switch (durum) {
      case 'bekleme':
        if (e.key === 'Enter') { e.preventDefault(); kayitAc(); }
        break;
      case 'kayit':
        if (e.key === 'Escape') { e.preventDefault(); beklemeyeDon(); }
        break;
      case 'onay':
        if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); onaylandi(); }
        else if (e.key === 'Escape') { e.preventDefault(); kayitAc(oturum); }
        break;
      case 'alistirma':
        if (e.key === 'Enter' && K.alistirmaTekrardaAtlanabilir && oturum && !oturum.ilkOyun && geriSayim == null) { e.preventDefault(); oyunHazirla(); }
        break;
      case 'sonuc':
        if (e.key === 'Enter' && guvenli) { e.preventDefault(); kapanisAc(); }
        break;
      case 'kapanis':
        if (e.key === 'Enter' && guvenli) { e.preventDefault(); beklemeyeDon(); }
        break;
    }
  });
  window.addEventListener('pointerdown', function () { Ses.baslat(); sonEtkinlik = zaman; });

  // ---------------- Sekme görünürlüğü ----------------
  document.addEventListener('visibilitychange', function () {
    var oyunSuruyor = (durum === 'oyun' || durum === 'alistirma') && m && !m.bitti;
    if (document.hidden) {
      if (!oyunSuruyor) return;
      Ses.ritim(false);
      // gerçek oyun başladıysa (geri sayım bitti) ihlal sayılır
      if (durum === 'oyun' && m.adimSayisi > 0 && !oturum.deneme) {
        ihlal++;
        if (ihlal >= K.sekmeIhlalSiniri) { gecersizBitir('oyun sırasında sekme değişti'); return; }
      }
      duraklatildi = true;
      geriSayim = null;
    } else if (duraklatildi) {
      duraklatildi = false;
      onceki = performance.now();
      var bekleyen = geriSayimSonra;
      geriSayimBaslat(ihlal ? 'Dikkat: bir kez daha sekme değişirse skor geçersiz olur' : 'Devam ediyor', function () {
        if (bekleyen) bekleyen();
        if (durum === 'oyun') Ses.ritim(true, m.gelisHizi(m.sure()));
      });
    }
  });

  // ---------------- Düğmeler ----------------
  $('d-ses').tabIndex = -1; $('d-ayar').tabIndex = -1;
  $('d-ses').addEventListener('click', function () { Ses.baslat(); sesDegistir(); this.blur(); });
  $('d-ayar').addEventListener('click', function () { this.blur(); if (durum === 'bekleme') Admin.ac(); });
  sesDugmesi();

  // skor.html veya admin değişikliklerinde bekleme tablosunu tazele
  window.addEventListener('storage', function (e) { if (e.key && e.key.indexOf(Depo.ONEK) === 0 && durum === 'bekleme') tabloYenile(); });

  // ---------------- Açılış ----------------
  var yarim = Depo.yarimKalanOyunuKapat();
  window.Oyun = { denemeBaslat: denemeBaslat, beklemeyeDon: beklemeyeDon, bildir: bildir, tabloYenile: tabloYenile, durum: function () { return durum; }, oyunSuresi: function () { return m ? m.sure() : 0; } };
  beklemeyeDon();
  if (yarim) bildir('Yarıda kalan bir oyun geçersiz sayıldı (sayfa yenilendi). Önceki skorlar korundu.', 6000);
  requestAnimationFrame(kare);

  // Tarayıcıdan, yer darlığında bile bu sitenin verilerini silmemesini iste
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});

  // Service worker: ilk açılıştan sonra internetsiz çalışma
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () {});
  }
})();
