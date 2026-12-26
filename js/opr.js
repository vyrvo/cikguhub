// Jana OPR — data asas + enjin lukisan. Satu enjin untuk penyusun templat, pratonton dan PDF, supaya ketiga-tiganya sama tepat.
// Reka templat: { warna:{utama,aksen}, fon, latar:{warna,gambar}, unsur:[{id,j,m,t,x,y,w,h,s,b,a,va,c,bg,r,bd,p,lb,lg,lc}] }
//   ukuran dalam mm (A4 210×297), s = saiz huruf (pt). Warna: '@1' utama, '@2' aksen, '@3' utama lembut, atau #hex. '' = tiada.
import { sb } from './db.js?v=10';

export const A4 = { w: 210, h: 297 };
export const FON = ['Plus Jakarta Sans', 'Sora', 'Merriweather'];

export const MEDAN = {
  sekolah: 'Nama sekolah', tajuk: 'Tajuk program', bidang: 'Unit › subunit › kategori', unit: 'Unit', subunit: 'Subunit', kategori: 'Kategori / bidang', tahun: 'Tahun',
  tarikh_masa: 'Tarikh dan masa', tarikh: 'Tarikh', masa: 'Masa', tempat: 'Tempat', anjuran: 'Anjuran', sasaran: 'Sasaran',
  objektif: 'Objektif', aktiviti: 'Aktiviti', impak: 'Impak', cadangan: 'Cadangan penambahbaikan', disediakan_oleh: 'Disediakan oleh', disahkan_oleh: 'Disahkan oleh'
};
export const GAMBAR = { gambar1: 'Gambar 1', gambar2: 'Gambar 2', tandatangan: 'Tandatangan guru', ttd_pengesah: 'Tandatangan pengesah', logo: 'Logo sekolah' };

// Senarai unit asal daripada OPR Generator SK Agama (MIS) Miri. Sekolah boleh mengubahnya; salinan sekolah disimpan dalam opr_tetapan.
const u = (n, s) => ({ n, s: Object.entries(s).map(([n, k]) => ({ n, k })) });
export const UNIT_LALAI = [
  u('Kurikulum', {
    'Pengurusan Kurikulum': ['Dasar Kurikulum', 'KPI Kurikulum', 'TS25', 'KBAT', 'PAK21', 'i-Think', 'PLC', 'STEM/STEAM', 'PBL', 'Kajian Tindakan', 'J-QAF'],
    'Pentaksiran': ['PBD', 'PETAPAK 1', 'PETAPAK 2', 'UASA', 'UPDLP', 'UPBA', 'SEGAK', 'BMI 5T–9T'],
    'Panitia': ['Bahasa Melayu', 'Bahasa Inggeris', 'Matematik', 'Sains', 'Bahasa Arab', 'Pendidikan Islam', 'Sejarah', 'PJPK', 'PSV', 'Muzik', 'RBT'],
    'Pusat Sumber': ['Perpustakaan', 'NILAM', 'Sudut Pidato', 'ICT PSS', 'TV PSS', 'Papan Kenyataan', 'Dokumentasi'],
    'Pembestarian': ['e-RPH', 'DELIMa', 'PKSK', 'PKL', 'TMK', 'Smartboard', 'QR Code MMI'],
    'Tahun 1': ['Transisi', 'Guru Penyayang', 'Teach In'],
    'Pemantauan/Pencerapan': ['Standard 4', 'e-RPH', 'Buku Latihan (BM)', 'Buku Latihan (BI)', 'Buku Latihan (Matematik)', 'Buku Latihan (Sains)', 'Buku Latihan (Bahasa Arab)', 'Buku Latihan (Pendidikan Islam)', 'Buku Latihan (PSV)', 'Buku Latihan (Muzik)', 'Buku Latihan (PJPK)', 'Buku Latihan (Sejarah)', 'Buku Latihan (RBT)'],
    'Program Akademik': ['Program Kecemerlangan Akademik', 'Program Intervensi Al-Quran Tahun 6', 'Kelas Gemilang', 'Dialog Prestasi', 'Program Literasi & Numerasi', 'PLAN/JEMUR', 'Remedial', 'Pasca Tahun 6'],
    'Pelaksanaan 2026': ['Mesyuarat Kurikulum', 'Mesyuarat Panitia', 'Pencerapan Guru', 'Semakan e-RPH', 'Semakan Buku Latihan', 'Penilaian PBD', 'PETAPAK 1', 'PETAPAK 2', 'UASA/UPDLP/UPBA', 'PLC Panitia', 'UPKK', 'Hari Pelaporan Akademik', 'Majlis Khatam Tahun 6', 'Majlis Anugerah Kecemerlangan']
  }),
  u('HEM', {
    'Disiplin & Pengawas': ['JK Disiplin', 'Pengawas', 'Ponteng'],
    'Kebajikan & Bantuan': ['BAP', 'KWAPM', 'SPBT', 'Zakat', 'eSarana', 'PIBK'],
    '3K': ['Kebersihan', 'Kesihatan', 'Keselamatan'],
    'Bimbingan & Kaunseling': [],
    'Pengurusan Murid': ['Guru Kelas', 'Kehadiran', 'Keciciran', 'Ponteng', 'Kemasukan', 'Perhimpunan'],
    'Kerohanian': ['Yaasin', 'Asma al-Husna', 'Hadis 40', '5S'],
    'Program Khas HEM': ['Lawatan', 'RIMUP', 'Hari Kanak-kanak', 'Guru Penyayang'],
    'Peraturan Sekolah': []
  }),
  u('Kokurikulum', {}),
  u('Lain-lain', {})
];

