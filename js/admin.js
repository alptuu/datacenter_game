/*
 * Admin paneli — PIN ile açılır. PIN düz metin saklanmaz: PBKDF2-SHA256 özeti ve rastgele tuz tutulur.
 */
(function (kok) {
  'use strict';
  var K = kok.KONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var acik = false, giris = false, hataSayisi = 0, kilitBitis = 0;
  var YINELEME = 150000;

  function b64(buf) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buf))); }
  function b64coz(s) { return Uint8Array.from(atob(s), function (c) { return c.charCodeAt(0); }); }

  function ozetle(pin, tuz) {
    if (!kok.crypto || !kok.crypto.subtle) return Promise.reject(new Error('Bu sayfa güvenli bağlamda açılmalı (https veya localhost).'));
    var enc = new TextEncoder();
    return kok.crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']).then(function (anahtar) {
      return kok.crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: tuz, iterations: YINELEME }, anahtar, 256);
    }).then(b64);
  }

  function pinKayitli() { return Depo.oku('admin', null); }

  function pinBelirle(pin) {
    var tuz = kok.crypto.getRandomValues(new Uint8Array(16));
    return ozetle(pin, tuz).then(function (o) { Depo.yaz('admin', { tuz: b64(tuz), ozet: o, yineleme: YINELEME }); });
  }
  function pinDogrula(pin) {
    var k = pinKayitli();
    if (!k) return Promise.resolve(false);
    return ozetle(pin, b64coz(k.tuz)).then(function (o) { return o === k.ozet; });
  }

  function kacis(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function maskele(no) { return no ? '•••••' + String(no).slice(-4) : ''; }

  function ac() {
    acik = true; giris = false;
    document.querySelectorAll('.ekran').forEach(function (e) { if (e.id !== 'ekran-bekleme') e.classList.remove('aktif'); });
    $('ekran-admin').classList.add('aktif');
    if (pinKayitli()) pinEkrani(); else kurulumEkrani();
  }
  function kapat() {
    acik = false; giris = false;
    $('ekran-admin').classList.remove('aktif');
    $('a-icerik').innerHTML = '';
    if (document.activeElement) document.activeElement.blur();
    kok.Oyun.tabloYenile();
  }

  function kurulumEkrani() {
    $('a-icerik').innerHTML =
      '<form id="a-kurulum" class="pin-kutu">' +
      '<p>İlk kurulum: admin PIN\'i belirleyin (en az 4 rakam). PIN bu bilgisayarda yalnızca özet olarak saklanır; unutulursa README\'deki adımlarla sıfırlanır.</p>' +
      '<input type="password" id="a-pin1" inputmode="numeric" placeholder="PIN" autocomplete="new-password">' +
      '<input type="password" id="a-pin2" inputmode="numeric" placeholder="PIN (tekrar)" autocomplete="new-password">' +
      '<p id="a-hata" class="hata"></p><button class="birincil" type="submit">PIN\'i kaydet</button></form>';
    $('a-pin1').focus();
    $('a-kurulum').addEventListener('submit', function (e) {
      e.preventDefault();
      var p1 = $('a-pin1').value, p2 = $('a-pin2').value;
      if (!/^\d{4,12}$/.test(p1)) { $('a-hata').textContent = 'PIN 4-12 rakamdan oluşmalı.'; return; }
      if (p1 !== p2) { $('a-hata').textContent = 'PIN\'ler aynı değil.'; return; }
      pinBelirle(p1).then(function () { giris = true; panel(); kok.Oyun.bildir('Admin PIN\'i kaydedildi.'); })
        .catch(function (h) { $('a-hata').textContent = h.message; });
    });
  }

  function pinEkrani() {
    $('a-icerik').innerHTML =
      '<form id="a-giris" class="pin-kutu"><p>Admin PIN\'i:</p>' +
      '<input type="password" id="a-pin" inputmode="numeric" autocomplete="current-password">' +
      '<p id="a-hata" class="hata"></p><button class="birincil" type="submit">Giriş</button></form>';
    $('a-pin').focus();
    $('a-giris').addEventListener('submit', function (e) {
      e.preventDefault();
      if (Date.now() < kilitBitis) { $('a-hata').textContent = 'Çok fazla hatalı deneme. ' + Math.ceil((kilitBitis - Date.now()) / 1000) + ' sn bekleyin.'; return; }
      pinDogrula($('a-pin').value).then(function (ok) {
        if (ok) { hataSayisi = 0; giris = true; panel(); }
        else {
          hataSayisi++;
          if (hataSayisi >= 5) { kilitBitis = Date.now() + 30000; hataSayisi = 0; }
          $('a-hata').textContent = 'PIN hatalı.'; $('a-pin').value = ''; $('a-pin').focus();
        }
      }).catch(function (h) { $('a-hata').textContent = h.message; });
    });
  }

  function panel() {
    if (!giris) return;
    var oyuncular = Depo.oyuncular(), oyunlar = Depo.oyunlar(), tablo = Depo.tablo(true);
    var gecerli = oyunlar.filter(function (o) { return o.gecerli; }).length;
    var html =
      '<div class="istat">' +
      '<div><b>' + Object.keys(oyuncular).length + '</b>Toplam oyuncu</div>' +
      '<div><b>' + oyunlar.length + '</b>Toplam oyun</div>' +
      '<div><b>' + gecerli + '</b>Geçerli oyun</div>' +
      '<div><b>' + (oyunlar.length - gecerli) + '</b>Geçersiz oyun</div></div>' +
      '<div class="satir">' +
      '<button type="button" class="birincil" id="a-deneme">Deneme oyunu başlat</button>' +
      '<button type="button" class="ikincil" id="a-csv">CSV dışa aktar</button>' +
      '<button type="button" class="ikincil" id="a-json">JSON yedek al</button>' +
      '<button type="button" class="ikincil" id="a-yukle">Yedekten geri yükle</button>' +
      '<input type="file" id="a-dosya" accept=".json,application/json" class="gizli">' +
      '<button type="button" class="ikincil" id="a-pin-degis">PIN değiştir</button>' +
      '<button type="button" class="tehlike" id="a-sil1">Bütün verileri sil</button></div>' +
      '<div id="a-alt"></div>' +
      '<div id="a-ayar"></div>' +
      '<h3>Skorlar (' + tablo.length + ')</h3>';
    if (!tablo.length) html += '<p class="ince">Henüz skor yok.</p>';
    else {
      html += '<table><thead><tr><th>Sıra</th><th>Görünen ad</th><th>Ad soyad</th><th>No</th><th>Süre</th><th>İstek</th><th>Oyun</th><th></th></tr></thead><tbody>';
      var sira = 0;
      tablo.forEach(function (k) {
        var o = oyuncular[k.no] || {};
        if (!k.gizli) sira++;
        html += '<tr class="' + (k.gizli ? 'gizlenmis' : '') + '" data-no="' + kacis(k.no) + '">' +
          '<td>' + (k.gizli ? 'gizli' : sira) + '</td>' +
          '<td><input value="' + kacis(k.ad) + '" maxlength="' + K.gorunenAdMax + '" class="a-ad"> <button type="button" class="ikincil a-kaydet">Kaydet</button></td>' +
          '<td>' + kacis(o.adSoyad) + '</td><td>' + maskele(k.no) + '</td>' +
          '<td>' + Depo.bicimSure(k.adim) + '</td><td>' + k.islenen + '</td><td>' + (o.oyunSayisi || 0) + '</td>' +
          '<td><button type="button" class="ikincil a-gizle">' + (k.gizli ? 'Göster' : 'Gizle') + '</button> ' +
          '<button type="button" class="tehlike a-skorsil">Sil</button></td></tr>';
      });
      html += '</tbody></table>';
    }
    $('a-icerik').innerHTML = html;

    $('a-deneme').onclick = function () { kapat(); kok.Oyun.denemeBaslat(); };
    $('a-csv').onclick = csvAktar;
    $('a-json').onclick = function () {
      indir('sunucu-yedek-' + damga() + '.json', JSON.stringify(Depo.yedekVerisi(), null, 2), 'application/json');
    };
    $('a-yukle').onclick = function () { $('a-dosya').click(); };
    $('a-dosya').onchange = function () {
      var f = this.files[0]; if (!f) return;
      var r = new FileReader();
      r.onload = function () {
        try {
          var v = JSON.parse(r.result);
          var n = v && v.oyuncular ? Object.keys(v.oyuncular).length : 0;
          if (!confirm('Yedek yüklenecek (' + n + ' oyuncu). Bu bilgisayardaki mevcut oyuncu ve skor kayıtlarının YERİNE geçecek. Devam edilsin mi?')) return;
          Depo.yedekYukle(v);
          kok.Oyun.bildir('Yedek geri yüklendi.');
          panel();
        } catch (h) { alert('Yedek yüklenemedi: ' + h.message); }
      };
      r.readAsText(f, 'utf-8');
    };
    $('a-pin-degis').onclick = pinDegistirFormu;
    $('a-sil1').onclick = silmeOnayi;
    ayarBolumu();

    $('a-icerik').querySelectorAll('tr[data-no]').forEach(function (tr) {
      var no = tr.getAttribute('data-no');
      tr.querySelector('.a-kaydet').onclick = function () {
        var ad = tr.querySelector('.a-ad').value.trim().replace(/\s+/g, ' ');
        if (!ad) return;
        Depo.gorunenAdDuzelt(no, ad); kok.Oyun.bildir('Görünen ad güncellendi.'); panel();
      };
      tr.querySelector('.a-gizle').onclick = function () {
        Depo.skorGizle(no, !tr.classList.contains('gizlenmis')); panel();
      };
      tr.querySelector('.a-skorsil').onclick = function () {
        if (!confirm('Bu oyuncunun skoru tablodan silinsin mi? (Oyun geçmişi kalır)')) return;
        Depo.skorSil(no); panel();
      };
    });
  }

  // ---------------- Oyun ayarları ----------------
  var AYAR_TANIM = [
    { ad: 'dogruArtis', etiket: 'Doğru sunucu: yük artışı (%)', en: 1, cok: 50 },
    { ad: 'yanlisArtis', etiket: 'Yanlış sunucu: yük artışı (%)', en: 1, cok: 100 },
    { ad: 'azalmaHizi', etiket: 'Saniyelik yük azalması (%)', en: 0.5, cok: 30 }
  ];
  var PROFIL_ADI = { acemi: 'Acemi', orta: 'Orta', iyi: 'İyi', kusursuz: 'Kusursuza yakın' };

  function sayiBicim(v) { return String(Math.round(v * 100) / 100).replace('.', ','); }

  function ayarBolumu() {
    var vars = Depo.varsayilanYuk(), ozel = Depo.ozelAyarVarMi();
    var html = '<h3>Oyun ayarları' + (ozel ? ' <span class="rozet">ÖZEL AYAR ETKİN</span>' : '') + '</h3>' +
      '<p class="ince">Değişiklik bir sonraki oyundan itibaren geçerlidir. Etkinlik başladıktan sonra değiştirmek, ' +
      'yeni skorların eskilerle karşılaştırılmasını bozar.</p><div class="ayar-izgara">';
    AYAR_TANIM.forEach(function (t) {
      html += '<label>' + t.etiket + ' <span class="ince">(varsayılan ' + sayiBicim(vars[t.ad]) + ', ' +
        sayiBicim(t.en) + '-' + t.cok + ')</span><input id="a-y-' + t.ad + '" inputmode="decimal" value="' + sayiBicim(K.yuk[t.ad]) + '"></label>';
    });
    html += '</div><div class="satir">' +
      '<button type="button" class="ikincil" id="a-y-hesap">Dengeyi hesapla</button>' +
      '<button type="button" class="birincil" id="a-y-kaydet">Kaydet</button>' +
      '<button type="button" class="ikincil" id="a-y-sifirla"' + (ozel ? '' : ' disabled') + '>Varsayılana dön</button>' +
      '<span id="a-y-hata" class="hata"></span></div><div id="a-y-sonuc"></div>';
    $('a-ayar').innerHTML = html;
    $('a-y-hesap').onclick = function () {
      var v = ayarOku(); if (!v) return;
      dengeGoster(v);
    };
    $('a-y-kaydet').onclick = function () {
      var v = ayarOku(); if (!v) return;
      var skorSayisi = Object.keys(Depo.skorlar()).length;
      if (skorSayisi && !confirm('Tabloda ' + skorSayisi + ' skor var. Yük değerlerini değiştirmek yeni skorların eskilerle karşılaştırılmasını bozar. Kaydedilsin mi?')) return;
      Depo.oyunAyarYaz(v);
      kok.Oyun.bildir('Oyun ayarları kaydedildi. Sonraki oyundan itibaren geçerli.');
      panel();
    };
    $('a-y-sifirla').onclick = function () {
      Depo.oyunAyarSifirla();
      kok.Oyun.bildir('Oyun ayarları config.js değerlerine döndü.');
      panel();
    };
  }

  function ayarOku() {
    var v = {}, hata = '';
    AYAR_TANIM.forEach(function (t) {
      if (hata) return;
      var ham = $('a-y-' + t.ad).value.trim().replace(',', '.');
      var n = Number(ham);
      if (ham === '' || !isFinite(n) || n < t.en || n > t.cok) hata = '"' + t.etiket + '" ' + sayiBicim(t.en) + ' ile ' + t.cok + ' arasında bir sayı olmalı.';
      else v[t.ad] = n;
    });
    $('a-y-hata').textContent = hata;
    return hata ? null : v;
  }

  // Botları bu değerlerle oynatır (her profil için 150 oyun); config.js'teki diğer değerler aynı kalır
  function dengeGoster(yuk) {
    var alan = $('a-y-sonuc');
    alan.innerHTML = '<p>Hesaplanıyor…</p>';
    $('a-y-hesap').disabled = true;
    var konfig = Object.assign({}, K, { yuk: Object.assign({}, K.yuk, yuk) });
    var profiller = ['acemi', 'orta', 'iyi', 'kusursuz'], sonuc = {}, i = 0, N = 150, TAVAN = 300;
    function sirada() {
      if (!$('a-y-sonuc')) return; // panel kapandı
      if (i >= profiller.length) return bitti();
      var ad = profiller[i++], s = [];
      for (var n = 0; n < N; n++) {
        var m = new OyunMantigi({ konfig: konfig, rastgele: BotOyuncu.mulberry32(1000 + n) });
        var b = new BotOyuncu(ad, 7 + n * 31);
        while (!m.bitti && m.sure() < TAVAN) { b.adim(m); m.adim(); }
        s.push(m.sure());
      }
      s.sort(function (a, b) { return a - b; });
      sonuc[ad] = { ortanca: s[Math.floor(N / 2)], enAz: s[0], enCok: s[N - 1], erken: s.filter(function (x) { return x < 25; }).length };
      setTimeout(sirada, 0);
    }
    function bitti() {
      $('a-y-hesap').disabled = false;
      var f = function (x) { return x >= TAVAN ? TAVAN + '+' : x.toFixed(1).replace('.', ','); };
      var html = '<table><thead><tr><th>Bot</th><th>Ortanca</th><th>En kısa</th><th>En uzun</th></tr></thead><tbody>';
      profiller.forEach(function (p) {
        var r = sonuc[p];
        html += '<tr><td>' + PROFIL_ADI[p] + '</td><td>' + f(r.ortanca) + ' sn</td><td>' + f(r.enAz) + ' sn</td><td>' + f(r.enCok) + ' sn</td></tr>';
      });
      html += '</tbody></table>';
      var notlar = [];
      if (sonuc.acemi.erken) notlar.push('Acemi botun ' + sonuc.acemi.erken + '/' + N + ' oyunu 25 saniyeden önce bitti.');
      var enUzun = Math.max(sonuc.acemi.enCok, sonuc.orta.enCok, sonuc.iyi.enCok, sonuc.kusursuz.enCok);
      if (enUzun > 150) notlar.push('150 saniyeyi geçen oyun var (en uzun ' + f(enUzun) + ' sn). Stant kuyruğu uzayabilir.');
      if (!(sonuc.acemi.ortanca < sonuc.orta.ortanca && sonuc.orta.ortanca < sonuc.iyi.ortanca && sonuc.iyi.ortanca <= sonuc.kusursuz.ortanca))
        notlar.push('Beceri sıralaması bozuk: daha iyi oynayan bot daha uzun dayanmıyor.');
      html += notlar.length
        ? '<p class="hata">Dikkat: ' + notlar.join(' ') + '</p>'
        : '<p class="bilgi">Hedeflere uygun: acemi 25 saniyeden önce elenmiyor, hiçbir oyun 150 saniyeyi geçmiyor, sıralama korunuyor.</p>';
      html += '<p class="ince">Botlar insan oyuncunun yaklaşık bir modelidir; sonuçlar yön göstericidir.</p>';
      $('a-y-sonuc').innerHTML = html;
    }
    setTimeout(sirada, 30);
  }

  function pinDegistirFormu() {
    $('a-alt').innerHTML = '<form id="a-pf" class="satir"><input type="password" id="a-eski" placeholder="Mevcut PIN" inputmode="numeric">' +
      '<input type="password" id="a-yeni" placeholder="Yeni PIN" inputmode="numeric"><button class="birincil" type="submit">Değiştir</button><span id="a-hata" class="hata"></span></form>';
    $('a-eski').focus();
    $('a-pf').onsubmit = function (e) {
      e.preventDefault();
      var yeni = $('a-yeni').value;
      if (!/^\d{4,12}$/.test(yeni)) { $('a-hata').textContent = 'Yeni PIN 4-12 rakam olmalı.'; return; }
      pinDogrula($('a-eski').value).then(function (ok) {
        if (!ok) { $('a-hata').textContent = 'Mevcut PIN hatalı.'; return; }
        return pinBelirle(yeni).then(function () { $('a-alt').innerHTML = ''; kok.Oyun.bildir('PIN değiştirildi.'); });
      });
    };
  }

  function silmeOnayi() {
    $('a-alt').innerHTML =
      '<div class="panel" style="padding:20px 24px;margin:8px 0"><p><strong>1. aşama:</strong> Bütün oyuncu, skor ve oyun kayıtları kalıcı olarak silinecek. ' +
      'Bu işlem geri alınamaz. Önce JSON yedek almanız önerilir. (Admin PIN\'i ve ses ayarı silinmez.)</p>' +
      '<div class="satir"><span>2. aşama: onaylamak için <b>SİL</b> yazın:</span><input id="a-silonay" autocomplete="off" style="width:140px">' +
      '<button type="button" class="tehlike" id="a-sil2" disabled>Kalıcı olarak sil</button>' +
      '<button type="button" class="ikincil" id="a-silvaz">Vazgeç</button></div></div>';
    $('a-silonay').focus();
    $('a-silonay').oninput = function () { $('a-sil2').disabled = this.value.trim().toLocaleUpperCase('tr-TR') !== 'SİL'; };
    $('a-silvaz').onclick = function () { $('a-alt').innerHTML = ''; };
    $('a-sil2').onclick = function () {
      Depo.hepsiniSil();
      kok.Oyun.bildir('Bütün veriler silindi.');
      panel();
    };
  }

  function damga() {
    var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes());
  }

  function indir(ad, icerik, tip) {
    var blob = new Blob([icerik], { type: tip + ';charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = ad;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }

  // Excel (Türkçe): UTF-8 BOM, ";" ayırıcı, ondalık virgül; öğrenci no metin olarak (baştaki sıfırlar korunur)
  function csvAktar() {
    var oyuncular = Depo.oyuncular(), skorlar = Depo.skorlar(), tablo = Depo.tablo();
    var siralar = {}; tablo.forEach(function (k, i) { siralar[k.no] = i + 1; });
    var hucre = function (v) { v = String(v == null ? '' : v); if (/^[=+\-@]/.test(v)) v = "'" + v; /* formül enjeksiyonuna karşı */ return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    var satirlar = [['Sıra', 'Görünen Ad', 'Ad Soyad', 'Öğrenci No', 'En İyi Süre (sn)', 'İşlenen İstek', 'Oyun Sayısı', 'Geçersiz Oyun', 'Gizli', 'Skor Zamanı', 'Kayıt Zamanı']];
    Object.keys(oyuncular).sort(function (a, b) { return (siralar[a] || 1e9) - (siralar[b] || 1e9); }).forEach(function (no) {
      var o = oyuncular[no], s = skorlar[no];
      satirlar.push([
        siralar[no] || '', hucre(o.gorunenAd), hucre(o.adSoyad), '="' + no + '"',
        s ? Depo.bicimSure(s.adim) : '', s ? s.islenen : '', o.oyunSayisi || 0, o.gecersizSayisi || 0,
        s && s.gizli ? 'evet' : '', s ? new Date(s.zaman).toLocaleString('tr-TR') : '', new Date(o.kayitZamani).toLocaleString('tr-TR')
      ]);
    });
    var csv = '\ufeff' + satirlar.map(function (r) { return r.join(';'); }).join('\r\n');
    indir('sunucu-skorlar-' + damga() + '.csv', csv, 'text/csv');
  }

  function tus(e) {
    if (e.key === 'Escape') { e.preventDefault(); kapat(); }
  }

  $('a-kapat').addEventListener('click', kapat);

  kok.Admin = { ac: ac, kapat: kapat, acikMi: function () { return acik; }, tus: tus };
})(window);
