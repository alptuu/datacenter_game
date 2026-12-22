/*
 * Oyun mantığı — çizimden tamamen ayrıdır, DOM kullanmaz.
 * Sabit zaman adımıyla ilerler: her adim() çağrısı 1/adimHz saniyedir.
 * Aynı dosya tarayıcıda oyun ve gösteri için, Node'da denge botu için kullanılır.
 */
(function (kok) {
  'use strict';

  var SUNUCULAR = [
    { ad: 'Web', simge: 'daire', tus: 'Sol ok' },
    { ad: 'Veri', simge: 'kare', tus: 'Aşağı ok' },
    { ad: 'Görsel', simge: 'ucgen', tus: 'Sağ ok' }
  ];

  function OyunMantigi(secenek) {
    secenek = secenek || {};
    this.K = secenek.konfig || kok.KONFIG;
    this.rastgele = secenek.rastgele || Math.random;
    this.alistirma = !!secenek.alistirma;   // true: elenme yok
    this.dt = 1 / this.K.adimHz;
    this.adimSayisi = 0;
    this.yukler = [0, 0, 0];
    this.kuyruk = [];          // bekleyen isteklerin türleri (0..2), en öndeki [0]
    this.torba = [];
    this.birikim = 1;          // ilk adımda bir istek hemen gelir
    this.islenen = 0;
    this.dogru = 0;
    this.yanlis = 0;
    this.onbellekKalan = this.K.onbellek.adet;
    this.bitti = false;
    this.neden = null;         // { tur: 'sunucu'|'kuyruk', sunucu: i, metin: '...' }
    this.olaylar = [];         // çizim ve ses için olay kuyruğu (dışarıdan boşaltılır)
    this._dalgaDurum = 0;      // 0 yok, 1 uyarı, 2 dalga
    this._idSayac = 0;
    this.kuyrukIdler = [];
  }

  OyunMantigi.SUNUCULAR = SUNUCULAR;

  OyunMantigi.prototype.sure = function () {
    return this.adimSayisi / this.K.adimHz;
  };

  // t anında dalga mı? 0: yok, 1: uyarı, 2: dalga
  OyunMantigi.prototype.dalgaDurumu = function (t) {
    var D = this.K.dalga;
    if (this.alistirma) return 0;
    if (t >= D.ilk) {
      var k = (t - D.ilk) % D.aralik;
      if (k < D.sure) return 2;
    }
    var u = t + D.uyariOnce;
    if (u >= D.ilk) {
      var k2 = (u - D.ilk) % D.aralik;
      if (k2 < D.uyariOnce) return 1;
    }
    return 0;
  };

  OyunMantigi.prototype.gelisHizi = function (t) {
    var h = this.K.gelis.tabanHiz + this.K.gelis.artis * t;
    if (this.dalgaDurumu(t) === 2) h *= this.K.dalga.carpan;
    return h;
  };

  OyunMantigi.prototype._torbadanCek = function () {
    if (this.torba.length === 0) {
      var n = this.K.gelis.grupBoyu, t = [];
      for (var i = 0; i < n; i++) t.push(i % 3);
      for (var j = t.length - 1; j > 0; j--) {
        var r = Math.floor(this.rastgele() * (j + 1));
        var g = t[j]; t[j] = t[r]; t[r] = g;
      }
      this.torba = t;
    }
    return this.torba.shift();
  };

  OyunMantigi.prototype._bitir = function (neden) {
    if (this.bitti) return;
    this.bitti = true;
    this.neden = neden;
    this.olaylar.push({ tur: 'cokus', neden: neden });
  };

  OyunMantigi.prototype._yukKontrol = function () {
    var L = this.K.yuk.limit;
    for (var i = 0; i < 3; i++) {
      if (this.yukler[i] >= L) {
        if (this.alistirma) { this.yukler[i] = L - 0.01; continue; }
        this._bitir({ tur: 'sunucu', sunucu: i, metin: SUNUCULAR[i].ad + ' sunucusu aşırı yüklendi' });
        return;
      }
    }
  };

  // Bir mantık adımı ilerlet.
  OyunMantigi.prototype.adim = function () {
    if (this.bitti) return;
    var dt = this.dt;
    var t = this.sure();

    var dd = this.dalgaDurumu(t);
    if (dd !== this._dalgaDurum) {
      if (dd === 1) this.olaylar.push({ tur: 'dalgaUyari' });
      else if (dd === 2) this.olaylar.push({ tur: 'dalgaBasla' });
      else if (this._dalgaDurum === 2) this.olaylar.push({ tur: 'dalgaBitti' });
      this._dalgaDurum = dd;
    }

    // Yük azalması
    var az = this.K.yuk.azalmaHizi * dt;
    for (var i = 0; i < 3; i++) this.yukler[i] = Math.max(0, this.yukler[i] - az);

    // İstek gelişi (belirlenimli birikim: herkes için aynı zamanlama)
    this.birikim += this.gelisHizi(t) * dt;
    while (this.birikim >= 1) {
      this.birikim -= 1;
      if (this.alistirma && this.kuyruk.length >= this.K.maxBekleyen) continue;
      var tur = this._torbadanCek();
      this.kuyruk.push(tur);
      this.kuyrukIdler.push(++this._idSayac);
      this.olaylar.push({ tur: 'yeniIstek', istek: tur });
    }

    this.adimSayisi++;

    if (!this.alistirma && this.kuyruk.length > this.K.maxBekleyen) {
      this._bitir({ tur: 'kuyruk', metin: 'İstekler birikti' });
    }
  };

  // En öndeki isteği hedef sunucuya gönder. true dönerse gönderildi.
  OyunMantigi.prototype.gonder = function (hedef) {
    if (this.bitti || this.kuyruk.length === 0) return false;
    var tur = this.kuyruk.shift();
    var id = this.kuyrukIdler.shift();
    var dogru = tur === hedef;
    this.yukler[hedef] += dogru ? this.K.yuk.dogruArtis : this.K.yuk.yanlisArtis;
    this.islenen++;
    if (dogru) this.dogru++; else this.yanlis++;
    this.olaylar.push({ tur: 'gonderildi', istek: tur, hedef: hedef, dogru: dogru, id: id });
    this._yukKontrol();
    return true;
  };

  OyunMantigi.prototype.onbellekKullan = function () {
    if (this.bitti || this.onbellekKalan <= 0) return false;
    this.onbellekKalan--;
    for (var i = 0; i < 3; i++) this.yukler[i] *= this.K.onbellek.carpan;
    this.olaylar.push({ tur: 'onbellek' });
    return true;
  };

  OyunMantigi.prototype.olaylariAl = function () {
    var o = this.olaylar;
    this.olaylar = [];
    return o;
  };

  kok.OyunMantigi = OyunMantigi;
  if (typeof module !== 'undefined' && module.exports) module.exports = OyunMantigi;
})(typeof window !== 'undefined' ? window : globalThis);
