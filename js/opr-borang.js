// Jana OPR — borang guru, rekod, PDF dan Google Drive
import { sb, sesi, logMasuk, ini, esc } from './db.js?v=10';
import { pasangNavBawah } from './navbawah.js?v=2';
import { UNIT_LALAI, PERMULAAN, adaMedan, lukis, binaPdf, kecilkan, muatNaik, imejStorage, imejLogo, muatFon, tarikhPanjang } from './opr.js?v=2';
const $ = id => document.getElementById(id), f = $('borang').elements;
const SENDIRI = '__sendiri__', TEKS = ['tajuk', 'tempat', 'anjuran', 'sasaran', 'disediakan_oleh', 'objektif', 'aktiviti', 'impak'];

const s = await sesi().catch(e => { console.error(e); return null; });
if (!s) { logMasuk(); throw 0; }
if (!s.sekolah) { $('jana').innerHTML = '<section class="tp-kad"><p class="kosong">Akaun anda belum didaftarkan ke mana-mana sekolah.</p></section>'; $('tabRekod').hidden = true; throw 0; }
const sid = s.sekolah.id, admin = s.peranan === 'admin', saya = s.user.id;
$('user').style.display = 'flex'; $('subTajuk').textContent = s.sekolah.nama; $('pautanAdmin').hidden = !admin;
pasangNavBawah({ aktif: 'opr', keluar: async () => { await sb.auth.signOut(); location.href = 'index.html'; } });
const av = $('avatarKecil'); av.textContent = ini(s.nama);
if (s.gambar) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => { av.textContent = ''; av.appendChild(i); }; i.src = s.gambar; }
const beritahu = (t, ralat) => { const n = $('notis'); n.hidden = !t; n.textContent = t || ''; n.style.cssText = ralat ? 'background:#FEE2E2;color:#991B1B' : ''; };

// ---------- asas: unit + templat ----------
const [ru, rt, logo] = await Promise.all([
  sb.from('opr_tetapan').select('unit, pengesah').eq('sekolah_id', sid).maybeSingle(),
  sb.from('opr_templat').select('id, nama, reka, lalai').eq('sekolah_id', sid).eq('aktif', true).order('lalai', { ascending: false }).order('nama'),
  imejLogo(s.sekolah.logo_url)
]);
if (ru.error || rt.error) beritahu('Tetapan OPR sekolah gagal dimuatkan. Muat semula halaman ini.', true);
const UNIT = ru.data?.unit?.length ? ru.data.unit : UNIT_LALAI;
const PENGESAH = ru.data?.pengesah ?? null, ttdPengesah = await imejStorage(PENGESAH?.ttd);
const TEMPLAT = rt.data?.length ? rt.data : ['kemas', 'lajur'].map(k => ({ id: k, nama: PERMULAAN[k].nama, reka: PERMULAAN[k].reka(), bawaan: true }));
f.templat.innerHTML = TEMPLAT.map(t => `<option value="${esc(t.id)}">${esc(t.nama)}</option>`).join('');
$('ruangTemplat').hidden = TEMPLAT.length < 2;
const pilihan = a => a.map(n => `<option>${esc(n)}</option>`).join('');
f.unit.innerHTML = pilihan(UNIT.map(x => x.n));
$('tapisUnit').innerHTML = '<option value="">Semua unit</option>' + pilihan(UNIT.map(x => x.n));

const subKini = () => UNIT.find(x => x.n === f.unit.value)?.s ?? [];
function isiSubunit() {
  const a = subKini();
  f.subunit.innerHTML = pilihan(a.map(x => x.n)) + `<option value="${SENDIRI}">Lain-lain / masukkan sendiri</option>`;
  isiKategori();
}
function isiKategori() {
  f.subunitSendiri.hidden = f.subunit.value !== SENDIRI;
  const k = subKini().find(x => x.n === f.subunit.value)?.k ?? [];
  f.kategori.innerHTML = '<option value="">— Tidak berkenaan —</option>' + pilihan(k);
  $('ruangKategori').hidden = !k.length;
}
f.unit.addEventListener('change', isiSubunit); f.subunit.addEventListener('change', isiKategori);
// nilai lama yang tiada lagi dalam senarai dikekalkan sebagai pilihan tambahan
function tetap(sel, v) { if (v && ![...sel.options].some(o => o.value === v)) sel.add(new Option(v, v), 0); sel.value = v ?? ''; }