// ---------- templat permulaan ----------
const kotak = (x, y, w, h, bg, o) => ({ j: 'kotak', x, y, w, h, bg, ...o });
const teks = (t, x, y, w, h, s, o) => ({ j: 'teks', t, x, y, w, h, s, ...o });
const medan = (m, x, y, w, h, s, o) => ({ j: 'medan', m, x, y, w, h, s, ...o });
const gambar = (m, x, y, w, h, o) => ({ j: 'gambar', m, x, y, w, h, ...o });
const info = { lg: 'atas', lc: '@1', bg: '@3', r: 2, p: 2.5, b: 1, c: '#1E293B' };
const isi = { lg: 'bar', bg: '#FFFFFF', bd: '@1', r: 2.5, p: 3, c: '#1E293B' };
const putih = { lg: 'atas', lc: '#FFFFFF', c: '#FFFFFF', b: 1, p: 0 };
const reka = (utama, aksen, unsur) => ({ warna: { utama, aksen }, fon: FON[0], latar: { warna: '#FFFFFF', gambar: null }, unsur: unsur.map((e, i) => ({ id: 'e' + (i + 1), ...e })) });

export const PERMULAAN = {
  kemas: { nama: 'Kemas', reka: () => reka('#1E3A8A', '#F59E0B', [
    kotak(0, 0, 210, 38, '@1'), kotak(0, 38, 210, 1.6, '@2'), gambar('logo', 12, 7, 24, 24),
    teks('ONE PAGE REPORT (OPR)', 41, 7, 118, 6, 10, { b: 1, c: '#FFFFFF' }),
    medan('sekolah', 41, 13.5, 118, 9, 17, { b: 1, c: '#FFFFFF', va: 'tengah' }), medan('bidang', 41, 24, 118, 6, 9, { c: '#FFFFFF' }),
    medan('tahun', 164, 10, 34, 18, 26, { b: 1, a: 'kanan', va: 'tengah', c: '#FFFFFF' }),
    medan('tajuk', 12, 43, 186, 15, 19, { b: 1, a: 'tengah', va: 'tengah', c: '@1' }),
    medan('tarikh_masa', 12, 61, 45, 18, 9.5, { ...info, lb: 'Tarikh dan masa' }), medan('tempat', 59, 61, 45, 18, 9.5, { ...info, lb: 'Tempat' }),
    medan('anjuran', 106, 61, 45, 18, 9.5, { ...info, lb: 'Anjuran' }), medan('sasaran', 153, 61, 45, 18, 9.5, { ...info, lb: 'Sasaran' }),
    medan('objektif', 12, 83, 91, 54, 10, { ...isi, lb: 'Objektif' }), medan('aktiviti', 107, 83, 91, 54, 10, { ...isi, lb: 'Aktiviti' }),
    medan('impak', 12, 141, 91, 46, 10, { ...isi, lb: 'Impak' }), medan('cadangan', 107, 141, 91, 46, 10, { ...isi, lb: 'Cadangan penambahbaikan' }),
    gambar('gambar1', 12, 191, 91, 61, { r: 2.5 }), gambar('gambar2', 107, 191, 91, 61, { r: 2.5 }),
    gambar('tandatangan', 12, 255, 50, 17), medan('disediakan_oleh', 12, 273, 91, 16, 10, { lb: 'Disediakan oleh', lg: 'atas', lc: '#64748B', b: 1, c: '#1E293B', p: 0 }),
    gambar('ttd_pengesah', 107, 255, 50, 17), medan('disahkan_oleh', 107, 273, 91, 16, 10, { lb: 'Disahkan oleh', lg: 'atas', lc: '#64748B', b: 1, c: '#1E293B', p: 0 }),
    kotak(0, 291, 210, 6, '@1')
  ]) },
  lajur: { nama: 'Lajur sisi', reka: () => reka('#0F766E', '#C2410C', [
    kotak(0, 0, 66, 297, '@1'), gambar('logo', 20, 12, 26, 26), medan('sekolah', 6, 41, 54, 16, 13, { b: 1, a: 'tengah', va: 'tengah', c: '#FFFFFF' }),
    medan('tahun', 8, 64, 50, 16, 14, { ...putih, lb: 'Tahun' }), medan('tarikh', 8, 84, 50, 17, 10.5, { ...putih, lb: 'Tarikh' }), medan('masa', 8, 104, 50, 14, 10.5, { ...putih, lb: 'Masa' }),
    medan('tempat', 8, 121, 50, 22, 10.5, { ...putih, lb: 'Tempat' }), medan('anjuran', 8, 146, 50, 22, 10.5, { ...putih, lb: 'Anjuran' }), medan('sasaran', 8, 171, 50, 22, 10.5, { ...putih, lb: 'Sasaran' }),
    gambar('tandatangan', 8, 197, 50, 19, { bg: '#FFFFFF', r: 2.5 }), medan('disediakan_oleh', 8, 218, 50, 19, 10, { ...putih, lb: 'Disediakan oleh' }),
    gambar('ttd_pengesah', 8, 241, 50, 19, { bg: '#FFFFFF', r: 2.5 }), medan('disahkan_oleh', 8, 262, 50, 26, 10, { ...putih, lb: 'Disahkan oleh' }),
    teks('ONE PAGE REPORT', 74, 11, 126, 6, 10, { b: 1, c: '@2' }), medan('tajuk', 74, 17, 126, 19, 20, { b: 1, va: 'tengah', c: '@1' }), medan('bidang', 74, 37, 126, 6, 9, { c: '#64748B' }),
    gambar('gambar1', 74, 47, 61, 45, { r: 2.5 }), gambar('gambar2', 139, 47, 61, 45, { r: 2.5 }),
    medan('objektif', 74, 97, 126, 44, 10, { ...isi, lb: 'Objektif' }), medan('aktiviti', 74, 145, 126, 56, 10, { ...isi, lb: 'Aktiviti' }),
    medan('impak', 74, 205, 126, 40, 10, { ...isi, lb: 'Impak' }), medan('cadangan', 74, 249, 126, 38, 10, { ...isi, lb: 'Cadangan penambahbaikan' })
  ]) },
  kosong: { nama: 'Halaman kosong', reka: () => reka('#1E3A8A', '#F59E0B', [medan('tajuk', 12, 14, 186, 16, 20, { b: 1, a: 'tengah', va: 'tengah', c: '@1' })]) }
};

