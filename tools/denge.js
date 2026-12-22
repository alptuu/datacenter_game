/*
 * Denge denemesi: her bot profili için çok sayıda oyun oynatır ve süreleri özetler.
 * Kullanım:  node tools/denge.js [oyunSayisi]
 */
'use strict';
const path = require('path');
globalThis.KONFIG = require(path.join(__dirname, '..', 'config.js'));
const OyunMantigi = require(path.join(__dirname, '..', 'js', 'logic.js'));
const BotOyuncu = require(path.join(__dirname, '..', 'js', 'bot.js'));

const N = parseInt(process.argv[2] || '1000', 10);
const ust = 600; // güvenlik: 10 dakikadan uzun oyun olursa kes

function yuzdelik(a, q) { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; }

const sonuc = {};
for (const ad of Object.keys(BotOyuncu.PROFILLER)) {
  const sureler = []; let kuyrukCokus = 0;
  for (let i = 0; i < N; i++) {
    const m = new OyunMantigi({ rastgele: BotOyuncu.mulberry32(1000 + i) });
    const b = new BotOyuncu(ad, 7 + i * 31);
    while (!m.bitti && m.sure() < ust) { b.adim(m); m.adim(); }
    sureler.push(m.sure());
    if (m.neden && m.neden.tur === 'kuyruk') kuyrukCokus++;
  }
  sonuc[ad] = {
    ortanca: yuzdelik(sureler, 0.5).toFixed(1),
    p10: yuzdelik(sureler, 0.1).toFixed(1),
    p90: yuzdelik(sureler, 0.9).toFixed(1),
    en_az: Math.min(...sureler).toFixed(1),
    en_cok: Math.max(...sureler).toFixed(1),
    '25sn_alti_%': (100 * sureler.filter(s => s < 25).length / N).toFixed(1),
    'kuyruk_cokusu_%': (100 * kuyrukCokus / N).toFixed(0)
  };
}
console.table(sonuc);

// Tepki süresi taraması (stratejili, hatasız bot) ve insanüstü üst sınır denemesi
const tarama = {};
for (const tepki of [0.12, 0.2, 0.3, 0.4, 0.45, 0.5, 0.6, 0.7, 0.85, 1.0]) {
  const s = [];
  for (let i = 0; i < 300; i++) {
    const m = new OyunMantigi({ rastgele: BotOyuncu.mulberry32(5000 + i) });
    const b = new BotOyuncu({ tepki, sapma: 0.2, hata: 0.02, strateji: true, marj: 0, onbellekEsigi: 90, onbellekUnutma: 0 }, 99 + i);
    while (!m.bitti && m.sure() < ust) { b.adim(m); m.adim(); }
    s.push(m.sure());
  }
  tarama['tepki ' + tepki + ' sn'] = { ortanca: yuzdelik(s, 0.5).toFixed(1), en_cok: Math.max(...s).toFixed(1) };
}
console.log('\nTepki süresine göre (hata %2, stratejili):');
console.table(tarama);
