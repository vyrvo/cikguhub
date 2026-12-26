// Pengurusan — jana senarai nama murid (ikut kelas) dan guru dalam PDF.
// No. KP: murid_kp/guru_kp, dibaca oleh admin dan guru kelas sahaja (RLS); ditulis melalui RPC pengurusan_simpan.
import { sb, sesi, logMasuk, ini, esc } from './db.js?v=10';
import { pasangNavBawah } from './navbawah.js?v=2';
import { keDrive, sambungDrive } from './drive.js?v=1';
const $ = id => document.getElementById(id);
let tMesej; const mesej = t => { const m = $('mesej'); m.textContent = t; m.classList.add('on'); clearTimeout(tMesej); tMesej = setTimeout(() => m.classList.remove('on'), 4200); };
const notis = (html, ralat) => { const n = $('notis'); n.hidden = false; n.className = 'sb-info ' + (ralat ? 'merah' : 'hijau'); n.innerHTML = `<span>${html}</span>`; };

const s = await sesi().catch(e => { console.error(e); return null; });
if (!s) { $('memuat').innerHTML = '<p class="kosong">Membuka log masuk Google…</p>'; logMasuk(); throw 0; }
if (!s.sekolah) { $('memuat').innerHTML = '<p class="kosong">Akaun anda belum didaftarkan ke mana-mana sekolah.</p>'; throw 0; }
const sid = s.sekolah.id, admin = s.peranan === 'admin';
$('user').style.display = 'flex';
pasangNavBawah({ aktif: 'pengurusan', keluar: async () => { await sb.auth.signOut(); location.href = 'index.html'; } });
const av = $('avatarKecil'); av.textContent = ini(s.nama);
if (s.gambar) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => { av.textContent = ''; av.appendChild(i); }; i.src = s.gambar; }

// ---------- data ----------
async function semua(jadual, medan, kunci, tapis = q => q) { // PostgREST: maksimum 1000 baris setiap permintaan
  const out = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await tapis(sb.from(jadual).select(medan).eq('sekolah_id', sid)).order(kunci).range(i, i + 999);
    if (error) throw error;
    out.push(...data); if (data.length < 1000) return out;
  }
}
let KELAS, MURID, GURU, sesiSekolah;
try {
  const [k, m, g, mk, gk, aj, sk] = await Promise.all([
    semua('kelas', 'id, nama, tahun, guru_id', 'id'), semua('murid', 'id, nama, no_murid, kelas_id, jantina', 'id', q => q.eq('tamat', false)),
    semua('guru', 'id, nama, emel, user_id, jantina', 'id'), semua('murid_kp', 'murid_id, no_kp', 'murid_id'), semua('guru_kp', 'guru_id, no_kp', 'guru_id'),
    semua('mengajar', 'id, guru_id, subjek, sesi', 'id'), sb.from('sekolah').select('sesi').eq('id', sid).maybeSingle()]);
  sesiSekolah = sk.data?.sesi;
  const abc = (a, b) => a.nama.localeCompare(b.nama, 'ms', { numeric: true });
  const kpM = new Map(mk.map(x => [x.murid_id, x.no_kp])), kpG = new Map(gk.map(x => [x.guru_id, x.no_kp]));
  KELAS = k.sort((a, b) => (a.tahun ?? 99) - (b.tahun ?? 99) || abc(a, b));
  MURID = m.sort(abc); for (const x of MURID) x.no_kp = kpM.get(x.id) ?? '';
  GURU = g.sort(abc); for (const x of GURU) {
    x.no_kp = kpG.get(x.id) ?? '';
    x.kelas = KELAS.filter(c => c.guru_id === x.id).map(c => c.nama).join(', ');
    x.subjek = [...new Set(aj.filter(a => a.guru_id === x.id && a.sesi === sesiSekolah).map(a => a.subjek))].sort().join(', ');
  }
} catch (e) { console.error(e); $('memuat').innerHTML = `<p class="kosong">Gagal memuatkan: ${esc(e.message)}</p>`; throw e; }
const saya = GURU.find(g => g.user_id === s.user.id), kelasSaya = KELAS.filter(k => saya && k.guru_id === saya.id);
const namaGuru = new Map(GURU.map(g => [g.id, g.nama])), namaKelas = new Map(KELAS.map(k => [k.id, k.nama]));

// jantina yang belum diisi diteka daripada bin/binti, kemudian digit akhir no. KP
export function teka(nama, kp = '') {
  if (/\s(binti|bte|bt|a\/p)[\s.]/i.test(nama)) return 'P';
  if (/\s(bin|a\/l)[\s.]/i.test(nama)) return 'L';
  return /^\d{12}$/.test(kp) ? (kp.at(-1) % 2 ? 'L' : 'P') : '';
}
const jantina = x => x.jantina || teka(x.nama, x.no_kp);
const paparKp = kp => /^\d{12}$/.test(kp) ? `${kp.slice(0, 6)}-${kp.slice(6, 8)}-${kp.slice(8)}` : kp;

