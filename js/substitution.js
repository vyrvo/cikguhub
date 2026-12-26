// Substitution — antara muka jadual guru ganti. Peraturan agihan ada dalam ganti-enjin.js.
import { sb, sesi, logMasuk, ini, esc } from './db.js?v=10';
import { pasangNavBawah } from './navbawah.js?v=2';
import { iso, mingguSekolah, hujungMinggu } from './takwim.js?v=2';
import { binaHari, enjin, julat, tempohMasa, minit } from './ganti-enjin.js?v=1';
import { keDrive, sambungDrive } from './drive.js?v=1';
const $ = id => document.getElementById(id), HARI = ['AHAD', 'ISNIN', 'SELASA', 'RABU', 'KHAMIS', 'JUMAAT', 'SABTU'], Hari = n => HARI[n][0] + HARI[n].slice(1).toLowerCase();
const LABEL = { BA: 'B ARAB', TAS: 'TASMIK', TMK: 'TASMIK' }, sj = x => LABEL[x] || x;
const jm = t => String(t).slice(0, 5), fT = t => { const [h, m] = t.split(':'); return +h + '.' + m; }, fD = d => d.split('-').reverse().join('.');
const hariDari = t => new Date(t + 'T00:00').getDay(), tambahHari = (t, n) => { const d = new Date(t + 'T00:00'); d.setDate(d.getDate() + n); return iso(d); };
const pendek = n => n.replace(/\s+(bin|binti|bt|bte|anak|ak|a\/l|a\/p)\s+.*$/i, ''), ATAS = n => pendek(n).toUpperCase();
const pilihan = (a, v, kosong) => (kosong != null ? `<option value="">${kosong}</option>` : '') + a.map(x => `<option${x === v ? ' selected' : ''}>${esc(x)}</option>`).join('');
let tMesej; const mesej = t => { const m = $('mesej'); m.textContent = t; m.classList.add('on'); clearTimeout(tMesej); tMesej = setTimeout(() => m.classList.remove('on'), 4200); };
const notis = (t, ralat) => { const n = $('notis'); n.hidden = !t; n.innerHTML = t || ''; n.style.cssText = ralat ? 'background:#FEE2E2;color:#991B1B' : ''; };

const s = await sesi().catch(e => { console.error(e); return null; });
if (!s) { logMasuk(); throw 0; }
if (!s.sekolah) { $('memuat').innerHTML = '<p class="kosong">Akaun anda belum didaftarkan ke mana-mana sekolah.</p>'; throw 0; }
const sid = s.sekolah.id, admin = s.peranan === 'admin', SEK = s.sekolah.nama.toUpperCase();
$('user').style.display = 'flex'; $('subTajuk').textContent = s.sekolah.nama;
pasangNavBawah({ aktif: 'substitution', keluar: async () => { await sb.auth.signOut(); location.href = 'index.html'; } });
const av = $('avatarKecil'); av.textContent = ini(s.nama);
if (s.gambar) { const i = new Image(); i.alt = ''; i.referrerPolicy = 'no-referrer'; i.onload = () => { av.textContent = ''; av.appendChild(i); }; i.src = s.gambar; }

// ---------- data ----------
async function semuaJadual() {
  const o = [];
  for (let d = 0; ; d += 1000) { const { data, error } = await sb.from('jadual').select('id, hari, mula, tamat, subjek, kelas, guru_id, guru_nama').eq('sekolah_id', sid).order('id').range(d, d + 999); if (error) throw error; o.push(...data); if (data.length < 1000) return o; }
}
const ambil = async q => { const { data, error } = await q; if (error) throw error; return data; };
let rGuru, rJadual, rKelas, takwim, urus = false, penyelaras = [], tetapanSek = null, SEKATAN = [], KELASX = [], SEKGANTI = [];
async function muatTetapan() {
  [penyelaras, tetapanSek, SEKATAN, KELASX, SEKGANTI] = await Promise.all([
    ambil(sb.from('ganti_penyelaras').select('guru_id').eq('sekolah_id', sid)).then(a => a.map(x => x.guru_id)),
    ambil(sb.from('ganti_tetapan').select('tetapan').eq('sekolah_id', sid).maybeSingle()).then(x => x?.tetapan ?? null),
    ambil(sb.rpc('ganti_sekatan_sekolah', { p_sekolah: sid })), ambil(sb.from('ganti_kelas').select('*').eq('sekolah_id', sid).order('created_at')),
    ambil(sb.from('ganti_sekolah').select('*').eq('sekolah_id', sid).order('tarikh'))]);
}
try {
  [rGuru, rJadual, rKelas, takwim] = await Promise.all([ambil(sb.from('guru').select('id, nama, user_id, peranan, tugas').eq('sekolah_id', sid).order('nama')), semuaJadual(),
    ambil(sb.from('kelas').select('nama, tahun').eq('sekolah_id', sid)), ambil(sb.rpc('takwim_sekolah', { p_sekolah: sid })).catch(() => []), muatTetapan()]);
} catch (e) { console.error(e); $('memuat').innerHTML = `<p class="kosong">Data tidak dapat dimuatkan: ${esc(e.message)}. Muat semula halaman ini.</p>`; throw e; }

const adaJadual = new Set(rJadual.map(j => j.guru_id).filter(Boolean)), namaId = {}, idNama = {};
for (const g of rGuru) { // akaun pentadbiran tanpa jadual (cth. "Admin") tidak disenaraikan
  if (g.peranan === 'admin' && !adaJadual.has(g.id)) continue;
  let n = g.nama.trim(), k = 2; while (idNama[n]) n = `${g.nama.trim()} (${k++})`; namaId[g.id] = n; idNama[n] = g.id;
}
const saya = namaId[rGuru.find(g => g.user_id === s.user.id)?.id] || ''; urus = admin || penyelaras.some(id => rGuru.find(g => g.id === id)?.user_id === s.user.id);
// kod kelas pendek (4 Amanah → 4A) jika tidak bertindih
const kod = {}; { const c = n => { const m = n.match(/^(\d+)\s*(\S)/); return m ? (m[1] + m[2]).toUpperCase() : n; }, bil = {}; const semua = [...new Set([...rKelas.map(k => k.nama), ...rJadual.map(j => j.kelas).filter(Boolean)])]; for (const n of semua) bil[c(n)] = (bil[c(n)] || 0) + 1; for (const n of semua) kod[n] = bil[c(n)] === 1 ? c(n) : n; }
const WAKTU = rJadual.filter(j => namaId[j.guru_id] && j.kelas).map(j => ({ hari: j.hari, mula: jm(j.mula), tamat: jm(j.tamat), subjek: j.subjek, kelas: kod[j.kelas], guru: namaId[j.guru_id] }));
const MASA = tempohMasa(WAKTU), KELAS = [...new Set(WAKTU.map(w => w.kelas))].sort((a, b) => a.localeCompare(b, 'ms', { numeric: true })), HARISEK = [...new Set(WAKTU.map(w => w.hari))];
const mengajarKelas = {}, agama = new Set(); for (const w of WAKTU) { (mengajarKelas[w.kelas] ??= new Set()).add(w.guru); if (/^(BA$|PI-)/.test(w.subjek)) agama.add(w.guru); }
let GURU = [];
const senaraiGuru = () => { GURU = [...new Set([...Object.values(namaId), ...KELASX.filter(k => k.jenis === 'praktikum').map(k => k.nama)])].sort((a, b) => a.localeCompare(b)); };
senaraiGuru();
const gelar = n => !agama.has(n) ? 'CIKGU' : /\b(binti|bt)\b/i.test(n) ? 'USTAZAH' : /\b(bin|b)\b/i.test(n) ? 'USTAZ' : 'CIKGU';