export const CONTOH = {
  tajuk: 'Program Contoh Minggu Membaca', tahun: '2027', unit: 'Kurikulum', subunit: 'Pusat Sumber', kategori: 'NILAM', tarikh: '2027-03-15', masa: '08:00',
  tempat: 'Dewan sekolah', anjuran: 'Unit Pusat Sumber Sekolah', sasaran: 'Murid Tahun 4 hingga 6', disediakan_oleh: 'Nama guru',
  objektif: '• Memupuk minat membaca dalam kalangan murid.\n• Memperkenalkan bahan bacaan pelbagai genre.\n• Meningkatkan rekod bacaan NILAM.',
  aktiviti: '1. Taklimat dan sesi pelancaran program.\n2. Bacaan beramai-ramai selama 15 minit.\n3. Pertandingan bercerita antara kelas.\n4. Penyampaian hadiah kepada pemenang.',
  impak: '• Murid lebih yakin bercerita di hadapan khalayak.\n• Penggunaan pusat sumber bertambah.',
  pengesah: { nama: 'Nama Guru Besar', jawatan: 'Guru Besar' },
  cadangan: '• Libatkan ibu bapa sebagai pembaca jemputan.\n• Tambah masa untuk sesi bercerita.'
};

// ---------- nilai medan ----------
const BLN = ['Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun', 'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember'];
export const tarikhPanjang = t => t ? `${+t.slice(8, 10)} ${BLN[+t.slice(5, 7) - 1]} ${t.slice(0, 4)}` : '';
export const masa12 = m => { if (!m) return ''; const h = +m.slice(0, 2); return `${h % 12 || 12}.${m.slice(3, 5)} ${h < 12 ? 'pagi' : h < 14 ? 'tengah hari' : h < 19 ? 'petang' : 'malam'}`; };
function nilai(m, d, sekolah) {
  if (m === 'sekolah') return sekolah || '';
  if (m === 'tarikh') return tarikhPanjang(d.tarikh);
  if (m === 'masa') return masa12(d.masa);
  if (m === 'tarikh_masa') return [tarikhPanjang(d.tarikh), masa12(d.masa)].filter(Boolean).join('\n');
  if (m === 'disahkan_oleh') return [d.pengesah?.nama, d.pengesah?.jawatan].filter(Boolean).join('\n');
  if (m === 'bidang') return [d.unit, d.subunit, d.kategori].filter(Boolean).join(' › ');
  return String(d[m] ?? '');
}
export const adaMedan = (r, m) => !!r?.unsur?.some(e => e.m === m);

