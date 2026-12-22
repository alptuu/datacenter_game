/*
 * Depo — bütün kayıtlar localStorage'da "sunucu:" önekiyle tutulur.
 * Ad ve öğrenci numarası bu bilgisayardan dışarı çıkmaz.
 */
(function (kok) {
  'use strict';
  var ONEK = 'sunucu:';
  var HZ = kok.KONFIG.adimHz;
  // Admin panelinden değiştirilebilen yük ayarları. config.js'teki değerler varsayılandır.
  var AYARLI = ['dogruArtis', 'yanlisArtis', 'azalmaHizi'];
  var VARSAYILAN_YUK = {};
  AYARLI.forEach(function (a) { VARSAYILAN_YUK[a] = kok.KONFIG.yuk[a]; });
  var kanal = null;
  try { kanal = new BroadcastChannel('sunucu-skor'); } catch (e) { /* eski tarayıcı */ }

  function oku(ad, varsayilan) {
    try {
      var v = localStorage.getItem(ONEK + ad);
      return v == null ? varsayilan : JSON.parse(v);
    } catch (e) { return varsayilan; }
  }
  function yaz(ad, deger) {
    localStorage.setItem(ONEK + ad, JSON.stringify(deger));
  }
  function sil(ad) { localStorage.removeItem(ONEK + ad); }

  function duyur(mesaj) {
    // skor.html aynı tarayıcıda açıksa yenilemeden günceller
    try { if (kanal) kanal.postMessage(mesaj); } catch (e) {}
    yaz('sonDegisiklik', Date.now());
  }

  // Süre biçimi: 62,45
  function bicimSure(adim) {
    var s = Math.floor(adim / HZ * 100) / 100;
    return s.toFixed(2).replace('.', ',');
  }

  // "ayşe yılmaz" -> "Ayşe Yılmaz" (yalnızca kelime başları büyütülür)
  function basHarfBuyut(metin) {
    return String(metin || '').trim().replace(/\s+/g, ' ').split(' ').map(function (k) {
      return k ? k.charAt(0).toLocaleUpperCase('tr-TR') + k.slice(1) : k;
    }).join(' ');
  }

  // "Ayşe Yılmaz" -> "Ayşe Y."
  function varsayilanGorunenAd(adSoyad) {
    var p = basHarfBuyut(adSoyad).split(/\s+/).filter(Boolean);
    if (p.length === 0) return '';
    var ilk = p[0];
    var ad = p.length > 1 ? ilk + ' ' + p[p.length - 1].charAt(0).toLocaleUpperCase('tr-TR') + '.' : ilk;
    return ad.slice(0, kok.KONFIG.gorunenAdMax);
  }

  // Sıralama: süre çok olan üstte; eşitlikte istek çok olan; sonra skoru önce yapan
  function karsilastir(a, b) {
    if (b.adim !== a.adim) return b.adim - a.adim;
    if (b.islenen !== a.islenen) return b.islenen - a.islenen;
    return a.zaman - b.zaman;
  }

  var Depo = {
    ONEK: ONEK,
    bicimSure: bicimSure,
    varsayilanGorunenAd: varsayilanGorunenAd,
    basHarfBuyut: basHarfBuyut,
    karsilastir: karsilastir,

    oyuncular: function () { return oku('oyuncular', {}); },
    oyuncu: function (no) { return this.oyuncular()[no] || null; },

    oyuncuKaydet: function (no, adSoyad, gorunenAd) {
      var o = this.oyuncular();
      var v = o[no] || { no: no, kayitZamani: Date.now(), oyunSayisi: 0, gecersizSayisi: 0 };
      v.adSoyad = adSoyad;
      v.gorunenAd = gorunenAd;
      o[no] = v;
      yaz('oyuncular', o);
      duyur({ tur: 'oyuncu' });
      return v;
    },

    skorlar: function () { return oku('skorlar', {}); },
    oyunlar: function () { return oku('oyunlar', []); },

    // Herkese açık tablo: gizli olmayan en iyi skorlar, sıralı. Öğrenci no yalnızca anahtar olarak kalır.
    tablo: function (gizlileriDahilEt) {
      var s = this.skorlar(), o = this.oyuncular(), liste = [];
      Object.keys(s).forEach(function (no) {
        var k = s[no];
        if (k.gizli && !gizlileriDahilEt) return;
        liste.push({ no: no, ad: (o[no] && o[no].gorunenAd) || '?', adim: k.adim, islenen: k.islenen, zaman: k.zaman, gizli: !!k.gizli });
      });
      liste.sort(karsilastir);
      return liste;
    },

    // Oyun başlarken: oyun sayısı artar, yarım kalma işareti konur
    oyunBasladi: function (no) {
      var o = this.oyuncular();
      if (o[no]) { o[no].oyunSayisi = (o[no].oyunSayisi || 0) + 1; yaz('oyuncular', o); }
      yaz('aktifOyun', { no: no, baslangic: Date.now() });
    },

    // Oyun bittiğinde kayıt. Dönen nesne: { yeniRekor, onceki }
    oyunBitti: function (no, kayit) {
      sil('aktifOyun');
      var oyunlar = this.oyunlar();
      oyunlar.push({ no: no, adim: kayit.adim, islenen: kayit.islenen, dogru: kayit.dogru, yanlis: kayit.yanlis,
                     zaman: kayit.zaman, gecerli: kayit.gecerli, neden: kayit.neden,
                     ayar: { dogru: kok.KONFIG.yuk.dogruArtis, yanlis: kok.KONFIG.yuk.yanlisArtis, azalma: kok.KONFIG.yuk.azalmaHizi } });
      yaz('oyunlar', oyunlar);
      var sonuc = { yeniRekor: false, onceki: null };
      if (!kayit.gecerli) {
        var o = this.oyuncular();
        if (o[no]) { o[no].gecersizSayisi = (o[no].gecersizSayisi || 0) + 1; yaz('oyuncular', o); }
        return sonuc;
      }
      var s = this.skorlar();
      var yeni = { adim: kayit.adim, islenen: kayit.islenen, zaman: kayit.zaman, gizli: false };
      sonuc.onceki = s[no] || null;
      if (!s[no] || karsilastir(yeni, s[no]) < 0) {
        if (s[no] && s[no].gizli) yeni.gizli = true; // admin gizlediyse gizli kalır
        s[no] = yeni;
        sonuc.yeniRekor = true;
        yaz('skorlar', s);
        duyur({ tur: 'skor', no: no });
      }
      return sonuc;
    },

    // Sayfa açılırken yarım kalmış oyun varsa geçersiz say
    yarimKalanOyunuKapat: function () {
      var a = oku('aktifOyun', null);
      if (!a) return null;
      this.oyunBitti(a.no, { adim: 0, islenen: 0, dogru: 0, yanlis: 0, zaman: Date.now(), gecerli: false, neden: 'Sayfa yenilendi' });
      return a;
    },

    ayar: function () { return oku('ayar', { ses: kok.KONFIG.sesVarsayilanAcik }); },
    ayarYaz: function (a) { yaz('ayar', a); },

    // ---- Admin işlemleri ----
    gorunenAdDuzelt: function (no, ad) {
      var o = this.oyuncular();
      if (!o[no]) return;
      o[no].gorunenAd = ad.slice(0, kok.KONFIG.gorunenAdMax);
      yaz('oyuncular', o);
      duyur({ tur: 'duzeltme' });
    },
    skorGizle: function (no, gizli) {
      var s = this.skorlar();
      if (!s[no]) return;
      s[no].gizli = !!gizli;
      yaz('skorlar', s);
      duyur({ tur: 'duzeltme' });
    },
    skorSil: function (no) {
      var s = this.skorlar();
      delete s[no];
      yaz('skorlar', s);
      duyur({ tur: 'duzeltme' });
    },

    // Yedekte PIN özeti yer almaz
    yedekVerisi: function () {
      return {
        uygulama: 'sunucuyu-ayakta-tut',
        surum: 1,
        alinma: new Date().toISOString(),
        oyuncular: this.oyuncular(),
        skorlar: this.skorlar(),
        oyunlar: this.oyunlar()
      };
    },
    yedekYukle: function (v) {
      if (!v || v.uygulama !== 'sunucuyu-ayakta-tut' || typeof v.oyuncular !== 'object' ||
          typeof v.skorlar !== 'object' || !Array.isArray(v.oyunlar)) {
        throw new Error('Bu dosya geçerli bir oyun yedeği değil.');
      }
      yaz('oyuncular', v.oyuncular);
      yaz('skorlar', v.skorlar);
      yaz('oyunlar', v.oyunlar);
      sil('aktifOyun');
      duyur({ tur: 'duzeltme' });
    },
    // Oyuncu, skor ve oyun kayıtlarını siler. PIN ve ses ayarı kalır.
    hepsiniSil: function () {
      ['oyuncular', 'skorlar', 'oyunlar', 'aktifOyun'].forEach(sil);
      duyur({ tur: 'duzeltme' });
    },

    // ---- Oyun ayarları (admin) ----
    AYARLI: AYARLI,
    varsayilanYuk: function () { return Object.assign({}, VARSAYILAN_YUK); },
    oyunAyarlari: function () { return oku('oyunAyar', null); },
    // Kayıtlı ayarları KONFIG'e uygular; sonraki oyunlar bu değerlerle başlar
    oyunAyarlariniUygula: function () {
      var v = oku('oyunAyar', null) || {};
      AYARLI.forEach(function (a) {
        kok.KONFIG.yuk[a] = typeof v[a] === 'number' && isFinite(v[a]) ? v[a] : VARSAYILAN_YUK[a];
      });
    },
    oyunAyarYaz: function (v) {
      var temiz = {};
      AYARLI.forEach(function (a) { if (typeof v[a] === 'number' && isFinite(v[a])) temiz[a] = v[a]; });
      temiz.degisim = Date.now();
      yaz('oyunAyar', temiz);
      this.oyunAyarlariniUygula();
    },
    oyunAyarSifirla: function () { sil('oyunAyar'); this.oyunAyarlariniUygula(); },
    ozelAyarVarMi: function () {
      return AYARLI.some(function (a) { return kok.KONFIG.yuk[a] !== VARSAYILAN_YUK[a]; });
    },

    oku: oku, yaz: yaz, sil: sil,
    kanal: kanal
  };

  Depo.oyunAyarlariniUygula();
  kok.Depo = Depo;
})(window);