// ---------- keadaan ----------
let th = [], program = [], tahan = [], jualbeli = [], BASE = null, D = null, E = null, R = null, REC = null, rekodHari = null;
const LALAI = { tier2: 1, tier3: 1, tier4: 1, tier5: 1, tier6: 0, tier7: 0, flexMax: 4, adm: 0, noConsec: true, noAdjacent: true, noReliefRun: true, weekFair: true, splitKolab: false };
const PILIH = ['tier2', 'tier3', 'tier4', 'tier5', 'tier6', 'tier7', 'flexMax', 'adm'], TANDA = ['noConsec', 'noAdjacent', 'noReliefRun', 'weekFair', 'splitKolab'];
let pentadbir, fleksibel;
function isiTetapan() {
  const t = { ...LALAI, ...tetapanSek }; PILIH.forEach(k => { $(k).value = String(t[k]); }); TANDA.forEach(k => { $(k).checked = !!t[k]; });
  const nm = a => new Set((a || []).map(id => namaId[id]).filter(Boolean));
  pentadbir = nm(tetapanSek?.pentadbir); fleksibel = tetapanSek?.fleksibel ? nm(tetapanSek.fleksibel) : nm(rGuru.filter(g => g.tugas?.includes('kaunselor')).map(g => g.id));
  senaraiNama(); $('simpanSekolahW').hidden = $('notaSesi').hidden = true;
}
function senaraiNama() {
  for (const [id, set, bil] of [['namaAdm', pentadbir, 'bilAdm'], ['namaFlex', fleksibel, 'bilFlex']]) { $(id).innerHTML = GURU.map(n => `<label><input type="checkbox" value="${esc(n)}"${set.has(n) ? ' checked' : ''}>${esc(n)}</label>`).join(''); $(bil).textContent = set.size; }
}
const tetapanKini = () => ({ ...Object.fromEntries(PILIH.map(k => [k, +$(k).value])), ...Object.fromEntries(TANDA.map(k => [k, $(k).checked])) });
$('borangTetapan').addEventListener('change', e => {
  const n = e.target.closest('.sb-nama'); if (n) { const set = n.id === 'namaAdm' ? pentadbir : fleksibel; e.target.checked ? set.add(e.target.value) : set.delete(e.target.value); $('bilAdm').textContent = pentadbir.size; $('bilFlex').textContent = fleksibel.size; }
  if (e.target.id === 'adm' && e.target.value !== '0' && !pentadbir.size) mesej('Tandakan nama pentadbir dalam senarai dahulu.');
  $('simpanSekolahW').hidden = !urus; $('notaSesi').hidden = urus; sorok();
});
$('simpanSekolah').addEventListener('click', async () => {
  const id = a => [...a].map(n => idNama[n]).filter(Boolean), t = { ...tetapanKini(), pentadbir: id(pentadbir), fleksibel: id(fleksibel) };
  const { error } = await sb.from('ganti_tetapan').upsert({ sekolah_id: sid, tetapan: t, updated_at: new Date().toISOString() });
  if (error) return mesej('Tetapan gagal disimpan: ' + error.message); tetapanSek = t; $('simpanSekolahW').hidden = true; mesej('Tetapan sekolah disimpan.');
});

// ---------- tarikh ----------
const sekGanti = t => SEKGANTI.find(x => x.tarikh === t), cutiPada = t => takwim.find(e => e.jenis.startsWith('cuti') && e.mula <= t && t <= e.tamat);
const penggal = takwim.filter(e => e.jenis === 'penggal'), dalamPenggal = t => !penggal.length || penggal.some(e => e.mula <= t && t <= e.tamat);
const aktif = (k, t) => (!k.mula || k.mula <= t) && (!k.tamat || t <= k.tamat);
function tarikhLalai() { const d = new Date(); let t = iso(d); if (d.getHours() >= 13) t = tambahHari(t, 1); for (let i = 0; i < 90; i++, t = tambahHari(t, 1)) if (sekGanti(t) || (HARISEK.includes(hariDari(t)) && !cutiPada(t) && dalamPenggal(t))) return t; return iso(d); }
const tarikh = () => $('tarikh').value;
function binaD() {
  const t = tarikh(), sg = sekGanti(t);
  D = binaHari(WAKTU, sg ? sg.ikut : hariDari(t), MASA, { jualbeli,
    praktikum: KELASX.filter(k => k.jenis === 'praktikum' && aktif(k, t)).map(k => ({ name: k.nama, mentor: namaId[k.guru_id], classes: k.kelas })),
    pelepasan: KELASX.filter(k => k.jenis === 'pelepasan' && aktif(k, t)).map(k => ({ teacher: namaId[k.guru_id], classes: k.kelas, reason: k.sebab })) });
  D.sebenar = hariDari(t); D.sg = sg;
}
const sempadan = () => D.slots.length ? [...D.slots.map(p => p.start), D.slots.at(-1).end] : [];
function isiMasa(sel, v, akhir) { const o = akhir ? sempadan().slice(1) : sempadan().slice(0, -1); sel.innerHTML = o.map(x => `<option${x === v ? ' selected' : ''}>${x}</option>`).join(''); if (!o.includes(v)) sel.value = akhir ? o.at(-1) : o[0]; }
const kemasJulat = r => { const b = sempadan(); if (!b.length) return; if (!b.includes(r.from) || r.from === b.at(-1)) r.from = b[0]; if (b.indexOf(r.to) < 1) r.to = b.at(-1); };
function segarHari() {
  if (!tarikh()) $('tarikh').value = tarikhLalai();
  binaD(); const t = tarikh(), c = cutiPada(t), n = D.slots.length;
  $('hari').textContent = Hari(D.sebenar) + (D.sg ? ` (sekolah ganti, jadual ${Hari(D.hari)})` : '') + (n ? ` · ${fT(D.slots[0].start)}–${fT(D.slots.at(-1).end)}` : ' · tiada jadual') + (c && !D.sg ? ` · ${c.tajuk}` : '');
  $('hari').classList.toggle('amaran', !n || (!!c && !D.sg));
  th.forEach(a => { if (!a.full) julatSemua(a).forEach(kemasJulat); }); [...program, ...tahan].forEach(kemasJulat);
  for (const [a, b] of [['pgDari', 'pgHingga'], ['thDari', 'thHingga'], ['jbDari', 'jbHingga']]) { isiMasa($(a), $(a).value, false); isiMasa($(b), $(b).value, true); }
  const j = D.hari === 5; $('notaJumaat').hidden = !j; ['tier4', 'tier5', 'tier6', 'tier7'].forEach(k => { $(k).disabled = j; });
  lukisTh(); lukisLain(); sorok();
}
const julatSemua = a => [a, ...(a.extra || [])], teksJulat = a => julat(a).map(r => `${fT(r.from)}-${fT(r.to)}`).join(', ');
async function semakRekod() {
  const t = tarikh(); rekodHari = null; $('adaRekod').hidden = true;
  const { data } = await sb.from('ganti_rekod').select('data, oleh_nama, updated_at').eq('sekolah_id', sid).eq('tarikh', t).maybeSingle();
  if (t !== tarikh() || !data) return; rekodHari = data;
  $('adaRekod').hidden = false; $('adaRekod').innerHTML = `<span>Jadual tarikh ini sudah disimpan${data.oleh_nama ? ' oleh ' + esc(data.oleh_nama) : ''}.</span><button type="button" class="tp-btn kecil" id="paparRekod">Papar jadual</button>`;
  $('paparRekod').onclick = () => { if (R && !confirm('Jadual yang sedang dipaparkan akan ditutup. Teruskan?')) return; sorok(); REC = rekodHari.data; paparSlip(); $('kadSlip').scrollIntoView({ behavior: 'smooth' }); };
}
$('tarikh').addEventListener('change', () => { if (BASE) keluarKemas(true); if (tahan.length || jualbeli.length) { tahan = []; jualbeli = []; mesej('Permohonan dan jual beli masa dikosongkan kerana tarikh ditukar.'); } segarHari(); semakRekod(); });