// ---------- enjin lukisan ----------
const PT = 25.4 / 72;
const nom = (v, l = 0) => Number.isFinite(+v) ? +v : l;
export function warnaSebenar(c, w) {
  if (c === '@1') return w.utama;
  if (c === '@2') return w.aksen;
  if (c === '@3') { const n = parseInt(w.utama.slice(1), 16), l = s => Math.round(((n >> s) & 255) * .1 + 255 * .9); return `rgb(${l(16)},${l(8)},${l(0)})`; }
  return c;
}
export const muatFon = async f => { await Promise.all([400, 700].map(b => document.fonts.load(`${b} 20px "${f}"`))).catch(() => {}); };

const AWALAN = /^\s*(•|[-*]|\d{1,2}[.)])\s+/;
function susun(ctx, teks, lebar) { // → [{t, x}] ; isi bertanda bullet/nombor berinden
  const hasil = [];
  for (const baris of teks.replace(/\r/g, '').split('\n')) {
    const a = baris.match(AWALAN), tanda = a ? (/\d/.test(a[1]) ? a[1] : '•') : '';
    const inden = a ? Math.max(ctx.measureText(tanda + ' ').width, ctx.measureText('•  ').width) : 0;
    let kini = '', pertama = true;
    const tolak = () => { hasil.push({ t: kini, x: inden, tanda: pertama ? tanda : '' }); pertama = false; kini = ''; };
    for (let k of (a ? baris.slice(a[0].length) : baris).split(/\s+/).filter(Boolean)) {
      if (ctx.measureText(kini ? kini + ' ' + k : k).width <= lebar - inden) { kini = kini ? kini + ' ' + k : k; continue; }
      if (kini) tolak();
      while (k.length > 1 && ctx.measureText(k).width > lebar - inden) { // perkataan lebih panjang daripada kotak
        let n = k.length - 1; while (n > 1 && ctx.measureText(k.slice(0, n)).width > lebar - inden) n--;
        kini = k.slice(0, n); tolak(); k = k.slice(n);
      }
      kini = k;
    }
    tolak();
  }
  return hasil;
}

