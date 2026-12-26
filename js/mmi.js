// MMI — rekod guru masuk kelas dengan QR/NFC. Padanan jadual, masa dan semakan kawasan dibuat oleh pelayan (RPC mmi_*).
import { sb, sesi, logMasuk, ini, esc } from './db.js?v=10';
import { pasangNavBawah, imbasQR, daftarQR, kodMMI } from './navbawah.js?v=2';
import { iso, hujungMinggu } from './takwim.js?v=2';
const $ = id => document.getElementById(id), HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const minit = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), fT = t => `${+t.slice(0, 2)}.${t.slice(3, 5)}`, fD = d => d.split('-').reverse().join('.');
const tambahHari = (t, n) => { const d = new Date(t + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); }, hariDari = t => new Date(t + 'T00:00').getDay();
const pendek = n => n.replace(/\s+(bin|binti|bt|bte|anak|ak|a\/l|a\/p)\s+.*$/i, '');
const masaRekod = r => new Date(r.masa).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' });
const CARA = { qr: 'QR', nfc: 'NFC', lewat: 'isi lewat' }, KEADAAN = { cuti: 'Tidak hadir', program: 'Program', lepas: 'Dilepaskan' };
const gpsTeks = r => r.gps === 'dalam' ? 'dalam kawasan sekolah' : r.gps === 'luar' ? `luar kawasan sekolah (kira-kira ${r.jarak >= 1000 ? (r.jarak / 1000).toFixed(1) + ' km' : r.jarak + ' m'})` : r.gps === 'tiada' ? 'lokasi tidak disahkan' : '';
let tMesej; const mesej = t => { const m = $('mesej'); m.textContent = t; m.classList.add('on'); clearTimeout(tMesej); tMesej = setTimeout(() => m.classList.remove('on'), 4200); };
const ambil = async q => { const { data, error } = await q; if (error) throw error; return data; };

const s = await sesi().catch(e => { console.error(e); return null; });
if (!s) { $('memuat').innerHTML = '<p class="kosong">Membuka log masuk Google…</p>'; logMasuk(); throw 0; }
if (!s.sekolah) { $('memuat').innerHTML = '<p class="kosong">Akaun anda belum didaftarkan ke mana-mana sekolah.</p>'; throw 0; }
const sid = s.sekolah.id, admin = s.peranan === 'admin';
$('user').style.display = 'flex';
pasangNavBawah({ aktif: 'mmi', keluar: async () => { await sb.auth.signOut(); location.href = 'index.html'; } });
const av = $('avatarKecil'); av.textContent = ini(s.nama);
if (s.gambar) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => { av.textContent = ''; av.appendChild(i); }; i.src = s.gambar; }

// kod daripada pautan QR/NFC: simpan, kemudian buang daripada alamat supaya muat semula tidak mengimbas lagi
const P = new URLSearchParams(location.search), KOD0 = P.get('k'), CARA0 = P.get('n') ? 'nfc' : 'qr';
if (location.search) history.replaceState(null, '', location.pathname);

let H = null;
const adaRekod = (rek, b) => rek.find(r => r.status !== 'luar' && r.guru_id === b.guru_id && r.kelas === b.kelas && (!r.tarikh || !b.tarikh || r.tarikh === b.tarikh) && r.mula < b.tamat && (r.tamat || '24') > b.mula);