// ---------- keadaan borang ----------
let ubah = null, rekaLama = null;            // rekod yang sedang diubah
let foto = {};                               // { 1: {blob, imej}, 2: … } gambar baharu
let imejLama = {};                           // gambar rekod yang sedang diubah
const rekaKini = () => f.templat.value === 'lama' ? rekaLama : TEMPLAT.find(t => String(t.id) === f.templat.value)?.reka ?? TEMPLAT[0].reka;
const perluCadangan = () => adaMedan(rekaKini(), 'cadangan');
function kumpul() {
  const d = Object.fromEntries(TEKS.map(k => [k, f[k].value.trim()]));
  return { ...d, tahun: +f.tahun.value || null, unit: f.unit.value, tarikh: f.tarikh.value || null, masa: f.masa.value || null, kategori: f.kategori.value || null,
    subunit: (f.subunit.value === SENDIRI ? f.subunitSendiri.value.trim() : f.subunit.value) || null, cadangan: perluCadangan() ? f.cadangan.value.trim() || null : null };
}

// ---------- tandatangan ----------
const kt = $('ttd'), ct = kt.getContext('2d'); let adaTtd = false, melukis = false;
ct.lineCap = ct.lineJoin = 'round'; ct.lineWidth = 5; ct.strokeStyle = '#111827';
const titik = e => { const r = kt.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * kt.width, (e.clientY - r.top) / r.height * kt.height]; };
kt.addEventListener('pointerdown', e => { e.preventDefault(); kt.setPointerCapture(e.pointerId); melukis = adaTtd = true; const p = titik(e); ct.beginPath(); ct.moveTo(...p); ct.lineTo(p[0] + .1, p[1]); ct.stroke(); });
kt.addEventListener('pointermove', e => { if (!melukis) return; for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) ct.lineTo(...titik(x)); ct.stroke(); });
for (const n of ['pointerup', 'pointercancel']) kt.addEventListener(n, () => { if (melukis) { melukis = false; pratonton(); } });
const kosongTtd = () => { ct.clearRect(0, 0, kt.width, kt.height); adaTtd = false; };
$('padamTtd').addEventListener('click', () => { kosongTtd(); pratonton(); });
function potongTtd() { // buang ruang kosong di sekeliling
  const { data } = ct.getImageData(0, 0, kt.width, kt.height); let a = kt.width, b = kt.height, c = 0, d = 0;
  for (let y = 0; y < kt.height; y++) for (let x = 0; x < kt.width; x++) if (data[(y * kt.width + x) * 4 + 3]) { a = Math.min(a, x); c = Math.max(c, x); b = Math.min(b, y); d = Math.max(d, y); }
  const k = document.createElement('canvas'); k.width = c - a + 13; k.height = d - b + 13; k.getContext('2d').drawImage(kt, 6 - a, 6 - b); return k;
}

// ---------- gambar ----------
const bingkai = (i, im) => { const b = $('bingkai' + i); if (!im) { b.textContent = 'Belum pilih gambar'; return; } const k = document.createElement('canvas'); k.width = im.naturalWidth || im.width; k.height = im.naturalHeight || im.height; k.getContext('2d').drawImage(im, 0, 0); b.replaceChildren(k); };
for (const i of [1, 2]) {
  document.querySelector(`[data-pilih="${i}"]`).addEventListener('click', () => $('fail' + i).click());
  document.querySelector(`[data-kamera="${i}"]`).addEventListener('click', () => $('kamera' + i).click());
  for (const id of ['fail' + i, 'kamera' + i]) $(id).addEventListener('change', async e => {
    const x = e.target.files[0]; e.target.value = ''; if (!x) return;
    try { foto[i] = await kecilkan(x); bingkai(i, foto[i].imej); $('ralat').textContent = ''; pratonton(); } catch (er) { $('ralat').textContent = `Gambar ${i}: ${er.message}`; }
  });
}

// ---------- bullet & nombor ----------
document.querySelectorAll('[data-format]').forEach(b => {
  b.addEventListener('pointerdown', e => e.preventDefault()); // kekalkan pilihan teks
  b.addEventListener('click', () => {
    const t = f[b.dataset.untuk], a = t.value.lastIndexOf('\n', t.selectionStart - 1) + 1; let z = t.value.indexOf('\n', t.selectionEnd); if (z < 0) z = t.value.length;
    // tanpa pilihan teks: format semua baris
    const [m, n] = t.selectionStart === t.selectionEnd ? [0, t.value.length] : [a, z]; let no = 1;
    const baru = t.value.slice(m, n).split('\n').map(x => { const c = x.replace(/^\s*(?:•|[-*]|\d+[.)])\s+/, ''); return c.trim() ? (b.dataset.format === 'bullet' ? '• ' : no++ + '. ') + c : x; }).join('\n');
    t.setRangeText(baru, m, n, 'end'); t.focus(); pratonton();
  });
});

