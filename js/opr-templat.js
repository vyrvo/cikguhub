// Jana OPR — penyusun templat (seret, ubah saiz) dan senarai unit. Admin sekolah sahaja.
import { sb, sesi, logMasuk, ini, esc } from './db.js?v=10';
import { pasangNavBawah } from './navbawah.js?v=2';
import { A4, FON, MEDAN, GAMBAR, UNIT_LALAI, PERMULAAN, CONTOH, lukis, kecilkan, kemasTtd, muatNaik, imejStorage, imejLogo, muatFon, warnaSebenar } from './opr.js?v=2';
const $ = id => document.getElementById(id), salin = o => JSON.parse(JSON.stringify(o));

const s = await sesi().catch(e => { console.error(e); return null; });
if (!s) { logMasuk(); throw 0; }
if (s.peranan !== 'admin') { $('senarai').innerHTML = '<p class="kosong">Halaman ini untuk admin sekolah sahaja.</p>'; $('baharu').hidden = $('tabUnit').hidden = $('tabPengesah').hidden = true; throw 0; }
const sid = s.sekolah.id;
$('user').style.display = 'flex'; $('avatarKecil').textContent = ini(s.nama); $('subTajuk').textContent = s.sekolah.nama; $('baharu').disabled = false;
pasangNavBawah({ aktif: 'opr', keluar: async () => { await sb.auth.signOut(); location.href = 'index.html'; } });
const beritahu = (t, ralat) => { const n = $('notis'); n.hidden = !t; n.textContent = t || ''; n.style.cssText = ralat ? 'background:#FEE2E2;color:#991B1B' : ''; };
const logo = await imejLogo(s.sekolah.logo_url);

let pengesah = null, pengesahBerubah = false, ttdBaharu = null;
async function lukisContoh(k, r, lebar) {
  await muatFon(r.fon); const [latar, ttd_pengesah] = await Promise.all([imejStorage(r.latar?.gambar), imejStorage(pengesah?.ttd)]);
  return lukis(k, r, { data: { ...CONTOH, pengesah: pengesah?.nama ? pengesah : CONTOH.pengesah }, sekolah: s.sekolah.nama, imej: { logo, latar, ttd_pengesah }, lebar, ruang: true });
}

// ---------- senarai templat ----------
let templat = [];
async function muat() {
  const { data, error } = await sb.from('opr_templat').select('*').eq('sekolah_id', sid).order('lalai', { ascending: false }).order('nama');
  if (error) { $('senarai').innerHTML = `<p class="kosong">Templat gagal dimuatkan: ${esc(error.message)}</p>`; return; }
  templat = data;
  $('senarai').innerHTML = data.map(t => `<div class="tm-kad"><canvas class="op-kertas" data-t="${t.id}" aria-label="Pratonton ${esc(t.nama)}"></canvas>
    <div><b>${esc(t.nama)}</b><br><span class="tm-status">${t.lalai ? 'Templat lalai' : t.aktif ? 'Boleh dipilih guru' : 'Disembunyikan daripada guru'}</span></div>
    <div class="baris"><button type="button" class="tp-btn kecil op-utama" data-a="susun" data-id="${t.id}">Susun</button><button type="button" class="tp-btn kecil" data-a="salin" data-id="${t.id}">Salin</button>
    ${t.lalai ? '' : `<button type="button" class="tp-btn kecil" data-a="lalai" data-id="${t.id}">Jadikan lalai</button><button type="button" class="tp-btn kecil" data-a="aktif" data-id="${t.id}">${t.aktif ? 'Sembunyikan' : 'Paparkan'}</button>`}
    <button type="button" class="tp-btn kecil bahaya" data-a="padam" data-id="${t.id}">Padam</button></div></div>`).join('')
    || '<p class="kosong" style="grid-column:1/-1">Sekolah belum ada templat sendiri. Buat masa ini guru menggunakan susunan Kemas dan Lajur sisi. Tekan "+ Templat baharu" untuk menyusun templat sekolah.</p>';
  for (const t of data) lukisContoh($('senarai').querySelector(`[data-t="${t.id}"]`), t.reka, 480);
}
$('senarai').addEventListener('click', async e => {
  const { a, id } = e.target.dataset, t = templat.find(x => x.id === id); if (!t) return;
  if (a === 'susun') return mulaSusun(t);
  if (a === 'salin') return mulaSusun({ nama: (t.nama + ' (salinan)').slice(0, 60), reka: salin(t.reka) });
  let r;
  if (a === 'lalai') r = await sb.rpc('opr_templat_lalai', { p_id: id });
  if (a === 'aktif') r = await sb.from('opr_templat').update({ aktif: !t.aktif }).eq('id', id);
  if (a === 'padam') { if (!confirm(`Padam templat "${t.nama}"? OPR yang sudah dijana tidak berubah.`)) return; r = await sb.from('opr_templat').delete().eq('id', id); }
  beritahu(r.error ? 'Gagal: ' + r.error.message : '', true); muat();
});
$('baharu').addEventListener('click', () => {
  $('mula').innerHTML = Object.entries(PERMULAAN).map(([k, p]) => `<div class="tm-kad"><canvas class="op-kertas" data-m="${k}" aria-hidden="true"></canvas><button type="button" class="tp-btn" data-mula="${k}">${p.nama}</button></div>`).join('');
  for (const k in PERMULAAN) lukisContoh($('mula').querySelector(`[data-m="${k}"]`), PERMULAAN[k].reka(), 360);
  $('dlgMula').showModal();
});
$('tutupMula').addEventListener('click', () => $('dlgMula').close());
$('mula').addEventListener('click', e => { const k = e.target.closest('[data-mula]')?.dataset.mula; if (k) { $('dlgMula').close(); mulaSusun({ nama: k === 'kosong' ? 'Templat sekolah' : PERMULAAN[k].nama, reka: PERMULAAN[k].reka() }); } });