// ---------- hari ini ----------
async function muatHari() {
  H = await ambil(sb.rpc('mmi_hari_ini', { p_sekolah: sid }));
  const kini = H.kini.slice(11), t = H.kini.slice(0, 10), guna = new Set();
  $('tarikhHari').textContent = `${HARI[hariDari(t)]}, ${fD(t)}`;
  const kosong = !H.guru_id ? 'Akaun anda belum dipautkan dengan nama dalam senarai guru. Hubungi admin sekolah.' : H.hari == null ? 'Hari ini bukan hari persekolahan.' : 'Tiada kelas dalam jadual anda hari ini.';
  $('senaraiHari').innerHTML = H.blok.map(b => {
    const r = adaRekod(H.rekod, b), mula = b.mula <= kini, tamat = b.tamat <= kini; if (r) guna.add(r.id);
    const nota = [b.jenis === 'ganti' ? `Teach-in${b.asal ? ' untuk ' + pendek(b.asal) : ''}` : b.asal ? `Diambil alih daripada ${pendek(b.asal)}` : '', r ? `${r.cara === 'lewat' ? 'Diisi lewat' : 'Diimbas dengan ' + CARA[r.cara]} pada ${masaRekod(r)}` + (r.lokasi && r.lokasi !== r.kelas ? ` di ${r.lokasi}` : '') : '', r ? gpsTeks(r) : ''].filter(Boolean).join(' · ');
    const kanan = r ? `<span class="mm-cip ${r.cara === 'lewat' ? 'lewat' : 'ya'}">${r.cara === 'lewat' ? 'Isi lewat' : '✓ Direkod'}</span>` : b.keadaan !== 'mengajar' ? `<span class="mm-cip">${KEADAAN[b.keadaan]}</span>`
      : mula ? `<button type="button" class="tp-btn kecil" data-lewat="${esc(b.mula)}" data-kelas="${esc(b.kelas)}">Isi lewat</button>` : '<span class="mm-cip">Belum bermula</span>';
    return `<div class="mm-baris${mula && !tamat ? ' kini' : ''}"><div class="jam">${fT(b.mula)}<small>hingga ${fT(b.tamat)}</small></div><div class="apa"><b>${esc(b.kelas)} · ${esc(b.subjek)}</b>${nota ? `<small>${esc(nota)}</small>` : ''}</div>${kanan}</div>`;
  }).join('') || `<p class="kosong">${kosong}</p>`;
  const lain = H.rekod.filter(r => !guna.has(r.id)); $('kadLain').hidden = !lain.length;
  $('senaraiLain').innerHTML = lain.map(r => `<div class="mm-baris"><div class="jam">${fT(r.mula)}</div><div class="apa"><b>${esc(r.lokasi || r.kelas)}</b><small>${esc([r.catatan || r.subjek, gpsTeks(r)].filter(Boolean).join(' · '))}</small></div><span class="mm-cip ${r.status === 'luar' ? 'luar' : 'ya'}">${r.status === 'luar' ? 'Luar jadual' : '✓ Direkod'}</span></div>`).join('');
}
$('senaraiHari').addEventListener('click', async e => {
  const b = e.target.closest('[data-lewat]'); if (!b) return;
  if (!confirm(`Isi lewat untuk ${b.dataset.kelas}, ${fT(b.dataset.lewat)}?\n\nRekod ini ditanda sebagai isi lewat, bukan diimbas di kelas.`)) return;
  b.disabled = true;
  try { await ambil(sb.rpc('mmi_lewat', { p_sekolah: sid, p_mula: b.dataset.lewat, p_kelas: b.dataset.kelas })); mesej('Rekod lewat disimpan.'); await muatHari(); }
  catch (x) { b.disabled = false; mesej('Gagal disimpan: ' + x.message); }
});