function tulis(ctx, e, teks, x, y, w, h, k, warna, fon) { // pulang true jika tidak muat
  if (!teks || w <= 0 || h <= 0) return false;
  let s = nom(e.s, 10), baris, tinggi;
  const min = Math.min(s, 6.5);
  for (;;) {
    ctx.font = `${e.b ? 700 : 400} ${s * PT * k}px "${fon}", sans-serif`;
    baris = susun(ctx, teks, w); tinggi = s * PT * k * 1.32;
    if (baris.length * tinggi <= h + 1 || s <= min) break;
    s = Math.max(min, s - .25);
  }
  const jumlah = baris.length * tinggi, lebih = jumlah > h + 1;
  let ty = y + (lebih ? 0 : e.va === 'tengah' ? (h - jumlah) / 2 : e.va === 'bawah' ? h - jumlah : 0) + tinggi * .77;
  ctx.save(); ctx.beginPath(); ctx.rect(x - 2, y - 2, w + 4, h + 4); ctx.clip();
  ctx.fillStyle = warna; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  for (const b of baris) {
    const l = ctx.measureText(b.t).width + b.x;
    const tx = x + (e.a === 'tengah' ? (w - l) / 2 : e.a === 'kanan' ? w - l : 0);
    if (b.tanda) ctx.fillText(b.tanda, tx, ty);
    ctx.fillText(b.t, tx + b.x, ty); ty += tinggi;
  }
  ctx.restore();
  return lebih;
}

function laluan(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); }