// ---------- pratonton ----------
let jeda;
const pratonton = () => { $('ralat').textContent = ''; clearTimeout(jeda); jeda = setTimeout(lukisPra, 200); };
async function lukisPra() {
  const r = rekaKini(); await muatFon(r.fon);
  const latar = await imejStorage(r.latar?.gambar), pengesah = ubah ? ubah.pengesah : PENGESAH;
  if (r !== rekaKini()) return;
  $('ruangCadangan').hidden = !perluCadangan(); f.cadangan.required = perluCadangan();
  const l = lukis($('pratonton'), r, { data: { ...kumpul(), pengesah }, sekolah: s.sekolah.nama, lebar: 1000, ruang: true,
    imej: { logo, latar, gambar1: foto[1]?.imej ?? imejLama.gambar1, gambar2: foto[2]?.imej ?? imejLama.gambar2, tandatangan: adaTtd ? kt : imejLama.tandatangan, ttd_pengesah: ubah ? imejLama.ttd_pengesah : ttdPengesah } });
  $('lebih').hidden = !l.length; $('lebih').textContent = l.length ? `Teks terlalu panjang untuk ruang templat dan akan terpotong: ${l.join(', ')}.` : '';
}
f.tarikh.addEventListener('change', () => { const t = +f.tarikh.value.slice(0, 4); if (t >= 2020 && t <= 2100) f.tahun.value = t; });
$('borang').addEventListener('input', pratonton); $('borang').addEventListener('change', pratonton);

function kosong() {
  ubah = rekaLama = null; foto = {}; imejLama = {}; $('borang').reset(); kosongTtd();
  [...f.templat.options].filter(o => o.value === 'lama').forEach(o => o.remove()); f.templat.selectedIndex = 0; $('ruangTemplat').hidden = TEMPLAT.length < 2;
  f.unit.innerHTML = pilihan(UNIT.map(x => x.n)); isiSubunit();
  f.tahun.value = new Date().getFullYear(); f.disediakan_oleh.value = s.nama;
  bingkai(1); bingkai(2); $('modUbah').hidden = true; $('hantar').textContent = 'Jana OPR'; $('kosongkan').textContent = 'Kosongkan borang'; $('ralat').textContent = '';
  $('notaTtd').textContent = 'Tandatangan dengan jari, pen atau tetikus.'; pratonton();
}
$('kosongkan').addEventListener('click', () => { if (confirm(ubah ? 'Batalkan perubahan OPR ini?' : 'Kosongkan semua ruangan dalam borang?')) kosong(); });

async function mulaUbah(r) {
  kosong(); ubah = r; rekaLama = r.reka;
  f.templat.add(new Option('Reka asal OPR ini', 'lama'), 0); f.templat.value = 'lama'; $('ruangTemplat').hidden = false;
  f.tahun.value = r.tahun; tetap(f.unit, r.unit); isiSubunit();
  if (r.subunit && subKini().some(x => x.n === r.subunit)) f.subunit.value = r.subunit; else { f.subunit.value = SENDIRI; f.subunitSendiri.value = r.subunit ?? ''; }
  isiKategori(); if (r.kategori) { tetap(f.kategori, r.kategori); $('ruangKategori').hidden = false; }
  for (const k of [...TEKS, 'cadangan']) f[k].value = r[k] ?? '';
  f.tarikh.value = r.tarikh; f.masa.value = r.masa.slice(0, 5);
  $('modUbah').hidden = false; $('modUbah').textContent = `Anda sedang mengubah OPR "${r.tajuk}". Gambar dan tandatangan lama kekal jika tidak diganti.`;
  $('hantar').textContent = 'Simpan perubahan'; $('kosongkan').textContent = 'Batal ubah'; $('notaTtd').textContent = 'Biarkan kosong untuk mengekalkan tandatangan lama.';
  tab('jana'); scrollTo({ top: 0, behavior: 'smooth' });
  const [a, b, c, ttd_pengesah] = await Promise.all([r.gambar1, r.gambar2, r.tandatangan, r.pengesah?.ttd].map(imejStorage));
  if (ubah !== r) return;
  imejLama = { gambar1: a, gambar2: b, tandatangan: c, ttd_pengesah };
  if (!foto[1]) bingkai(1, a); if (!foto[2]) bingkai(2, b); pratonton();
}