// ---------- tetapan (diingat dalam pelayar ini; tiada data murid) ----------
const MEDAN = {
  murid: { nama: ['Nama murid'], jantina: ['Jantina'], no_kp: ['No. KP'], no_murid: ['No. murid'], kelas: ['Kelas'] },
  guru: { nama: ['Nama guru'], jantina: ['Jantina'], no_kp: ['No. KP'], emel: ['Emel'], kelas: ['Guru kelas'], subjek: ['Subjek'] }
};
const SAIZ = { kecil: 16, sederhana: 28, besar: 46 }, AWAL = { nama: 1, jantina: 1 };
const asal = j => ({ tajuk: j === 'murid' ? 'SENARAI NAMA MURID' : 'SENARAI NAMA GURU', tajuk2: '', logo: true, sekolah: true, guruKelas: true, jumlah: true, susun: 'nama', halaman: 'auto',
  lajur: Object.entries(MEDAN[j]).map(([k, [label]]) => ({ k, label, on: !!AWAL[k] })) });
const SIMPAN = 'pengurusan_' + s.user.id;
const T = { murid: asal('murid'), guru: asal('guru') };
try {
  const l = JSON.parse(localStorage.getItem(SIMPAN)) ?? {};
  for (const j of ['murid', 'guru']) if (Array.isArray(l[j]?.lajur)) {
    Object.assign(T[j], l[j]);
    T[j].lajur = T[j].lajur.filter(x => MEDAN[j][x.k] || SAIZ[x.saiz]);
    for (const x of asal(j).lajur) if (!T[j].lajur.some(y => y.k === x.k)) T[j].lajur.push(x);
  }
} catch {}
const ingat = () => { try { localStorage.setItem(SIMPAN, JSON.stringify(T)); } catch {} };

let jenis = 'murid', logo = null;
const pilihan = new Set((kelasSaya.length ? kelasSaya : KELAS.slice(0, 1)).map(k => k.id));
const keluar = new Set(GURU.filter(g => /^sekolah-/i.test(g.emel ?? '')).map(g => g.id)); // akaun sekolah bukan nama guru
if (s.sekolah.logo_url) logo = await new Promise(ya => { // dikecilkan supaya PDF ringan
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onerror = () => ya(null); setTimeout(() => ya(null), 8000);
  i.onload = () => { try { const c = document.createElement('canvas'), z = Math.min(1, 400 / Math.max(i.width, i.height)); c.width = Math.round(i.width * z); c.height = Math.round(i.height * z); c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); ya({ url: c.toDataURL('image/png'), w: c.width, h: c.height }); } catch { ya(null); } };
  i.src = s.sekolah.logo_url;
});

