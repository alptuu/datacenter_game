/*
 * Sesler — tamamı Web Audio ile üretilir, ses dosyası yoktur.
 * Oyun sırasında arka planda bir ritim çalar; temposu istek geliş hızıyla yükselir.
 */
(function (kok) {
  'use strict';
  var ctx = null, ana = null, gurultu = null;
  var acik = true;
  var ritimAcik = false, ritimHiz = 1, sonrakiVurus = 0, vurusNo = 0, zamanlayici = null;

  function baslat() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    var AC = kok.AudioContext || kok.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    ana = ctx.createGain();
    ana.gain.value = acik ? 0.5 : 0;
    var sik = ctx.createDynamicsCompressor();
    ana.connect(sik); sik.connect(ctx.destination);
    // beyaz gürültü tamponu
    var n = ctx.sampleRate;
    gurultu = ctx.createBuffer(1, n, n);
    var d = gurultu.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    zamanlayici = setInterval(ritimPlanla, 25);
  }

  function ton(frek, sure, tip, ses, baslangic, frekSon) {
    if (!ctx || !acik) return;
    var t = baslangic || ctx.currentTime;
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tip || 'sine';
    o.frequency.setValueAtTime(frek, t);
    if (frekSon) o.frequency.exponentialRampToValueAtTime(frekSon, t + sure);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(ses || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    o.connect(g); g.connect(ana);
    o.start(t); o.stop(t + sure + 0.02);
  }

  function hisirti(sure, ses, baslangic, filtreFrek, filtreSon) {
    if (!ctx || !acik) return;
    var t = baslangic || ctx.currentTime;
    var k = ctx.createBufferSource(); k.buffer = gurultu;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass';
    f.frequency.setValueAtTime(filtreFrek || 2000, t);
    if (filtreSon) f.frequency.exponentialRampToValueAtTime(filtreSon, t + sure);
    f.Q.value = 0.8;
    var g = ctx.createGain();
    g.gain.setValueAtTime(ses || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + sure);
    k.connect(f); f.connect(g); g.connect(ana);
    k.start(t); k.stop(t + sure + 0.02);
  }

  var NOTALAR = [523.25, 659.25, 783.99]; // her sunucunun kendi tonu

  var SESLER = {
    dogru: function (i) { ton(NOTALAR[i] || 600, 0.12, 'triangle', 0.25); ton((NOTALAR[i] || 600) * 2, 0.08, 'sine', 0.08); },
    yanlis: function () { ton(180, 0.22, 'square', 0.12, 0, 120); },
    onbellek: function () { hisirti(0.6, 0.35, 0, 400, 6000); ton(880, 0.4, 'sine', 0.15, 0, 1760); },
    uyari80: function () { ton(440, 0.14, 'square', 0.08); },
    dalgaUyari: function () {
      if (!ctx) return; var t = ctx.currentTime;
      ton(587, 0.18, 'sawtooth', 0.1, t); ton(440, 0.18, 'sawtooth', 0.1, t + 0.22);
      ton(587, 0.18, 'sawtooth', 0.1, t + 0.44); ton(440, 0.18, 'sawtooth', 0.1, t + 0.66);
    },
    geriSayim: function () { ton(660, 0.15, 'triangle', 0.25); },
    basla: function () { ton(990, 0.3, 'triangle', 0.3); },
    cokus: function () {
      if (!ctx) return; var t = ctx.currentTime;
      ton(400, 1.4, 'sawtooth', 0.2, t, 40);
      hisirti(1.2, 0.3, t + 0.1, 1200, 100);
      ton(120, 0.5, 'square', 0.15, t + 0.9, 50);
    },
    kutlama: function () {
      if (!ctx) return; var t = ctx.currentTime;
      [523, 659, 784, 1047].forEach(function (f, i) { ton(f, 0.25, 'triangle', 0.22, t + i * 0.1); });
    },
    birinci: function () {
      if (!ctx) return; var t = ctx.currentTime;
      var dizi = [523, 659, 784, 1047, 784, 1047, 1319, 1568];
      dizi.forEach(function (f, i) { ton(f, 0.3, 'triangle', 0.22, t + i * 0.11); ton(f / 2, 0.3, 'sine', 0.12, t + i * 0.11); });
      for (var k = 0; k < 6; k++) hisirti(0.25, 0.12, t + 1 + k * 0.18, 3000 + k * 500);
    },
    lider: function () {
      if (!ctx) return; var t = ctx.currentTime;
      ton(784, 0.15, 'triangle', 0.25, t); ton(1047, 0.15, 'triangle', 0.25, t + 0.12); ton(1319, 0.35, 'triangle', 0.25, t + 0.24);
    },
    tus: function () { ton(1200, 0.03, 'sine', 0.05); }
  };

  // Arka plan ritmi: geliş hızı 0,8 → 3 istek/sn arasında tempo 84 → 168 BPM
  function ritimPlanla() {
    if (!ctx || !ritimAcik || !acik) return;
    var bpm = Math.min(180, 60 + ritimHiz * 36);
    var aralik = 60 / bpm / 2; // sekizlikler
    if (sonrakiVurus < ctx.currentTime) sonrakiVurus = ctx.currentTime + 0.05;
    while (sonrakiVurus < ctx.currentTime + 0.12) {
      var t = sonrakiVurus;
      if (vurusNo % 4 === 0) ton(110, 0.16, 'sine', 0.35, t, 45);          // davul
      if (vurusNo % 2 === 1) hisirti(0.04, 0.06, t, 8000);                 // zil
      if (vurusNo % 8 === 4) hisirti(0.12, 0.1, t, 1800);                  // trampet
      sonrakiVurus += aralik;
      vurusNo++;
    }
  }

  kok.Ses = {
    baslat: baslat,
    cal: function (ad, p) { if (ctx && acik && SESLER[ad]) SESLER[ad](p); },
    acikMi: function () { return acik; },
    ayarla: function (a) {
      acik = !!a;
      if (ana) ana.gain.setTargetAtTime(acik ? 0.5 : 0, ctx.currentTime, 0.05);
    },
    ritim: function (a, hiz) {
      if (a && !ritimAcik) vurusNo = 0;
      ritimAcik = !!a;
      if (hiz) ritimHiz = hiz;
    }
  };
})(window);