// imej: { gambar1, gambar2, tandatangan, logo, latar } → HTMLImageElement/Canvas atau null. Pulang senarai medan yang tidak muat.
export function lukis(kanvas, r, { data = {}, sekolah = '', imej = {}, lebar = 1654, ruang = false } = {}) {
  const k = lebar / A4.w, H = Math.round(A4.h * k), lebih = [];
  if (kanvas.width !== lebar || kanvas.height !== H) { kanvas.width = lebar; kanvas.height = H; }
  const ctx = kanvas.getContext('2d'), w = r.warna, fon = FON.includes(r.fon) ? r.fon : FON[0], c = v => warnaSebenar(v, w);
  ctx.fillStyle = r.latar?.warna || '#FFFFFF'; ctx.fillRect(0, 0, lebar, H);
  const penuh = (im, x, y, W, T, muat) => { // potong (penuh) atau muat semua
    const iw = im.naturalWidth || im.width, ih = im.naturalHeight || im.height; if (!iw || !ih) return;
    const f = muat ? Math.min(W / iw, T / ih) : Math.max(W / iw, T / ih);
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, x + (W - iw * f) / 2, y + (T - ih * f) / 2, iw * f, ih * f);
  };
  if (imej.latar) penuh(imej.latar, 0, 0, lebar, H);
  for (const e of r.unsur) {
    const x = nom(e.x) * k, y = nom(e.y) * k, W = nom(e.w) * k, T = nom(e.h) * k, j = nom(e.r) * k;
    if (W <= 0 || T <= 0) continue;
    if (e.bg) { ctx.fillStyle = c(e.bg); laluan(ctx, x, y, W, T, j); ctx.fill(); }
    if (e.j === 'gambar') {
      const im = imej[e.m];
      if (im) { ctx.save(); laluan(ctx, x, y, W, T, j); ctx.clip(); penuh(im, x, y, W, T, e.m === 'logo' || e.m === 'tandatangan' || e.m === 'ttd_pengesah'); ctx.restore(); }
      else if (e.m === 'ttd_pengesah' && !ruang) { // ruang untuk ditandatangani dengan pen
        const g = y + T - 1.5 * k; ctx.save(); ctx.setLineDash([.6 * k, .8 * k]); ctx.strokeStyle = '#475569'; ctx.lineWidth = .3 * k; ctx.beginPath(); ctx.moveTo(x + 2 * k, g); ctx.lineTo(x + W - 2 * k, g); ctx.stroke(); ctx.restore();
      } else if (ruang) {
        ctx.save(); laluan(ctx, x, y, W, T, j); ctx.fillStyle = 'rgba(148,163,184,.28)'; ctx.fill(); ctx.setLineDash([2 * k, 1.2 * k]); ctx.strokeStyle = '#94A3B8'; ctx.lineWidth = .3 * k; ctx.stroke(); ctx.restore();
        tulis(ctx, { s: 9, a: 'tengah', va: 'tengah', b: 1 }, GAMBAR[e.m] || '', x, y, W, T, k, '#475569', fon);
      }
    }
    if (e.j === 'medan' || e.j === 'teks') {
      const p = nom(e.p) * k; let ay = y + p, at = T - 2 * p;
      if (e.lb && e.lg === 'bar') {
        const lt = Math.min(7 * k, T / 2);
        ctx.save(); laluan(ctx, x, y, W, T, j); ctx.clip(); ctx.fillStyle = c('@1'); ctx.fillRect(x, y, W, lt); ctx.restore();
        tulis(ctx, { s: Math.min(nom(e.s, 10), 11), b: 1, va: 'tengah' }, e.lb, x + Math.max(p, 2 * k), y, W - 2 * Math.max(p, 2 * k), lt, k, c(e.lc || '#FFFFFF'), fon);
        ay = y + lt + p * .8; at = T - lt - p * 1.6;
      } else if (e.lb && e.lg === 'atas') {
        const ls = Math.max(7, nom(e.s, 10) * .78), lt = ls * PT * 1.4 * k;
        tulis(ctx, { s: ls, a: e.a }, e.lb, x + p, ay, W - 2 * p, lt, k, c(e.lc || '@1'), fon); ay += lt; at -= lt;
      }
      if (tulis(ctx, e, e.j === 'teks' ? e.t || '' : nilai(e.m, data, sekolah), x + p, ay, W - 2 * p, at, k, c(e.c || '#1E293B'), fon)) lebih.push(e.j === 'teks' ? 'Teks tetap' : MEDAN[e.m]);
    }
    if (e.bd) { ctx.strokeStyle = c(e.bd); ctx.lineWidth = .35 * k; laluan(ctx, x, y, W, T, j); ctx.stroke(); }
  }
  return [...new Set(lebih)];
}