// ---------- imbasan ----------
const papar = (jenis, html) => { const h = $('hasil'); h.hidden = false; h.className = 'tp-kad tak-cetak ' + jenis; h.innerHTML = html; h.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
const lokasi = () => new Promise(r => { if (!navigator.geolocation) return r({}); navigator.geolocation.getCurrentPosition(p => r({ p_lat: p.coords.latitude, p_lng: p.coords.longitude, p_tepat: p.coords.accuracy }), () => r({}), { enableHighAccuracy: true, timeout: 10000, maximumAge: 20000 }); });
let sedang = false;
async function rekod(kod, cara, catatan, lok) {
  if (sedang) return; sedang = true; tab('hari');
  try {
    papar('', `<h2>Merekod…</h2>${H.gps && !lok ? '<p>Menyemak lokasi. Benarkan lokasi jika telefon meminta.</p>' : ''}`);
    lok ??= H.gps ? await lokasi() : {};
    const j = await ambil(sb.rpc('mmi_imbas', { p_kod: kod, p_cara: cara, ...lok, ...(catatan ? { p_catatan: catatan } : {}) })), r = j.rekod;
    if (r) {
      const luar = r.status === 'luar', g = gpsTeks(r);
      papar(r.gps === 'luar' || r.gps === 'tiada' ? 'amaran' : 'ya', `<h2>✓ ${j.hasil === 'sudah' ? 'Sudah direkod' : 'Direkod'}</h2><p class="besar">${esc(luar ? r.lokasi : [r.kelas, r.subjek].filter(Boolean).join(' · ') || r.lokasi)}</p>
        <p>${luar ? 'Luar jadual' : `${fT(r.mula)} hingga ${fT(r.tamat)}`}${r.status === 'ganti' ? ' · teach-in' : ''} · pada ${masaRekod(r)}${r.lokasi && r.kelas && r.lokasi !== r.kelas ? ' · di ' + esc(r.lokasi) : ''}</p>${g ? `<p>${esc(g[0].toUpperCase() + g.slice(1))}.</p>` : ''}`);
      navigator.vibrate?.([60, 40, 60]); await muatHari();
    } else if (j.hasil === 'luar') {
      const n = j.sekarang.map(x => `${esc(pendek(x.guru))} (${esc(x.subjek)})`).join(' dan ');
      papar('amaran', `<h2>${esc(j.lokasi)} tiada dalam jadual anda sekarang</h2><p>${n ? `Mengikut jadual, kelas ini sekarang dengan ${n}. ` : ''}Jika anda memang bertugas di sini, tulis sebabnya.</p>
        <label class="sb-med">Catatan<textarea id="catatan" maxlength="200" placeholder="cth. Kelas tambahan"></textarea></label><div class="sb-alat"><button type="button" class="tp-btn isi" id="rekodLuar">Rekod luar jadual</button><button type="button" class="tp-btn" id="batalLuar">Batal</button></div>`);
      $('batalLuar').onclick = () => { $('hasil').hidden = true; };
      $('rekodLuar').onclick = () => { const c = $('catatan').value.trim(); if (c.length < 3) { mesej('Tulis catatan dahulu.'); return $('catatan').focus(); } rekod(kod, cara, c, lok); };
    } else papar('ralat', j.hasil === 'bukan_guru' ? '<h2>Belum dapat direkod</h2><p>Akaun anda belum dipautkan dengan nama dalam senarai guru. Hubungi admin sekolah.</p>'
      : '<h2>Kod tidak dikenali</h2><p>Kod ini bukan kod MMI sekolah anda, atau sudah ditukar. Cuba kod QR lain di kelas itu atau maklumkan admin.</p>');
  } catch (e) {
    console.error(e);
    papar('ralat', '<h2>Belum direkod</h2><p>Sambungan terputus atau pelayan tidak menjawab. Semak internet, kemudian cuba lagi.</p><div><button type="button" class="tp-btn isi" id="cubaLagi">Cuba lagi</button></div>');
    $('cubaLagi').onclick = () => rekod(kod, cara, catatan, lok);
  } finally { sedang = false; }
}
const dariImbas = teks => { const k = kodMMI(teks); if (!k) return false; rekod(k, 'qr'); return true; };
daftarQR(dariImbas);
$('btnImbas').addEventListener('click', async () => { const t = await imbasQR({ tajuk: 'Imbas QR kelas' }); if (t && !dariImbas(t)) papar('ralat', '<h2>Kod tidak dikenali</h2><p>Kod QR ini bukan kod kelas atau bilik MMI.</p>'); });

// ---------- laporan ----------
const mulaMinggu = hujungMinggu(s.sekolah.kumpulan).includes(0) ? 1 : 0, isnin = t => tambahHari(t, -((hariDari(t) - mulaMinggu + 7) % 7));
let M = null, paparan = 'guru', pilihan = {}, NAMA = {}, nMuat = 0;
async function muatMinggu() {
  const n = ++nMuat, a = isnin($('minggu').value || H.kini.slice(0, 10)); $('isiLaporan').innerHTML = '<p class="kosong">Memuatkan…</p>';
  try { const m = await ambil(sb.rpc('mmi_minggu', { p_sekolah: sid, p_mula: a })); if (n !== nMuat) return; M = m; M.mula = a; lukisLaporan(); }
  catch (e) { if (n === nMuat) $('isiLaporan').innerHTML = `<p class="kosong">Laporan tidak dapat dimuatkan: ${esc(e.message)}</p>`; }
}
const sudahMula = b => b.tarikh + 'T' + b.mula <= M.kini;
function status(b) { const r = adaRekod(M.rekod, b); return r ? [r.cara === 'lewat' ? 'k-lewat' : 'k-ya', r] : b.keadaan !== 'mengajar' ? ['k-lain'] : sudahMula(b) ? ['k-tidak'] : ['k-belum']; }
function grid(blok, mod) {
  const lo = Math.floor(Math.min(...M.blok.map(b => minit(b.mula))) / 30) * 30, hi = Math.ceil(Math.max(...M.blok.map(b => minit(b.tamat))) / 30) * 30, x = m => ((m - lo) / (hi - lo) * 100).toFixed(3);
  if (!M.blok.length) return '<p class="kosong">Tiada persekolahan pada minggu ini.</p>';
  let jam = ''; for (let m = lo; m < hi; m += 30) jam += `<span class="jam" style="left:${x(m)}%">${Math.floor(m / 60)}.${String(m % 60).padStart(2, '0')}</span>`;
  return `<div class="mm-grid"><div class="mm-dalam"><div class="mm-hari kepala"><b></b><div class="mm-trek">${jam}</div></div>` + M.hari.map(h => {
    const d = hariDari(h.tarikh), A = blok.filter(b => b.tarikh === h.tarikh); if (h.ikut == null && [0, 6, 5].includes(d) && hujungMinggu(s.sekolah.kumpulan).includes(d) || (h.ikut != null && !A.length && hujungMinggu(s.sekolah.kumpulan).includes(d))) return '';
    const lorong = []; // kelas dua guru: satu lorong setiap guru
    const isi = A.map(b => {
      let l = lorong.findIndex(t => t <= b.mula); if (l < 0) l = lorong.length; lorong[l] = b.tamat; const [k, r] = status(b);
      const siapa = mod === 'kelas' ? pendek(NAMA[b.guru_id] || '') : b.kelas, tanda = r ? (r.cara === 'lewat' ? 'Lewat:' : '✓') : k === 'k-tidak' ? '✕' : k === 'k-lain' ? KEADAAN[b.keadaan] + ':' : '';
      const tip = [`${fT(b.mula)}–${fT(b.tamat)} ${b.subjek} ${mod === 'kelas' ? NAMA[b.guru_id] || '' : b.kelas}`, b.jenis === 'ganti' ? `Teach-in${b.asal ? ' untuk ' + b.asal : ''}` : '', r ? `${CARA[r.cara]} ${masaRekod(r)}` : '', r?.lokasi && r.lokasi !== b.kelas ? r.lokasi : '', r ? gpsTeks(r) : ''].filter(Boolean).join('\n');
      return `<div class="mm-blok ${k}" title="${esc(tip)}" style="left:${x(minit(b.mula))}%;width:${((minit(b.tamat) - minit(b.mula)) / (hi - lo) * 100).toFixed(3)}%;top:${l * 54 + 3}px"><b>${esc(b.subjek)}${b.jenis === 'ganti' ? ' (TI)' : ''}</b><span>${tanda ? tanda + ' ' : ''}${esc(siapa)}</span>${r?.gps === 'luar' ? '<span>luar kawasan</span>' : r?.lokasi && r.lokasi !== b.kelas ? `<span>${esc(r.lokasi)}</span>` : ''}</div>`;
    }).join('');
    return `<div class="mm-hari"><b>${HARI[d]}<small>${fD(h.tarikh).slice(0, 5)}</small></b><div class="mm-trek" style="--l:${Math.max(1, lorong.length)}">${isi || `<span class="cuti">${h.ikut == null ? 'Cuti' : 'Tiada kelas'}</span>`}</div></div>`;
  }).join('') + '</div></div>';
}
const tajukMinggu = () => `Minggu ${fD(M.mula)} hingga ${fD(tambahHari(M.mula, 6))}`;
// kelas guru yang tidak hadir tidak dipaparkan jika sudah ada penggantinya
const blokKelas = k => { const a = M.blok.filter(b => b.kelas === k); return a.filter(b => !(['cuti', 'lepas'].includes(b.keadaan) && !adaRekod(M.rekod, b) && a.some(g => g.jenis === 'ganti' && g.tarikh === b.tarikh && g.mula < b.tamat && g.tamat > b.mula))); };
const lembarKelas = k => `<div class="mm-lembar"><h3>Kelas ${esc(k)}<small>MMI · ${esc(s.sekolah.nama)} · ${tajukMinggu()}</small></h3>${grid(blokKelas(k), 'kelas')}</div>`;
function kira(id) {
  const o = { jumlah: 0, lalu: 0, rekod: 0, lewat: 0, luar: 0, jauh: 0 };
  for (const b of M.blok) { if (b.guru_id !== id) continue; const [k] = status(b); if (k === 'k-lain') continue; const m = (minit(b.tamat) - minit(b.mula)) / 30; o.jumlah += m; if (k !== 'k-belum') o.lalu += m; if (k === 'k-ya') o.rekod += m; if (k === 'k-lewat') o.lewat += m; }
  for (const r of M.rekod) if (r.guru_id === id) { if (r.status === 'luar') o.luar++; if (r.gps === 'luar' || r.gps === 'tiada') o.jauh++; }
  o.tidak = o.lalu - o.rekod - o.lewat; o.pct = o.lalu ? (o.rekod + o.lewat) / o.lalu * 100 : null; return o;
}
const ang = n => +n.toFixed(1), pc = p => p == null ? '–' : Math.round(p) + '%';
function lembarGuru(id) {
  const o = kira(id), rek = M.rekod.filter(r => r.guru_id === id && (r.status === 'luar' || admin));
  return `<div class="mm-lembar"><h3>${esc(NAMA[id] || '')}<small>MMI · ${esc(s.sekolah.nama)} · ${tajukMinggu()}</small></h3>
    <div class="sb-angka"><div><b>${pc(o.pct)}</b><span>direkod daripada masa yang sudah bermula</span></div><div><b>${ang(o.rekod)}</b><span>masa diimbas</span></div><div><b>${ang(o.lewat)}</b><span>masa diisi lewat</span></div><div><b>${ang(o.tidak)}</b><span>masa tidak direkod</span></div></div><div style="height:14px"></div>${grid(M.blok.filter(b => b.guru_id === id), 'guru')}
    ${rek.length ? `<details class="lipat tak-cetak" style="margin-top:16px"><summary>${admin ? 'Semua rekod minggu ini' : 'Rekod luar jadual'} <span class="sb-bil">${rek.length}</span></summary><div class="mm-senarai">${rek.map(r => `<div class="mm-baris"><div class="jam">${fD(r.tarikh).slice(0, 5)}<small>${fT(r.mula)}</small></div><div class="apa"><b>${esc([r.kelas || r.lokasi, r.subjek].filter(Boolean).join(' · '))}</b><small>${esc([r.status === 'luar' ? 'Luar jadual' : '', `${CARA[r.cara]} ${masaRekod(r)}`, r.catatan, gpsTeks(r)].filter(Boolean).join(' · '))}</small></div>${admin ? `<button type="button" class="tp-btn kecil bahaya" data-padam="${r.id}">Padam</button>` : '<span></span>'}</div>`).join('')}</div></details>` : ''}</div>`;
}
const guruAda = () => [...new Set(M.blok.map(b => b.guru_id))].sort((a, b) => (NAMA[a] || '').localeCompare(NAMA[b] || ''));
function lembarRumusan() {
  const G = guruAda(); if (!G.length) return '<p class="kosong">Tiada persekolahan pada minggu ini.</p>';
  return `<div class="mm-lembar"><h3>Rumusan MMI semua guru<small>${esc(s.sekolah.nama)} · ${tajukMinggu()} · 1 masa = 30 minit</small></h3><div class="rl-w"><table class="mm-rumus"><thead><tr><th>Guru</th><th>Masa seminggu</th><th>Diimbas</th><th>Isi lewat</th><th>Tidak direkod</th><th>Peratus direkod</th><th>Luar jadual</th><th>Lokasi tidak sah</th></tr></thead><tbody>${G.map(id => { const o = kira(id); return `<tr><td><button type="button" data-guru="${id}">${esc(NAMA[id] || '')}</button></td><td>${ang(o.jumlah)}</td><td>${ang(o.rekod)}</td><td>${ang(o.lewat)}</td><td>${ang(o.tidak)}</td><td class="${o.pct != null && o.pct < 80 ? 'rendah' : ''}">${pc(o.pct)}</td><td>${o.luar}</td><td>${o.jauh}</td></tr>`; }).join('')}</tbody></table></div></div>`;
}
function lukisLaporan() {
  $('minggu').value ||= M.mula; const kelas = [...new Set(M.blok.map(b => b.kelas))].sort((a, b) => a.localeCompare(b, 'ms', { numeric: true }));
  $('paparan').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.p === paparan));
  $('pilihW').hidden = paparan === 'rumusan' || !H.pantau; $('btnCetakSemua').hidden = paparan !== 'kelas'; $('pilihLabel').textContent = paparan === 'kelas' ? 'Kelas' : 'Guru';
  const senarai = paparan === 'kelas' ? kelas.map(k => [k, k]) : guruAda().map(g => [g, NAMA[g] || '']); let v = pilihan[paparan]; if (!senarai.some(x => x[0] === v)) v = paparan === 'guru' && senarai.some(x => x[0] === H.guru_id) ? H.guru_id : senarai[0]?.[0];
  $('pilih').innerHTML = senarai.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('');
  $('isiLaporan').innerHTML = paparan === 'rumusan' ? lembarRumusan() : !v ? '<p class="kosong">Tiada kelas pada minggu ini.</p>' : paparan === 'kelas' ? lembarKelas(v) : lembarGuru(v);
}
$('paparan').addEventListener('click', e => { const p = e.target.dataset.p; if (p) { paparan = p; lukisLaporan(); } });
$('pilih').addEventListener('change', e => { pilihan[paparan] = e.target.value; lukisLaporan(); });
$('minggu').addEventListener('change', muatMinggu);
for (const [id, n] of [['mgSebelum', -7], ['mgSelepas', 7]]) $(id).addEventListener('click', () => { $('minggu').value = tambahHari($('minggu').value || M.mula, n); muatMinggu(); });
$('isiLaporan').addEventListener('click', async e => {
  const g = e.target.dataset.guru, p = e.target.dataset.padam;
  if (g) { paparan = 'guru'; pilihan.guru = g; lukisLaporan(); }
  if (p && confirm('Padam rekod ini? Rekod yang dipadam tidak boleh dikembalikan.')) { try { await ambil(sb.from('mmi_rekod').delete().eq('id', p)); mesej('Rekod dipadam.'); await Promise.all([muatMinggu(), muatHari()]); } catch (x) { mesej('Gagal dipadam: ' + x.message); } }
});
function cetak(arah) { const g = document.createElement('style'); g.textContent = `@page { size: A4 ${arah}; margin: 10mm; }`; document.head.appendChild(g); window.addEventListener('afterprint', () => g.remove(), { once: true }); window.print(); }
$('btnCetak').addEventListener('click', () => cetak(paparan === 'rumusan' ? 'portrait' : 'landscape'));
$('btnCetakSemua').addEventListener('click', () => { const v = $('isiLaporan').innerHTML; $('isiLaporan').innerHTML = [...$('pilih').options].map(o => lembarKelas(o.value)).join(''); window.addEventListener('afterprint', () => { $('isiLaporan').innerHTML = v; }, { once: true }); cetak('landscape'); });