// ---------- guru tidak hadir ----------
const masaAjar = n => (D.tmap[n] || []).reduce((j, x, i) => j + (x ? D.slots[i].d : 0), 0), angka = n => +n.toFixed(1);
function lukisTh() {
  const sudah = new Set(th.map(a => a.name)); $('pilihTh').innerHTML = pilihan(GURU.filter(n => !sudah.has(n)), '', 'Pilih nama guru');
  $('kiraTh').textContent = th.length; $('kiraMasa').textContent = angka(th.reduce((j, a) => j + (D.tmap[a.name] || []).reduce((q, x, i) => q + (x && (a.full || julat(a).some(r => D.slots[i].m >= minit(r.from) && D.slots[i].m < minit(r.to))) ? D.slots[i].d : 0), 0), 0));
  $('senaraiTh').innerHTML = th.map((a, i) => `<div class="sb-item" data-i="${i}"><div class="nm">${esc(a.name)}${a.base ? ' <span class="sb-tag biru">ASAL</span>' : ''}<small>${angka(masaAjar(a.name))} masa mengajar</small></div>
    <span class="sb-seg"><button type="button" data-penuh="1"${a.full ? ' class="on"' : ''}>Seharian</button><button type="button" data-penuh="0"${a.full ? '' : ' class="on"'}>Beberapa masa</button></span>
    ${a.full ? '' : julatSemua(a).map((r, x) => `<span class="sb-julat" data-x="${x}"><select data-r="from" aria-label="Dari"></select>hingga<select data-r="to" aria-label="Hingga"></select>${x ? '<button type="button" class="tp-btn kecil" data-xbuang aria-label="Buang julat masa">✕</button>' : ''}</span>`).join('') + '<button type="button" class="tp-btn kecil" data-xtambah>+ Masa</button>'}
    <input class="sebab" data-k="reason" list="sebabTh" maxlength="80" placeholder="Sebab, cth. MC" aria-label="Sebab" value="${esc(a.reason)}">
    <select class="penuh" data-k="cover" aria-label="Guru ganti"><option value="">Guru ganti: ikut sistem</option>${GURU.filter(n => n !== a.name).map(n => `<option value="${esc(n)}"${a.cover === n ? ' selected' : ''}>Semua kelas: ${esc(n)}</option>`).join('')}</select>
    <button type="button" class="tp-btn kecil bahaya" data-buang>Buang</button></div>`).join('') || '<p class="kosong">Belum ada guru ditambah.</p>';
  $('senaraiTh').querySelectorAll('.sb-julat').forEach(e => { const r = julatSemua(th[e.closest('.sb-item').dataset.i])[e.dataset.x]; for (const k of ['from', 'to']) { const x = e.querySelector(`[data-r=${k}]`); isiMasa(x, r[k], k === 'to'); r[k] = x.value; } });
}
$('pilihTh').addEventListener('change', e => { const n = e.target.value; if (!n) return; const b = sempadan(); th.push({ name: n, full: true, from: b[0], to: b.at(-1), reason: '', cover: '', extra: [] }); lukisTh(); sorok(); });
$('senaraiTh').addEventListener('click', e => {
  const k = e.target.closest('.sb-item'), t = e.target; if (!k) return; const a = th[k.dataset.i], d = t.dataset;
  if ('buang' in d) th.splice(k.dataset.i, 1); else if ('penuh' in d) { a.full = d.penuh === '1'; if (!a.full) kemasJulat(a); } else if ('xbuang' in d) a.extra.splice(t.closest('.sb-julat').dataset.x - 1, 1);
  else if ('xtambah' in d) { const b = sempadan(), i = b.indexOf(julatSemua(a).at(-1).to), m = i >= 0 && i < b.length - 1 ? i : 0; a.extra.push({ from: b[m], to: b[Math.min(m + 2, b.length - 1)] }); } else return;
  lukisTh(); sorok();
});
$('senaraiTh').addEventListener('change', e => {
  const k = e.target.closest('.sb-item'), d = e.target.dataset; if (!k) return; const a = th[k.dataset.i];
  if (d.r) { julatSemua(a)[e.target.closest('.sb-julat').dataset.x][d.r] = e.target.value; lukisTh(); sorok(); }
  else if (d.k === 'cover') { a.cover = e.target.value; sorok(); } else if (d.k === 'reason') { a.reason = e.target.value.trim(); if (R) { REC = rekod(); paparSlip(); } }
});
$('senaraiTh').addEventListener('input', e => { if (e.target.dataset.k === 'reason') th[e.target.closest('.sb-item').dataset.i].reason = e.target.value; });

// ---------- program, permohonan, jual beli ----------
const bil = (id, n) => { $(id).hidden = !n; $(id).textContent = n; }, item = (n, k, b) => `<div class="sb-item"><div class="nm">${n}<small>${k}</small></div><button type="button" class="tp-btn kecil bahaya" ${b}>Buang</button></div>`;
function lukisLain() {
  bil('bilProgram', program.length); bil('bilTahan', tahan.length); bil('bilJb', jualbeli.length);
  $('senaraiPg').innerHTML = program.map((p, i) => item(esc(p.name), `${fT(p.from)}–${fT(p.to)} · ${p.classes.length === KELAS.length ? 'semua kelas' : esc(p.classes.join(', '))} · ${p.free ? 'guru dibebaskan' : 'guru bertugas bersama program'}`, `data-i="${i}"`)).join('');
  $('senaraiTahan').innerHTML = tahan.map((h, i) => item(esc(h.name), `${fT(h.from)}–${fT(h.to)}${h.reason ? ' · ' + esc(h.reason) : ''}`, `data-i="${i}"`)).join('');
  $('senaraiJb').innerHTML = jualbeli.map((w, i) => { const k = []; (D.tmap[w.taker] || []).forEach((x, q) => { if (x?.swapFrom === w.owner && x.a === q) k.push(`${x.class} ${sj(x.subject)} (${fT(D.slots[x.a].start)})`); }); return item(`${esc(w.owner)} → ${esc(w.taker)}`, `${fT(w.from)}–${fT(w.to)} · ${k.length ? esc(k.join(', ')) : 'tiada kelas dipindahkan'} · guru asal ${w.ownerFree ? 'boleh' : 'tidak'} diberi teach-in`, `data-i="${i}"`); }).join('');
}
for (const [id, a, s2] of [['senaraiPg', () => program, 0], ['senaraiTahan', () => tahan, 0], ['senaraiJb', () => jualbeli, 1]]) $(id).addEventListener('click', e => { const i = e.target.dataset.i; if (i == null) return; a().splice(i, 1); if (s2) segarHari(); else { lukisLain(); sorok(); } });
$('pgKelas').innerHTML = KELAS.map(k => `<label><input type="checkbox" value="${esc(k)}">${esc(k)}</label>`).join('');
const cipSemua = v => $('pgKelas').querySelectorAll('input').forEach(x => { x.checked = v; });
$('pgSemua').addEventListener('click', () => cipSemua(true)); $('pgKosong').addEventListener('click', () => cipSemua(false));
$('pgTambah').addEventListener('click', () => {
  const k = [...$('pgKelas').querySelectorAll(':checked')].map(x => x.value), from = $('pgDari').value, to = $('pgHingga').value;
  if (!k.length) return mesej('Pilih sekurang-kurangnya satu kelas.'); if (minit(to) <= minit(from)) return mesej('Masa tamat mesti selepas masa mula.');
  program.push({ name: $('pgNama').value.trim() || 'Program', from, to, classes: k, free: document.querySelector('[name=pgBebas]:checked').value === '1' }); $('pgNama').value = ''; cipSemua(false); lukisLain(); sorok();
});
$('thTambah').addEventListener('click', () => {
  const name = $('thGuru').value, from = $('thDari').value, to = $('thHingga').value; if (!name) return mesej('Pilih guru dahulu.'); if (minit(to) <= minit(from)) return mesej('Masa tamat mesti selepas masa mula.');
  tahan.push({ name, from, to, reason: $('thSebab').value.trim() }); $('thGuru').value = $('thSebab').value = ''; lukisLain(); sorok();
});
$('jbTambah').addEventListener('click', () => {
  const owner = $('jbAsal').value, taker = $('jbAmbil').value, from = $('jbDari').value, to = $('jbHingga').value;
  if (!owner || !taker) return mesej('Pilih guru asal dan guru yang mengambil alih.'); if (owner === taker) return mesej('Pilih dua guru yang berbeza.'); if (minit(to) <= minit(from)) return mesej('Masa tamat mesti selepas masa mula.');
  const q = D.slots.flatMap((p, i) => p.m >= minit(from) && p.m < minit(to) && D.tmap[owner]?.[i] ? [i] : []); if (!q.length) return mesej(`${pendek(owner)} tiada kelas pada masa itu.`);
  const t = q.find(i => D.tmap[taker]?.[i]); if (t != null) return mesej(`${pendek(taker)} juga mengajar pada ${fT(D.slots[t].start)}. Pilih masa lain.`);
  jualbeli.push({ owner, taker, from, to, ownerFree: $('jbBebas').checked }); $('jbAsal').value = $('jbAmbil').value = ''; $('jbBebas').checked = false; segarHari();
});
function isiGuru() { for (const id of ['thGuru', 'jbAsal', 'jbAmbil']) $(id).innerHTML = pilihan(GURU, $(id).value, 'Pilih nama guru'); $('oleh').innerHTML = pilihan(GURU, $('oleh').value || saya, 'Pilih nama guru'); senaraiNama(); }
$('oleh').addEventListener('change', () => { if (R) { REC = rekod(); paparSlip(); } });