// ---------- penyusun ----------
let r = null, kini = null, dipilih = null, disimpan = '', sejarah = [], hadapan = [], titikAkhir = '';
const pentas = $('pentas'), kanvas = $('kanvas');
const keadaan = () => JSON.stringify([$('nama').value, r]);
const berubah = () => r && keadaan() !== disimpan;
const u = () => r?.unsur.find(e => e.id === dipilih);
$('fon').innerHTML = FON.map(x => `<option>${x}</option>`).join('');
$('tambah').innerHTML = '<option value="">Pilih…</option><optgroup label="Medan borang">' + Object.entries(MEDAN).map(([k, l]) => `<option value="medan:${k}">${l}</option>`).join('')
  + '</optgroup><optgroup label="Gambar">' + Object.entries(GAMBAR).map(([k, l]) => `<option value="gambar:${k}">${l}</option>`).join('') + '</optgroup><optgroup label="Hiasan"><option value="teks:">Teks tetap</option><option value="kotak:">Kotak atau garisan</option></optgroup>';

function mulaSusun(t) {
  kini = t; r = salin(t.reka); dipilih = null; sejarah = []; hadapan = []; titikAkhir = JSON.stringify(r);
  $('nama').value = t.nama; disimpan = t.id ? keadaan() : ''; $('ralat').textContent = ''; beritahu('');
  $('templat').hidden = true; $('susun').hidden = false; $('tabUnit').disabled = $('tabPengesah').disabled = true; segar(); scrollTo(0, 0);
}
function tutupSusun() { r = kini = null; $('susun').hidden = true; $('templat').hidden = false; $('tabUnit').disabled = $('tabPengesah').disabled = false; muat(); }
$('tutup').addEventListener('click', () => { if (!berubah() || confirm('Perubahan templat belum disimpan. Tutup juga?')) tutupSusun(); });
addEventListener('beforeunload', e => { if (berubah() || unitBerubah || pengesahBerubah) e.preventDefault(); });

// satu langkah undur bagi setiap perubahan selesai
function catat() { const j = JSON.stringify(r); if (j === titikAkhir) return; sejarah.push(titikAkhir); if (sejarah.length > 80) sejarah.shift(); hadapan = []; titikAkhir = j; butangSejarah(); }
const butangSejarah = () => { $('undur').disabled = !sejarah.length; $('semula').disabled = !hadapan.length; };
function lompat(dari, ke) { if (!dari.length) return; ke.push(titikAkhir); titikAkhir = dari.pop(); r = JSON.parse(titikAkhir); if (!u()) dipilih = null; segar(); }
$('undur').addEventListener('click', () => lompat(sejarah, hadapan)); $('semula').addEventListener('click', () => lompat(hadapan, sejarah));

