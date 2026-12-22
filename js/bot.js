/*
 * Bot oyuncu — denge denemesi (tools/denge.js) ve bekleme ekranındaki gösteri için.
 * İnsan benzeri: her tuşa basmadan önce bir tepki süresi bekler, bazen yanlış tuşa basar.
 */
(function (kok) {
  'use strict';

  // Basit, tohumlanabilir rastgele sayı üreteci
  function mulberry32(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }

  // tepki: ortalama tuşa basma aralığı (sn); hata: yanlış tuşa basma olasılığı
  // strateji: doğru sunucu dolmak üzereyse başka sunucuya gönderir
  // onbellekEsigi: en yüksek yük bu değeri geçince önbelleği kullanır
  // onbellekUnutma: önbelleği hiç kullanmama olasılığı
  var PROFILLER = {
    acemi:    { tepki: 0.85, sapma: 0.45, hata: 0.10, strateji: false, marj: 0,  onbellekEsigi: 92, onbellekUnutma: 0.5 },
    orta:     { tepki: 0.60, sapma: 0.35, hata: 0.05, strateji: true,  marj: 4,  onbellekEsigi: 88, onbellekUnutma: 0.2 },
    iyi:      { tepki: 0.40, sapma: 0.25, hata: 0.02, strateji: true,  marj: 2,  onbellekEsigi: 90, onbellekUnutma: 0 },
    kusursuz: { tepki: 0.30, sapma: 0.10, hata: 0.00, strateji: true,  marj: 0,  onbellekEsigi: 91, onbellekUnutma: 0 }
  };

  function BotOyuncu(profil, tohum) {
    this.p = typeof profil === 'string' ? PROFILLER[profil] : profil;
    this.r = mulberry32(tohum == null ? (Math.random() * 1e9) | 0 : tohum);
    this.sayac = -1;
    this.unuttu = this.r() < this.p.onbellekUnutma;
  }

  BotOyuncu.PROFILLER = PROFILLER;
  BotOyuncu.mulberry32 = mulberry32;

  BotOyuncu.prototype._tepkiSuresi = function () {
    var p = this.p;
    return Math.max(0.12, p.tepki * (1 - p.sapma + 2 * p.sapma * this.r()));
  };

  // Her mantık adımında çağrılır. Gerekirse oyunda bir eylem yapar.
  BotOyuncu.prototype.adim = function (m) {
    if (m.bitti) return;
    var dt = m.dt;
    if (this.sayac < 0) {
      if (m.kuyruk.length > 0) this.sayac = this._tepkiSuresi();
      return;
    }
    this.sayac -= dt;
    if (this.sayac > 0) return;
    this.sayac = -1;
    this._karar(m);
  };

  BotOyuncu.prototype._karar = function (m) {
    var p = this.p, Y = m.K.yuk, y = m.yukler;
    var enYuksek = Math.max(y[0], y[1], y[2]);
    if (m.onbellekKalan > 0 && !this.unuttu && enYuksek >= p.onbellekEsigi) {
      m.onbellekKullan();
      return;
    }
    if (m.kuyruk.length === 0) return;
    var tur = m.kuyruk[0];
    var hedef = tur;
    var sinir = Y.limit - p.marj;
    if (p.strateji && y[tur] + Y.dogruArtis >= sinir) {
      var enIyi = -1;
      for (var j = 0; j < 3; j++) {
        if (j === tur) continue;
        if (y[j] + Y.yanlisArtis < sinir && (enIyi < 0 || y[j] < y[enIyi])) enIyi = j;
      }
      if (enIyi >= 0) hedef = enIyi;
      else if (m.kuyruk.length < m.K.maxBekleyen) { this.sayac = 0.1; return; } // biraz bekle, yük düşsün
    }
    if (p.hata > 0 && this.r() < p.hata) {
      hedef = (tur + 1 + Math.floor(this.r() * 2)) % 3;
    }
    m.gonder(hedef);
  };

  kok.BotOyuncu = BotOyuncu;
  if (typeof module !== 'undefined' && module.exports) module.exports = BotOyuncu;
})(typeof window !== 'undefined' ? window : globalThis);
