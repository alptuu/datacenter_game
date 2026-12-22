/*
 * skor.html — ikinci ekrandaki canlı skor tablosu.
 * Aynı tarayıcıda oyun sekmesi skor yazınca BroadcastChannel/storage olayıyla yenilemeden güncellenir.
 */
(function () {
  'use strict';
  var K = window.KONFIG;
  var $ = function (id) { return document.getElementById(id); };
  var kapsayici = $('kapsayici'), liste = $('sk-liste');
  var satirlar = new Map();   // öğrenci no -> { el, adim } (no yalnızca bellekte anahtar; sayfada yazılmaz)
  var oncekiLider = undefined, duyuruZaman = null;

  var TAC = '<svg class="tac" viewBox="-40 -32 80 56"><path d="M-30 18 L-34 -16 L-15 0 L0 -24 L15 0 L34 -16 L30 18 Z" fill="#f8f6f0" stroke="#1c1c28" stroke-width="3"/><circle cx="-34" cy="-16" r="5" fill="#91bfe5"/><circle cx="0" cy="-24" r="5" fill="#91bfe5"/><circle cx="34" cy="-16" r="5" fill="#91bfe5"/></svg>';

  function olcekle() {
    var s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    var ox = (window.innerWidth - 1920 * s) / 2, oy = (window.innerHeight - 1080 * s) / 2;
    kapsayici.style.transform = 'translate(' + ox + 'px,' + oy + 'px) scale(' + s + ')';
    karBoyutla(s);
  }

  function kacis(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function satirY(i) { return i === 0 ? 0 : 92 + (i - 1) * 76; }

  function yenile(ilk) {
    var tablo = Depo.tablo().slice(0, K.tabloBoyu);
    var gorulen = new Set();
    $('sk-bos').style.display = tablo.length ? 'none' : 'block';
    $('sk-oyuncu-sayi').textContent = Object.keys(Depo.oyuncular()).length;

    tablo.forEach(function (k, i) {
      gorulen.add(k.no);
      var s = satirlar.get(k.no), yeni = false;
      if (!s) {
        var el = document.createElement('li');
        el.className = 'sk-satir';
        el.style.transform = 'translateY(' + (ilk ? satirY(i) : 820) + 'px)';
        if (!ilk) el.style.opacity = '0';
        liste.appendChild(el);
        s = { el: el, adim: k.adim };
        satirlar.set(k.no, s);
        yeni = !ilk;
      } else if (s.adim !== k.adim) {
        yeni = true; s.adim = k.adim;
      }
      s.el.innerHTML = '<span class="sira">' + (i + 1) + '</span><span class="ad">' + (i === 0 ? TAC : '') + '<span>' + kacis(k.ad) + '</span></span>' +
        '<span class="sure">' + Depo.bicimSure(k.adim) + '<small>sn</small></span><span class="istek">' + k.islenen + ' istek</span>';
      s.el.classList.toggle('birinci', i === 0);
      s.el.style.zIndex = yeni ? 5 : 1;
      (function (el, y, parla) {
        requestAnimationFrame(function () {
          requestAnimationFrame(function () {
            el.style.opacity = '1';
            el.style.transform = 'translateY(' + y + 'px)';
            if (parla) { el.classList.remove('yeni'); void el.offsetWidth; el.classList.add('yeni'); }
          });
        });
      })(s.el, satirY(i), yeni);
    });

    satirlar.forEach(function (s, no) {
      if (gorulen.has(no)) return;
      satirlar.delete(no);
      s.el.style.opacity = '0';
      setTimeout(function () { s.el.remove(); }, 700);
    });

    var lider = tablo.length ? tablo[0] : null;
    var liderNo = lider ? lider.no : null;
    if (!ilk && liderNo && liderNo !== oncekiLider) duyur(lider);
    oncekiLider = liderNo;
  }

  function duyur(k) {
    $('sk-duyuru-ad').textContent = k.ad;
    $('sk-duyuru-sure').textContent = Depo.bicimSure(k.adim) + ' sn';
    var d = $('sk-duyuru');
    setTimeout(function () { d.classList.add('gorunur'); }, 900);
    clearTimeout(duyuruZaman);
    duyuruZaman = setTimeout(function () { d.classList.remove('gorunur'); }, 7000);
  }

  // ---- canlı güncelleme ----
  var bekleyen = null;
  function planla() { clearTimeout(bekleyen); bekleyen = setTimeout(function () { yenile(false); }, 120); }
  if (Depo.kanal) Depo.kanal.onmessage = planla;
  window.addEventListener('storage', function (e) { if (!e.key || e.key.indexOf(Depo.ONEK) === 0) planla(); });
  setInterval(function () { yenile(false); }, 10000); // yedek yoklama

  // ---- tam ekran ----
  function tamEkran() {
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
  }
  document.addEventListener('click', tamEkran);
  document.addEventListener('keydown', function (e) { if (e.code === 'KeyF') tamEkran(); });

  // ---- arka planda kar ----
  var kar = $('kar'), kctx = kar.getContext('2d'), taneler = [];
  for (var i = 0; i < 120; i++) taneler.push({ x: Math.random() * 1920, y: Math.random() * 1080, r: 1 + Math.random() * 3, v: 20 + Math.random() * 40, f: Math.random() * 6 });
  function karBoyutla(s) {
    var dpr = window.devicePixelRatio || 1;
    kar.width = Math.round(1920 * s * dpr); kar.height = Math.round(1080 * s * dpr);
    kctx.setTransform(s * dpr, 0, 0, s * dpr, 0, 0);
  }
  var once = performance.now();
  function karCiz(t) {
    var dt = Math.min(0.1, (t - once) / 1000); once = t;
    kctx.clearRect(0, 0, 1920, 1080);
    taneler.forEach(function (k) {
      k.y += k.v * dt; k.x += Math.sin(t / 1400 + k.f) * 10 * dt;
      if (k.y > 1085) { k.y = -5; k.x = Math.random() * 1920; }
      kctx.fillStyle = 'rgba(248,246,240,' + (0.25 + k.r * 0.12) + ')';
      kctx.beginPath(); kctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); kctx.fill();
    });
    requestAnimationFrame(karCiz);
  }

  window.addEventListener('resize', olcekle);
  olcekle();
  yenile(true);
  requestAnimationFrame(karCiz);
})();