let menunggu = false;
function lukisKini() { // satu lukisan setiap bingkai skrin
  if (menunggu) return; menunggu = true;
  requestAnimationFrame(async () => { menunggu = false; if (r) await lukisContoh(kanvas, r, Math.min(1500, Math.round(pentas.clientWidth * Math.min(2, devicePixelRatio || 1)) || 800)); });
}
const nama = e => e.j === 'medan' ? MEDAN[e.m] : e.j === 'gambar' ? GAMBAR[e.m] : e.j === 'teks' ? 'Teks: ' + (e.t || '').slice(0, 24) : 'Kotak';
const letak = (d, e) => { d.style.left = e.x / A4.w * 100 + '%'; d.style.top = e.y / A4.h * 100 + '%'; d.style.width = e.w / A4.w * 100 + '%'; d.style.height = e.h / A4.h * 100 + '%'; };
function lapisan() {
  const fokus = document.activeElement?.classList.contains('un');
  pentas.querySelectorAll('.un').forEach(x => x.remove());
  for (const e of r.unsur) {
    const d = document.createElement('div'); d.className = 'un' + (e.id === dipilih ? ' pilih' : ''); d.dataset.id = e.id; d.tabIndex = 0; d.setAttribute('role', 'button'); d.setAttribute('aria-label', nama(e)); d.title = nama(e); letak(d, e);
    if (e.id === dipilih) for (const [p, x, y] of [['nw', 0, 0], ['n', 50, 0], ['ne', 100, 0], ['e', 100, 50], ['se', 100, 100], ['s', 50, 100], ['sw', 0, 100], ['w', 0, 50]]) {
      const h = document.createElement('i'); h.className = 'pg'; h.dataset.p = p; h.style.cssText = `left:${x}%;top:${y}%;cursor:${p}-resize`; d.append(h);
    }
    pentas.append(d);
    if (fokus && e.id === dipilih) d.focus({ preventScroll: true });
  }
}
function segar() {
  $('wUtama').value = r.warna.utama; $('wAksen').value = r.warna.aksen; $('wLatar').value = r.latar.warna; $('fon').value = r.fon; $('buangLatar').hidden = !r.latar.gambar;
  lapisan(); sisi(); lukisKini(); butangSejarah();
  const tiada = [...Object.keys(MEDAN).filter(m => !['sekolah', 'bidang', 'unit', 'subunit', 'kategori', 'tahun', 'tarikh', 'masa', 'tarikh_masa', 'cadangan'].includes(m)), 'gambar1', 'gambar2', 'tandatangan'].filter(m => !r.unsur.some(e => e.m === m));
  if (!r.unsur.some(e => ['tarikh', 'tarikh_masa'].includes(e.m))) tiada.push('tarikh');
  $('tiada').hidden = !tiada.length; $('tiada').textContent = 'Diisi guru tetapi belum ada dalam templat: ' + tiada.map(m => MEDAN[m] || GAMBAR[m]).join(', ') + '.';
}
function pilih(id) { if (dipilih === id) return; dipilih = id; lapisan(); sisi(); }