// ---------- jana ----------
function sorok() { R = REC = null; for (const k of ['kadSlip', 'kadSenarai', 'kadGrid']) $(k).hidden = true; }
const mulaMinggu = s.sekolah.kumpulan === 'A' ? 0 : 1, awalMinggu = t => tambahHari(t, -((hariDari(t) - mulaMinggu + 7) % 7));
$('btnJana').addEventListener('click', async () => {
  if (!D.slots.length) return mesej('Tiada jadual pada hari ini. Jika sekolah ganti, admin atau penyelaras perlu menetapkannya dalam tab Tetapan.');
  if (!th.length && !D.lepas.length) return mesej('Tambah sekurang-kurangnya seorang guru tidak hadir.');
  if (!$('oleh').value) { mesej('Pilih nama guru yang menyediakan jadual.'); return $('oleh').focus(); }
  if (th.some(a => !a.full && julat(a).some(r => minit(r.to) <= minit(r.from)))) return mesej('Semak masa tidak hadir: masa tamat mesti selepas masa mula.');
  const b = $('btnJana'), t = tarikh(), minggu = {}; let hariRekod = 0; b.disabled = true; b.textContent = 'Menjana…';
  if ($('weekFair').checked) {
    const a = awalMinggu(t), { data, error } = await sb.from('ganti_rekod').select('tarikh, data').eq('sekolah_id', sid).gte('tarikh', a).lte('tarikh', tambahHari(a, 6)).neq('tarikh', t);
    if (error) mesej('Rekod minggu ini tidak dapat dibaca. Jadual dijana tanpa keutamaan mingguan.');
    for (const r of data ?? []) { hariRekod++; for (const i of r.data.items) if (i.kind === 'ganti' && i.relief) minggu[i.relief] = (minggu[i.relief] || 0) + 1; }
  }
  await new Promise(r => setTimeout(r, 20)); b.disabled = false; b.textContent = 'Jana jadual'; if (t !== tarikh()) return;
  let set = tetapanKini(); if (D.hari === 5) set = { ...set, tier4: 0, tier5: 0, tier6: 0, tier7: 0, jumaat: true };
  E = enjin({ D, guru: GURU, absents: th, programs: program, holds: tahan, swaps: jualbeli, sekatan: SEKATAN.map(k => ({ teacher: namaId[k.guru_id], hari: k.hari, date: k.tarikh, from: jm(k.mula), to: jm(k.tamat), reason: k.sebab })), admins: pentadbir, flex: fleksibel, tarikh: t, BASE, minggu, mengajarKelas });
  R = { ...E.jana(set), hariRekod }; REC = rekod(); papar(); $('kadSlip').scrollIntoView({ behavior: 'smooth' });
  if (R.set.weekDropped) mesej('Keutamaan mingguan diabaikan supaya lebih banyak masa dapat diisi.'); else if (R.set.weekSoft) mesej('Keutamaan mingguan dilonggarkan supaya lebih banyak masa dapat diisi.');
});
function barisTetapan(t) {
  const ya = v => v ? 'Ya' : 'Tidak';
  return [`Had teach-in: 2 masa ke bawah → ${t.tier2}, 3 → ${t.tier3}, 4 → ${t.tier4}, 5 → ${t.tier5}, 6 → ${t.tier6}, 7 ke atas → ${t.tier7}${t.jumaat ? ' (had hari Jumaat)' : ''}`,
    `Guru fleksibel: ${t.flexMax ? `maksimum ${t.flexMax} masa` : 'tidak dilibatkan'}`, `Pentadbir: ${t.adm ? `maksimum ${t.adm} masa` : 'tidak dilibatkan'}`, `Elak 3 masa berturut-turut: ${ya(t.noConsec)}`, `Elak bersambung kelas sendiri: ${ya(t.noAdjacent)}`, `Elak teach-in berturut-turut: ${ya(t.noReliefRun)}`,
    `Utamakan guru belum teach-in minggu ini: ${t.weekDropped ? 'diabaikan kerana masa tidak dapat diisi' : t.weekSoft ? 'dilonggarkan kerana masa tidak dapat diisi' : ya(t.weekFair)}`, `Kolaborasi boleh dipecahkan: ${ya(t.splitKolab)}`];
}
// Rekod = sumber tunggal untuk slip, teks WhatsApp, PDF dan paparan mingguan
function rekod() {
  return { date: tarikh(), hari: D.sebenar, ikut: D.hari, preparedBy: $('oleh').value, revision: BASE ? (BASE.rec.revision || 0) + 1 : 1, mode: BASE?.mode || 'baru', settings: { ...R.set, lines: barisTetapan(R.set) },
    programs: structuredClone(program), holds: structuredClone(tahan), swaps: structuredClone(jualbeli), absents: th.map(a => ({ name: a.name, reason: a.reason, full: a.full, from: a.from, to: a.to, extra: a.full ? [] : structuredClone(a.extra), cover: a.cover, base: !!a.base })),
    items: R.needs.map(n => ({ start: n.start, end: n.end, class: n.class, subject: n.subject, absent: [...n.absent], relief: n.relief || '', kind: E.jenis(n), note: n.program?.name || '', partners: n.kolab ? n.partners : [], mentor: !!n.byMentor, added: !!n.added, prev: n.prevRelief || '',
      lepas: n.lepas ? { teacher: n.lepas.teacher, reason: n.lepas.reason } : null, dari: n.releasedFrom || '', rakan: n.releasedFrom ? (E.rakan(n.relief, n.a) || []).filter(x => x !== n.relief) : [] })) };
}
const petik = () => BASE?.mode === 'semula' ? 'BERUBAH' : 'TAMBAHAN';
const labelItem = i => i.kind === 'program' ? i.note.toUpperCase() : i.kind === 'kolab' ? 'KOLABORASI – ' + i.partners.map(p => `${gelar(p)} ${ATAS(p)}`).join(', ') : i.kind === 'ganti' ? `${gelar(i.relief)} ${ATAS(i.relief)}${i.mentor ? ' (GURU ASAL)' : ''}` : 'TIADA GURU';
function kumpulan(rec) {
  const o = rec.absents.map(a => ({ name: a.name, base: a.base, why: [a.reason?.toUpperCase(), a.full ? '' : `(${teksJulat(a)})`].filter(Boolean).join(' '), items: rec.items.filter(i => i.absent.includes(a.name) && !i.lepas) })), lp = {};
  for (const i of rec.items) if (i.lepas) (lp[i.lepas.teacher] ??= []).push(i);
  for (const t of Object.keys(lp).sort()) o.push({ name: t, why: `DIBEBASKAN DARIPADA ${[...new Set(lp[t].map(i => `${i.class} ${sj(i.subject)}`))].join(', ')}${lp[t][0].lepas.reason ? ` (${lp[t][0].lepas.reason.toUpperCase()})` : ''}`, items: lp[t] });
  return o;
}
const TENTANG = 'Guru berikut dilepaskan buat sementara waktu daripada kelas kolaborasi untuk melaksanakan teach-in. Pengajaran di kelas itu diteruskan oleh guru pasangan. Kerjasama semua guru amat dihargai.';
const nm = n => { const g = gelar(n); return g[0] + g.slice(1).toLowerCase() + ' ' + pendek(n); };
const makluman = rec => rec.items.filter(i => i.dari).map(i => `${fT(i.start)}-${fT(i.end)}: ${nm(i.relief)} dilepaskan daripada kelas ${i.dari} untuk teach-in di kelas ${i.class}. Kelas ${i.dari} diteruskan oleh ${i.rakan.map(nm).join(' dan ') || 'guru pasangan'}.`);
const hariRekod = r => HARI[r.hari] + (r.ikut !== r.hari ? ` (jadual ${HARI[r.ikut]})` : '');