// ---------- hantar ----------
$('borang').addEventListener('submit', async e => {
  e.preventDefault(); if ($('hantar').disabled) return;
  const d = kumpul(), r = rekaKini(), ralat = t => { $('ralat').textContent = t; };
  ralat('');
  const kurang = [...TEKS, ...(perluCadangan() ? ['cadangan'] : [])].find(k => !d[k]);
  if (kurang) { ralat('Sila lengkapkan semua ruangan.'); f[kurang].focus(); return; }
  if (!ubah) { if (!foto[1] || !foto[2]) return ralat('Sila pilih kedua-dua gambar program.'); if (!adaTtd) return ralat('Sila tandatangan sebelum menjana OPR.'); }
  const lama = ubah, b = $('hantar'), label = b.textContent; b.disabled = true; b.textContent = 'Menyimpan…';
  const naik = [];
  try {
    const asas = `${sid}/rekod/${saya}/${crypto.randomUUID()}`, kerja = [];
    for (const i of [1, 2]) if (foto[i]) kerja.push(['gambar' + i, `${asas}-g${i}.jpg`, foto[i].blob]);
    if (adaTtd) kerja.push(['tandatangan', `${asas}-ttd.png`, await new Promise(ok => potongTtd().toBlob(ok, 'image/png'))]);
    await Promise.all(kerja.map(async ([k, l, x]) => { await muatNaik(l, x); naik.push(l); d[k] = l; }));
    const t = TEMPLAT.find(x => String(x.id) === f.templat.value);
    const rekod = { ...d, reka: r, templat_id: f.templat.value === 'lama' ? lama.templat_id : t?.bawaan ? null : t?.id ?? null };
    // cadangan lama tidak dibuang apabila templat tidak memaparkannya
    if (lama && !perluCadangan()) delete rekod.cadangan;
    const q = lama ? sb.from('opr').update(rekod).eq('id', lama.id) : sb.from('opr').insert({ ...rekod, sekolah_id: sid });
    const { data, error } = await q.select().single();
    if (error) throw new Error('OPR gagal disimpan: ' + error.message);
    if (lama) sb.storage.from('opr').remove(kerja.map(([k]) => lama[k])).then(() => {});
    kosong(); await buka(data, lama ? 'Perubahan disimpan. PDF baharu sudah sedia.' : 'OPR disimpan. PDF sudah sedia.');
    if (dimuat) muatRekod(true);
  } catch (er) {
    if (naik.length) sb.storage.from('opr').remove(naik).then(() => {});
    ralat(er.message || 'OPR gagal disimpan. Semak sambungan internet dan cuba lagi.'); b.textContent = label;
  } finally { b.disabled = false; if (b.textContent === 'Menyimpan…') b.textContent = ubah ? 'Simpan perubahan' : 'Jana OPR'; }
});