// seret & ubah saiz, dengan garis panduan
const bulat = v => Math.round(v * 10) / 10;
function panduan(e, tepiX, tepiY) { // cari tepi/tengah unsur lain yang hampir
  const gx = [12, A4.w / 2, A4.w - 12, 0, A4.w], gy = [12, A4.h / 2, A4.h - 12, 0, A4.h];
  for (const o of r.unsur) if (o !== e) { gx.push(o.x, o.x + o.w, o.x + o.w / 2); gy.push(o.y, o.y + o.h, o.y + o.h / 2); }
  const cari = (tepi, g) => { let b = null; for (const t of tepi) for (const p of g) { const d = p - t; if (Math.abs(d) < 1.2 && (!b || Math.abs(d) < Math.abs(b.d))) b = { d, p }; } return b; };
  return [cari(tepiX, gx), cari(tepiY, gy)];
}
function garis(px, py) {
  pentas.querySelectorAll('.garis').forEach(x => x.remove());
  if (px) pentas.insertAdjacentHTML('beforeend', `<span class="garis" style="left:${px.p / A4.w * 100}%;top:0;bottom:0;width:1px"></span>`);
  if (py) pentas.insertAdjacentHTML('beforeend', `<span class="garis" style="top:${py.p / A4.h * 100}%;left:0;right:0;height:1px"></span>`);
}
let seret = null;
pentas.addEventListener('pointerdown', ev => {
  if (ev.button) return;
  const d = ev.target.closest('.un'); if (!d) { pilih(null); return; }
  const sudah = d.dataset.id === dipilih, p = ev.target.dataset.p || '';
  pilih(d.dataset.id);
  if (ev.pointerType === 'touch' && !sudah) return; // sentuhan pertama memilih sahaja supaya halaman masih boleh ditatal
  const e = u(), el = pentas.querySelector('.un.pilih'); el.focus({ preventScroll: true });
  seret = { e, el, p, x: ev.clientX, y: ev.clientY, asal: { x: e.x, y: e.y, w: e.w, h: e.h }, k: A4.w / pentas.clientWidth };
  pentas.setPointerCapture(ev.pointerId); ev.preventDefault();
});
pentas.addEventListener('pointermove', ev => {
  if (!seret) return;
  const { e, el, p, asal: a, k } = seret; let dx = (ev.clientX - seret.x) * k, dy = (ev.clientY - seret.y) * k;
  if (!p) {
    e.x = a.x + dx; e.y = a.y + dy;
    const [px, py] = ev.altKey ? [] : panduan(e, [e.x, e.x + e.w, e.x + e.w / 2], [e.y, e.y + e.h, e.y + e.h / 2]);
    if (px) e.x += px.d; if (py) e.y += py.d; garis(px, py);
    e.x = Math.max(4 - e.w, Math.min(A4.w - 4, e.x)); e.y = Math.max(Math.min(0, 4 - e.h), Math.min(A4.h - 4, e.y));
  } else {
    const [px, py] = ev.altKey ? [] : panduan(e, p.includes('e') ? [a.x + a.w + dx] : p.includes('w') ? [a.x + dx] : [], p.includes('s') ? [a.y + a.h + dy] : p.includes('n') ? [a.y + dy] : []);
    if (px) dx += px.d; if (py) dy += py.d; garis(px, py);
    if (p.includes('e')) e.w = Math.max(3, a.w + dx); if (p.includes('s')) e.h = Math.max(.5, a.h + dy);
    if (p.includes('w')) { e.w = Math.max(3, a.w - dx); e.x = a.x + a.w - e.w; } if (p.includes('n')) { e.h = Math.max(.5, a.h - dy); e.y = a.y + a.h - e.h; }
  }
  for (const q of ['x', 'y', 'w', 'h']) e[q] = bulat(e[q]);
  letak(el, e); lukisKini();
});
for (const n of ['pointerup', 'pointercancel']) pentas.addEventListener(n, () => { if (!seret) return; seret = null; garis(); sisi(); catat(); });
pentas.addEventListener('focusin', e => { const id = e.target.dataset?.id; if (id && id !== dipilih && !seret && e.target.matches(':focus-visible')) pilih(id); });
document.addEventListener('keydown', ev => {
  if (!r || $('susun').hidden || ev.target.closest?.('input,select,textarea,dialog')) return;
  const m = ev.ctrlKey || ev.metaKey, k = ev.key.toLowerCase();
  if (m && k === 'z') { ev.preventDefault(); return ev.shiftKey ? lompat(hadapan, sejarah) : lompat(sejarah, hadapan); }
  if (m && k === 'y') { ev.preventDefault(); return lompat(hadapan, sejarah); }
  const e = u(); if (!e) return;
  if (m && k === 'd') { ev.preventDefault(); return tindakan('gandakan'); }
  if (k === 'delete' || k === 'backspace') { ev.preventDefault(); return tindakan('buang'); }
  const g = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k]; if (!g) return;
  ev.preventDefault(); const l = ev.shiftKey ? 5 : .5; e.x = bulat(e.x + g[0] * l); e.y = bulat(e.y + g[1] * l); letak(pentas.querySelector('.un.pilih'), e); sisi(); lukisKini(); catat();
});

