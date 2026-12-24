// Logik Jadual Waktu CikguHub (tanpa DOM, boleh diuji dengan node).
export const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
export const hariSekolah = kumpulan => kumpulan === 'A' ? [0, 1, 2, 3, 4] : [1, 2, 3, 4, 5];
export const jm = t => String(t).slice(0, 5);
export const minit = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
export const rehat = s => /^(rehat|perhimpunan|solat|makan)/i.test(s.subjek || '');

// ---------- padanan nama guru ----------
const GELARAN = new Set(['cg', 'cikgu', 'en', 'encik', 'pn', 'puan', 'cik', 'ust', 'ustaz', 'ustazah', 'ustzh', 'tn', 'tuan', 'hj', 'haji', 'hjh', 'hajah', 'dr', 'sr', 'ir', 'gb', 'pk', 'gpk', 'mr', 'mrs', 'ms', 'miss']);
const SAMA = { muhammad: 'mohd', muhamad: 'mohd', mohamad: 'mohd', mohammad: 'mohd', mohamed: 'mohd', md: 'mohd', abdul: 'abd', abd: 'abd', nur: 'nur', noor: 'nur', siti: 'siti' };
const token = s => String(s || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(Boolean);
// nama guru → token nama sendiri (sebelum bin/binti/a/l/a/p)
function tokenNama(nama) {
  const t = token(nama);
  const i = t.findIndex(x => ['bin', 'binti', 'bt', 'b', 'bte', 'al', 'ap', 'anak'].includes(x));
  return (i > 0 ? t.slice(0, i) : t).filter(x => !GELARAN.has(x)).map(x => SAMA[x] ?? x);
}
const inisial = nama => tokenNama(nama).map(x => x[0]).join('');

// Pulang { id, skor } guru paling sepadan, atau null
export function padanGuru(mentah, senarai) {
  if (!mentah) return null;
  const raw = String(mentah).trim();
  const t = token(raw).filter(x => !GELARAN.has(x)).map(x => SAMA[x] ?? x);
  if (!t.length) return null;
  let terbaik = null, kedua = 0;
  for (const g of senarai) {
    const tg = tokenNama(g.nama), penuh = token(g.nama).map(x => SAMA[x] ?? x);
    let skor = 0;
    if (t.length === 1 && /^[a-z]{2,4}$/.test(t[0]) && raw.replace(/[^A-Za-z]/g, '') === raw.replace(/[^A-Za-z]/g, '').toUpperCase() && inisial(g.nama) === t[0]) skor = 0.9; // kod inisial cth. "AF"
    else {
      const kena = t.filter(x => tg.includes(x) || (x.length >= 3 && penuh.includes(x))).length;
      skor = kena / t.length;
      if (kena && kena === tg.length) skor += 0.2;          // semua nama sendiri disebut
      if (kena && t.length === 1 && tg.length > 1) skor -= 0.25; // hanya satu perkataan → kurang pasti
    }
    if (!terbaik || skor > terbaik.skor) { kedua = terbaik?.skor ?? 0; terbaik = { id: g.id, skor }; }
    else if (skor > kedua) kedua = skor;
  }
  if (!terbaik || terbaik.skor < 0.5 || terbaik.skor - kedua < 0.15) return null; // tiada / tidak unik
  return terbaik;
}

// ---------- gabung hasil AI dari banyak halaman ----------
const norm = s => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
export function gabungHalaman(halaman) {
  const peta = new Map();
  const asal = new Map(); // slot → indeks halaman sumber
  halaman.forEach((h, hi) => {
    for (const s of h.slot || []) {
      const kelas = s.kelas || (h.jenis === 'kelas' ? h.pemilik : null) || null;
      const guru = s.guru || (h.jenis === 'guru' ? h.pemilik : null) || null;
      const r = rehat(s);
      const kunci = [s.hari, s.mula, s.tamat, r ? '' : norm(kelas), norm(s.subjek), r ? '' : norm(guru) && !kelas ? norm(guru) : ''].join('|');
      let k = kunci, ada = peta.get(k);
      // pengajaran bersama: dua guru berbeza untuk slot yang sama DALAM halaman yang sama → slot berasingan
      // (halaman lain dengan ejaan nama berbeza dianggap guru yang sama)
      if (ada && !r && guru && ada.guru && norm(ada.guru) !== norm(guru) && asal.get(ada) === hi) { k = kunci + '|g:' + norm(guru); ada = peta.get(k); }
      if (ada) { ada.guru ||= guru; ada.bilik ||= s.bilik || null; ada.kelas ||= kelas; continue; }
      const baru = { hari: s.hari, mula: s.mula, tamat: s.tamat, subjek: s.subjek, kelas: r ? null : kelas, guru: r ? null : guru, bilik: s.bilik || null };
      peta.set(k, baru); asal.set(baru, hi);
    }
  });
  return [...peta.values()].sort((a, b) => a.hari - b.hari || a.mula.localeCompare(b.mula) || norm(a.kelas).localeCompare(norm(b.kelas)));
}

// ---------- grid ----------
// Lajur = selang antara setiap sempadan masa. Pulang { sempadan:[min], slot dengan c0/c1 }
export function binaGrid(slot) {
  const b = [...new Set(slot.flatMap(s => [minit(s.mula), minit(s.tamat)]))].sort((x, y) => x - y);
  const idx = new Map(b.map((m, i) => [m, i]));
  return { sempadan: b, slot: slot.map(s => ({ ...s, c0: idx.get(minit(s.mula)), c1: idx.get(minit(s.tamat)) })) };
}

// warna lembut tetap bagi setiap subjek
const PALET = [['#EDE9FE', '#5B21B6'], ['#DBEAFE', '#1E40AF'], ['#DCFCE7', '#166534'], ['#FEF3C7', '#92400E'], ['#FCE7F3', '#9D174D'], ['#CFFAFE', '#155E75'], ['#FFEDD5', '#9A3412'], ['#E0E7FF', '#3730A3'], ['#ECFCCB', '#3F6212'], ['#FEE2E2', '#991B1B']];
export function warnaSubjek(subjek) {
  let h = 0; for (const c of norm(subjek)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALET[h % PALET.length];
}

// ---------- import JSON (tanpa AI) ----------
// Terima: [slot…] | {slot:[…]} | {halaman:[{jenis, pemilik, slot:[…]}]} | [{kelas|guru, slot:[…]}…]
// slot: { hari: "Isnin" | 1, mula: "07:30", tamat: "08:00", subjek, kelas?, guru?, bilik? }
const HARI_ALIAS = { ahad: 0, sun: 0, sunday: 0, isnin: 1, mon: 1, monday: 1, selasa: 2, tue: 2, tuesday: 2, rabu: 3, wed: 3, wednesday: 3,
  khamis: 4, thu: 4, thursday: 4, jumaat: 5, "juma'at": 5, fri: 5, friday: 5, sabtu: 6, sat: 6, saturday: 6 };
const hariNo = h => {
  if (typeof h === 'number' && h >= 0 && h <= 6) return h;
  const t = String(h ?? '').trim().toLowerCase();
  if (/^[0-6]$/.test(t)) return +t;
  return HARI_ALIAS[t] ?? HARI_ALIAS[t.slice(0, 3)] ?? -1;
};
const jamJson = v => {
  const m = String(v ?? '').trim().match(/^(\d{1,2})[:.](\d{2})$/);
  if (!m || +m[1] > 23 || +m[2] > 59) return null;
  return `${m[1].padStart(2, '0')}:${m[2]}`;
};
const teksJ = (v, n) => (typeof v === 'string' || typeof v === 'number') && String(v).trim() ? String(v).trim().slice(0, n) : null;

export function bacaJson(teks) {
  let d;
  try { d = JSON.parse(teks); } catch (e) { throw new Error('Fail bukan JSON yang sah: ' + e.message); }
  let halaman;
  if (Array.isArray(d)) halaman = d.length && Array.isArray(d[0]?.slot) ? d : [{ slot: d }];
  else if (d && Array.isArray(d.halaman)) halaman = d.halaman;
  else if (d && Array.isArray(d.slot)) halaman = [d];
  else throw new Error('Format tidak dikenali. Perlu senarai "slot".');
  const salah = [];
  const hasil = halaman.map((h, hi) => {
    const jenis = h.jenis || (h.kelas ? 'kelas' : h.guru ? 'guru' : 'induk');
    const pemilik = teksJ(h.pemilik ?? h.kelas ?? h.guru, 120);
    const slot = [];
    (h.slot || []).forEach((s, i) => {
      const hari = hariNo(s.hari), mula = jamJson(s.mula), tamat = jamJson(s.tamat), subjek = teksJ(s.subjek, 80);
      if (hari < 0 || !mula || !tamat || tamat <= mula || !subjek) { salah.push(`${halaman.length > 1 ? `bahagian ${hi + 1}, ` : ''}slot ${i + 1}`); return; }
      slot.push({ hari, mula, tamat, subjek, kelas: teksJ(s.kelas, 60), guru: teksJ(s.guru, 120), bilik: teksJ(s.bilik, 60) });
    });
    return { jenis, pemilik, slot, nota: null };
  });
  return { halaman: hasil, salah };
}
