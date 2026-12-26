// Substitution — enjin agihan guru ganti (tiada DOM). Peraturan dan turutan keutamaan sama dengan Guru Ganti SK Agama (MIS) Miri.
// Beza: petak ikut masa sebenar jadual. "Masa" = satu waktu biasa sekolah itu (cth. 30 minit); waktu 15 minit dikira separuh masa.
export const minit = t => { const [h, m] = String(t).split(':').map(Number); return h * 60 + m; };
export const jam = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

// tempoh satu masa: tempoh terpanjang yang membahagi paling banyak waktu dalam jadual
export function tempohMasa(waktu) {
  let b = 30, bs = -1;
  for (const c of [60, 45, 40, 35, 30]) { const n = waktu.filter(w => (minit(w.tamat) - minit(w.mula)) % c === 0).length; if (n > bs) { b = c; bs = n; } }
  return b;
}
// waktu panjang dipecah kepada beberapa masa: 60 minit → 2 × 30
export function pecah(mula, tamat, masa) {
  const o = []; for (let m = mula; m < tamat; m += masa) o.push([m, Math.min(m + masa, tamat)]);
  if (o.length > 1 && o.at(-1)[1] - o.at(-1)[0] <= 10) { const x = o.pop(); o.at(-1)[1] = x[1]; }
  return o;
}

/* Model satu hari. waktu: [{hari, mula, tamat, subjek, kelas, guru}] (guru = nama; tanpa guru = rehat/perhimpunan).
   Sel guru = objek yang dikongsi oleh semua petak masa itu: {class, subject, a, b} (petak a hingga b-1). */
export function binaHari(waktu, hari, masa, { praktikum = [], pelepasan = [], jualbeli = [] } = {}) {
  const w = waktu.filter(x => x.hari === hari && x.guru && x.kelas), set = new Set(), unit = [];
  for (const x of w) for (const [m, t] of pecah(minit(x.mula), minit(x.tamat), masa)) { set.add(m).add(t); unit.push({ m, t, x }); }
  const b = [...set].sort((p, q) => p - q), petak = b.slice(0, -1).map((m, i) => ({ m, t: b[i + 1], start: jam(m), end: jam(b[i + 1]), d: (b[i + 1] - m) / masa, brk: true }));
  const tmap = {}, cmap = {}, baris = n => tmap[n] ??= new Array(petak.length).fill(null);
  for (const { m, t, x } of unit) {
    const a = b.indexOf(m), z = b.indexOf(t), sel = { class: x.kelas, subject: x.subjek, a, b: z }, r = baris(x.guru), c = cmap[x.kelas] ??= new Array(petak.length).fill(null);
    const ada = r[a]; if (ada) (ada.lain ??= []).push(sel);
    for (let i = a; i < z; i++) {
      r[i] ??= sel; petak[i].brk = false;
      if (!c[i]) c[i] = { subject: x.subjek, teachers: [x.guru] }; else if (!c[i].teachers.includes(x.guru)) c[i].teachers.push(x.guru);
    }
  }
  const pindah = (dari, ke, padan, buat) => { const peta = new Map(); dari.forEach((x, i) => { if (!x || !padan(x, i) || ke?.[i]) return; if (!peta.has(x)) peta.set(x, buat(x)); if (ke) ke[i] = peta.get(x); dari[i] = null; }); return peta; };
  const kunci = p => new Set((p.classes || []).map(c => c.class + '|' + c.subject)), mentorOf = {}, lepas = [];
  // guru praktikum mengambil alih kelas daripada guru asal
  for (const p of praktikum) { const r = baris(p.name); if (!tmap[p.mentor]) continue; mentorOf[p.name] = p.mentor; const k = kunci(p); pindah(tmap[p.mentor], r, x => k.has(x.class + '|' + x.subject), x => ({ ...x, lain: undefined, mentor: p.mentor })); }
  // pelepasan kelas: guru lapang, kelas perlu guru ganti
  for (const p of pelepasan) if (tmap[p.teacher]) { const k = kunci(p); for (const x of pindah(tmap[p.teacher], null, x => !x.mentor && k.has(x.class + '|' + x.subject), x => x).keys()) lepas.push({ ...x, teacher: p.teacher, reason: p.reason || '' }); }
  // jual beli masa
  for (const s of jualbeli) if (tmap[s.owner]) pindah(tmap[s.owner], baris(s.taker), (x, i) => petak[i].m >= minit(s.from) && petak[i].m < minit(s.to), x => ({ ...x, lain: undefined, swapFrom: s.owner }));
  return { hari, masa, slots: petak, tmap, cmap, mentorOf, lepas };
}

export const julat = a => [{ from: a.from, to: a.to }, ...(a.extra || [])];