const idBaru = () => { let n = r.unsur.length + 1; while (r.unsur.some(e => e.id === 'e' + n)) n++; return 'e' + n; };
$('tambah').addEventListener('change', ev => {
  const [j, m] = ev.target.value.split(':'); ev.target.value = ''; if (!j) return;
  const e = { id: idBaru(), j, x: 60, y: 120, w: 90, h: 20 };
  if (j === 'medan') Object.assign(e, { m, s: 10, c: '#1E293B', p: 2, lb: MEDAN[m], lg: 'atas', lc: '@1' }, ['objektif', 'aktiviti', 'impak', 'cadangan'].includes(m) && { h: 45, lg: 'bar', lc: '#FFFFFF', bg: '#FFFFFF', bd: '@1', r: 2.5, p: 3 });
  if (j === 'gambar') Object.assign(e, { m, r: 2 }, m === 'logo' ? { w: 25, h: 25, r: 0 } : ['tandatangan', 'ttd_pengesah'].includes(m) ? { w: 50, h: 18, r: 0 } : { h: 60 });
  if (j === 'teks') Object.assign(e, { t: 'Teks baharu', s: 12, b: 1, c: '#1E293B', h: 10 });
  if (j === 'kotak') Object.assign(e, { bg: '@3' });
  r.unsur.push(e); dipilih = e.id; segar(); catat();
});
function tindakan(a) {
  const e = u(), i = r.unsur.indexOf(e); if (!e) return;
  if (a === 'buang') { r.unsur.splice(i, 1); dipilih = null; }
  if (a === 'gandakan') { const n = { ...e, id: idBaru(), x: bulat(e.x + 5), y: bulat(e.y + 5) }; r.unsur.splice(i + 1, 0, n); dipilih = n.id; }
  if (a === 'depan') { r.unsur.splice(i, 1); r.unsur.push(e); }
  if (a === 'belakang') { r.unsur.splice(i, 1); r.unsur.unshift(e); }
  if (a === 'penuh') { e.x = 0; e.w = A4.w; }
  if (a === 'tengah') e.x = bulat((A4.w - e.w) / 2);
  segar(); catat();
}

