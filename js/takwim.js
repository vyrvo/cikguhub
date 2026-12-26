// Takwim sekolah: jenis, tarikh dan pengiraan minggu persekolahan.
export const JENIS = {
  penggal:        ['Penggal persekolahan', '#EDE9FE', '#5B21B6'],
  cuti_penggal:   ['Cuti penggal',         '#DCFCE7', '#166534'],
  cuti_umum:      ['Cuti umum',            '#FEE2E2', '#991B1B'],
  cuti_peristiwa: ['Cuti peristiwa',       '#FFEDD5', '#9A3412'],
  peperiksaan:    ['Peperiksaan / ujian',  '#DBEAFE', '#1E40AF'],
  acara:          ['Acara sekolah',        '#FEF9C3', '#854D0E']
};

const pad = n => String(n).padStart(2, '0');
export const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const jadiTarikh = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };

// "15/1/2027", "15.01.2027", "15-1-2027" atau "2027-01-15" -> "2027-01-15"; selain itu null
export function tarikh(s) {
  s = String(s ?? '').trim();
  let y, m, d, r;
  if ((r = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, m, d] = r.map(Number);
  else if ((r = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/))) [, d, m, y] = r.map(Number);
  else return null;
  const t = new Date(y, m - 1, d);
  return t.getFullYear() === y && t.getMonth() === m - 1 && t.getDate() === d ? iso(t) : null;
}

export function tekaJenis(tajuk) {
  const t = tajuk.toLowerCase();
  if (/cuti\s*(akhir\s*)?(penggal|pertengahan|persekolahan|akhir tahun)/.test(t)) return 'cuti_penggal';
  if (/cuti\s*peristiwa/.test(t)) return 'cuti_peristiwa';
  if (/penggal|sesi persekolahan/.test(t)) return 'penggal';
  if (/cuti|hari raya|deepavali|krismas|gawai|tahun baru|cina|merdeka|malaysia|maulidur|awal muharram|wesak|pekerja|keputeraan|nuzul|israk|thaipusam|tyt|yang di-pertua/.test(t)) return 'cuti_umum';
  if (/peperiksaan|ujian|pentaksiran|\buasa\b|\bupkk\b|\bpbd\b|\bppt\b|\bpat\b|\bupsa\b/.test(t)) return 'peperiksaan';
  return 'acara';
}

// Satu baris satu entri: "Tajuk, mula[, tamat][, jenis]" (koma, tab atau ;). Pulang { sah, salah }.
export function huraiTakwim(teks) {
  const sah = [], salah = [];
  for (const baris of teks.split(/\r?\n/)) {
    const bah = baris.split(/[\t;,]/).map(x => x.trim()).filter(Boolean);
    if (!bah.length) continue;
    const tIdx = bah.findIndex(x => tarikh(x));
    if (tIdx < 1) { if (sah.length || salah.length || !/tajuk|perkara|tarikh/i.test(baris)) salah.push(baris.trim()); continue; }
    const tajuk = bah.slice(0, tIdx).join(', ');
    const mula = tarikh(bah[tIdx]);
    const tamat = tarikh(bah[tIdx + 1]) ?? mula;
    const lain = bah.slice(tarikh(bah[tIdx + 1]) ? tIdx + 2 : tIdx + 1).join(' ').toLowerCase().replace(/\s+/g, '_');
    if (tamat < mula) { salah.push(baris.trim()); continue; }
    sah.push({ tajuk, mula, tamat, jenis: JENIS[lain] ? lain : tekaJenis(tajuk) });
  }
  return { sah, salah };
}

export function bilHari(mula, tamat) {
  return Math.round((jadiTarikh(tamat) - jadiTarikh(mula)) / 864e5) + 1;
}