// ---------- paparan satu OPR ----------
let dibuka = null;
async function buka(r, mesej = '') {
  dibuka = r; $('dlgTajuk').textContent = r.tajuk; $('dlgNota').textContent = [tarikhPanjang(r.tarikh), r.unit, r.disediakan_oleh].filter(Boolean).join(' · '); $('dlgMesej').textContent = 'Menyediakan OPR…';
  const milik = r.user_id === saya || admin; $('dUbah').hidden = $('dPadam').hidden = !milik;
  $('dKongsi').hidden = !navigator.canShare?.({ files: [new File([''], 'a.pdf', { type: 'application/pdf' })] });
  for (const x of ['dPdf', 'dKongsi', 'dDrive']) $(x).disabled = true;
  const k = $('dlgKertas'); k.getContext('2d').clearRect(0, 0, k.width, k.height);
  if (!$('dlg').open) $('dlg').showModal();
  const [gambar1, gambar2, tandatangan, latar, ttd_pengesah] = await Promise.all([r.gambar1, r.gambar2, r.tandatangan, r.reka.latar?.gambar, r.pengesah?.ttd].map(imejStorage)); await muatFon(r.reka.fon);
  if (dibuka !== r) return;
  lukis(k, r.reka, { data: r, sekolah: s.sekolah.nama, imej: { logo, latar, gambar1, gambar2, tandatangan, ttd_pengesah } });
  const hilang = !gambar1 || !gambar2 || !tandatangan || (r.pengesah?.ttd && !ttd_pengesah);
  $('dlgMesej').textContent = hilang ? 'Sebahagian gambar gagal dimuatkan. Tutup dan buka semula OPR ini sebelum memuat turun PDF.' : mesej;
  for (const x of ['dPdf', 'dKongsi', 'dDrive']) $(x).disabled = hilang;
}
const namaFail = r => `OPR ${r.tarikh} ${r.tajuk}`.replace(/[\\/:*?"<>|\n\r]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) + '.pdf';
const pdf = () => binaPdf($('dlgKertas'));
$('dPdf').addEventListener('click', async () => {
  try { const a = document.createElement('a'); a.href = URL.createObjectURL(await pdf()); a.download = namaFail(dibuka); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } catch (e) { $('dlgMesej').textContent = e.message; }
});
$('dKongsi').addEventListener('click', async () => {
  try { await navigator.share({ files: [new File([await pdf()], namaFail(dibuka), { type: 'application/pdf' })], title: dibuka.tajuk }); } catch (e) { if (e.name !== 'AbortError') $('dlgMesej').textContent = 'Tidak dapat berkongsi. Muat turun PDF dan kongsi dari telefon.'; }
});
$('dTutup').addEventListener('click', () => $('dlg').close());
$('dlg').addEventListener('close', () => { dibuka = null; });
$('dUbah').addEventListener('click', () => { const r = dibuka; $('dlg').close(); mulaUbah(r); });
$('dPadam').addEventListener('click', async () => {
  const r = dibuka; if (!confirm(`Padam OPR "${r.tajuk}"? OPR yang dipadam tidak boleh dikembalikan.`)) return;
  const { data, error } = await sb.from('opr').delete().eq('id', r.id).select('id');
  if (error || !data.length) { $('dlgMesej').textContent = 'OPR gagal dipadam. ' + (error?.message ?? ''); return; }
  sb.storage.from('opr').remove([r.gambar1, r.gambar2, r.tandatangan]).then(() => {});
  if (ubah?.id === r.id) kosong();
  $('dlg').close(); beritahu('OPR dipadam.'); muatRekod(true);
});

// ---------- Google Drive (kebenaran drive.file: hanya fail yang dicipta CikguHub) ----------
const KUNCI = 'opr_drive';
const tokenDrive = () => { try { const t = JSON.parse(sessionStorage.getItem(KUNCI)); return t?.tamat > Date.now() ? t.t : null; } catch { return null; } };
async function mintaDrive(id) {
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { scopes: 'https://www.googleapis.com/auth/drive.file', redirectTo: `${location.origin}${location.pathname}?drive=${id}`, queryParams: { login_hint: s.user.email, include_granted_scopes: 'true' } } });
  if (error) $('dlgMesej').textContent = 'Google Drive tidak dapat disambungkan: ' + error.message;
}
async function gd(url, o = {}) {
  const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + tokenDrive(), ...o.headers } });
  if (!r.ok) { const e = new Error((await r.json().catch(() => null))?.error?.message || 'ralat ' + r.status); e.kod = r.status; throw e; }
  return r.json();
}
async function folder(nama, induk) {
  const q = `name='${nama.replace(/['\\]/g, '\\$&')}' and mimeType='application/vnd.google-apps.folder' and trashed=false` + (induk ? ` and '${induk}' in parents` : '');
  const { files } = await gd('https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(q));
  return files[0]?.id ?? (await gd('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nama, mimeType: 'application/vnd.google-apps.folder', ...(induk && { parents: [induk] }) }) })).id;
}
async function keDrive() {
  const r = dibuka; if (!tokenDrive()) return mintaDrive(r.id);
  $('dDrive').disabled = true; $('dlgMesej').textContent = 'Menyimpan ke Google Drive…';
  try {
    const induk = await folder(String(r.tahun), await folder('OPR CikguHub'));
    const b = new FormData();
    b.append('metadata', new Blob([JSON.stringify({ name: namaFail(r), parents: [induk] })], { type: 'application/json' })); b.append('file', await pdf());
    const h = await gd('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=webViewLink', { method: 'POST', body: b });
    $('dlgMesej').innerHTML = `Disimpan dalam folder "OPR CikguHub/${r.tahun}". <a href="${esc(h.webViewLink)}" target="_blank" rel="noopener" style="text-decoration:underline;font-weight:700">Buka fail</a>`;
  } catch (e) {
    if (e.kod === 401) sessionStorage.removeItem(KUNCI);
    $('dlgMesej').textContent = e.kod === 401 ? 'Kebenaran Google Drive tamat. Tekan Simpan ke Google Drive sekali lagi.' : `Tidak dapat menyimpan ke Google Drive (${e.message}). Muat turun PDF sebagai ganti.`;
  }
  $('dDrive').disabled = false;
}
$('dDrive').addEventListener('click', keDrive);

// ---------- rekod ----------
const SAIZ = 30; let mula = 0, dimuat = false, giliran = 0;
async function muatRekod(baharu) {
  dimuat = true; if (baharu) mula = 0;
  const g = ++giliran;
  let q = sb.from('opr').select('id, tajuk, tarikh, unit, subunit, tempat, disediakan_oleh', { count: 'exact' }).eq('sekolah_id', sid).order('tarikh', { ascending: false }).order('id').range(mula, mula + SAIZ - 1);
  const c = $('cari').value.replace(/[%_,()"\\*]/g, ' ').trim();
  if (c) q = q.or(['tajuk', 'tempat', 'anjuran', 'disediakan_oleh', 'subunit'].map(k => `${k}.ilike.%${c}%`).join(','));
  if ($('tapisTahun').value) q = q.eq('tahun', +$('tapisTahun').value);
  if ($('tapisUnit').value) q = q.eq('unit', $('tapisUnit').value);
  if ($('sayaSahaja').checked) q = q.eq('user_id', saya);
  const { data, error, count } = await q;
  if (g !== giliran) return;
  if (error) { $('senarai').innerHTML = `<p class="kosong">Rekod gagal dimuatkan: ${esc(error.message)}</p>`; $('lagi').hidden = true; return; }
  const h = data.map(r => `<div class="kal-item"><div class="kal-tag op-kad-tag"><b>${+r.tarikh.slice(8)}</b><small>${tarikhPanjang(r.tarikh).split(' ')[1].slice(0, 3)}</small></div>
    <div style="flex:1"><b>${esc(r.tajuk)}</b><span>${[r.tarikh.slice(0, 4), r.unit, r.subunit, r.disediakan_oleh].filter(Boolean).map(esc).join(' · ')}</span></div>
    <button type="button" class="tp-btn kecil" data-buka="${r.id}" aria-label="Buka ${esc(r.tajuk)}">Buka</button></div>`).join('');
  if (baharu) $('senarai').innerHTML = h || `<p class="kosong">${c || $('tapisTahun').value || $('tapisUnit').value || $('sayaSahaja').checked ? 'Tiada OPR yang sepadan.' : 'Belum ada OPR. Isi borang untuk menjana OPR pertama.'}</p>`;
  else $('senarai').insertAdjacentHTML('beforeend', h);
  mula += data.length; $('lagi').hidden = mula >= (count ?? 0);
}
async function bukaId(id, mesej) {
  const { data, error } = await sb.from('opr').select('*').eq('id', id).maybeSingle();
  if (error || !data) { beritahu('OPR ini tidak dapat dibuka. Mungkin sudah dipadam.', true); return null; }
  await buka(data, mesej); return data;
}
$('senarai').addEventListener('click', e => { const id = e.target.dataset.buka; if (id) bukaId(id); });
$('lagi').addEventListener('click', () => muatRekod(false));
let jedaCari; for (const x of ['cari', 'tapisTahun', 'tapisUnit', 'sayaSahaja']) $(x).addEventListener('input', () => { clearTimeout(jedaCari); jedaCari = setTimeout(() => muatRekod(true), 300); });

function tab(n) {
  const r = n === 'rekod'; $('jana').hidden = r; $('rekod').hidden = !r;
  $('tabJana').setAttribute('aria-selected', !r); $('tabRekod').setAttribute('aria-selected', r);
  if (r && !dimuat) muatRekod(true);
}
$('tabJana').addEventListener('click', () => tab('jana')); $('tabRekod').addEventListener('click', () => tab('rekod'));

kosong();
// kembali daripada kebenaran Google Drive
const p = new URLSearchParams(location.search), idDrive = p.get('drive');
if (idDrive) {
  const { data } = await sb.auth.getSession(), t = data.session?.provider_token;
  const gagal = p.get('error') || /error=/.test(location.hash);
  history.replaceState(null, '', location.pathname);
  tab('rekod');
  if (t && !gagal) sessionStorage.setItem(KUNCI, JSON.stringify({ t, tamat: Date.now() + 50 * 6e4 }));
  if (await bukaId(idDrive, 'Google Drive tidak disambungkan. Muat turun PDF sebagai ganti.') && t && !gagal && !$('dDrive').disabled) keDrive();
}
