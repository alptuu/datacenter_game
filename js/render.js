/*
 * Çizim — yalnızca görüntü üretir, oyun mantığını değiştirmez.
 * Tasarım alanı 1920x1080; main.js tuvali ekrana göre ölçekler.
 */
(function (kok) {
  'use strict';
  var W = 1920, H = 1080;
  var R = { arka: '#06203a', kasa: '#1c1c28', yazi: '#f8f6f0', web: '#1085ab', veri: '#159da6', gorsel: '#91bfe5', gri: '#91948f' };
  var RENK = [R.web, R.veri, R.gorsel];
  var FONT = '"Segoe UI", system-ui, -apple-system, "Helvetica Neue", Arial, sans-serif';
  var KULE_X = [480, 960, 1440];
  var KULE_UST = 610, KULE_ALT = 985, KULE_G = 210;
  var YONLENDIRICI = { x: 960, y: 420 };
  var SLOT_ARALIK = 104;
  var TUS_YAZI = ['Sol ok', 'Aşağı ok', 'Sağ ok'];
  var AD = ['WEB', 'VERİ', 'GÖRSEL'];

  var ctx, olcek = 1;
  var kar = [], parcaciklar = [], paketler = [], kuyrukGorunum = {}, gostergeYuk = [0, 0, 0];
  var ledFaz = [];
  var liderAfisi = 0, onbellekDalga = -1, uyari80 = [false, false, false];
  var cokusPaketleriAtildi = false;

  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function karistir(h1, h2, t) {
    var a = parseInt(h1.slice(1), 16), b = parseInt(h2.slice(1), 16);
    var r = Math.round((a >> 16) * (1 - t) + (b >> 16) * t);
    var g = Math.round(((a >> 8) & 255) * (1 - t) + ((b >> 8) & 255) * t);
    var bl = Math.round((a & 255) * (1 - t) + (b & 255) * t);
    return 'rgb(' + r + ',' + g + ',' + bl + ')';
  }

  function baslat(tuval) {
    ctx = tuval.getContext('2d');
    for (var i = 0; i < 170; i++) kar.push(yeniKar(true));
    for (var k = 0; k < 3; k++) { ledFaz.push([]); for (var j = 0; j < 40; j++) ledFaz[k].push(Math.random() * Math.PI * 2); }
  }
  function yeniKar(rast) {
    return { x: Math.random() * W, y: rast ? Math.random() * H : -10, r: 1 + Math.random() * 3.2, v: 25 + Math.random() * 55, f: Math.random() * 6 };
  }

  function boyutla(tuval, o, dpr) {
    olcek = o;
    tuval.width = Math.round(W * o * dpr);
    tuval.height = Math.round(H * o * dpr);
    ctx.setTransform(o * dpr, 0, 0, o * dpr, 0, 0);
  }

  // ---------- Simgeler ----------
  function sekil(tur, x, y, r, renk, konturRenk, konturKalin) {
    ctx.beginPath();
    if (tur === 0) ctx.arc(x, y, r, 0, Math.PI * 2);
    else if (tur === 1) { var s = r * 0.9; ctx.rect(x - s, y - s, s * 2, s * 2); }
    else { var h = r * 1.15; ctx.moveTo(x, y - h); ctx.lineTo(x + h * 1.05, y + h * 0.75); ctx.lineTo(x - h * 1.05, y + h * 0.75); ctx.closePath(); }
    if (renk) { ctx.fillStyle = renk; ctx.fill(); }
    if (konturKalin) { ctx.lineJoin = 'round'; ctx.lineWidth = konturKalin; ctx.strokeStyle = konturRenk || R.yazi; ctx.stroke(); }
  }
  function istekSimgesi(tur, x, y, r, alfa) {
    ctx.globalAlpha = alfa == null ? 1 : alfa;
    sekil(tur, x, y, r, RENK[tur], R.yazi, Math.max(2, r * 0.14));
    ctx.globalAlpha = 1;
  }
  function uyariUcgeni(x, y, b, renk, unlem) {
    ctx.beginPath(); ctx.moveTo(x, y - b); ctx.lineTo(x + b * 1.1, y + b * 0.8); ctx.lineTo(x - b * 1.1, y + b * 0.8); ctx.closePath();
    ctx.fillStyle = renk || R.yazi; ctx.fill();
    ctx.fillStyle = unlem || (renk === R.kasa ? R.yazi : R.kasa); ctx.font = '900 ' + Math.round(b * 1.1) + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('!', x, y + b * 0.18);
  }
  function ok(yon, x, y, b) {
    ctx.save(); ctx.translate(x, y); ctx.rotate([Math.PI, Math.PI / 2, 0][yon]);
    ctx.beginPath(); ctx.moveTo(b, 0); ctx.lineTo(-b * 0.2, -b * 0.8); ctx.lineTo(-b * 0.2, -b * 0.3); ctx.lineTo(-b, -b * 0.3);
    ctx.lineTo(-b, b * 0.3); ctx.lineTo(-b * 0.2, b * 0.3); ctx.lineTo(-b * 0.2, b * 0.8); ctx.closePath();
    ctx.fill(); ctx.restore();
  }
  function yuvarlakDikdortgen(x, y, w, h, r) {
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function yazi(metin, x, y, boyut, renk, hiza, kalinlik) {
    ctx.font = (kalinlik || 700) + ' ' + boyut + 'px ' + FONT;
    ctx.fillStyle = renk || R.yazi; ctx.textAlign = hiza || 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(metin, x, y);
  }

  // ---------- Arka plan ----------
  function arkaPlan(t, dt, karHizi) {
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#041729'); g.addColorStop(0.6, R.arka); g.addColorStop(1, karistir(R.arka, R.web, 0.25));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // yıldızlar
    for (var i = 0; i < 60; i++) {
      var sx = (i * 397) % W, sy = (i * 131) % 420;
      ctx.fillStyle = rgba(R.yazi, 0.25 + 0.2 * Math.sin(t * 0.8 + i));
      ctx.fillRect(sx, sy, 2, 2);
    }
    // uzak karlı tepeler
    ctx.fillStyle = rgba(R.gorsel, 0.08);
    ctx.beginPath(); ctx.moveTo(0, 820);
    for (var x = 0; x <= W; x += 80) ctx.lineTo(x, 760 + Math.sin(x * 0.004) * 60 + Math.sin(x * 0.011) * 25);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = rgba(R.gorsel, 0.12);
    ctx.beginPath(); ctx.moveTo(0, 900);
    for (x = 0; x <= W; x += 60) ctx.lineTo(x, 870 + Math.sin(x * 0.006 + 2) * 40);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // zemin karı
    ctx.fillStyle = R.yazi;
    ctx.beginPath(); ctx.moveTo(0, 985);
    for (x = 0; x <= W; x += 40) ctx.lineTo(x, 980 + Math.sin(x * 0.01) * 6);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = rgba(R.gorsel, 0.35);
    ctx.fillRect(0, 1030, W, 50);
    // kar taneleri
    for (i = 0; i < kar.length; i++) {
      var k = kar[i];
      k.y += k.v * dt * karHizi; k.x += Math.sin(t * 0.7 + k.f) * 12 * dt;
      if (k.y > H) { kar[i] = yeniKar(false); continue; }
      ctx.fillStyle = rgba(R.yazi, 0.35 + k.r * 0.15);
      ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- Hatlar ----------
  function hatYolu(i) {
    var bx = YONLENDIRICI.x, by = YONLENDIRICI.y + 40;
    var ex = KULE_X[i], ey = KULE_UST - 70;
    return { bx: bx, by: by, cx: (bx + ex) / 2, cy: by + 40 + (i === 1 ? 0 : 60), ex: ex, ey: ey };
  }
  function hatNoktasi(p, u) {
    var a = (1 - u) * (1 - u), b = 2 * (1 - u) * u, c = u * u;
    return { x: a * p.bx + b * p.cx + c * p.ex, y: a * p.by + b * p.cy + c * p.ey };
  }
  function hatlar(t, akisHizi, karanlik) {
    // giriş hattı (kuyruk)
    ctx.lineCap = 'round';
    ctx.strokeStyle = rgba(R.gri, karanlik ? 0.35 : 0.8); ctx.lineWidth = 10;
    ctx.beginPath(); ctx.moveTo(-20, YONLENDIRICI.y); ctx.lineTo(YONLENDIRICI.x, YONLENDIRICI.y); ctx.stroke();
    for (var i = 0; i < 3; i++) {
      var p = hatYolu(i);
      ctx.strokeStyle = rgba(R.gri, karanlik ? 0.35 : 0.8); ctx.lineWidth = 8;
      ctx.beginPath(); ctx.moveTo(p.bx, p.by); ctx.quadraticCurveTo(p.cx, p.cy, p.ex, p.ey); ctx.stroke();
      if (!karanlik) {
        ctx.setLineDash([6, 22]); ctx.lineDashOffset = -t * 60 * akisHizi;
        ctx.strokeStyle = rgba(RENK[i], 0.9); ctx.lineWidth = 4;
        ctx.beginPath(); ctx.moveTo(p.bx, p.by); ctx.quadraticCurveTo(p.cx, p.cy, p.ex, p.ey); ctx.stroke();
        ctx.setLineDash([]);
      }
    }
    if (!karanlik) {
      ctx.setLineDash([6, 26]); ctx.lineDashOffset = -t * 60 * akisHizi;
      ctx.strokeStyle = rgba(R.gorsel, 0.6); ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-20, YONLENDIRICI.y); ctx.lineTo(YONLENDIRICI.x - 40, YONLENDIRICI.y); ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // ---------- Sunucu kulesi ----------
  function kule(i, yuk, t, sonuk, alistirma) {
    var x0 = KULE_X[i], oran = yuk / 100;
    var titreme = yuk > 50 ? (yuk - 50) / 50 * 5 : 0;
    var dx = sonuk ? 0 : Math.sin(t * 43 + i) * titreme, dy = sonuk ? 0 : Math.cos(t * 37 + i * 2) * titreme * 0.4;
    ctx.save(); ctx.translate(dx, dy);
    var x = x0 - KULE_G / 2, y = KULE_UST, h = KULE_ALT - KULE_UST;
    var tehlike = yuk >= 80 && !sonuk;

    // gölge
    ctx.fillStyle = rgba(R.arka, 0.5); ctx.beginPath(); ctx.ellipse(x0, KULE_ALT + 6, KULE_G * 0.62, 14, 0, 0, Math.PI * 2); ctx.fill();
    // kasa
    yuvarlakDikdortgen(x, y, KULE_G, h, 14);
    ctx.fillStyle = R.kasa; ctx.fill();
    ctx.lineWidth = tehlike ? 5 : 3;
    ctx.strokeStyle = tehlike ? R.yazi : rgba(RENK[i], sonuk ? 0.25 : 0.8);
    if (tehlike) ctx.setLineDash([16, 10]);
    ctx.stroke(); ctx.setLineDash([]);
    // raf birimleri ve LED'ler
    var birim = 9, bh = (h - 70) / birim;
    for (var b = 0; b < birim; b++) {
      var by = y + 22 + b * bh;
      ctx.fillStyle = rgba(R.arka, 0.7); yuvarlakDikdortgen(x + 16, by, KULE_G - 32, bh - 8, 5); ctx.fill();
      for (var l = 0; l < 4; l++) {
        var faz = ledFaz[i][b * 4 + l];
        var hiz = 0.8 + oran * 1.6; // en fazla ~2,4 Hz, yumuşak geçişli
        var parlak = sonuk ? 0.06 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * hiz * Math.PI * 2 * 0.5 + faz));
        ctx.fillStyle = rgba(RENK[i], parlak);
        ctx.beginPath(); ctx.arc(x + 34 + l * 18, by + (bh - 8) / 2, 4.5, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = rgba(R.gri, sonuk ? 0.15 : 0.45);
      ctx.fillRect(x + 120, by + (bh - 8) / 2 - 2, 60, 4);
    }
    // kar örtüsü
    ctx.fillStyle = R.yazi;
    ctx.beginPath(); ctx.moveTo(x - 4, y + 8);
    ctx.quadraticCurveTo(x + 20, y - 18, x + KULE_G * 0.4, y - 10);
    ctx.quadraticCurveTo(x + KULE_G * 0.7, y - 22, x + KULE_G + 4, y + 6);
    ctx.quadraticCurveTo(x + KULE_G - 10, y + 16, x + KULE_G * 0.75, y + 10);
    ctx.quadraticCurveTo(x + KULE_G * 0.5, y + 22, x + 20, y + 12);
    ctx.closePath(); ctx.fill();

    // yük göstergesi (kasanın sağında)
    var gx = x + KULE_G + 22, gw = 34, gy = y + 10, gh = h - 20;
    yuvarlakDikdortgen(gx, gy, gw, gh, 10); ctx.fillStyle = rgba(R.kasa, 0.9); ctx.fill();
    ctx.strokeStyle = rgba(R.gri, 0.7); ctx.lineWidth = 2; ctx.stroke();
    var dolu = Math.min(1, oran) * (gh - 8);
    ctx.save(); yuvarlakDikdortgen(gx + 4, gy + gh - 4 - dolu, gw - 8, dolu, 6); ctx.clip();
    ctx.fillStyle = sonuk ? rgba(R.gri, 0.4) : RENK[i]; ctx.fillRect(gx, gy, gw, gh);
    if (tehlike) {
      ctx.strokeStyle = rgba(R.yazi, 0.7); ctx.lineWidth = 6;
      for (var s = -2; s < 30; s++) { ctx.beginPath(); ctx.moveTo(gx - 10, gy + s * 18 - (t * 40) % 18); ctx.lineTo(gx + gw + 10, gy + s * 18 - 20 - (t * 40) % 18); ctx.stroke(); }
    }
    ctx.restore();
    // %80 çizgisi
    var y80 = gy + 4 + (gh - 8) * 0.2;
    ctx.strokeStyle = R.yazi; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(gx - 6, y80); ctx.lineTo(gx + gw + 6, y80); ctx.stroke();
    yazi('%' + Math.floor(yuk), gx + gw / 2, gy - 22, 26, tehlike ? R.yazi : rgba(R.yazi, 0.85), 'center', 800);

    // simge rozeti ve ad
    var rx = x0, ry = y - 64;
    ctx.beginPath(); ctx.arc(rx, ry, 44, 0, Math.PI * 2); ctx.fillStyle = R.kasa; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba(RENK[i], sonuk ? 0.3 : 1); ctx.stroke();
    ctx.globalAlpha = sonuk ? 0.35 : 1; sekil(i, rx, ry, 24, RENK[i], R.yazi, 4); ctx.globalAlpha = 1;
    ctx.restore();

    // tuş ipucu
    var ipY = KULE_ALT + 48;
    ctx.fillStyle = alistirma ? R.yazi : rgba(R.kasa, 0.85);
    ctx.save();
    yuvarlakDikdortgen(x0 - 150, ipY - 26, 300, 52, 26); ctx.fill();
    ctx.fillStyle = alistirma ? R.kasa : R.yazi;
    ok(i, x0 - 104, ipY, 16);
    yazi(AD[i] + ' · ' + TUS_YAZI[i], x0 + 14, ipY, 24, alistirma ? R.kasa : R.yazi, 'center', 800);
    ctx.restore();

    // aşırı yük uyarısı
    if (tehlike) {
      var nabiz = 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * 1.2);
      var ey = KULE_UST + 150;
      ctx.save(); ctx.translate(dx, dy);
      // yumuşak nabız: yalnızca dış hale büyüyüp küçülür (yanıp sönme yok)
      yuvarlakDikdortgen(x0 - 125 - nabiz * 8, ey - 32 - nabiz * 8, 250 + nabiz * 16, 64 + nabiz * 16, 20);
      ctx.fillStyle = rgba(R.yazi, 0.25); ctx.fill();
      yuvarlakDikdortgen(x0 - 125, ey - 32, 250, 64, 14); ctx.fillStyle = R.yazi; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = R.kasa; ctx.stroke();
      uyariUcgeni(x0 - 88, ey + 2, 18, R.kasa, R.yazi);
      yazi('AŞIRI YÜK', x0 + 20, ey + 2, 30, R.kasa, 'center', 900);
      ctx.restore();
    }
  }

  // ---------- Kuyruk ----------
  function kuyruk(m, dt, karanlik, sade) {
    var y = YONLENDIRICI.y;
    // yönlendirici
    ctx.beginPath(); ctx.arc(YONLENDIRICI.x, y, 62, 0, Math.PI * 2); ctx.fillStyle = R.kasa; ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = rgba(R.gorsel, karanlik ? 0.3 : 0.9); ctx.stroke();
    // boş yuvalar
    var max = m ? m.K.maxBekleyen : 8;
    // öndeki istek dahil "max" yuva; daha fazlası gelirse site çöker
    for (var s = 1; s < max; s++) {
      var sx = YONLENDIRICI.x - s * SLOT_ARALIK;
      ctx.strokeStyle = rgba(R.yazi, 0.22); ctx.lineWidth = 2; ctx.setLineDash([5, 6]);
      ctx.beginPath(); ctx.arc(sx, y, 30, 0, Math.PI * 2); ctx.stroke(); ctx.setLineDash([]);
    }
    if (!m) return;
    var n = m.kuyruk.length;
    var kritik = n >= max - 1;
    var lx = YONLENDIRICI.x - SLOT_ARALIK * (max - 1) - 34;
    if (sade) { kuyrukSimgeleri(m, dt); return; }
    yazi('BEKLEYEN', lx, y - 74, 22, rgba(R.yazi, 0.75), 'left', 800);
    yazi(Math.min(n, max) + ' / ' + max, lx + 118, y - 74, 30, R.yazi, 'left', 900);
    if (kritik && !karanlik) {
      uyariUcgeni(lx + 228, y - 76, 16, R.yazi);
      yazi('KUYRUK DOLUYOR', lx + 256, y - 74, 22, R.yazi, 'left', 800);
    }

    kuyrukSimgeleri(m, dt);
  }

  function kuyrukSimgeleri(m, dt) {
    var y = YONLENDIRICI.y, n = m.kuyruk.length;
    var gorulen = {};
    for (var i = 0; i < n; i++) {
      var id = m.kuyrukIdler[i];
      gorulen[id] = true;
      var hedefX = YONLENDIRICI.x - i * SLOT_ARALIK;
      var g = kuyrukGorunum[id];
      if (!g) g = kuyrukGorunum[id] = { x: -60 };
      g.x += (hedefX - g.x) * Math.min(1, dt * 14);
      var r = i === 0 ? 38 : 26;
      if (i === 0) {
        ctx.beginPath(); ctx.arc(g.x, y, 54, 0, Math.PI * 2); ctx.fillStyle = rgba(RENK[m.kuyruk[0]], 0.25); ctx.fill();
      }
      istekSimgesi(m.kuyruk[i], g.x, y, r, i === 0 ? 1 : 0.9);
    }
    for (var k in kuyrukGorunum) if (!gorulen[k]) delete kuyrukGorunum[k];
  }

  // ---------- Parçacıklar ----------
  function parcacikEkle(p) { parcaciklar.push(p); if (parcaciklar.length > 900) parcaciklar.shift(); }
  function parcaciklariCiz(dt) {
    for (var i = parcaciklar.length - 1; i >= 0; i--) {
      var p = parcaciklar[i];
      p.yas += dt;
      if (p.yas >= p.omur) { parcaciklar.splice(i, 1); continue; }
      p.vy += (p.g || 0) * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.don) p.a = (p.a || 0) + p.don * dt;
      var u = p.yas / p.omur, alfa = (p.alfa == null ? 1 : p.alfa) * (1 - u);
      if (p.tip === 'buhar') {
        ctx.fillStyle = rgba(R.yazi, 0.28 * (1 - u));
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * (1 + u * 2), 0, Math.PI * 2); ctx.fill();
      } else if (p.tip === 'istek') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a || 0); istekSimgesi(p.tur, 0, 0, p.r, alfa); ctx.restore();
      } else if (p.tip === 'konfeti') {
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a || 0); ctx.globalAlpha = Math.min(1, alfa * 1.5);
        ctx.fillStyle = p.renk; ctx.fillRect(-p.r, -p.r * 0.45, p.r * 2, p.r * 0.9); ctx.restore(); ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = rgba(p.renk || R.yazi, alfa);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
    }
  }

  function paketleriCiz(dt) {
    for (var i = paketler.length - 1; i >= 0; i--) {
      var p = paketler[i];
      p.u += dt / 0.28;
      var yol = hatYolu(p.hedef);
      if (p.u >= 1) {
        paketler.splice(i, 1);
        for (var k = 0; k < (p.dogru ? 10 : 18); k++) {
          var a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 160;
          parcacikEkle({ x: yol.ex, y: yol.ey, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, g: 260, r: 3 + Math.random() * 2,
                         omur: 0.5, yas: 0, renk: p.dogru ? RENK[p.hedef] : R.gri });
        }
        continue;
      }
      var n = hatNoktasi(yol, p.u);
      istekSimgesi(p.tur, n.x, n.y, 24, 1);
      if (!p.dogru) { // yanlış gönderim: üstünde çarpı
        ctx.strokeStyle = R.yazi; ctx.lineWidth = 5; ctx.beginPath();
        ctx.moveTo(n.x + 16, n.y - 34); ctx.lineTo(n.x + 32, n.y - 18); ctx.moveTo(n.x + 32, n.y - 34); ctx.lineTo(n.x + 16, n.y - 18); ctx.stroke();
      }
    }
  }

  function buharUret(yukler, dt, sonuk) {
    if (sonuk) return;
    for (var i = 0; i < 3; i++) {
      if (yukler[i] < 55) continue;
      var olasilik = (yukler[i] - 55) / 45 * 18 * dt;
      if (Math.random() < olasilik) {
        parcacikEkle({ tip: 'buhar', x: KULE_X[i] - 70 + Math.random() * 140, y: KULE_UST - 10, vx: (Math.random() - 0.5) * 20,
                       vy: -40 - Math.random() * 40, r: 8 + Math.random() * 8, omur: 1.6, yas: 0 });
      }
    }
  }

  // ---------- Üst bilgi ----------
  function ustBilgi(g, t) {
    var m = g.m;
    if (!m) return;
    // geçen süre: büyük ve ortada
    yazi(g.sureMetni, W / 2, 112, 136, R.yazi, 'center', 900);
    yazi('sn', W / 2 + ctx.measureText(g.sureMetni).width / 2 + 40, 140, 40, rgba(R.yazi, 0.7), 'center', 700);
    if (g.altBilgi) yazi(g.altBilgi, W / 2, 196, 28, rgba(R.yazi, 0.8), 'center', 600);

    // önbellek
    var kalan = m.onbellekKalan > 0;
    var cx = W - 330, cy = 120;
    ctx.save();
    yuvarlakDikdortgen(cx - 180, cy - 42, 360, 84, 18);
    ctx.fillStyle = kalan ? rgba(R.veri, 0.3) : rgba(R.kasa, 0.7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = kalan ? R.veri : rgba(R.gri, 0.6);
    if (!kalan) ctx.setLineDash([8, 8]);
    ctx.stroke(); ctx.setLineDash([]);
    yazi('ÖNBELLEK', cx - 160, cy - 16, 20, kalan ? R.yazi : R.gri, 'left', 800);
    yazi(kalan ? 'HAZIR' : 'KULLANILDI', cx - 160, cy + 16, 28, kalan ? R.yazi : R.gri, 'left', 900);
    yuvarlakDikdortgen(cx + 56, cy - 22, 110, 44, 8); ctx.fillStyle = kalan ? R.yazi : rgba(R.gri, 0.25); ctx.fill();
    yazi('BOŞLUK', cx + 111, cy + 1, 20, kalan ? R.kasa : R.gri, 'center', 900);
    ctx.restore();

    // mod etiketi
    if (g.etiket) {
      ctx.save();
      yuvarlakDikdortgen(60, 64, 340, 76, 16); ctx.fillStyle = R.yazi; ctx.fill();
      yazi(g.etiket, 230, 103, 36, R.kasa, 'center', 900);
      ctx.restore();
    }

    // trafik dalgası
    var dd = m.dalgaDurumu(m.sure());
    if (dd > 0) {
      var by = 262;
      ctx.save();
      yuvarlakDikdortgen(W / 2 - 330, by - 34, 660, 68, 34);
      ctx.fillStyle = dd === 2 ? R.yazi : rgba(R.kasa, 0.9); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = R.yazi; ctx.stroke();
      uyariUcgeni(W / 2 - 270, by + 2, 18, dd === 2 ? R.kasa : R.yazi);
      yazi(dd === 2 ? 'TRAFİK DALGASI!' : 'TRAFİK DALGASI GELİYOR', W / 2 + 20, by + 2, 34, dd === 2 ? R.kasa : R.yazi, 'center', 900);
      ctx.restore();
    }

    // yeni lider afişi
    if (liderAfisi > 0) {
      var u = Math.min(1, (2.6 - liderAfisi) * 4);
      ctx.save(); ctx.globalAlpha = Math.min(1, liderAfisi * 2);
      ctx.translate(460, 125); ctx.scale(0.6 + 0.4 * u, 0.6 + 0.4 * u);
      yuvarlakDikdortgen(-250, -50, 500, 100, 22); ctx.fillStyle = R.veri; ctx.fill();
      ctx.lineWidth = 4; ctx.strokeStyle = R.yazi; ctx.stroke();
      tac(-175, 0, 1.15);
      yazi('YENİ LİDER', 45, 2, 56, R.yazi, 'center', 900);
      ctx.restore();
    }
  }

  function tac(x, y, o) {
    ctx.save(); ctx.translate(x, y); ctx.scale(o, o);
    ctx.beginPath(); ctx.moveTo(-30, 18); ctx.lineTo(-34, -16); ctx.lineTo(-15, 0); ctx.lineTo(0, -24); ctx.lineTo(15, 0); ctx.lineTo(34, -16); ctx.lineTo(30, 18); ctx.closePath();
    ctx.fillStyle = R.yazi; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = R.kasa; ctx.stroke();
    ctx.fillStyle = R.gorsel; [-34, 0, 34].forEach(function (k, j) { ctx.beginPath(); ctx.arc(k, j === 1 ? -24 : -16, 5, 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
  }

  // ---------- Ana çizim ----------
  function ciz(g) {
    var t = g.zaman, dt = Math.min(0.05, g.dt), m = g.m;
    var akis = m ? m.gelisHizi(m.sure()) : 1;
    var cokusT = g.cokusT == null ? -1 : g.cokusT;

    arkaPlan(t, dt, m && m.dalgaDurumu(m.sure()) === 2 ? 1.8 : 1);

    // gösterilen yük, mantıktaki yüke yumuşakça yaklaşır
    for (var i = 0; i < 3; i++) {
      var hedef = m ? m.yukler[i] : 0;
      gostergeYuk[i] += (hedef - gostergeYuk[i]) * Math.min(1, dt * 18);
      if (g.mod === 'oyun' && m && !m.bitti) {
        var ust = m.yukler[i] >= m.K.yuk.uyariEsigi;
        if (ust && !uyari80[i]) kok.Ses && kok.Ses.cal('uyari80');
        uyari80[i] = ust;
      }
    }

    hatlar(t, akis, cokusT >= 0.6);
    for (i = 0; i < 3; i++) {
      var sonmeSirasi = sonmeZamani(g, i);
      var sonuk = cokusT >= 0 && cokusT > sonmeSirasi;
      kule(i, gostergeYuk[i], t, sonuk, g.mod === 'alistirma');
    }
    buharUret(gostergeYuk, dt, cokusT >= 0);

    // çöküşte paketler saçılır
    if (cokusT >= 0 && !cokusPaketleriAtildi && m) {
      cokusPaketleriAtildi = true;
      for (var q = 0; q < m.kuyruk.length; q++) {
        var gx = (kuyrukGorunum[m.kuyrukIdler[q]] || { x: YONLENDIRICI.x }).x;
        parcacikEkle({ tip: 'istek', tur: m.kuyruk[q], x: gx, y: YONLENDIRICI.y, vx: (Math.random() - 0.5) * 500, vy: -300 - Math.random() * 300,
                       g: 900, r: q === 0 ? 34 : 26, omur: 2.2, yas: 0, don: (Math.random() - 0.5) * 10 });
      }
      paketler.forEach(function (p) {
        var n = hatNoktasi(hatYolu(p.hedef), p.u);
        parcacikEkle({ tip: 'istek', tur: p.tur, x: n.x, y: n.y, vx: (Math.random() - 0.5) * 400, vy: -250, g: 900, r: 24, omur: 2, yas: 0, don: 6 });
      });
      paketler = [];
    }
    if (cokusT < 0) kuyruk(m, dt, false, g.mod === 'bekleme');
    else kuyruk(null, dt, true);

    paketleriCiz(dt);
    parcaciklariCiz(dt);

    // önbellek dalgası
    if (onbellekDalga >= 0) {
      onbellekDalga += dt;
      var rr = onbellekDalga * 1600;
      ctx.strokeStyle = rgba(R.gorsel, Math.max(0, 0.8 - onbellekDalga));
      ctx.lineWidth = 18; ctx.beginPath(); ctx.arc(YONLENDIRICI.x, YONLENDIRICI.y, rr, 0, Math.PI * 2); ctx.stroke();
      if (onbellekDalga > 1) onbellekDalga = -1;
    }

    if (liderAfisi > 0) liderAfisi -= dt;
    if (g.mod !== 'bekleme' && cokusT < 0) ustBilgi(g, t);

    // alıştırma ipucu
    if (g.mod === 'alistirma' && g.geriSayim == null) {
      ctx.save();
      yuvarlakDikdortgen(W / 2 - 560, 236, 1120, 112, 20); ctx.fillStyle = rgba(R.kasa, 0.92); ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = R.veri; ctx.stroke();
      yazi("İsteği aynı simgeli sunucuya gönder, hiçbir sunucuyu %100'e ulaştırma!", W / 2, 272, 32, R.yazi, 'center', 800);
      yazi(g.alistirmaAlt || '', W / 2, 318, 24, rgba(R.yazi, 0.8), 'center', 600);
      ctx.restore();
      // en öndeki isteğin altında ok ipuçları
      ok(0, YONLENDIRICI.x - 92, YONLENDIRICI.y + 90, 18); ok(1, YONLENDIRICI.x, YONLENDIRICI.y + 98, 18); ok(2, YONLENDIRICI.x + 92, YONLENDIRICI.y + 90, 18);
    }

    // çöküş gösterisi
    if (cokusT >= 0) cokusCiz(g, cokusT);

    // duraklatma ve geri sayım
    if (g.duraklatildi) {
      ctx.fillStyle = rgba(R.arka, 0.8); ctx.fillRect(0, 0, W, H);
      yazi('DURAKLATILDI', W / 2, H / 2 - 30, 90, R.yazi, 'center', 900);
      yazi('Oyuna dönünce geri sayımla devam eder', W / 2, H / 2 + 50, 32, rgba(R.yazi, 0.8), 'center', 600);
    } else if (g.geriSayim != null) {
      ctx.fillStyle = rgba(R.arka, 0.55); ctx.fillRect(0, 0, W, H);
      var sayi = Math.ceil(g.geriSayim);
      var kesir = g.geriSayim - Math.floor(g.geriSayim);
      ctx.save(); ctx.translate(W / 2, H / 2 - 20); var sc = 0.8 + 0.4 * kesir; ctx.scale(sc, sc);
      yazi(String(sayi), 0, 0, 300, R.yazi, 'center', 900);
      ctx.restore();
      if (g.geriSayimYazi) yazi(g.geriSayimYazi, W / 2, H / 2 + 170, 40, R.yazi, 'center', 800);
    }
  }

  function sonmeZamani(g, i) {
    // önce çöken sunucu söner, sonra diğerleri soldan sağa
    var neden = g.m && g.m.neden;
    var ilk = neden && neden.tur === 'sunucu' ? neden.sunucu : -1;
    if (i === ilk) return 0.1;
    var sira = [0, 1, 2].filter(function (k) { return k !== ilk; }).indexOf(i);
    return 0.35 + sira * 0.28;
  }

  function cokusCiz(g, t) {
    var karart = Math.min(0.78, Math.max(0, (t - 0.5) / 0.9) * 0.78);
    ctx.fillStyle = rgba(R.arka, karart); ctx.fillRect(0, 0, W, H);
    if (g.mod === 'bekleme') return; // gösteride yazı yok
    if (t > 1.0) {
      var u = Math.min(1, (t - 1.0) / 0.4);
      ctx.save(); ctx.globalAlpha = u; ctx.translate(W / 2, H / 2 - 80); var s = 1.25 - 0.25 * u; ctx.scale(s, s);
      yazi('SİTE ÇÖKTÜ', 0, 0, 150, R.yazi, 'center', 900);
      ctx.restore();
    }
    if (t > 1.3) {
      ctx.globalAlpha = Math.min(1, (t - 1.3) / 0.3);
      yazi(g.sureMetni + ' sn', W / 2, H / 2 + 60, 80, R.gorsel, 'center', 900);
      if (g.m && g.m.neden) yazi(g.m.neden.metin, W / 2, H / 2 + 140, 36, R.yazi, 'center', 700);
      ctx.globalAlpha = 1;
    }
  }

  // ---------- Dışarıdan gelen olaylar ----------
  function olay(e) {
    if (e.tur === 'gonderildi') {
      paketler.push({ tur: e.istek, hedef: e.hedef, dogru: e.dogru, u: 0 });
      delete kuyrukGorunum[e.id];
    } else if (e.tur === 'onbellek') {
      onbellekDalga = 0;
      for (var i = 0; i < 60; i++) {
        var a = Math.random() * Math.PI * 2, v = 200 + Math.random() * 400;
        parcacikEkle({ x: YONLENDIRICI.x, y: YONLENDIRICI.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 40, r: 3 + Math.random() * 3, omur: 1.2, yas: 0, renk: R.gorsel });
      }
    }
  }

  function yeniLider() { liderAfisi = 2.6; }

  function kutlama(birinci) {
    var renkler = [R.web, R.veri, R.gorsel, R.yazi];
    var n = birinci ? 260 : 130;
    for (var i = 0; i < n; i++) {
      parcacikEkle({ tip: 'konfeti', x: Math.random() * W, y: -20 - Math.random() * 400, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 200,
                     g: 60, r: 7 + Math.random() * 6, omur: 4 + Math.random() * 2, yas: 0, renk: renkler[i % 4], don: (Math.random() - 0.5) * 8, a: Math.random() * 6 });
    }
    if (birinci) {
      // yavaş açılan havai fişekler (yanıp sönme yok)
      var noktalar = [[300, 300], [1620, 280], [420, 640], [1500, 620], [960, 180], [200, 500], [1720, 480]];
      noktalar.forEach(function (n, k) {
        setTimeout(function () {
          for (var j = 0; j < 70; j++) {
            var a = j / 70 * Math.PI * 2, v = 220 + Math.random() * 120;
            parcacikEkle({ x: n[0], y: n[1], vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 120, r: 3.5, omur: 1.8, yas: 0, renk: renkler[(j + k) % 4] });
          }
        }, k * 380);
      });
    }
  }

  function sifirla() {
    paketler = []; parcaciklar = []; kuyrukGorunum = {}; gostergeYuk = [0, 0, 0];
    liderAfisi = 0; onbellekDalga = -1; uyari80 = [false, false, false]; cokusPaketleriAtildi = false;
  }

  kok.Cizim = { baslat: baslat, boyutla: boyutla, ciz: ciz, olay: olay, sifirla: sifirla, yeniLider: yeniLider, kutlama: kutlama, W: W, H: H };
})(window);
