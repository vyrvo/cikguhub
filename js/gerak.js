/* Vyrvo Gerak — peraturan animasi yang sama untuk semua aplikasi Vyrvo.
   1 Tiada gerakan linear: mula laju, berhenti lembut.   2 Senarai muncul berperingkat, 30 ms setiap satu.
   3 Butang mengecil ke 0.96 apabila ditekan, kemudian melantun balik.   4 Semua 200–300 ms.
   5 Dialog terbuka dari butang yang ditekan.
   Fail ini sama dalam setiap repo. Pengguna yang memilih "kurangkan gerakan" pada peranti tidak melihat sebarang animasi. */
(() => {
  'use strict';
  if (window.__vyrvoGerak || !Element.prototype.animate) return;
  window.__vyrvoGerak = 1;
  const LEMBUT = 'cubic-bezier(.2,.8,.2,1)', LANTUN = 'cubic-bezier(.34,1.56,.64,1)';
  const tenang = matchMedia('(prefers-reduced-motion:reduce)');

  /* 1 + 4: seragamkan lengkung kawalan sedia ada (masa ditetapkan dalam CSS setiap aplikasi) */
  const css = document.createElement('style');
  css.textContent = `@media screen and (prefers-reduced-motion:no-preference){
:is(a,button,.btn,input,select,textarea,summary,.kad,.card,.tile,.app,.slot,.toast){transition-timing-function:${LEMBUT}!important}
dialog[open]{animation:none!important}
}`;
  document.head.append(css);

  /* 3: tekan */
  const TEKAN = 'button,.btn,[role=button],summary,.tile,.app,.sisi-item,.nav-bawah a,.tabbar a,.side a,aside .nav';
  const KECUALI = ':disabled,[aria-disabled=true],[draggable=true],.tp button,.fab,.soon';
  let ditekan = null, punca = null;
  const lepas = () => {
    const d = ditekan; if (!d) return; ditekan = null;
    setTimeout(() => {
      d.anim.cancel();
      if (d.el.isConnected) d.el.animate([{ scale: d.skala }, { scale: 1 }], { duration: 260, easing: LANTUN });
    }, Math.max(0, 90 - (performance.now() - d.masa)));
  };
  addEventListener('pointerdown', e => {
    const el = e.target.closest?.(TEKAN);
    if (el) { const r = el.getBoundingClientRect(); punca = { x: r.left + r.width / 2, y: r.top + r.height / 2, masa: performance.now() }; }
    if (!el?.closest(NAV)) tamat = 0; // pengguna sudah mula bekerja: jangan animasikan senarai lagi
    if (!el || e.button || tenang.matches || el.matches(KECUALI)) return;
    lepas();
    const skala = el.offsetWidth > 320 ? .98 : .96;
    ditekan = { el, skala, masa: performance.now(), anim: el.animate([{ scale: 1 }, { scale: skala }], { duration: 90, easing: LEMBUT, fill: 'forwards' }) };
  }, { capture: true, passive: true });
  for (const n of ['pointerup', 'pointercancel', 'dragstart', 'blur']) addEventListener(n, lepas, { capture: true, passive: true });

  /* 5: dialog terbuka dari butang */
  const LAPIK = '.modal,.beli-lapik,.ur-modal', TIMBUL = 'dialog,' + LAPIK;
  const buka = el => {
    if (tenang.matches) return;
    const kotak = el.matches('dialog') ? el : el.querySelector('.box,.beli-kotak,.ur-modal-kotak');
    const r = kotak?.getBoundingClientRect(); if (!r?.width) return;
    if (el.matches(LAPIK)) el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: LEMBUT });
    if (innerWidth < 760 && r.bottom >= innerHeight - 2) // helaian bawah telefon
      return void kotak.animate([{ translate: '0 48px' }, { translate: '0 0' }], { duration: 260, easing: LEMBUT });
    const p = punca && performance.now() - punca.masa < 4000 ? punca : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    const asal = `${p.x - r.left}px ${p.y - r.top}px`;
    kotak.animate([{ opacity: 0, scale: .88, transformOrigin: asal }, { opacity: 1, scale: 1, transformOrigin: asal }], { duration: 240, easing: LEMBUT });
  };
  const terbuka = (el, kelas) => /(^|\s)(show|on)(\s|$)/.test(kelas ?? el.className);

  /* 2: senarai berperingkat, sekali sahaja setiap kali halaman dibuka */
  const NAV = 'nav,aside,.nav-bawah,.tabbar,#sisi,[role=tablist],.tab';
  const ITEM = 'li,tbody>tr,.app-row,.tile,.app,.kad,.card,.stat,.slot,.sub';
  const BUKAN = 'nav,aside,header,footer,dialog,.modal,.toast,[aria-hidden=true],#cetak,#printArea,.cetak-sahaja,.halaman,.rph-cetak,.kertas';
  let tamat = 0, sudah = new Set();
  const lata = () => {
    if (performance.now() > tamat || tenang.matches || document.hidden) return;
    const kumpulan = new Map();
    for (const el of document.querySelectorAll(ITEM)) {
      const k = kumpulan.get(el.parentElement);
      if (k) k.push(el); else if (!el.closest(BUKAN)) kumpulan.set(el.parentElement, [el]);
    }
    for (const [induk, item] of kumpulan) {
      if (item.length < 3) continue;
      const kunci = `${induk.tagName}#${induk.id}.${induk.className}|${induk.parentElement?.id}|${item[0].className}`;
      if (sudah.has(kunci)) continue;
      const nampak = item.slice(0, 40).filter(x => { const r = x.getBoundingClientRect(); return r.height && r.top < innerHeight && r.bottom > 0; }).slice(0, 12);
      if (!nampak.length) continue;
      sudah.add(kunci);
      nampak.forEach((x, i) => x.animate([{ opacity: 0, translate: '0 10px' }, { opacity: 1, translate: '0 0' }], { duration: 240, delay: i * 30, easing: LEMBUT, fill: 'backwards' }));
    }
  };
  const halamanBaru = () => { tamat = performance.now() + 2500; sudah = new Set(); requestAnimationFrame(lata); };
  addEventListener('hashchange', halamanBaru);
  addEventListener('click', e => { if (e.target.closest?.(NAV)?.contains(e.target.closest('a,button,.nav'))) halamanBaru(); }, true);

  new MutationObserver(rekod => {
    const baharu = new Set(); let tambah = false;
    for (const m of rekod) {
      if (m.type === 'childList') {
        tambah ||= m.addedNodes.length > 0;
        for (const n of m.addedNodes) if (n.nodeType === 1 && n.matches('.beli-lapik,.ur-modal')) baharu.add(n);
      } else if (m.target.matches(TIMBUL)) {
        const el = m.target;
        if (m.attributeName === 'open' ? m.oldValue === null && el.open : el.matches('.modal') && terbuka(el) && !terbuka(el, m.oldValue || '')) baharu.add(el);
      }
    }
    baharu.forEach(buka);
    if (tambah) lata();
  }).observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeOldValue: true, attributeFilter: ['open', 'class'] });
  halamanBaru();
})();