function papar() { paparSlip(); paparTukar(); paparGrid(); $('kadSenarai').hidden = $('kadGrid').hidden = false; }
function paparSlip() {
  const r = REC, k = j => r.items.filter(i => i.kind === j).length, f = (n, l, c = '') => `<div class="${c}"><b>${n}</b><span>${l}</span></div>`;
  $('kadSlip').hidden = false; $('tajukSlip').textContent = `Jadual teach-in · ${Hari(r.hari)}, ${fD(r.date)}`; $('statusSimpan').hidden = true;
  $('btnSimpan').hidden = $('btnCetakGrid').hidden = !R;
  $('angka').innerHTML = f(r.items.length, 'masa perlu diganti') + f(k('ganti'), 'diisi guru ganti', 'ok') + f(k('program'), 'dalam program') + f(k('kolab'), 'kolaborasi') + f(k('tiada'), 'tidak terisi', k('tiada') ? 'tak' : '') + f(new Set(r.items.filter(i => i.relief).map(i => i.relief)).size, 'guru terlibat');
  const h = R?.hint; $('petua').hidden = !h;
  if (h) { $('petua').innerHTML = `<span>Masih ada masa tanpa guru. Jika had guru <b>6 masa</b> dibuka kepada 1 masa, <b>${h.gain} masa lagi</b> boleh diisi${h.full ? ', iaitu semuanya' : ''}${h.fresh ? `. ${h.fresh} guru yang belum teach-in minggu ini boleh membantu` : ''}.</span><button type="button" class="tp-btn kecil" id="buka6">Buka had dan jana semula</button>`; $('buka6').onclick = () => { $('tier6').value = '1'; $('btnJana').click(); }; }
  $('slips').innerHTML = kumpulan(r).map(g => `<div class="slip"><table class="slip-t"><tr><th colspan="3" class="ttl">TEACH-IN ${esc(SEK)}</th></tr><tr><th class="lab">NAMA GURU</th><td colspan="2">${esc(g.name.toUpperCase())}</td></tr><tr><th class="lab">TARIKH</th><td colspan="2">${fD(r.date)}</td></tr><tr><th class="lab">HARI</th><td colspan="2">${HARI[r.hari]}</td></tr><tr><th class="lab">SEBAB</th><td colspan="2">${esc(g.why)}</td></tr><tr><th>GURU GANTI</th><th>MASA</th><th>KELAS / MP</th></tr>
    ${g.items.map(i => `<tr><td class="${i.kind === 'tiada' ? 'tiada' : ''}${i.added ? ' tambah' : ''}">${esc(labelItem(i))}</td><td class="m">${fT(i.start)}-${fT(i.end)}</td><td class="k">${esc(`${i.class} ${sj(i.subject)}`)}</td></tr>`).join('') || '<tr><td colspan="3" class="m">Tiada kelas perlu diganti</td></tr>'}</table></div>`).join('');
  const m = makluman(r); $('makluman').innerHTML = m.length ? `<b>MAKLUMAN: KELAS KOLABORASI</b><br>${TENTANG}<ul>${m.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  $('disediakan').innerHTML = `Jadual teach-in disediakan oleh: <b>${esc((r.preparedBy || '').toUpperCase())}</b>`;
}
function paparTukar() {
  $('tukar').innerHTML = '<thead><tr><th>Masa</th><th>Kelas</th><th>Guru tidak hadir</th><th>Guru ganti</th></tr></thead><tbody>' + (R.needs.map((n, k) => {
    const tag = (t, c = '') => ` <span class="sb-tag ${c}">${esc(t)}</span>`; let sel;
    if (n.program) sel = tag('PROGRAM', 'ungu') + ' ' + esc(n.program.name); else if (n.kolab) sel = tag('KOLABORASI', 'kuning') + ' maklumkan ' + esc(n.partners.join(', ')); else if (n.byMentor) sel = tag('GURU ASAL', 'biru') + ' ' + esc(n.relief);
    else sel = `<select data-n="${k}" aria-label="Guru ganti ${esc(n.class)} ${n.start}"><option value="">TIADA GURU</option>${E.pilihan(n, R).map(x => `<option value="${esc(x.name)}"${x.name === n.relief ? ' selected' : ''}>${esc(x.name)} (${x.load} masa${x.flex ? ', fleksibel' : x.adm ? ', pentadbir' : ''}${R.set.weekFair ? `, ${x.week} teach-in minggu ini` : ''}${x.released ? ', dilepaskan dari kolaborasi' : ''}${x.reason ? ': ' + esc(x.reason) : ''})</option>`).join('')}</select>`;
    return `<tr class="${E.jenis(n) === 'tiada' ? 'kosongan' : ''}"><td><b>${fT(n.start)}–${fT(n.end)}</b></td><td><b>${esc(n.class)}</b> ${esc(sj(n.subject))}</td><td>${esc(n.absent.map(pendek).join(', '))}${n.releasedFrom ? tag('dilepaskan dari ' + n.releasedFrom) : ''}${n.lepas ? tag('pelepasan kelas') : ''}${n.byCover ? tag('guru ganti penuh') : ''}${n.added ? tag(petik(), 'kuning') : ''}${n.prevRelief ? tag('asal: ' + pendek(n.prevRelief)) : ''}</td><td>${sel}</td></tr>`;
  }).join('') || '<tr><td colspan="4">Guru yang dipilih tiada kelas pada masa itu.</td></tr>') + '</tbody>';
}
$('tukar').addEventListener('change', e => { const k = e.target.dataset.n; if (k == null) return; E.tukar(R.needs[k], R.st, e.target.value); REC = rekod(); papar(); });

function paparGrid() {
  const P = D.slots, gi = {}, ti = {}, TH = new Set(th.map(a => a.name)), st = R.st; for (const n of R.needs) { for (let i = n.a; i < n.b; i++) { if (n.relief) gi[n.relief + i] = n; for (const a of n.absent) ti[a + i] = n; } }
  const susun = [...GURU].sort((a, b) => TH.has(b) - TH.has(a) || !!st.relief[b].length - !!st.relief[a].length);
  $('grid').innerHTML = `<thead><tr><th class="tn">Guru</th>${P.map(p => `<th>${fT(p.start)}</th>`).join('')}<th>Asal</th><th>Ganti</th><th>Jum</th></tr></thead><tbody>` + susun.map(t => {
    const k = E.K[t], sel = i => { // [kunci gabungan, kelas CSS, teks, kecil, penerangan]
      if (P[i].brk) return ['r', 'c-rehat', '', '', 'Rehat'];
      const n = gi[t + i], x = D.tmap[t]?.[i], m = ti[t + i], kx = x && `${x.a}-${x.class}`;
      if (n) return ['g' + n.key, n.added ? 'c-tambah' : 'c-ganti', n.class, sj(n.subject), `${n.added ? petik() + ': ' : ''}Ganti ${n.absent.join(', ')}`];
      if (x && k.th[i]) return ['t' + kx, m?.program ? 'c-prog' : m?.kolab ? 'c-kolab' : 'c-th', x.class, m?.program ? 'PROG' : m?.kolab ? 'KOLAB' : m?.relief ? pendek(m.relief).slice(0, 8) : 'KOSONG', m?.relief ? 'Diganti ' + m.relief : ''];
      if (D.lepas.some(l => l.teacher === t && l.a <= i && i < l.b)) return ['l', 'c-tahan', '', 'LEPAS', 'Dibebaskan daripada kelas'];
      if (x && k.bebas[i]) return ['p' + kx, 'c-prog', x.class, 'PROG', 'Dibebaskan: ' + k.bebas[i].name];
      if (x) return ['a' + kx, x.swapFrom ? 'c-jb' : 'c-ajar', x.class, sj(x.subject), x.swapFrom ? 'Jual beli: kelas ' + x.swapFrom : ''];
      if (k.th[i]) return ['o', 'c-off', '', '', 'Tidak hadir']; if (k.tahan[i]) return ['h', 'c-tahan', '', 'MOHON', k.tahan[i].reason || ''];
      if (admin && k.sekat[i]) return ['s', 'c-sekat', '', 'SEKAT', k.sekat[i].reason || '']; return ['', '', '', '', ''];
    };
    let h = ''; for (let i = 0; i < P.length;) { const c = sel(i); let j = i + 1; while (c[0] && j < P.length && sel(j)[0] === c[0]) j++; h += `<td${j - i > 1 ? ` colspan="${j - i}"` : ''} class="${c[1]}"${c[4] ? ` title="${esc(c[4])}"` : ''}>${esc(c[2])}${c[3] ? `<small>${esc(c[3])}</small>` : ''}</td>`; i = j; }
    const g = st.relief[t].length; return `<tr class="${TH.has(t) ? 'th' : ''}"><td class="tn" title="${esc(t)}">${esc(t)}${fleksibel.has(t) ? ' (F)' : pentadbir.has(t) ? ' (P)' : D.mentorOf[t] ? ' (PR)' : ''}</td>${h}<td class="jum">${E.beban(t)}</td><td class="jum${g ? ' ada' : ''}">${g || '–'}</td><td class="jum">${TH.has(t) ? '–' : E.beban(t) + g}</td></tr>`;
  }).join('') + '</tbody>';
  $('cetakGrid').innerHTML = `<b>Jadual guru ganti ${esc(s.sekolah.nama)}</b> · ${Hari(D.sebenar)}, ${fD(tarikh())} · ${th.length} guru tidak hadir`;
}

// ---------- kemas kini jadual ----------
function keluarKemas(senyap) { BASE = null; $('modKemas').hidden = true; th.forEach(a => { a.base = false; }); if (!senyap) { lukisTh(); sorok(); } }
function jalurKemas() {
  const t = BASE.mode === 'tambah'; $('modKemas').hidden = false;
  $('modKemas').innerHTML = `<span><b>${t ? 'Tambah guru, jadual asal dikekalkan.' : 'Semua masa akan disusun semula.'}</b> ${t ? 'Tambah guru yang perlu keluar dan masanya, kemudian tekan Jana jadual. Tugasan baharu ditanda TAMBAHAN.' : 'Ubah senarai jika perlu, kemudian tekan Jana jadual. Tugasan yang berbeza ditanda BERUBAH.'}</span><button type="button" class="tp-btn kecil" id="kemasTukar">${t ? 'Tukar ke susun semula' : 'Tukar ke tambah guru'}</button><button type="button" class="tp-btn kecil" id="kemasKeluar">Batal</button>`;
  $('kemasKeluar').onclick = () => keluarKemas(false); $('kemasTukar').onclick = () => { BASE.mode = t ? 'semula' : 'tambah'; jalurKemas(); sorok(); };
}
function mulaKemas(mode) {
  const rec = R ? rekod() : rekodHari?.data; if (!rec) return mesej('Tiada jadual dipaparkan atau disimpan bagi tarikh ini. Tekan Jana jadual seperti biasa.');
  if (!R) {
    if (th.length && !confirm('Senarai guru tidak hadir sekarang akan diganti dengan jadual yang disimpan. Teruskan?')) return;
    const b = sempadan(), ada = n => GURU.includes(n);
    th = rec.absents.filter(a => ada(a.name)).map(a => ({ ...a, from: a.full ? b[0] : a.from, to: a.full ? b.at(-1) : a.to, extra: structuredClone(a.extra || []), cover: ada(a.cover) ? a.cover : '' }));
    tahan = rec.holds.filter(h => ada(h.name)); jualbeli = rec.swaps.filter(w => ada(w.owner) && ada(w.taker)); program = structuredClone(rec.programs); if (ada(rec.preparedBy)) $('oleh').value = rec.preparedBy;
  }
  BASE = { rec, mode, map: Object.fromEntries(rec.items.map(i => [i.class + '@' + i.start, i])) }; th.forEach(a => { a.base = true; });
  segarHari(); jalurKemas(); $('modKemas').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('btnTambah').addEventListener('click', () => mulaKemas('tambah')); $('btnSemula').addEventListener('click', () => mulaKemas('semula'));

// ---------- simpan, salin, PDF, cetak ----------
const status = (t, c = '') => { const e = $('statusSimpan'); e.hidden = false; e.className = 'sb-info tak-cetak ' + c; e.innerHTML = `<span>${t}</span>`; };
const noMinggu = t => mingguSekolah(takwim, t, mulaMinggu)?.minggu, namaMinggu = t => { const m = noMinggu(t); return m ? `MINGGU ${m}` : `MINGGU ${fD(awalMinggu(t))}`; };
$('btnSimpan').addEventListener('click', async () => {
  if (!R) return; const b = $('btnSimpan'), rec = REC; b.disabled = true;
  // rekod mungkin baru disimpan oleh guru lain
  const { data: kini } = await sb.from('ganti_rekod').select('updated_at, oleh_nama').eq('sekolah_id', sid).eq('tarikh', rec.date).maybeSingle();
  if (kini && kini.updated_at !== rekodHari?.updated_at && !confirm(`Jadual tarikh ini baru sahaja disimpan${kini.oleh_nama ? ' oleh ' + kini.oleh_nama : ''}. Gantikan dengan jadual anda?`)) { b.disabled = false; return; }
  const { data, error } = await sb.from('ganti_rekod').upsert({ sekolah_id: sid, tarikh: rec.date, data: rec }).select('data, oleh_nama, updated_at').single(); b.disabled = false;
  if (error) return status('Rekod gagal disimpan: ' + esc(error.message), 'merah');
  if (rec.date === tarikh()) { await semakRekod(); if (!rekodHari) rekodHari = data; } mgCache = {}; status('Rekod disimpan. Semua guru sekolah boleh melihatnya di sini dan dalam Rekod minggu.', 'hijau');
});
$('btnSalin').addEventListener('click', async () => {
  const r = REC, L = [`*TEACH-IN ${SEK}*`, `${HARI[r.hari]}, ${fD(r.date)}`], br = i => `${fT(i.start)}-${fT(i.end)} | ${i.class} ${sj(i.subject)} → ${labelItem(i)}`;
  if (r.mode !== 'baru') L[0] = `*KEMAS KINI TEACH-IN ${SEK}*`; if (r.mode === 'semula') L.push('_Jadual ini menggantikan jadual teach-in sebelum ini._');
  if (r.mode === 'tambah') {
    const b = kumpulan(r).filter(g => g.base === false); if (b.length) L.push('', '*Guru tidak hadir (tambahan):*', ...b.map(g => `• ${g.name.toUpperCase()}${g.why ? ': ' + g.why : ''}`));
    const a = r.items.filter(i => i.added); L.push('', '*Tugasan teach-in tambahan:*', ...(a.length ? a.map(i => br(i) + (i.prev ? ` (menggantikan ${ATAS(i.prev)})` : '')) : ['Tiada perubahan.']));
  } else for (const g of kumpulan(r)) L.push('', `*${g.name.toUpperCase()}*${g.why ? ' ' + (g.why.startsWith('(') ? g.why : '— ' + g.why) : ''}`, ...(g.items.length ? g.items.map(i => br(i) + (r.mode === 'semula' && i.added ? ` _(BERUBAH${i.prev ? ', asal: ' + ATAS(i.prev) : ''})_` : '')) : ['Tiada kelas perlu diganti']));
  if (r.preparedBy) L.push('', 'Disediakan oleh: ' + r.preparedBy);
  try { await navigator.clipboard.writeText(L.join('\n')); mesej('Teks disalin. Tampal di WhatsApp.'); } catch { const a = document.createElement('textarea'); a.value = L.join('\n'); document.body.append(a); a.select(); mesej(document.execCommand('copy') ? 'Teks disalin.' : 'Teks tidak dapat disalin.'); a.remove(); }
});
let pustaka; const skrip = u => new Promise((y, t) => { const e = document.createElement('script'); e.src = u; e.onload = y; e.onerror = () => t(new Error('Pustaka PDF gagal dimuatkan. Semak internet.')); document.head.append(e); });
async function binaPdf(r) {
  await (pustaka ??= skrip('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js').then(() => skrip('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js')).catch(e => { pustaka = null; throw e; }));
  const d = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), M = 15, W = 180, T = (content, x = {}) => ({ content, styles: { fontStyle: 'bold', halign: 'center' }, ...x }), dua = c => ({ content: c, colSpan: 2, styles: { halign: 'left' } }); let y = M;
  for (const g of kumpulan(r)) {
    d.autoTable({ startY: y, theme: 'grid', margin: M, pageBreak: 'avoid', styles: { font: 'helvetica', fontSize: 10, textColor: 0, lineColor: 0, lineWidth: .2, fillColor: false, cellPadding: { vertical: 1.3, horizontal: 2 }, valign: 'middle' }, columnStyles: { 0: { cellWidth: W * .48 }, 1: { cellWidth: W * .2, halign: 'center' }, 2: { cellWidth: W * .32, halign: 'center' } },
      body: [[T(`TEACH-IN ${SEK}`, { colSpan: 3 })], [T('NAMA GURU'), dua(g.name.toUpperCase())], [T('TARIKH'), dua(fD(r.date))], [T('HARI'), dua(HARI[r.hari])], [T('SEBAB'), dua(g.why)], [T('GURU GANTI'), T('MASA'), T('KELAS / MP')],
        ...(g.items.length ? g.items.map(i => [labelItem(i).replace('–', '-'), `${fT(i.start)}-${fT(i.end)}`, `${i.class} ${sj(i.subject)}`]) : [[{ content: 'Tiada kelas perlu diganti', colSpan: 3, styles: { halign: 'center' } }]])] });
    y = d.lastAutoTable.finalY + 8;
  }
  d.setFont('helvetica', 'normal').setFontSize(9.5); const m = makluman(r);
  if (m.length) { const a = [...d.splitTextToSize(TENTANG, W - 6), ...m.flatMap(x => d.splitTextToSize('• ' + x, W - 6))], h = 10 + a.length * 4.3; if (y + h > 280) { d.addPage(); y = M; } d.rect(M, y, W, h); d.setFont('helvetica', 'bold').text('MAKLUMAN: KELAS KOLABORASI', M + 3, y + 5.5); d.setFont('helvetica', 'normal').text(a, M + 3, y + 10.5); y += h + 8; }
  if (y > 280) { d.addPage(); y = M; } d.setFontSize(10).text(`Jadual teach-in disediakan oleh: ${(r.preparedBy || '').toUpperCase()}`, M, y);
  return { blob: d.output('blob'), nama: `${fD(r.date)} ${HARI[r.hari]}.pdf` };
}
$('btnPdf').addEventListener('click', async () => { try { const { blob, nama } = await binaPdf(REC), a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'Teach-in ' + nama; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); } catch (e) { status(esc(e.message), 'merah'); } });
$('btnDrive').addEventListener('click', async () => {
  if (R && rekodHari?.data !== REC && JSON.stringify(rekodHari?.data?.items) !== JSON.stringify(REC.items)) return status('Tekan Simpan rekod dahulu supaya jadual ini tidak hilang.', 'kuning');
  $('btnDrive').disabled = true; status('Menyimpan ke Google Drive…');
  try { const h = await keDrive({ ...await binaPdf(REC), folder: ['TEACH IN', namaMinggu(REC.date)], emel: s.user.email }); if (h) status(`PDF disimpan dalam TEACH IN / ${namaMinggu(REC.date)}. <a href="${esc(h.pautan)}" target="_blank" rel="noopener">Buka fail</a>`, 'hijau'); }
  catch (e) { status(`Tidak dapat menyimpan ke Google Drive (${esc(e.message)}). Muat turun PDF sebagai ganti.`, 'merah'); } $('btnDrive').disabled = false;
});
function cetak(jenis) { let g = $('gayaCetak'); if (!g) { g = document.createElement('style'); g.id = 'gayaCetak'; document.head.append(g); } g.textContent = `@media print{@page{size:A4 ${jenis === 'slip' ? 'portrait;margin:12mm' : 'landscape;margin:7mm'}}}`; document.body.classList.remove('cetak-slip', 'cetak-grid'); document.body.classList.add('cetak-' + jenis); print(); }
$('btnCetak').addEventListener('click', () => cetak('slip')); $('btnCetakGrid').addEventListener('click', () => cetak('grid')); $('mgCetak').addEventListener('click', () => cetak('grid'));

// ---------- rekod minggu ----------
let mgCache = {}, mgSedia = false;
async function mulaMg() {
  if (!mgSedia) {
    mgSedia = true; const kini = awalMinggu(iso(new Date())), { data } = await sb.from('ganti_rekod').select('tarikh').eq('sekolah_id', sid).order('tarikh', { ascending: false }).limit(400);
    const m = [...new Set([kini, awalMinggu(tarikh()), ...(data ?? []).map(r => awalMinggu(r.tarikh))])].sort().reverse(), ada = new Set((data ?? []).map(r => awalMinggu(r.tarikh)));
    $('mgPilih').innerHTML = m.map(a => { const n = [0, 1, 2, 3, 4].map(k => noMinggu(tambahHari(a, k))).find(Boolean); return `<option value="${a}">${n ? `Minggu ${n}: ` : ''}${fD(a)} – ${fD(tambahHari(a, 4))}${ada.has(a) ? '' : ' (tiada rekod)'}</option>`; }).join(''); $('mgPilih').value = ada.has(kini) || !ada.size ? kini : m.find(a => ada.has(a));
  }
  const a = $('mgPilih').value;
  if (!mgCache[a]) { const { data, error } = await sb.from('ganti_rekod').select('tarikh, data, oleh_nama').eq('sekolah_id', sid).gte('tarikh', a).lte('tarikh', tambahHari(a, 6)); if (error) { $('mgMesej').hidden = false; $('mgMesej').textContent = 'Rekod tidak dapat dimuatkan: ' + error.message; return; } mgCache[a] = Object.fromEntries(data.map(r => [r.tarikh, r])); }
  if (a === $('mgPilih').value) lukisMg(a, mgCache[a]);
}
function lukisMg(a, rec) {
  const hari = [0, 1, 2, 3, 4, 5, 6].map(k => tambahHari(a, k)).filter(t => rec[t] || sekGanti(t) || HARISEK.includes(hariDari(t))), M = {}, sel = n => M[n] ??= hari.map(() => ({ th: '', items: [] })); GURU.forEach(sel);
  let masa = 0, tak = 0; hari.forEach((t, k) => { const r = rec[t]?.data; if (!r) return; for (const x of r.absents) { sel(x.name)[k].th = (x.reason || 'TH').toUpperCase() + (x.full ? '' : ` (${teksJulat(x)})`); tak++; } for (const i of r.items) if (i.kind === 'ganti' && i.relief) { sel(i.relief)[k].items.push(i); masa++; } });
  const jum = Object.fromEntries(Object.keys(M).map(n => [n, M[n].reduce((j, c) => j + c.items.length, 0)])), nama = Object.keys(M).sort((p, q) => ($('mgSusun').value === 'jumlah' ? jum[q] - jum[p] : 0) || p.localeCompare(q)), ada = hari.filter(t => rec[t]).length;
  $('mgAngka').innerHTML = [[`${ada}/${hari.length}`, 'hari direkod'], [masa, 'masa teach-in'], [nama.filter(n => jum[n]).length, 'guru terlibat'], [tak, 'ketidakhadiran']].map(([n, l]) => `<div><b>${n}</b><span>${l}</span></div>`).join('');
  $('mgMesej').hidden = !!ada; $('mgMesej').textContent = 'Belum ada rekod untuk minggu ini. Rekod muncul selepas Simpan rekod ditekan dalam tab Jana.';
  $('cetakMinggu').innerHTML = `<b>Rekod teach-in ${esc(s.sekolah.nama)}</b> · ${esc($('mgPilih').selectedOptions[0].textContent)}`;
  $('mgGrid').innerHTML = `<thead><tr><th class="tn">Guru</th>${hari.map(t => `<th>${Hari(hariDari(t))}${sekGanti(t) ? ' (ganti)' : ''}<br>${fD(t)}</th>`).join('')}<th>Jumlah</th></tr></thead><tbody>` + nama.map(n => `<tr><td class="tn" title="${esc(n)}">${esc(n)}</td>${M[n].map((c, k) => !rec[hari[k]] ? '<td class="c-tiada"></td>' : `<td class="${c.items.length ? 'c-ganti' : c.th ? 'c-th' : ''}" title="${esc(c.items.map(i => `${fT(i.start)}-${fT(i.end)} ${i.class} ${sj(i.subject)}, ganti ${i.absent.join(', ')}`).join('\n'))}">${c.items.length || ''}${c.items.length ? `<small>${esc([...new Set(c.items.map(i => i.class))].join(', '))}</small>` : ''}${c.th ? `<small>${esc(c.th)}</small>` : ''}</td>`).join('')}<td class="jum${jum[n] ? ' ada' : ''}">${jum[n] || '–'}</td></tr>`).join('') + '</tbody>';
  $('mgTetapan').innerHTML = hari.filter(t => rec[t]).map(t => { const r = rec[t]; return `<details class="lipat"><summary>${Hari(hariDari(t))}: disediakan oleh ${esc(r.data.preparedBy || '-')}</summary><div class="dalam"><p class="sb-nota">Disimpan oleh ${esc(r.oleh_nama || '-')}${r.data.revision > 1 ? ` · kemas kini ke-${r.data.revision - 1}` : ''}</p><ul class="sb-nota">${(r.data.settings?.lines || []).map(l => `<li>${esc(l)}</li>`).join('')}</ul></div></details>`; }).join('');
}
$('mgPilih').addEventListener('change', mulaMg); $('mgSusun').addEventListener('change', mulaMg);

// ---------- tetapan (admin & penyelaras) ----------
const kelasGuru = n => { const o = {}; for (const w of WAKTU) if (w.guru === n) { const k = w.kelas + '|' + w.subjek; o[k] = (o[k] || 0) + (minit(w.tamat) - minit(w.mula)) / MASA; } return Object.entries(o).sort(); };
const guruJadual = [...new Set(WAKTU.map(w => w.guru))].sort((a, b) => a.localeCompare(b));
const buang = (id, kerja) => $(id).addEventListener('click', async e => { const k = e.target.dataset.id; if (!k || !confirm('Buang tetapan ini?')) return; const { error } = await kerja(k); if (error) return mesej('Gagal dibuang: ' + error.message); await segarTetapan(); });
async function segarTetapan() { await muatTetapan(); senaraiGuru(); isiGuru(); lukisTetapan(); segarHari(); }
const simpan = async (b, q, siap) => { $(b).disabled = true; const { error } = await q; $(b).disabled = false; if (error) return mesej('Gagal disimpan: ' + error.message); siap?.(); await segarTetapan(); mesej('Disimpan.'); };
function lukisTetapan() {
  const x = (n, k, id) => `<div class="sb-item"><div class="nm">${n}<small>${k}</small></div><button type="button" class="tp-btn kecil bahaya" data-id="${id}">Buang</button></div>`, tempoh = k => k.mula || k.tamat ? `${k.mula ? fD(k.mula) : 'mula'} hingga ${k.tamat ? fD(k.tamat) : 'seterusnya'}` : 'sentiasa', kl = k => esc(k.kelas.map(c => `${c.class} ${sj(c.subject)}`).join(', '));
  $('senaraiSg').innerHTML = SEKGANTI.map(g => x(`${fD(g.tarikh)} (${Hari(hariDari(g.tarikh))})`, `jadual ${Hari(g.ikut)}${g.catatan ? ' · ' + esc(g.catatan) : ''}`, g.tarikh)).join('');
  for (const [id, j] of [['senaraiPr', 'praktikum'], ['senaraiPl', 'pelepasan']]) $(id).innerHTML = KELASX.filter(k => k.jenis === j).map(k => x(esc(k.nama || namaId[k.guru_id]), `${j === 'praktikum' ? `guru asal ${esc(namaId[k.guru_id])} · ` : ''}${kl(k)} · ${tempoh(k)}${k.sebab ? ' · ' + esc(k.sebab) : ''}`, k.id)).join('');
  $('senaraiSk').innerHTML = SEKATAN.map(k => x(esc(namaId[k.guru_id]), `${k.tarikh ? fD(k.tarikh) : k.hari == null ? 'setiap hari' : 'setiap ' + Hari(k.hari)} · ${fT(jm(k.mula))}–${fT(jm(k.tamat))} · ${esc(k.sebab || '')}`, k.id)).join('');
}
function mulaTetapan() {
  $('sgIkut').innerHTML = HARISEK.sort().map(h => `<option value="${h}">${Hari(h)}</option>`).join(''); $('skBila').innerHTML = `<option value="">Setiap hari</option>${HARISEK.map(h => `<option value="${h}">${Hari(h)}</option>`).join('')}<option value="t">Tarikh tertentu</option>`;
  for (const [g, k] of [['prGuru', 'prKelas'], ['plGuru', 'plKelas']]) { $(g).innerHTML = pilihan(guruJadual, '', 'Pilih nama guru'); $(g).addEventListener('change', () => { $(k).innerHTML = kelasGuru($(g).value).map(([v, n]) => `<label><input type="checkbox" value="${esc(v)}">${esc(v.split('|')[0])} ${esc(sj(v.split('|')[1]))} (${angka(n)} masa)</label>`).join(''); }); }
  const dipilih = id => [...$(id).querySelectorAll(':checked')].map(x => { const [c, j] = x.value.split('|'); return { class: c, subject: j }; });
  $('sgSimpan').addEventListener('click', () => { const t = $('sgTarikh').value; if (!t) return mesej('Pilih tarikh sekolah ganti.'); simpan('sgSimpan', sb.from('ganti_sekolah').upsert({ sekolah_id: sid, tarikh: t, ikut: +$('sgIkut').value, catatan: $('sgCatatan').value.trim() || null }), () => { $('sgCatatan').value = ''; }); });
  const kelasBaru = (p, jenis) => {
    const g = $(p + 'Guru').value, k = dipilih(p + 'Kelas'), mula = $(p + 'Mula').value || null, tamat = $(p + 'Tamat').value || null, nama = jenis === 'praktikum' ? $('prNama').value.trim().replace(/\s+/g, ' ').toUpperCase() : null;
    if (nama === '') return mesej('Isi nama guru praktikum.'); if (nama && GURU.includes(nama)) return mesej('Nama ini sudah ada dalam senarai guru.'); if (!g) return mesej('Pilih guru.'); if (!k.length) return mesej('Pilih sekurang-kurangnya satu kelas.'); if (mula && tamat && tamat < mula) return mesej('Tarikh tamat mesti selepas tarikh mula.');
    simpan(p + 'Simpan', sb.from('ganti_kelas').insert({ sekolah_id: sid, jenis, guru_id: idNama[g], nama, kelas: k, mula, tamat, sebab: jenis === 'pelepasan' ? $('plSebab').value.trim() || null : null }), () => { $(p + 'Guru').value = ''; $(p + 'Kelas').innerHTML = ''; if (nama) $('prNama').value = ''; else $('plSebab').value = ''; });
  };
  $('prSimpan').addEventListener('click', () => kelasBaru('pr', 'praktikum')); $('plSimpan').addEventListener('click', () => kelasBaru('pl', 'pelepasan'));
  buang('senaraiSg', t => sb.from('ganti_sekolah').delete().eq('sekolah_id', sid).eq('tarikh', t)); for (const l of ['senaraiPr', 'senaraiPl']) buang(l, id => sb.from('ganti_kelas').delete().eq('id', id));
  if (admin) {
    $('kadSekat').hidden = $('kadPenyelaras').hidden = false; $('skGuru').innerHTML = pilihan(Object.values(namaId), '', 'Pilih nama guru'); $('skBila').addEventListener('change', () => { $('skTarikhW').hidden = $('skBila').value !== 't'; });
    $('skSimpan').addEventListener('click', () => {
      const g = $('skGuru').value, b = $('skBila').value, t = $('skTarikh').value, sebab = $('skSebab').value.trim(); if (!g) return mesej('Pilih guru.'); if (b === 't' && !t) return mesej('Pilih tarikh.'); if ($('skTamat').value <= $('skMula').value) return mesej('Masa tamat mesti selepas masa mula.'); if (!sebab) return mesej('Isi sebab sekatan.');
      simpan('skSimpan', sb.from('ganti_sekatan').insert({ sekolah_id: sid, guru_id: idNama[g], hari: b === '' || b === 't' ? null : +b, tarikh: b === 't' ? t : null, mula: $('skMula').value, tamat: $('skTamat').value, sebab }), () => { $('skSebab').value = ''; });
    });
    buang('senaraiSk', id => sb.from('ganti_sekatan').delete().eq('id', id));
    $('namaPenyelaras').innerHTML = rGuru.filter(g => namaId[g.id] && g.peranan !== 'admin').map(g => `<label><input type="checkbox" value="${g.id}"${penyelaras.includes(g.id) ? ' checked' : ''}>${esc(g.nama)}</label>`).join('');
    $('namaPenyelaras').addEventListener('change', async e => { const c = e.target, q = sb.from('ganti_penyelaras'); c.disabled = true; const { error } = await (c.checked ? q.insert({ sekolah_id: sid, guru_id: c.value }) : q.delete().eq('sekolah_id', sid).eq('guru_id', c.value)); c.disabled = false; if (error) { c.checked = !c.checked; mesej('Gagal disimpan: ' + error.message); } else mesej(c.checked ? 'Penyelaras dilantik.' : 'Penyelaras digugurkan.'); });
  }
  lukisTetapan();
}

// ---------- tab & mula ----------
const TAB = document.querySelector('.tp-nav');
function tab(n) { for (const b of TAB.children) { b.setAttribute('aria-selected', b.dataset.tab === n); $(b.dataset.tab).hidden = b.dataset.tab !== n; } if (n === 'minggu') mulaMg(); }
TAB.addEventListener('click', e => { const n = e.target.dataset.tab; if (n) tab(n); });
$('memuat').hidden = true;
if (!WAKTU.length) { $('memuat').hidden = false; $('memuat').innerHTML = `<p class="kosong">Jadual waktu sekolah belum ada dalam CikguHub, jadi guru ganti belum boleh dijana.${admin ? ' Buka <a href="jadual.html">Jadual Waktu</a> untuk memohon jadual dimasukkan.' : ' Maklumkan admin sekolah.'}</p>`; throw 0; }
$('notaMasa').textContent = `1 masa = ${MASA} minit. Waktu yang lebih pendek dikira sebahagian.`;
TAB.querySelector('[data-tab=tetapan]').hidden = !urus; isiTetapan(); isiGuru(); $('tarikh').value = tarikhLalai(); segarHari(); if (urus) mulaTetapan();
tab('jana'); semakRekod();
const h = await sambungDrive(); if (h) notis(h.ralat ? esc(h.ralat) : `PDF ${esc(h.nama)} disimpan ke Google Drive. <a href="${esc(h.pautan)}" target="_blank" rel="noopener" style="text-decoration:underline">Buka fail</a>`, !!h.ralat);