/* c: { D, guru:[nama], absents, programs, holds, swaps, sekatan:[{teacher,hari,date,from,to,reason}], admins:Set, flex:Set, tarikh, BASE, minggu:{nama:bil}, mengajarKelas:{kelas:Set} } */
export function enjin(c) {
  const { D, guru, absents, programs, holds, swaps, sekatan, admins, flex, BASE } = c, P = D.slots, N = P.length;
  const minggu = t => c.minggu?.[t] || 0, dalam = (i, r) => P[i].m >= minit(r.from) && P[i].m < minit(r.to);
  const petakDari = n => { const o = []; for (let i = n.a; i < n.b; i++) o.push(i); return o; };
  const programOf = (kelas, i) => programs.find(p => dalam(i, p) && p.classes.includes(kelas)) || null;
  const holdOf = (t, i) => holds.find(h => h.name === t && dalam(i, h)) || (() => { const w = swaps.find(w => w.owner === t && !w.ownerFree && dalam(i, w)); return w ? { reason: 'jual beli masa dengan ' + w.taker } : null; })();
  const sekatOf = (t, i) => sekatan.find(b => b.teacher === t && (b.date ? b.date === c.tarikh : b.hari == null || b.hari === D.hari) && dalam(i, b)) || null;

  // jadual pantas bagi setiap guru
  const K = {};
  for (const t of guru) {
    const r = D.tmap[t] || [], k = K[t] = { th: [], ajar: [], bebas: [], tahan: [], sekat: [], asal: 0, blok: 0 };
    for (let i = 0; i < N; i++) {
      k.th[i] = absents.some(a => a.name === t && (a.full || julat(a).some(x => dalam(i, x))));
      const x = r[i], p = x && !k.th[i] ? programOf(x.class, i) : null;
      k.bebas[i] = p?.free ? p : null; k.ajar[i] = !!x && !k.bebas[i]; k.tahan[i] = holdOf(t, i); k.sekat[i] = sekatOf(t, i);
      if (k.ajar[i]) k.asal += P[i].d; else if (k.sekat[i] && !P[i].brk && !k.th[i]) k.blok += P[i].d; // masa sekatan dikira sebagai beban
    }
    k.beban = Math.floor(k.asal + k.blok + 1e-6);
  }
  const ada = t => K[t], th = (t, i) => ada(t) ? K[t].th[i] : false, beban = t => K[t]?.beban ?? 0;
  const ganti = (t, i, st) => st.relief[t].some(n => n.a <= i && i < n.b), sibuk = (t, i, st) => K[t].ajar[i] || ganti(t, i, st);

  const kedudukan = (t, orig, released) => released ? 7 : flex.has(t) ? 4 : admins.has(t) ? 6 : orig <= 4 ? 2 : orig === 5 ? 3 : 5;
  const had = (s, o) => o <= 2 ? s.tier2 : o === 3 ? s.tier3 : o === 4 ? s.tier4 : o === 5 ? s.tier5 : o === 6 ? s.tier6 : s.tier7;
  const rangkaian = (t, n, st) => { let j, s = 0; for (j = n.a; j < n.b; j++) s += P[j].d; for (j = n.a - 1; j >= 0 && !P[j].brk && sibuk(t, j, st); j--) s += P[j].d; for (j = n.b; j < N && !P[j].brk && sibuk(t, j, st); j++) s += P[j].d; return s; };
  const sebelah = (n, f) => (n.a > 0 && !P[n.a - 1].brk && f(n.a - 1)) || (n.b < N && !P[n.b].brk && f(n.b));
  const rakan = (t, i) => { const x = D.tmap[t]?.[i]; if (!x || x.mentor) return null; const l = D.cmap[x.class]?.[i]?.teachers; return l?.length > 1 && l.includes(t) ? l : null; };
  const bolehLepas = (t, i, st) => st.set.splitKolab && !!rakan(t, i)?.every(o => o === t || (!th(o, i) && !(st.relief[o] && ganti(o, i, st))));

  // ketat = ikut tetapan; longgar = semua guru lapang (untuk tukar manual) berserta sebab
  function calon(need, st, ketat) {
    const set = st.set, sl = petakDari(need), out = [];
    for (const t of guru) {
      if (need.absent.includes(t) || sl.some(i => K[t].th[i])) continue;
      let released = false, tak = false;
      for (const i of sl) { if (ganti(t, i, st)) { tak = true; break; } if (K[t].ajar[i]) { if (bolehLepas(t, i, st)) released = true; else { tak = true; break; } } }
      if (tak) continue;
      const blk = sl.map(i => K[t].sekat[i]).find(Boolean), hold = sl.map(i => K[t].tahan[i]).find(Boolean), fl = flex.has(t), ad = !fl && admins.has(t), rl = st.relief[t].length, orig = beban(t);
      let sebab = blk ? (blk.reason ? 'sekatan: ' + blk.reason : 'tidak tersedia') : hold ? 'memohon tidak diberi teach-in' + (hold.reason ? ': ' + hold.reason : '') : '';
      if (!sebab && fl && rl >= set.flexMax) sebab = set.flexMax ? `had fleksibel ${set.flexMax} masa` : 'guru fleksibel tidak dilibatkan';
      else if (!sebab && ad) sebab = !set.adm ? 'pentadbir' : rl >= set.adm ? 'had pentadbir' : '';
      else if (!sebab && !fl) { const mx = had(set, orig); if (rl >= mx) sebab = `guru ${orig} masa, ${mx ? 'had ' + mx : 'tiada'} teach-in`; }
      const run = rangkaian(t, need, st);
      if (!sebab && !fl && set.noConsec && run >= 3 - 1e-6) sebab = `${+run.toFixed(1)} masa berturut`;
      if (!sebab && !fl && set.noAdjacent && sebelah(need, i => K[t].ajar[i])) sebab = 'bersambung kelas sendiri';
      if (!sebab && set.noReliefRun && sebelah(need, i => ganti(t, i, st))) sebab = 'teach-in berturut-turut';
      if (ketat && sebab) continue;
      out.push({ name: t, orig, load: orig + rl, rank: kedudukan(t, orig, released), relief: rl, adm: ad, flex: fl, released, reason: sebab, knows: !!c.mengajarKelas?.[need.class]?.has(t), week: set.weekFair ? minggu(t) : 0 });
    }
    // 1) belum teach-in minggu ini → 2) ≤4 masa → 3) 5 masa → 4) fleksibel → 5) 6+ masa → 6) pentadbir → 7) kolaborasi dilepaskan
    return out.sort((a, b) => !!a.reason - !!b.reason || (set.weekSoft ? a.week - b.week : (a.week > 0) - (b.week > 0)) || a.rank - b.rank || a.orig - b.orig || a.week - b.week || a.relief - b.relief
      || (st.rnd ? st.rnd[a.name] - st.rnd[b.name] : 0) || b.knows - a.knows || a.adm - b.adm || a.name.localeCompare(b.name));
  }

  function keperluan() {
    const peta = {}, needs = [];
    const tambah = (x, siapa, extra) => {
      const key = x.class + '@' + P[x.a].start;
      if (peta[key]) { if (!peta[key].absent.includes(siapa)) peta[key].absent.push(siapa); if (extra.lepas) peta[key].lepas = extra.lepas; if (extra.mentor) peta[key].mentor = extra.mentor; return; }
      const sl = petakDari(x), ce = extra.lepas ? null : D.cmap[x.class]?.[x.a];
      const pr = sl.map(i => programOf(x.class, i));
      needs.push(peta[key] = { key, a: x.a, b: x.b, m: P[x.a].m, start: P[x.a].start, end: P[x.b - 1].end, class: x.class, subject: x.subject, absent: [siapa], program: pr.every(Boolean) ? pr[0] : null,
        partners: ce?.teachers.length > 1 ? ce.teachers.filter(n => n !== siapa && !sl.some(i => th(n, i))) : [], relief: null, ...extra });
    };
    for (const a of absents) { const lihat = new Set(); (D.tmap[a.name] || []).forEach((x, i) => { if (!x || lihat.has(x) || !th(a.name, i)) return; lihat.add(x); for (const y of [x, ...(x.lain || [])]) tambah(y, a.name, x.mentor ? { mentor: x.mentor } : {}); }); }
    for (const l of D.lepas) tambah(l, l.teacher, { lepas: l });
    for (const n of needs) n.partners = n.partners.filter(p => !n.absent.includes(p));
    return needs;
  }

  function cuba(set) {
    const needs = keperluan(), st = { relief: {}, set, rnd: {} };
    for (const t of guru) { st.rnd[t] = Math.random(); st.relief[t] = []; }
    const beri = (n, t) => { n.relief = t; st.relief[t].push(n); };
    for (const n of needs) {
      n.rk = Math.random();
      const b = BASE?.map[n.key]; n.baseRelief = b?.kind === 'ganti' ? b.relief : '';
      if (!n.program && b?.kind === 'program' && !programs.length) n.program = { name: b.note || 'PROGRAM' };
      if (n.mentor && !n.program) { // guru praktikum tidak hadir: guru asal mengambil alih semula
        n.partners = n.partners.filter(p => p !== n.mentor);
        if (st.relief[n.mentor] && petakDari(n).every(i => !K[n.mentor].th[i] && !ganti(n.mentor, i, st))) { beri(n, n.mentor); n.byMentor = true; }
      }
      n.kolab = !n.program && !n.byMentor && n.partners.length > 0;
    }
    const buka = needs.filter(n => !n.program && !n.kolab && !n.byMentor), lapang = (t, n) => petakDari(n).every(i => !K[t].th[i] && !sibuk(t, i, st));
    if (BASE?.mode === 'tambah') for (const n of buka) { const r = n.baseRelief; if (!r) continue; if (st.relief[r] && petakDari(n).every(i => !K[r].th[i])) { beri(n, r); n.siap = true; } else n.prevRelief = r; }
    // guru ganti penuh: masuk semua kelas guru itu jika lapang
    for (const n of buka) { if (n.relief) continue; const a = absents.find(x => x.cover && n.absent.includes(x.name)); if (a && st.relief[a.cover] && lapang(a.cover, n)) { beri(n, a.cover); n.siap = n.byCover = true; } }
    // isi dahulu masa yang paling sedikit calon
    for (;;) {
      let p = null;
      for (const n of buka) { if (n.relief || n.siap) continue; const k = calon(n, st, true); if (!p || k.length < p.k.length || (k.length === p.k.length && n.rk < p.n.rk)) p = { n, k }; }
      if (!p) break;
      p.n.siap = true; if (!p.k.length) continue;
      beri(p.n, p.k[0].name); p.n.releasedFrom = p.k[0].released ? D.tmap[p.k[0].name][p.n.a]?.class ?? '' : '';
    }
    return { needs, st };
  }

  const lebih = (a, b) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return a[i] > b[i]; return false; };
  function kelompok(set, bil = 40) {
    let best = null;
    for (let k = 0; k < bil; k++) {
      const run = cuba(set); let maks = 0, guna = 0, pangkat = 0;
      for (const t of guru) { const n = run.st.relief[t].length; if (!n) continue; guna++; if (!flex.has(t)) maks = Math.max(maks, n); pangkat += n * (kedudukan(t, beban(t), false) + (!set.weekFair ? 0 : set.weekSoft ? minggu(t) * 4 : minggu(t) ? 10 : 0)); }
      for (const n of run.needs) if (n.releasedFrom) pangkat += 5;
      const score = [run.needs.filter(n => n.relief || n.program || n.kolab).length, -maks, -pangkat, guna];
      if (!best || lebih(score, best.score)) best = { run, score };
    }
    return best;
  }

  function jana(set) {
    let best = kelompok(set), hint = null; const jumlah = best.run.needs.length;
    // keadilan dahulu: semak sama ada membuka had guru 6 masa boleh mengisi masa kosong
    if (best.score[0] < jumlah && set.tier6 < 1 && !set.jumaat) {
      const cubaan = kelompok({ ...set, tier6: 1 });
      if (cubaan.score[0] > best.score[0]) { const p = guru.filter(t => cubaan.run.st.relief[t].length && !flex.has(t) && !admins.has(t) && beban(t) === 6); hint = { gain: cubaan.score[0] - best.score[0], full: cubaan.score[0] === jumlah, fresh: p.filter(t => !minggu(t)).length }; }
    }
    if (set.weekFair && best.score[0] < jumlah && !hint) {
      const s1 = { ...set, weekSoft: true }, a = kelompok(s1); if (a.score[0] > best.score[0]) { best = a; set = s1; }
      if (best.score[0] < jumlah) { const s2 = { ...set, weekFair: false, weekSoft: false, weekDropped: true }, b = kelompok(s2); if (b.score[0] > best.score[0]) { best = b; set = s2; } }
    }
    const { needs, st } = best.run;
    needs.forEach(tanda); needs.sort((a, b) => a.m - b.m || a.class.localeCompare(b.class));
    return { needs, st, set, hint, score: best.score };
  }

  const jenis = n => n.program ? 'program' : n.kolab ? 'kolab' : n.relief ? 'ganti' : 'tiada';
  function tanda(n) { // mod kemas kini: berbeza daripada jadual asal?
    if (!BASE) { n.added = false; return; }
    const b = BASE.map[n.key], k = jenis(n); n.added = !b || b.kind !== k || (k === 'ganti' && b.relief !== n.relief);
    if (BASE.mode === 'semula') n.prevRelief = n.added && b?.kind === 'ganti' && b.relief !== n.relief ? b.relief : '';
  }
  function tukar(n, st, t) {
    if (n.relief) st.relief[n.relief] = st.relief[n.relief].filter(x => x !== n);
    n.byCover = false; n.relief = t || null; n.releasedFrom = t ? petakDari(n).map(i => K[t].ajar[i] && D.tmap[t][i]?.class).find(Boolean) || '' : ''; if (t) st.relief[t].push(n); tanda(n);
  }
  const pilihan = (n, R) => { const relief = { ...R.st.relief }; if (n.relief) relief[n.relief] = relief[n.relief].filter(x => x !== n); return calon(n, { relief, set: R.set, rnd: R.st.rnd }, false); };
  return { K, jana, kelompok, tukar, pilihan, jenis, rakan, beban, petakDari };
}
