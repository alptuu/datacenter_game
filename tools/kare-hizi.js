/*
 * 60 Hz ve 144 Hz ekranda zorluk aynı mı?
 * main.js'teki döngünün aynısını (birikimli sabit adım) farklı kare süreleriyle çalıştırır;
 * duvar saatine göre aynı anlarda oyun süresini, gelen istek sayısını ve yükleri karşılaştırır.
 * Kullanım: node tools/kare-hizi.js
 */
'use strict';
const path = require('path');
globalThis.KONFIG = require(path.join(__dirname, '..', 'config.js'));
const OyunMantigi = require(path.join(__dirname, '..', 'js', 'logic.js'));
const BotOyuncu = require(path.join(__dirname, '..', 'js', 'bot.js'));

function calistir(hz, titreme) {
  const ADIM = 1 / KONFIG.adimHz;
  const m = new OyunMantigi({ rastgele: BotOyuncu.mulberry32(42) });
  const rnd = BotOyuncu.mulberry32(7);
  let birikim = 0, duvar = 0, gelen = 0;
  const olcum = [];
  let sonraki = 10;
  // Oyuncu tuşlarına duvar saatine göre basar: her 0,45 sn'de bir doğru sunucu
  let tusZamani = 0.45;
  while (!m.bitti && duvar < 200) {
    const dt = (1 / hz) * (1 + (rnd() - 0.5) * titreme);
    duvar += dt;
    birikim += Math.min(0.25, dt);
    while (birikim >= ADIM && !m.bitti) { m.adim(); birikim -= ADIM; }
    for (const e of m.olaylariAl()) if (e.tur === 'yeniIstek') gelen++;
    while (duvar >= tusZamani) { if (m.kuyruk.length) m.gonder(m.kuyruk[0]); tusZamani += 0.45; }
    if (duvar >= sonraki) { olcum.push([sonraki, m.sure().toFixed(2), gelen]); sonraki += 10; }
  }
  return { sure: m.sure().toFixed(2), islenen: m.islenen, olcum };
}

const sonuclar = {
  '60 Hz': calistir(60, 0),
  '144 Hz': calistir(144, 0),
  '60 Hz (titremeli)': calistir(60, 0.3),
  '144 Hz (titremeli)': calistir(144, 0.3),
  '30 Hz': calistir(30, 0)
};
for (const [ad, s] of Object.entries(sonuclar)) {
  console.log(ad.padEnd(20), 'oyun süresi', s.sure, 'sn | işlenen', s.islenen, '| [duvar sn, oyun sn, gelen istek]:', JSON.stringify(s.olcum));
}