// ---------- PDF satu halaman A4 (imej 200 dpi) ----------
export async function binaPdf(kanvas) {
  const b = await new Promise(r => kanvas.toBlob(r, 'image/jpeg', .9));
  if (!b) throw new Error('Gagal menghasilkan imej PDF.');
  const jpg = new Uint8Array(await b.arrayBuffer()), enc = new TextEncoder(), bah = [], ofs = []; let n = 0;
  const tambah = d => { const u = typeof d === 'string' ? enc.encode(d) : d; bah.push(u); n += u.length; };
  const obj = (i, ...d) => { ofs[i] = n; tambah(`${i} 0 obj\n`); d.forEach(tambah); tambah('\nendobj\n'); };
  const lukisan = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
  tambah('%PDF-1.4\n');
  obj(1, '<</Type/Catalog/Pages 2 0 R>>');
  obj(2, '<</Type/Pages/Kids[3 0 R]/Count 1>>');
  obj(3, '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>');
  obj(4, `<</Type/XObject/Subtype/Image/Width ${kanvas.width}/Height ${kanvas.height}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n`, jpg, '\nendstream');
  obj(5, `<</Length ${lukisan.length}>>\nstream\n${lukisan}\nendstream`);
  const x = n;
  tambah('xref\n0 6\n0000000000 65535 f \n' + ofs.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(bah, { type: 'application/pdf' });
}

// ---------- gambar & Storage ----------
export const imejDari = src => new Promise((ya, tak) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ya(i); i.onerror = () => tak(new Error('Gambar tidak dapat dibaca. Cuba gambar JPG atau PNG.')); i.src = src; });
export async function kecilkan(fail, maks = 1500, q = .82) { // → { blob, imej }
  const url = URL.createObjectURL(fail);
  try {
    const i = await imejDari(url), f = Math.min(1, maks / Math.max(i.naturalWidth, i.naturalHeight));
    const k = document.createElement('canvas'); k.width = Math.round(i.naturalWidth * f); k.height = Math.round(i.naturalHeight * f);
    const c = k.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, k.width, k.height); c.drawImage(i, 0, 0, k.width, k.height);
    return { blob: await new Promise(r => k.toBlob(r, 'image/jpeg', q)), imej: k };
  } finally { URL.revokeObjectURL(url); }
}
// Gambar tandatangan di atas kertas → dakwat gelap berlatar lutsinar, dipotong rapat. Bayang kertas diabaikan.
export async function kemasTtd(fail) {
  const { imej: k } = await kecilkan(fail, 1200, .5), W = k.width, H = k.height, c = k.getContext('2d');
  const n = document.createElement('canvas'); n.width = Math.max(2, Math.round(W / 40)); n.height = Math.max(2, Math.round(H / 40)); // warna kertas setempat
  const nc = n.getContext('2d'); nc.imageSmoothingQuality = 'high'; nc.drawImage(k, 0, 0, n.width, n.height);
  const l = document.createElement('canvas'); l.width = W; l.height = H; const lc = l.getContext('2d'); lc.imageSmoothingQuality = 'high'; lc.drawImage(n, 0, 0, W, H);
  const g = c.getImageData(0, 0, W, H), d = g.data, b = lc.getImageData(0, 0, W, H).data, t = (a, i) => a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.max(0, Math.min(1, (.8 - t(d, i) / Math.max(30, t(b, i))) / .22)); d[i] = 17; d[i + 1] = 24; d[i + 2] = 39; d[i + 3] = a * 255;
    if (a > .5) { const x = i / 4 % W, y = i / 4 / W | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 - x0 < 20 || y1 - y0 < 5) throw new Error('Tandatangan tidak dapat dikesan. Guna gambar yang jelas di atas kertas putih.');
  c.putImageData(g, 0, 0);
  const h = document.createElement('canvas'); h.width = x1 - x0 + 13; h.height = y1 - y0 + 13; h.getContext('2d').drawImage(k, 6 - x0, 6 - y0);
  return { blob: await new Promise(r => h.toBlob(r, 'image/png')), imej: h };
}
export async function muatNaik(laluan, blob) {
  const { error } = await sb.storage.from('opr').upload(laluan, blob, { contentType: blob.type });
  if (error) throw new Error('Gambar gagal dimuat naik: ' + error.message);
  return laluan;
}
const cache = new Map();
export function imejStorage(laluan) { // null jika tiada atau gagal
  if (!laluan) return Promise.resolve(null);
  if (!cache.has(laluan)) cache.set(laluan, (async () => {
    const { data, error } = await sb.storage.from('opr').download(laluan);
    if (error) { cache.delete(laluan); return null; }
    return imejDari(URL.createObjectURL(data)).catch(() => null);
  })());
  return cache.get(laluan);
}
export const imejLogo = url => url ? imejDari(url).catch(() => null) : Promise.resolve(null);