// ---------- QR & NFC (admin) ----------
let LOK = [], qrcode = null;
const pautan = (l, nfc) => `${location.origin}/mmi.html?k=${l.kod}${nfc ? '&n=1' : ''}`;
const qr = l => { const q = qrcode(0, 'M'); q.addData(pautan(l)); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); };
async function muatKod() {
  try {
    qrcode ??= (await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm')).default;
    await ambil(sb.rpc('mmi_sedia_kod', { p_sekolah: sid }));
    const [l, k, b] = await Promise.all([ambil(sb.from('mmi_lokasi').select('*').eq('sekolah_id', sid)), ambil(sb.from('kelas').select('id, nama').eq('sekolah_id', sid)), ambil(sb.from('bilik').select('id, nama').eq('sekolah_id', sid))]);
    const nm = Object.fromEntries([...k, ...b].map(x => [x.id, x.nama]));
    LOK = l.map(x => ({ ...x, jenis: x.kelas_id ? 'kelas' : 'lokasi', papar: x.nama || nm[x.kelas_id || x.bilik_id] || '' })).sort((a, b) => a.jenis.localeCompare(b.jenis) || a.papar.localeCompare(b.papar, 'ms', { numeric: true })); lukisKod();
  } catch (e) { console.error(e); $('senaraiKod').innerHTML = `<p class="kosong">Kod tidak dapat dimuatkan: ${esc(e.message)}</p>`; }
}
const tapisKod = () => LOK.filter(l => !$('kodTapis').value || l.jenis === $('kodTapis').value);
const bolehNFC = 'NDEFReader' in window;
function lukisKod() {
  $('senaraiKod').innerHTML = tapisKod().map(l => `<article data-id="${l.id}">${qr(l)}<div><b>${esc(l.papar)}</b><div class="sb-alat">${bolehNFC ? '<button type="button" class="tp-btn kecil isi" data-a="tulis">Tulis NFC</button>' : ''}<button type="button" class="tp-btn kecil" data-a="salin">Salin pautan NFC</button><button type="button" class="tp-btn kecil" data-a="cetak">Cetak</button><button type="button" class="tp-btn kecil" data-a="tukar">Tukar kod</button>${l.nama ? '<button type="button" class="tp-btn kecil bahaya" data-a="buang">Buang</button>' : ''}</div></div></article>`).join('');
}
function cetakKod(senarai) {
  const tag = $('kodRuang').checked, k = l => `<div class="mm-kadqr${tag ? ' ada-tag' : ''}"><small>${esc(s.sekolah.nama)} · MMI</small><strong>${esc(l.papar)}</strong>${qr(l)}${tag ? '<div class="tag">Tag NFC</div>' : ''}<p>Imbas sebaik masuk ${l.jenis === 'kelas' ? 'kelas' : 'ke sini'}${tag ? ',<br>atau sentuhkan telefon pada tag NFC' : ''}.</p></div>`;
  let h = ''; for (let i = 0; i < senarai.length; i += 4) h += `<div class="mm-muka">${senarai.slice(i, i + 4).map(k).join('')}</div>`;
  $('cetakKod').innerHTML = h; cetak('portrait');
}
let henti = null;
async function tulisNFC(l) {
  henti?.abort(); henti = new AbortController(); const g = henti, kunci = $('kodKunci').checked;
  if (kunci && !confirm(`Tag ${l.papar} akan dikunci selama-lamanya selepas ditulis. Teruskan?`)) return;
  papar('amaran', `<h2>Dekatkan tag NFC</h2><p>Sentuhkan tag untuk <b>${esc(l.papar)}</b> pada belakang telefon.</p><div><button type="button" class="tp-btn" id="batalNFC">Batal</button></div>`); $('batalNFC').onclick = () => { g.abort(); $('hasil').hidden = true; };
  try {
    const n = new NDEFReader(); await n.write({ records: [{ recordType: 'url', data: pautan(l, true) }] }, { signal: g.signal, overwrite: true });
    let nota = 'Uji dengan menyentuhkan telefon guru pada tag ini.'; if (kunci) try { await n.makeReadOnly({ signal: g.signal }); nota = 'Tag sudah dikunci.'; } catch { nota = 'Tag sudah ditulis tetapi belum dikunci. Telefon ini tidak dapat menguncinya.'; }
    papar('ya', `<h2>✓ Tag ${esc(l.papar)} siap</h2><p>${nota}</p>`); navigator.vibrate?.(80);
  } catch (e) { if (e.name !== 'AbortError') papar('ralat', `<h2>Tag tidak dapat ditulis</h2><p>${e.name === 'NotAllowedError' ? 'Benarkan NFC untuk laman ini dalam Chrome.' : e.name === 'NotReadableError' || e.name === 'NotSupportedError' ? 'Hidupkan NFC dalam tetapan telefon, kemudian cuba lagi.' : 'Dekatkan tag lebih lama, atau cuba tag lain. Tag yang sudah dikunci tidak boleh ditulis.'}</p>`); }
}
$('senaraiKod').addEventListener('click', async e => {
  const a = e.target.dataset.a, l = LOK.find(x => x.id === e.target.closest('article')?.dataset.id); if (!a || !l) return;
  if (a === 'tulis') return tulisNFC(l);
  if (a === 'cetak') return cetakKod([l]);
  if (a === 'salin') return navigator.clipboard.writeText(pautan(l, true)).then(() => mesej(`Pautan NFC ${l.papar} disalin.`), () => prompt('Salin pautan ini:', pautan(l, true)));
  if (!confirm(a === 'buang' ? `Buang lokasi ${l.papar}? QR dan tag di situ tidak akan berfungsi lagi. Rekod lama kekal.` : `Tukar kod ${l.papar}? QR baharu yang dicetak dan tag NFC sedia ada di situ tidak akan berfungsi lagi.`)) return;
  try { await ambil(sb.from('mmi_lokasi').delete().eq('id', l.id)); if (a === 'tukar' && l.nama) await ambil(sb.from('mmi_lokasi').insert({ sekolah_id: sid, nama: l.nama })); await muatKod(); mesej(a === 'buang' ? 'Lokasi dibuang.' : `Kod ${l.papar} ditukar. Cetak QR baharu.`); } catch (x) { mesej('Gagal: ' + x.message); }
});
$('kodTapis').addEventListener('change', lukisKod); $('kodCetak').addEventListener('click', () => cetakKod(tapisKod()));
$('lokTambah').addEventListener('click', async () => { const n = $('lokNama').value.trim(); if (!n) return $('lokNama').focus(); if (LOK.some(l => l.papar.toLowerCase() === n.toLowerCase())) return mesej('Lokasi itu sudah ada.'); try { await ambil(sb.from('mmi_lokasi').insert({ sekolah_id: sid, nama: n })); $('lokNama').value = ''; await muatKod(); mesej(`${n} ditambah.`); } catch (x) { mesej('Gagal ditambah: ' + x.message); } });
$('nfcTiada').hidden = bolehNFC; $('kunciW').hidden = !bolehNFC;

// ---------- tetapan (admin) ----------
async function muatTetapan() {
  const [t, p, g] = await Promise.all([ambil(sb.from('mmi_tetapan').select('*').eq('sekolah_id', sid).maybeSingle()), ambil(sb.from('mmi_pemantau').select('guru_id').eq('sekolah_id', sid)), ambil(sb.from('guru').select('id, nama, peranan').eq('sekolah_id', sid).order('nama'))]);
  $('gps').checked = !!t?.gps; $('lat').value = t?.lat ?? ''; $('lng').value = t?.lng ?? ''; $('jejari').value = t?.jejari ?? 150; $('awal').value = t?.awal ?? 15; $('qrLama').checked = t?.qr_lama ?? true;
  const P = new Set(p.map(x => x.guru_id)); $('namaPantau').innerHTML = g.filter(x => x.peranan !== 'admin').map(x => `<label><input type="checkbox" value="${x.id}"${P.has(x.id) ? ' checked' : ''}>${esc(x.nama)}</label>`).join('');
}
$('lokasiSaya').addEventListener('click', async () => { $('lokasiNota').textContent = 'Membaca lokasi…'; const l = await lokasi(); if (l.p_lat == null) return $('lokasiNota').textContent = 'Lokasi tidak dapat dibaca. Benarkan lokasi untuk laman ini, kemudian cuba lagi.'; $('lat').value = l.p_lat.toFixed(6); $('lng').value = l.p_lng.toFixed(6); $('gps').checked = true; $('lokasiNota').textContent = `Lokasi dibaca dengan ketepatan kira-kira ${Math.round(l.p_tepat)} meter.${l.p_tepat > 50 ? ' Cuba di tempat terbuka supaya lebih tepat.' : ''} Tekan Simpan tetapan.`; });
$('simpanTetapan').addEventListener('click', async () => {
  const no = id => { const v = $(id).value.trim().replace(',', '.'); return v === '' || !isFinite(v) ? null : +v; }, t = { sekolah_id: sid, gps: $('gps').checked, lat: no('lat'), lng: no('lng'), jejari: no('jejari') ?? 150, awal: no('awal') ?? 15, qr_lama: $('qrLama').checked, updated_at: new Date().toISOString() };
  if (t.gps && (t.lat == null || t.lng == null)) return mesej('Tetapkan lokasi sekolah dahulu.');
  if (Math.abs(t.lat) > 90 || Math.abs(t.lng) > 180 || t.jejari < 30 || t.jejari > 2000 || t.awal < 0 || t.awal > 60) return mesej('Semak semula nombor. Jejari 30 hingga 2000 meter, imbas awal 0 hingga 60 minit.');
  try { await ambil(sb.from('mmi_tetapan').upsert(t)); mesej('Tetapan disimpan.'); await muatHari(); } catch (x) { mesej('Gagal disimpan: ' + x.message); }
});
$('namaPantau').addEventListener('change', async e => { const c = e.target; c.disabled = true; try { await ambil(c.checked ? sb.from('mmi_pemantau').insert({ sekolah_id: sid, guru_id: c.value }) : sb.from('mmi_pemantau').delete().eq('sekolah_id', sid).eq('guru_id', c.value)); mesej('Senarai dikemas kini.'); } catch (x) { c.checked = !c.checked; mesej('Gagal: ' + x.message); } c.disabled = false; });

// ---------- tab ----------
const TAB = ['hari', 'laporan', 'kod', 'tetapan', 'panduan'];
function tab(t) {
  TAB.forEach(x => { $(x).hidden = x !== t; }); document.querySelectorAll('[data-tab]').forEach(b => b.setAttribute('aria-selected', b.dataset.tab === t));
  if (t !== 'hari') $('hasil').hidden = true;
  if (t === 'laporan') muatMinggu(); if (t === 'kod' && !LOK.length) muatKod(); if (t === 'tetapan') muatTetapan().catch(e => mesej('Tetapan gagal dimuatkan: ' + e.message));
}
document.querySelector('.tp-nav').addEventListener('click', e => { const t = e.target.dataset.tab; if (t) tab(t); });

try {
  await muatHari(); NAMA = Object.fromEntries((await ambil(sb.from('guru').select('id, nama').eq('sekolah_id', sid))).map(g => [g.id, g.nama]));
} catch (e) { console.error(e); $('memuat').innerHTML = '<p class="kosong">Data tidak dapat dimuatkan. Semak internet, kemudian muat semula halaman ini.</p>'; throw e; }
$('memuat').hidden = true; if (H.pantau) { $('paparan').hidden = false; paparan = 'kelas'; }
document.querySelectorAll('[data-tab=kod], [data-tab=tetapan]').forEach(b => { b.hidden = !admin; });
tab('hari'); if (KOD0) rekod(KOD0, CARA0);
document.addEventListener('visibilitychange', () => { if (!document.hidden && !sedang) muatHari().catch(() => {}); });