// Minggu persekolahan ke-N pada `hari`: kira minggu yang ada hari dalam penggal, dari penggal
// pertama tahun itu sehingga `hari`. null jika `hari` bukan dalam penggal.
// mulaMinggu: 1 = Isnin (Kumpulan B), 0 = Ahad (Kumpulan A: hujung minggu Jumaat–Sabtu).
export function mingguSekolah(entri, hari = iso(new Date()), mulaMinggu = 1) {
  const tahun = hari.slice(0, 4);
  const penggal = entri.filter(e => e.jenis === 'penggal' && (e.mula.startsWith(tahun) || e.tamat.startsWith(tahun)));
  const dalam = p => p.mula <= hari && hari <= p.tamat;
  const kini = penggal.find(dalam);
  if (!kini) return null;
  const isnin = s => { const d = jadiTarikh(s); d.setDate(d.getDate() - ((d.getDay() - mulaMinggu + 7) % 7)); return iso(d); };
  const minggu = new Set();
  for (const p of penggal) {
    const d = jadiTarikh(p.mula);
    for (const akhir = p.tamat < hari ? p.tamat : hari; iso(d) <= akhir; d.setDate(d.getDate() + 1)) minggu.add(isnin(iso(d)));
  }
  return { penggal: kini, minggu: minggu.size };
}

// Hari hujung minggu (getDay): Kumpulan A Jumaat & Sabtu, Kumpulan B Sabtu & Ahad
export const hujungMinggu = kumpulan => kumpulan === 'A' ? [5, 6] : [6, 0];

export const NEGERI = {
  A: ['Kedah', 'Kelantan', 'Terengganu'],
  B: ['Johor', 'Melaka', 'Negeri Sembilan', 'Pahang', 'Perak', 'Perlis', 'Pulau Pinang', 'Sabah', 'Sarawak', 'Selangor', 'WP Kuala Lumpur', 'WP Labuan', 'WP Putrajaya']
};

// ---------- hamparan takwim bentuk grid (lajur bulan: hari | nama hari | aktiviti) ----------
// aoa = sheet_to_json(ws, { header: 1, raw: true, defval: null }). Pulangkan baris "YYYY-MM-DD (Hari): aktiviti" atau [] jika bukan grid.
const BULAN_MS = ['JANUARI', 'FEBRUARI', 'MAC', 'APRIL', 'MEI', 'JUN', 'JULAI', 'OGOS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DISEMBER'];
const NAMA_HARI = /^\*?(AHA?D?|ISN(IN)?|SEL(ASA)?|RAB(U)?|KHA(MIS)?|JUM(AAT)?|SAB(TU)?|SUN|MON|TUE|WED|THU|FRI|SAT)\.?$/i;
export function ratakanGrid(aoa, tahunLalai) {
  const teks = v => v == null ? '' : String(v).replace(/\s+/g, ' ').trim();
  // cari baris tajuk dengan sekurang-kurangnya 3 nama bulan
  for (let r = 0; r < Math.min(aoa.length, 30); r++) {
    const kepala = [];
    (aoa[r] || []).forEach((v, c) => {
      const m = teks(v).toUpperCase().match(/^(JANUARI|FEBRUARI|MAC|APRIL|MEI|JUN|JULAI|OGOS|SEPTEMBER|OKTOBER|NOVEMBER|DISEMBER)\b(?:\s+(\d{4}))?/);
      if (m) kepala.push({ c, bulan: BULAN_MS.indexOf(m[1]), tahun: +m[2] || tahunLalai });
    });
    if (kepala.length < 3) continue;
    const lebarLalai = kepala.length > 1 ? kepala[1].c - kepala[0].c : 3;
    const out = [];
    kepala.forEach((k, i) => {
      const hujung = i + 1 < kepala.length ? kepala[i + 1].c : k.c + lebarLalai;
      const hariMaks = new Date(k.tahun, k.bulan + 1, 0).getDate();
      for (let rr = r + 1; rr < aoa.length; rr++) {
        const row = aoa[rr] || [];
        const n = Number(teks(row[k.c]));
        if (!Number.isInteger(n) || n < 1 || n > hariMaks) continue;
        let namaHari = '';
        const isi = [];
        for (let c = k.c + 1; c < hujung; c++) {
          const t = teks(row[c]); if (!t) continue;
          if (!namaHari && NAMA_HARI.test(t)) { namaHari = t.replace('*', ''); continue; }
          isi.push(t);
        }
        if (!isi.length) continue;
        const iso = `${k.tahun}-${String(k.bulan + 1).padStart(2, '0')}-${String(n).padStart(2, '0')}`;
        out.push(`${iso}${namaHari ? ` (${namaHari})` : ''}: ${isi.join(' | ')}`);
      }
    });
    return out;
  }
  return [];
}