// ---------- susun senarai ----------
const bolehKp = () => jenis === 'guru' ? admin : admin || KELAS.some(k => pilihan.has(k.id) && k.guru_id === saya?.id);
function kumpulan() { // satu kumpulan = satu kelas (mula pada halaman baharu)
  const t = T[jenis], beza = { lp: 'L', pl: 'P' }[t.susun];
  const susun = a => beza ? [...a].sort((x, y) => (jantina(y) === beza) - (jantina(x) === beza)) : a;
  const g = jenis === 'guru' ? [{ orang: GURU }] : KELAS.filter(k => pilihan.has(k.id)).map(k => ({ kelas: k, orang: MURID.filter(m => m.kelas_id === k.id) }));
  return g.map(x => ({ ...x, orang: susun(x.orang.filter(o => !keluar.has(o.id))) }));
}
function nilai(k, o) {
  if (k === 'nama') return o.nama.toUpperCase();
  if (k === 'jantina') return jantina(o);
  if (k === 'no_kp') return paparKp(o.no_kp);
  if (k === 'kelas') return jenis === 'murid' ? namaKelas.get(o.kelas_id) ?? '' : o.kelas;
  return o[k] ?? ''; // lajur sendiri: kosong untuk ditulis
}
// fon PDF standard hanya ada aksara Latin
const latin = t => String(t).replace(/[‘’ʼ`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').normalize('NFC').replace(/[^\x20-\xFF]/g, c => c.normalize('NFD').replace(/[^\x20-\xFF]/g, '') || '?');
// ---------- susun atur: lebar lajur ikut isi, satu kelas satu halaman ----------
// lebar aksara Helvetica (per 1000), ASCII 32–126, supaya pratonton dan PDF dikira dengan ukuran yang sama
const HV = '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'.split(' ').map(Number);
const ukur = (t, fon, tebal) => { let n = 0; for (const c of t) n += HV[c.charCodeAt(0) - 32] ?? 667; return n / 1000 * fon * .3528 * (tebal ? 1.08 : 1); };
function bungkus(t, w, fon, tebal) { // pecahkan teks kepada baris yang muat dalam w mm
  const out = ['']; let i = 0;
  for (let k of t.split(' ')) {
    const cuba = out[i] ? out[i] + ' ' + k : k;
    if (ukur(cuba, fon, tebal) <= w) { out[i] = cuba; continue; }
    if (out[i]) out[++i] = '';
    while (ukur(k, fon, tebal) > w && k.length > 1) { let n = k.length - 1; while (n > 1 && ukur(k.slice(0, n), fon, tebal) > w) n--; out[i] = k.slice(0, n); k = k.slice(n); out[++i] = ''; }
    out[i] = k;
  }
  return out;
}
const M = 15, A = 12, B = 12, TEPI = 1.2, BIL = 9, NO_KP = 26, HAD = { subjek: 46, kelas: 34 }, tinggiGaris = f => f * .3528 * 1.15;
// Kepala surat sebagai senarai lukisan (mm dari penjuru kiri atas kandungan), supaya pratonton dan PDF sentiasa sama.
const GELAP = '#1E293B', KELABU = '#64748B', JALUR = '#F1F5F9', GARIS = '#94A3B8';
function kepala(g, W) {
  const t = T[jenis], teks = [], ada = t.logo && logo, x0 = ada ? 23 : 0; let y = 0;
  const tulis = (isi, saiz, tebal, warna, jarak) => { for (const b of bungkus(latin(isi), W - x0, saiz, tebal)) { teks.push({ t: b, x: x0, y: y + saiz * .3528 * .8, saiz, tebal, warna }); y += saiz * .3528 * 1.2; } y += jarak; };
  const tajuk = t.tajuk.trim(), tajuk2 = t.tajuk2.trim();
  if (t.sekolah) tulis(s.sekolah.nama.toUpperCase(), 10, true, KELABU, .8);
  if (tajuk) tulis(tajuk, ukur(latin(tajuk), 17, true) <= W - x0 ? 17 : 13, true, GELAP, .6);
  if (tajuk2) tulis(tajuk2, 10.5, false, KELABU, 0);
  if (ada && y < 18) { const turun = (18 - y) / 2; for (const b of teks) b.y += turun; } // teks di tengah logo
  y = Math.max(y, ada ? 18 : 0) + (y || ada ? 3 : 0);

  // jalur maklumat: label kecil di atas nilai
  const n = { L: 0, P: 0 }; for (const o of g.orang) { const j = jantina(o); if (j) n[j]++; }
  const sel = [g.kelas && ['KELAS', g.kelas.nama.toUpperCase()], g.kelas && t.guruKelas && ['GURU KELAS', (namaGuru.get(g.kelas.guru_id) ?? '-').toUpperCase(), 1],
    sesiSekolah && ['SESI', String(sesiSekolah)], t.jumlah && [jenis === 'guru' ? 'JUMLAH GURU' : 'JUMLAH MURID', String(g.orang.length)], t.jumlah && ['LELAKI', String(n.L)], t.jumlah && ['PEREMPUAN', String(n.P)]].filter(Boolean);
  let jalur = null; const sekat = [];
  if (sel.length) {
    const PAD = 3.5, w = sel.map(([l, v, anjal]) => anjal ? 0 : Math.max(ukur(l, 6.5, true), ukur(latin(v), 10, true)) + 2 * PAD), baki = W - w.reduce((a, b) => a + b, 0);
    const a = sel.findIndex(x => x[2]); if (a >= 0) w[a] = baki; else sel.forEach((_, i) => { w[i] += baki / sel.length; });
    const isi = sel.map(([, v], i) => bungkus(latin(v), w[i] - 2 * PAD, 10, true)), tinggi = 6.6 + Math.max(...isi.map(b => b.length)) * 4.2; let x = 0;
    sel.forEach(([l], i) => {
      if (i) sekat.push({ x, y: y + 2.2, h: tinggi - 4.4 });
      teks.push({ t: l, x: x + PAD, y: y + 4.2, saiz: 6.5, tebal: true, warna: KELABU });
      isi[i].forEach((b, j) => teks.push({ t: b, x: x + PAD, y: y + 8.6 + j * 4.2, saiz: 10, tebal: true, warna: GELAP })); x += w[i];
    });
    jalur = { y, h: tinggi }; y += tinggi + 3;
  }
  return { teks, jalur, sekat, logo: ada, tinggi: y };
}
function reka(G) {
  const t = T[jenis], lj = t.lajur.filter(x => x.on || x.k === 'nama'), semuaOrang = G.flatMap(g => g.orang);
  const isi = lj.map(x => x.saiz ? [] : [...new Set(semuaOrang.map(o => latin(nilai(x.k, o))))]);
  const cuba = (melintang, fon, balut) => {
    const W = melintang ? 267 : 180, H = melintang ? 210 : 297;
    const w = lj.map((x, i) => {
      const label = Math.max(...latin(x.label).split(' ').map(k => ukur(k, fon, true)));
      const nyata = isi[i].reduce((m, v) => Math.max(m, ukur(v, fon)), x.k === 'no_kp' ? NO_KP * fon / 10 : 0);
      return 2 * TEPI + .6 + Math.max(label, x.saiz ? SAIZ[x.saiz] - 3 : x.k === 'nama' ? nyata : Math.min(nyata, HAD[x.k] ?? 90));
    });
    const n = lj.findIndex(x => x.k === 'nama'), jum = () => w.reduce((a, b) => a + b, BIL); let sempit = false;
    if (jum() > W) {
      if (!balut) return null;
      const lain = jum() - w[n] - BIL, ruang = W - BIL - 48;
      if (lain > ruang) { sempit = true; const tetap = lj.reduce((a, x, i) => a + (x.k === 'jantina' ? w[i] : 0), 0), z = (ruang - tetap) / (lain - tetap); lj.forEach((x, i) => { if (i !== n && x.k !== 'jantina') w[i] *= z; }); }
      w[n] = 0; w[n] = W - jum();
    } else { // ruang lebih: kepada lajur sendiri (untuk menulis); jika tiada, dikongsi sama rata
      const lebih = W - jum(), js = lj.reduce((a, x, i) => a + (x.saiz ? w[i] : 0), 0), bil = w.length;
      lj.forEach((x, i) => { w[i] += js ? (x.saiz ? lebih * w[i] / js : 0) : lebih / bil; });
    }
    const garis = tinggiGaris(fon), tinggi = (sel, tebal) => Math.max(1, ...sel.map((c, i) => c ? bungkus(c, w[i] - 2 * TEPI - .3, fon, tebal).length : 1)) * garis + .7;
    const kepalaJadual = tinggi(lj.map(x => latin(x.label)), true);
    const baris = G.map(g => { // tinggi baris terbesar yang memuatkan satu kelas dalam satu halaman; null jika tidak muat
      const hs = [kepalaJadual, ...g.orang.map(o => tinggi(lj.map(x => latin(nilai(x.k, o)))))], ruang = H - B - A - kepala(g, W).tinggi - .5;
      for (let b = 7.5; b >= garis + .7; b -= .05) if (hs.reduce((a, v) => a + Math.max(v, b), 0) <= ruang) return b;
      return null;
    });
    return { melintang, fon, sempit, W, H, L: melintang ? 297 : 210, lajur: lj.map((x, i) => ({ ...x, w: w[i] })), baris: g => baris[G.indexOf(g)] ?? 6.5, muat: baris.every(x => x != null) };
  };
  let simpanan = null;
  for (const a of { p: [false], l: [true] }[t.halaman] ?? [false, true]) for (const [f, balut] of [[10], [9.5], [9], [8.5], [8], [9, 1], [8.5, 1], [8, 1], [7.5, 1], [7, 1]]) {
    const R = cuba(a, f, balut); if (!R) continue;
    if (R.muat && !R.sempit) return R;
    if (!simpanan || (!simpanan.muat && R.muat)) simpanan = R;
  }
  return simpanan;
}
// ---------- pratonton ----------
let tPra; const pratonton = () => { clearTimeout(tPra); tPra = setTimeout(lukisPra, 60); };
function lukisPra() {
  const G = kumpulan().filter(x => x.orang.length), g = G[0], R = reka(G), K = $('kertas'), ada = G.length;
  K.style.setProperty('--lebar', R.L); K.style.setProperty('--tinggi', R.H);
  for (const b of ['btnPdf', 'btnKongsi', 'btnDrive']) $(b).disabled = !g;
  $('bilHalaman').textContent = ada > 1 ? `${ada} kelas, bermula ${g.kelas.nama}` : R.melintang ? 'A4 melintang' : 'A4 menegak';
  const kp = T[jenis].lajur.find(x => x.k === 'no_kp' && x.on), nota = [];
  if (kp && g) { // lajur No. KP yang tidak lengkap mesti dijelaskan sebelum dicetak
    const tiada = G.flatMap(x => x.orang).filter(o => !o.no_kp).length;
    if (jenis === 'guru' && !admin) nota.push('No. KP guru lain hanya boleh dilihat oleh admin sekolah.');
    else if (!bolehKp()) nota.push('No. KP murid hanya boleh dilihat oleh guru kelas itu dan admin sekolah, jadi lajur ini akan kosong.');
    else if (tiada) nota.push(`${tiada} orang belum ada No. KP${admin || jenis === 'murid' ? '. Isi dalam tab Isi maklumat' : ''}.`);
  }
  if (g && R.sempit) nota.push('Terlalu banyak lajur, jadi lajur dikecilkan.');
  if (g && !R.muat) nota.push('Senarai ini terlalu panjang untuk satu halaman, jadi ia disambung ke halaman seterusnya.');
  $('notaLajur').hidden = !nota.length; $('notaLajur').textContent = nota.join(' ');
  if (!g) { K.innerHTML = `<p class="tiada">${jenis === 'murid' && !pilihan.size ? 'Pilih sekurang-kurangnya satu kelas.' : 'Tiada nama dalam senarai ini.'}</p>`; return; }
  const h = kepala(g, R.W), mm = n => `calc(${n.toFixed(2)}*var(--mm))`;
  K.style.setProperty('--kep', h.tinggi); K.style.setProperty('--fon', R.fon); K.style.setProperty('--baris', R.baris(g));
  K.innerHTML = `<div class="kep">${h.logo ? `<img src="${logo.url}" alt="">` : ''}${h.jalur ? `<i class="jalur" style="top:${mm(h.jalur.y)};height:${mm(h.jalur.h)}"></i>` : ''}${h.sekat.map(x => `<i class="sekat" style="left:${mm(x.x)};top:${mm(x.y)};height:${mm(x.h)}"></i>`).join('')}
    ${h.teks.map(x => `<span style="left:${mm(x.x)};top:${mm(x.y - x.saiz * .3528 * .85)};font-size:${mm(x.saiz * .3528)};color:${x.warna}${x.tebal ? ';font-weight:700' : ''}">${esc(x.t)}</span>`).join('')}</div>
    <table><colgroup><col style="width:${BIL / R.W * 100}%">${R.lajur.map(x => `<col style="width:${x.w / R.W * 100}%">`).join('')}</colgroup>
    <thead><tr><th>Bil</th>${R.lajur.map(x => `<th>${esc(x.label)}</th>`).join('')}</tr></thead>
    <tbody>${g.orang.slice(0, 60).map((o, i) => `<tr><td>${i + 1}</td>${R.lajur.map(x => `<td${KIRI.has(x.k) ? ' class="ki"' : ''}>${esc(nilai(x.k, o))}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
const KIRI = new Set(['nama', 'emel', 'subjek']);

// ---------- PDF ----------
let pustaka; const skrip = url => new Promise((ya, tak) => { const e = document.createElement('script'); e.src = url; e.onload = ya; e.onerror = () => { e.remove(); tak(new Error('sambungan internet terganggu')); }; document.head.append(e); });
const CDN = 'https://cdnjs.cloudflare.com/ajax/libs/';
async function binaPdf() {
  await (pustaka ??= skrip(CDN + 'jspdf/2.5.1/jspdf.umd.min.js').then(() => skrip(CDN + 'jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(e => { pustaka = null; throw e; }));
  const G = kumpulan().filter(g => g.orang.length), R = reka(G);
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4', orientation: R.melintang ? 'l' : 'p' });
  d.setProperties({ title: latin(T[jenis].tajuk || 'Senarai nama'), creator: 'CikguHub' });
  G.forEach((g, n) => {
    if (n) d.addPage();
    const h = kepala(g, R.W), mula = d.getNumberOfPages();
    if (h.logo) { const z = 18 / Math.max(logo.w, logo.h), w = logo.w * z, t = logo.h * z; d.addImage(logo.url, 'PNG', M + (18 - w) / 2, A + (18 - t) / 2, w, t, 'logo', 'FAST'); }
    if (h.jalur) { d.setFillColor(JALUR); d.roundedRect(M, A + h.jalur.y, R.W, h.jalur.h, 2, 2, 'F'); }
    d.setDrawColor('#CBD5E1'); d.setLineWidth(.25); for (const x of h.sekat) d.line(M + x.x, A + x.y, M + x.x, A + x.y + x.h);
    for (const x of h.teks) { d.setFont('helvetica', x.tebal ? 'bold' : 'normal'); d.setFontSize(x.saiz); d.setTextColor(x.warna); d.text(x.t, M + x.x, A + x.y); }
    const badan = g.orang.map((o, i) => [String(i + 1), ...R.lajur.map(x => latin(nilai(x.k, o)))]), lebar = [BIL, ...R.lajur.map(x => x.w)], tajuk = ['Bil', ...R.lajur.map(x => latin(x.label))];
    d.autoTable({ startY: A + h.tinggi, margin: { left: M, right: M, top: A, bottom: B }, theme: 'grid', head: [tajuk], body: badan, rowPageBreak: 'avoid',
      styles: { font: 'helvetica', fontSize: R.fon, textColor: 0, lineColor: GARIS, lineWidth: .2, cellPadding: { vertical: .3, horizontal: TEPI }, minCellHeight: R.baris(g), valign: 'middle', halign: 'center', overflow: 'linebreak' },
      headStyles: { fillColor: GELAP, textColor: 255, fontStyle: 'bold' },
      columnStyles: Object.fromEntries(lebar.map((w, i) => [i, { cellWidth: w, halign: KIRI.has(R.lajur[i - 1]?.k) ? 'left' : 'center' }])) });
    const akhir = d.getNumberOfPages();
    if (akhir > mula) for (let p = mula; p <= akhir; p++) { d.setPage(p); d.setFont('helvetica', 'normal'); d.setFontSize(8); d.setTextColor(KELABU); d.text(latin(`${g.kelas ? g.kelas.nama + '  ' : ''}${p - mula + 1}/${akhir - mula + 1}`), R.L - M, R.H - 6, { align: 'right' }); }
    d.setPage(akhir);
  });
  const satu = jenis === 'murid' && (G.length === 1 ? G[0].kelas.nama : `${G.length} kelas`);
  const nama = [T[jenis].tajuk.trim() || 'Senarai nama', satu].filter(Boolean).join(' - ').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
  return { blob: d.output('blob'), nama };
}
async function buat(b, fn) {
  const t = b.textContent; b.disabled = true; b.textContent = 'Menyediakan…';
  try { await fn(await binaPdf()); } catch (e) { if (e.name !== 'AbortError') { console.error(e); mesej('Tidak berjaya: ' + e.message); } }
  b.disabled = false; b.textContent = t;
}
$('btnPdf').addEventListener('click', e => buat(e.target, ({ blob, nama }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); mesej('PDF dimuat turun.'); }));
$('btnKongsi').hidden = !navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] });
$('btnKongsi').addEventListener('click', e => buat(e.target, ({ blob, nama }) => navigator.share({ files: [new File([blob], nama, { type: 'application/pdf' })] })));
const siapDrive = h => notis(h.ralat ? esc(h.ralat) : `PDF ${esc(h.nama)} disimpan ke Google Drive. <a href="${esc(h.pautan)}" target="_blank" rel="noopener" style="text-decoration:underline">Buka fail</a>`, !!h.ralat);
$('btnDrive').addEventListener('click', e => buat(e.target, async ({ blob, nama }) => { const h = await keDrive({ blob, nama, folder: ['SENARAI NAMA'], emel: s.user.email }); if (h) siapDrive(h); }));

// ---------- borang tetapan ----------
function lukisKelas() {
  const th = [...new Set(KELAS.map(k => k.tahun))];
  $('kelas').innerHTML = th.map(t => `<div><button type="button" data-th="${t}">${t == null ? 'Lain-lain' : 'Tahun ' + t}</button><div class="sb-cip">${KELAS.filter(k => k.tahun === t).map(k => `<label><input type="checkbox" value="${k.id}"${pilihan.has(k.id) ? ' checked' : ''}>${esc(k.nama)}</label>`).join('')}</div></div>`).join('') || '<p class="kosong">Belum ada kelas dalam CikguHub.</p>';
  $('bilKelas').textContent = `${pilihan.size} dipilih`;
}
function lukisLajur() {
  const L = T[jenis].lajur;
  $('lajur').innerHTML = L.map((x, i) => `<div class="pg-lj${x.on || x.k === 'nama' ? '' : ' mati'}" data-i="${i}">
    <input type="checkbox" aria-label="Papar lajur ${esc(x.label)}"${x.on || x.k === 'nama' ? ' checked' : ''}${x.k === 'nama' ? ' disabled' : ''}>
    <input type="text" value="${esc(x.label)}" maxlength="40" aria-label="Label lajur"${x.saiz ? ' placeholder="Label lajur"' : ''}>
    ${x.saiz ? `<select aria-label="Lebar lajur">${Object.keys(SAIZ).map(z => `<option value="${z}"${z === x.saiz ? ' selected' : ''}>${z[0].toUpperCase() + z.slice(1)}</option>`).join('')}</select>` : ''}
    <button type="button" data-g="-1" aria-label="Alih ke kiri"${i ? '' : ' disabled'}>↑</button><button type="button" data-g="1" aria-label="Alih ke kanan"${i < L.length - 1 ? '' : ' disabled'}>↓</button>
    ${x.saiz ? '<button type="button" class="buang" aria-label="Buang lajur">✕</button>' : ''}</div>`).join('');
}
function lukisNama() {
  const G = jenis === 'guru' ? [['', GURU]] : KELAS.filter(k => pilihan.has(k.id)).map(k => [k.nama, MURID.filter(m => m.kelas_id === k.id)]);
  $('nama').innerHTML = G.map(([t, o]) => `<div class="pg-nm">${t ? `<b>${esc(t)}</b>` : ''}<div class="sb-nama">${o.map(x => `<label><input type="checkbox" value="${x.id}"${keluar.has(x.id) ? '' : ' checked'}>${esc(x.nama)}</label>`).join('') || '<p class="sb-nota">Belum ada nama.</p>'}</div></div>`).join('');
  bilNama();
}
const bilNama = () => { const o = kumpulan().reduce((n, g) => n + g.orang.length, 0); $('bilNama').textContent = `(${o})`; };
function isiBorang() {
  const t = T[jenis];
  for (const k of ['tajuk', 'tajuk2', 'susun', 'halaman']) $(k).value = t[k];
  for (const k of ['logo', 'sekolah', 'guruKelas', 'jumlah']) $(k).checked = t[k];
  if (!logo) { $('logo').checked = false; $('logo').disabled = true; $('notaLogo').hidden = false; if (s.sekolah.logo_url) $('notaLogo').textContent = 'Logo tidak dapat dimuatkan. Muat semula halaman.'; }
  $('kadKelas').hidden = $('wGuruKelas').hidden = jenis === 'guru';
  lukisKelas(); lukisLajur(); lukisNama(); lukisPra();
}
const berubah = () => { ingat(); pratonton(); };
for (const k of ['tajuk', 'tajuk2', 'susun', 'halaman']) $(k).addEventListener('input', () => { T[jenis][k] = $(k).value; berubah(); });
for (const k of ['logo', 'sekolah', 'guruKelas', 'jumlah']) $(k).addEventListener('change', () => { T[jenis][k] = $(k).checked; berubah(); });
const tukarKelas = () => { lukisKelas(); lukisNama(); pratonton(); };
$('kelas').addEventListener('change', e => { pilihan[e.target.checked ? 'add' : 'delete'](e.target.value); $('bilKelas').textContent = `${pilihan.size} dipilih`; lukisNama(); pratonton(); });
$('kelas').addEventListener('click', e => { const th = e.target.dataset.th; if (th === undefined) return; const k = KELAS.filter(x => String(x.tahun) === th), semuaAda = k.every(x => pilihan.has(x.id)); for (const x of k) pilihan[semuaAda ? 'delete' : 'add'](x.id); tukarKelas(); });
$('semuaKelas').addEventListener('click', () => { for (const k of KELAS) pilihan.add(k.id); tukarKelas(); });
$('tiadaKelas').addEventListener('click', () => { pilihan.clear(); tukarKelas(); });
$('nama').addEventListener('change', e => { keluar[e.target.checked ? 'delete' : 'add'](e.target.value); bilNama(); pratonton(); });
$('lajur').addEventListener('input', e => {
  const b = e.target.closest('.pg-lj'), x = T[jenis].lajur[b.dataset.i];
  if (e.target.type === 'checkbox') { x.on = e.target.checked; b.classList.toggle('mati', !x.on); } else if (e.target.tagName === 'SELECT') x.saiz = e.target.value; else x.label = e.target.value;
  berubah();
});
$('lajur').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const L = T[jenis].lajur, i = +b.closest('.pg-lj').dataset.i, g = +b.dataset.g;
  if (g) { [L[i], L[i + g]] = [L[i + g], L[i]]; } else L.splice(i, 1);
  lukisLajur(); if (g) { const c = $('lajur').children[i + g]; (c.querySelector(`[data-g="${g}"]:not(:disabled)`) ?? c.querySelector('[data-g]:not(:disabled)'))?.focus(); }
  berubah();
});
$('tambahLajur').addEventListener('click', () => {
  const L = T[jenis].lajur; if (L.filter(x => x.saiz).length >= 15) return mesej('Paling banyak 15 lajur sendiri.');
  L.push({ k: 'c' + Date.now(), label: '', on: true, saiz: 'sederhana' }); lukisLajur(); $('lajur').lastElementChild.querySelector('[type=text]').focus(); berubah();
});
$('asal').addEventListener('click', () => { if (!confirm('Kembalikan tajuk dan lajur kepada tetapan asal? Lajur sendiri akan dibuang.')) return; T[jenis] = asal(jenis); ingat(); isiBorang(); });

// ---------- isi maklumat (admin: semua; guru kelas: kelas sendiri) ----------
const bersihKp = t => t.toUpperCase().replace(/[^A-Z0-9]/g, '');
function sahKp(kp) { // 12 digit dengan tarikh lahir yang munasabah, atau no. dokumen lain yang ada huruf (cth. pasport)
  if (!kp) return true; if (/[A-Z]/.test(kp)) return /^[A-Z0-9]{5,20}$/.test(kp);
  return /^\d{12}$/.test(kp) && +kp.slice(2, 4) >= 1 && +kp.slice(2, 4) <= 12 && +kp.slice(4, 6) >= 1 && +kp.slice(4, 6) <= 31;
}
let mkOrang = [], mkUbah = new Map(), mkKini = '';
const mkJenis = () => $('mkSenarai').value === 'guru' ? 'guru' : 'murid';
function mkMuat() {
  mkKini = $('mkSenarai').value; mkUbah.clear();
  mkOrang = mkKini === 'guru' ? GURU.filter(g => !/^sekolah-/i.test(g.emel ?? '')) : MURID.filter(m => m.kelas_id === mkKini);
  mkLukis();
}
function mkLukis() {
  $('mkIsi').innerHTML = mkOrang.map((o, i) => { const u = mkUbah.get(o.id) ?? { jantina: jantina(o), no_kp: o.no_kp };
    return `<div class="pg-br" data-id="${o.id}"><span>${i + 1}</span><b>${esc(o.nama)}</b><select aria-label="Jantina ${esc(o.nama)}"><option value="">Jantina</option><option value="L"${u.jantina === 'L' ? ' selected' : ''}>Lelaki</option><option value="P"${u.jantina === 'P' ? ' selected' : ''}>Perempuan</option></select><input value="${esc(paparKp(u.no_kp))}" inputmode="text" autocomplete="off" maxlength="24" placeholder="No. KP" aria-label="No. KP ${esc(o.nama)}"${sahKp(u.no_kp) ? '' : ' class="salah"'}></div>`; }).join('') || '<p class="kosong">Belum ada nama dalam senarai ini.</p>';
  mkStatus();
}
function mkStatus() {
  const salah = [...mkUbah.values()].filter(u => !sahKp(u.no_kp)).length, ada = mkOrang.filter(o => (mkUbah.get(o.id) ?? o).no_kp).length;
  $('mkStatus').textContent = salah ? `${salah} no. KP tidak sah. Semak yang bertanda merah.` : mkUbah.size ? `${mkUbah.size} perubahan belum disimpan` : `${ada} daripada ${mkOrang.length} ada no. KP`;
  $('mkSimpan').disabled = !mkUbah.size || !!salah;
}
$('mkIsi').addEventListener('input', e => {
  const b = e.target.closest('.pg-br'), kp = bersihKp(b.querySelector('input').value);
  mkUbah.set(b.dataset.id, { jantina: b.querySelector('select').value, no_kp: kp });
  if (sahKp(kp)) b.querySelector('input').classList.remove('salah'); mkStatus();
});
$('mkIsi').addEventListener('focusout', e => { if (e.target.tagName !== 'INPUT') return; const kp = bersihKp(e.target.value); e.target.value = paparKp(kp); e.target.classList.toggle('salah', !sahKp(kp)); });
const buangUbah = () => !mkUbah.size || confirm('Perubahan belum disimpan. Teruskan tanpa menyimpan?');
$('mkSenarai').addEventListener('change', () => { if (buangUbah()) mkMuat(); else $('mkSenarai').value = mkKini; });
$('mkSimpan').addEventListener('click', async () => {
  const b = $('mkSimpan'), ubah = new Map(mkUbah); b.disabled = true;
  const { error } = await sb.rpc('pengurusan_simpan', { p_sekolah: sid, p_jenis: mkJenis(), p_baris: [...ubah].map(([id, u]) => ({ id, jantina: u.jantina || null, no_kp: u.no_kp || null })) });
  if (error) { mkStatus(); return mesej('Gagal disimpan: ' + error.message); }
  for (const o of mkOrang) if (ubah.has(o.id)) { Object.assign(o, ubah.get(o.id)); if (mkUbah.get(o.id) === ubah.get(o.id)) mkUbah.delete(o.id); }
  mkStatus(); mesej('Maklumat disimpan.');
});
addEventListener('beforeunload', e => { if (mkUbah.size) e.preventDefault(); });

const kunciNama = n => n.toUpperCase().replace(/\bBTE?\b\.?/g, 'BINTI').replace(/\bB\b\.?/g, 'BIN').replace(/[^A-Z0-9]/g, '');
export function huraiKp(teks, orang) {
  const ikut = new Map(), ganda = new Set(); for (const o of orang) { const k = kunciNama(o.nama); if (ikut.has(k)) ganda.add(k); ikut.set(k, o); }
  const padan = new Map(), tak = [];
  for (const baris of teks.split(/\r?\n/)) {
    if (!baris.trim()) continue;
    const sel = baris.split(/[\t,;]/).map(x => x.trim().replace(/^"|"$/g, '')).filter(Boolean);
    const k = sel.map(kunciNama).find(x => ikut.has(x)), kp = sel.map(x => x.replace(/[\s-]/g, '')).find(x => /^\d{12}$/.test(x) && sahKp(x));
    const j = sel.map(x => /^(l|lelaki)$/i.test(x) ? 'L' : /^(p|perempuan)$/i.test(x) ? 'P' : '').find(Boolean);
    if (!k || ganda.has(k) || (!kp && !j)) { if (padan.size || tak.length || !/nama/i.test(baris)) tak.push(sel.join(' ')); continue; } // baris tajuk pertama diabaikan
    padan.set(ikut.get(k).id, { no_kp: kp, jantina: j });
  }
  return { padan, tak };
}
let hTampal = null;
$('mkTampal').addEventListener('click', () => { $('fTampal').reset(); $('hasilTampal').textContent = ''; $('okTampal').disabled = true; $('dlgTampal').showModal(); });
$('btlTampal').addEventListener('click', () => $('dlgTampal').close());
$('teksTampal').addEventListener('input', () => {
  hTampal = huraiKp($('teksTampal').value, mkOrang); $('okTampal').disabled = !hTampal.padan.size;
  $('hasilTampal').innerHTML = `<b>${hTampal.padan.size}</b> nama dipadankan` + (hTampal.tak.length ? `<br><span style="color:#B91C1C">${hTampal.tak.length} baris tidak dimasukkan (nama tiada dalam senarai atau no. KP tidak sah): ${esc(hTampal.tak.slice(0, 4).join(' | '))}${hTampal.tak.length > 4 ? ' …' : ''}</span>` : '');
});
$('fTampal').addEventListener('submit', e => {
  e.preventDefault();
  for (const o of mkOrang) { const h = hTampal.padan.get(o.id); if (!h) continue; const u = mkUbah.get(o.id) ?? { jantina: jantina(o), no_kp: o.no_kp }; mkUbah.set(o.id, { jantina: h.jantina || u.jantina || teka(o.nama, h.no_kp), no_kp: h.no_kp ?? u.no_kp }); }
  $('dlgTampal').close(); mkLukis(); mesej('Semak senarai, kemudian tekan Simpan.');
});

// ---------- tab & mula ----------
const TAB = document.querySelector('.tp-nav');
function tab(n) {
  for (const b of TAB.children) b.setAttribute('aria-selected', b.dataset.tab === n);
  $('jana').hidden = n === 'maklumat'; $('maklumat').hidden = n !== 'maklumat';
  if (n !== 'maklumat') { jenis = n; isiBorang(); }
}
TAB.addEventListener('click', e => { const n = e.target.dataset.tab; if (n) tab(n); });
const mk = admin ? KELAS : kelasSaya;
if (admin || mk.length) {
  TAB.querySelector('[data-tab=maklumat]').hidden = false;
  $('mkSenarai').innerHTML = mk.map(k => `<option value="${k.id}">${esc(k.nama)}</option>`).join('') + (admin ? '<option value="guru">Guru</option>' : '');
  $('notaMaklumat').textContent = 'Jantina diisi awal daripada bin atau binti; betulkan jika perlu. No. KP murid hanya boleh dilihat oleh guru kelas itu dan admin sekolah. No. KP guru hanya oleh guru itu sendiri dan admin.';
  if (kelasSaya.length) $('mkSenarai').value = kelasSaya[0].id; mkMuat();
}
$('memuat').hidden = true; tab('murid');
const h = await sambungDrive(); if (h) siapDrive(h);