// ---------- panel sifat ----------
const kira = (k, l, langkah, min, maks) => `<label class="op-med">${l}<input type="number" data-k="${k}" step="${langkah}" min="${min}" max="${maks}" value="${u()[k] ?? 0}"></label>`;
const senarai = (k, l, o) => `<label class="op-med">${l}<select data-k="${k}">${o.map(([v, t]) => `<option value="${v}"${(u()[k] || '') === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>`;
function warna(k, l, bolehTiada) {
  const v = u()[k] || '', sendiri = v.startsWith('#');
  return `<div class="op-med"><span>${l}</span><div class="tm-warna"><select data-w="${k}" aria-label="${l}">${[...(bolehTiada ? [['', 'Tiada']] : v ? [] : [['', 'Lalai']]), ['@1', 'Utama'], ['@2', 'Aksen'], ['@3', 'Utama lembut'], ['#', 'Pilih sendiri']].map(([a, t]) => `<option value="${a}"${(sendiri ? '#' : v) === a ? ' selected' : ''}>${t}</option>`).join('')}</select>${sendiri ? `<input type="color" data-k="${k}" value="${v.slice(0, 7)}" aria-label="${l}: warna sendiri">` : ''}</div></div>`;
}
function sisi() {
  const e = u();
  if (!e) { $('sisi').innerHTML = '<div class="tajuk"><h2>Unsur</h2></div><p class="op-nota">Klik mana-mana unsur pada halaman untuk mengubahnya. Seret untuk mengalih, dan tarik petak biru untuk mengubah saiz.</p>'; return; }
  const ada = e.j === 'medan' || e.j === 'teks';
  $('sisi').innerHTML = `<div class="tajuk"><h2>${esc(nama(e))}</h2></div>
    ${e.j === 'teks' ? `<label class="op-med">Teks<textarea data-k="t" maxlength="400" style="min-height:70px">${esc(e.t)}</textarea></label>` : ''}
    ${ada ? `<div class="tm-dua">${kira('s', 'Saiz huruf (pt)', .5, 5, 72)}${senarai('b', 'Ketebalan', [['', 'Biasa'], ['1', 'Tebal']]).replace(`value="1"`, `value="1"${e.b ? ' selected' : ''}`)}
      ${senarai('a', 'Jajaran', [['', 'Kiri'], ['tengah', 'Tengah'], ['kanan', 'Kanan']])}${senarai('va', 'Kedudukan', [['', 'Atas'], ['tengah', 'Tengah'], ['bawah', 'Bawah']])}</div>${warna('c', 'Warna teks')}` : ''}
    ${e.j === 'medan' ? `<label class="op-med">Label<input data-k="lb" maxlength="60" value="${esc(e.lb ?? '')}" placeholder="Tiada label"></label><div class="tm-dua">${senarai('lg', 'Gaya label', [['atas', 'Teks kecil'], ['bar', 'Jalur warna']])}</div>${warna('lc', 'Warna label')}` : ''}
    ${warna('bg', e.j === 'kotak' ? 'Warna kotak' : 'Warna latar', true)}${warna('bd', 'Garis tepi', true)}
    <div class="tm-dua">${kira('r', 'Bucu bulat (mm)', .5, 0, 150)}${ada ? kira('p', 'Jarak dalam (mm)', .5, 0, 20) : ''}</div>
    <div class="tm-empat">${kira('x', 'X', .5, -200, 210)}${kira('y', 'Y', .5, -290, 297)}${kira('w', 'Lebar', .5, 1, 400)}${kira('h', 'Tinggi', .5, .5, 400)}</div>
    <div class="baris">${[['tengah', 'Tengahkan'], ['penuh', 'Lebar penuh'], ['depan', 'Ke depan'], ['belakang', 'Ke belakang'], ['gandakan', 'Gandakan']].map(([a, l]) => `<button type="button" class="tp-btn kecil" data-buat="${a}">${l}</button>`).join('')}<button type="button" class="tp-btn kecil bahaya" data-buat="buang">Buang</button></div>`;
}
$('sisi').addEventListener('click', e => { const a = e.target.dataset.buat; if (a) tindakan(a); });
$('sisi').addEventListener('input', ev => {
  const e = u(), t = ev.target, k = t.dataset.k; if (!e || !k) return;
  if (t.type === 'number') { if (t.value === '' || !t.validity.valid && !t.validity.stepMismatch) return; e[k] = +t.value; }
  else if (k === 'b') { if (t.value) e.b = 1; else delete e.b; } else e[k] = t.value;
  const d = pentas.querySelector('.un.pilih'); if (d) letak(d, e); lukisKini();
});
$('sisi').addEventListener('change', ev => {
  const e = u(), k = ev.target.dataset.w; if (!e) return;
  if (k) { const v = ev.target.value; const c = e[k] ? warnaSebenar(e[k], r.warna) : '#1E293B'; e[k] = v === '#' ? (c.startsWith('#') ? c : '#E2E8F0') : v; segar(); }
  catat();
});
for (const [id, o, k] of [['wUtama', 'warna', 'utama'], ['wAksen', 'warna', 'aksen'], ['wLatar', 'latar', 'warna']]) { $(id).addEventListener('input', e => { r[o][k] = e.target.value; lukisKini(); }); $(id).addEventListener('change', catat); }
$('fon').addEventListener('change', e => { r.fon = e.target.value; lukisKini(); catat(); });
$('latar').addEventListener('click', () => $('failLatar').click());
$('failLatar').addEventListener('change', async e => {
  const x = e.target.files[0], sasaran = r; e.target.value = ''; if (!x) return;
  $('latar').disabled = true; $('ralat').textContent = '';
  try { const { blob } = await kecilkan(x, 2339, .85), l = await muatNaik(`${sid}/templat/${crypto.randomUUID()}.jpg`, blob); if (r && r === sasaran) { r.latar.gambar = l; segar(); catat(); } }
  catch (er) { $('ralat').textContent = er.message; }
  $('latar').disabled = false;
});
$('buangLatar').addEventListener('click', () => { r.latar.gambar = null; segar(); catat(); });

$('simpan').addEventListener('click', async () => {
  const n = $('nama').value.trim(); if (!n) { $('ralat').textContent = 'Beri nama templat dahulu.'; $('nama').focus(); return; }
  if (!r.unsur.some(e => e.m === 'tajuk')) { $('ralat').textContent = 'Templat perlu ada medan Tajuk program.'; return; }
  $('ralat').textContent = ''; $('simpan').disabled = true;
  const q = kini.id ? sb.from('opr_templat').update({ nama: n, reka: r, updated_at: new Date().toISOString() }).eq('id', kini.id) : sb.from('opr_templat').insert({ sekolah_id: sid, nama: n, reka: r, lalai: !templat.length });
  const { data, error } = await q.select('id').single();
  $('simpan').disabled = false;
  if (error) { $('ralat').textContent = 'Templat gagal disimpan: ' + error.message; return; }
  kini.id = data.id; disimpan = keadaan(); tutupSusun(); beritahu(`Templat "${n}" disimpan.`);
});
addEventListener('resize', () => r && lukisKini());

// ---------- senarai unit ----------
let unit = null, unitBerubah = false;
function lukisUnit(terbuka = new Set()) {
  $('senaraiUnit').innerHTML = unit.map((x, i) => `<div class="un-unit" data-i="${i}"><div class="un-kepala"><input data-n maxlength="80" value="${esc(x.n)}" aria-label="Nama unit"><button type="button" class="tp-btn kecil bahaya" data-u="buang">Buang</button></div>
    <details${terbuka.has(i) ? ' open' : ''}><summary>${x.s.length} subunit</summary><div class="un-subsenarai">${x.s.map((b, k) => `<div class="un-sub" data-s="${k}"><input data-n maxlength="120" value="${esc(b.n)}" aria-label="Nama subunit"><textarea data-kat rows="${Math.max(2, Math.min(6, b.k.length))}" aria-label="Kategori, satu setiap baris" placeholder="Kategori, satu setiap baris">${esc(b.k.join('\n'))}</textarea><button type="button" class="tp-btn kecil bahaya" data-u="buangSub">Buang</button></div>`).join('')}
    <button type="button" class="tp-btn kecil" data-u="tambahSub" style="align-self:flex-start">+ Subunit</button></div></details></div>`).join('');
}
const terbukaKini = () => new Set([...$('senaraiUnit').querySelectorAll('.un-unit')].filter(x => x.querySelector('details').open).map(x => +x.dataset.i));
$('senaraiUnit').addEventListener('input', e => {
  const i = e.target.closest('.un-unit').dataset.i, k = e.target.closest('.un-sub')?.dataset.s, o = k === undefined ? unit[i] : unit[i].s[k];
  if ('kat' in e.target.dataset) o.k = e.target.value.split('\n'); else o.n = e.target.value; unitBerubah = true;
});
$('senaraiUnit').addEventListener('click', e => {
  const a = e.target.dataset.u; if (!a) return; const i = +e.target.closest('.un-unit').dataset.i, b = terbukaKini();
  if (a === 'buang') { if (!confirm(`Buang unit "${unit[i].n}" dan semua subunitnya?`)) return; unit.splice(i, 1); b.clear(); }
  if (a === 'buangSub') unit[i].s.splice(e.target.closest('.un-sub').dataset.s, 1);
  if (a === 'tambahSub') unit[i].s.push({ n: '', k: [] });
  unitBerubah = true; lukisUnit(b);
  if (a === 'tambahSub') $('senaraiUnit').querySelector(`[data-i="${i}"] .un-sub:nth-last-child(2) input`).focus();
});
$('tambahUnit').addEventListener('click', () => { const b = terbukaKini(); unit.push({ n: '', s: [] }); unitBerubah = true; lukisUnit(b); $('senaraiUnit').lastElementChild.querySelector('input').focus(); });
$('pulihUnit').addEventListener('click', () => { if (confirm('Ganti senarai ini dengan senarai lalai CikguHub? Perubahan hanya berkuat kuasa selepas anda menekan Simpan senarai.')) { unit = salin(UNIT_LALAI); unitBerubah = true; lukisUnit(); } });
$('simpanUnit').addEventListener('click', async () => {
  const unik = a => { const l = new Set(); return a.filter(x => x.n && !l.has(x.n.toLowerCase()) && l.add(x.n.toLowerCase())); };
  const bersih = unik(unit.map(x => ({ n: x.n.trim(), s: unik(x.s.map(b => ({ n: b.n.trim(), k: [...new Set(b.k.map(k => k.trim().slice(0, 120)).filter(Boolean))] }))) })));
  if (!bersih.length) { beritahu('Senarai perlu ada sekurang-kurangnya satu unit.', true); return; }
  const { error } = await sb.from('opr_tetapan').upsert({ sekolah_id: sid, unit: bersih, updated_at: new Date().toISOString() });
  if (error) { beritahu('Senarai unit gagal disimpan: ' + error.message, true); return; }
  const b = terbukaKini(); unit = bersih; unitBerubah = false; lukisUnit(b); beritahu('Senarai unit disimpan.');
});
async function tab(n) {
  const x = n === 'unit';
  for (const [id, b] of [['templat', 'tabTemplat'], ['unit', 'tabUnit'], ['pengesah', 'tabPengesah']]) { $(id).hidden = id !== n; $(b).setAttribute('aria-selected', id === n); }
  beritahu('');
  if (x && !unit) {
    const { data, error } = await sb.from('opr_tetapan').select('unit').eq('sekolah_id', sid).maybeSingle();
    if (error) { beritahu('Senarai unit gagal dimuatkan: ' + error.message, true); $('simpanUnit').disabled = true; return; }
    unit = data?.unit?.length ? data.unit : salin(UNIT_LALAI); lukisUnit();
  }
}
$('tabTemplat').addEventListener('click', () => { if ($('susun').hidden) tab('templat'); }); $('tabUnit').addEventListener('click', () => tab('unit'));

// ---------- pengesah (Guru Besar) ----------
function isiPengesah() {
  $('pNama').value = pengesah?.nama ?? ''; $('pJawatan').value = pengesah?.jawatan ?? 'Guru Besar'; ttdBaharu = null; pengesahBerubah = false;
  imejStorage(pengesah?.ttd).then(paparTtd);
}
function paparTtd(im) {
  const k = $('pTtd'), c = k.getContext('2d'); c.clearRect(0, 0, k.width, k.height); $('pBuang').hidden = !im;
  if (im) { const w = im.naturalWidth || im.width, h = im.naturalHeight || im.height, f = Math.min((k.width - 40) / w, (k.height - 40) / h); c.drawImage(im, (k.width - w * f) / 2, (k.height - h * f) / 2, w * f, h * f); }
  else { c.font = '600 30px "Plus Jakarta Sans", sans-serif'; c.fillStyle = '#5B6478'; c.textAlign = 'center'; c.fillText('Tiada gambar tandatangan', k.width / 2, k.height / 2); }
}
$('tabPengesah').addEventListener('click', () => tab('pengesah'));
for (const x of ['pNama', 'pJawatan']) $(x).addEventListener('input', () => { pengesahBerubah = true; });
$('pPilih').addEventListener('click', () => $('pFail').click());
$('pFail').addEventListener('change', async e => {
  const x = e.target.files[0]; e.target.value = ''; if (!x) return; beritahu('');
  try { ttdBaharu = await kemasTtd(x); pengesahBerubah = true; paparTtd(ttdBaharu.imej); } catch (er) { beritahu(er.message, true); }
});
$('pBuang').addEventListener('click', () => { ttdBaharu = 'buang'; pengesahBerubah = true; paparTtd(null); });
$('simpanPengesah').addEventListener('click', async () => {
  const nama = $('pNama').value.trim(); if (!nama) { beritahu('Isi nama pengesah dahulu.', true); $('pNama').focus(); return; }
  $('simpanPengesah').disabled = true;
  try {
    const ttd = ttdBaharu === 'buang' ? null : ttdBaharu ? await muatNaik(`${sid}/templat/${crypto.randomUUID()}.png`, ttdBaharu.blob) : pengesah?.ttd ?? null;
    const baru = { nama, jawatan: $('pJawatan').value.trim(), ttd };
    const { error } = await sb.from('opr_tetapan').upsert({ sekolah_id: sid, pengesah: baru, updated_at: new Date().toISOString() });
    if (error) throw new Error(error.message);
    pengesah = baru; isiPengesah(); beritahu('Pengesah disimpan. OPR yang dijana selepas ini akan memaparkannya.'); muat();
  } catch (er) { beritahu('Pengesah gagal disimpan: ' + er.message, true); }
  $('simpanPengesah').disabled = false;
});
{
  const { data, error } = await sb.from('opr_tetapan').select('pengesah').eq('sekolah_id', sid).maybeSingle();
  if (error) { beritahu('Tetapan pengesah gagal dimuatkan. Muat semula halaman ini.', true); $('simpanPengesah').disabled = true; }
  pengesah = data?.pengesah ?? null; isiPengesah();
}
muat();
