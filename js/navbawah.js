// Navigasi bawah (telefon sahaja) + pengimbas QR CikguHub.
// Guna: import { pasangNavBawah, imbasQR } from './js/navbawah.js';
//   pasangNavBawah({ aktif: 'utama', keluar: fn })
//   const teks = await imbasQR({ tajuk: 'Imbas QR kehadiran' })  → teks QR atau null jika dibatalkan
// App lain boleh daftar pengendali: daftarQR(teks => boolean) — pulang true jika QR itu dikendalikan.

const IKON = {
  utama: '<path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  jadual: '<rect x="3" y="4" width="18" height="17" rx="3"/><path d="M3 9h18M8 2v4M16 2v4M8 13h3M13 13h3M8 17h3"/>',
  tempahan: '<path d="M3 21V8l9-5 9 5v13M9 21v-6h6v6M3 21h18"/>',
  keluar: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2zM16 16h2v2h-2z"/>'
};
const svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

// Kod MMI dalam QR: pautan mmi.html?k=… (baharu) atau teks ICTHUB:KELAS:4A (QR lama). Pulang kod atau null.
export function kodMMI(teks) {
  teks = String(teks).trim();
  if (/^ICTHUB:(KELAS|BILIK):./.test(teks)) return teks;
  try { const u = new URL(teks); if (u.origin === location.origin && /^\/mmi(\.html)?$/.test(u.pathname)) return u.searchParams.get('k'); } catch {}
  return null;
}

const pengendali = [];
export const daftarQR = fn => pengendali.push(fn);

export function pasangNavBawah({ aktif = 'utama', keluar } = {}) {
  if (document.querySelector('.nav-bawah')) return;
  const nav = document.createElement('nav');
  nav.className = 'nav-bawah';
  nav.setAttribute('aria-label', 'Navigasi utama');
  const pautan = (id, label, href) =>
    `<a href="${href}" data-nav="${id}"${id === aktif ? ' class="on" aria-current="page"' : ''}>${svg(IKON[id])}<span>${label}</span></a>`;
  nav.innerHTML = `
    ${pautan('utama', 'Utama', 'index.html')}
    ${pautan('jadual', 'Jadual', 'jadual.html')}
    <button type="button" class="nb-qr" id="nbQr" aria-label="Imbas kod QR">${svg(IKON.qr)}</button>
    ${pautan('tempahan', 'Tempahan', 'tempahan.html')}
    <button type="button" data-nav="keluar" id="nbKeluar">${svg(IKON.keluar)}<span>Keluar</span></button>`;
  document.body.appendChild(nav);
  document.body.classList.add('ada-nav-bawah');

  nav.querySelector('#nbKeluar').addEventListener('click', () => { if (confirm('Log keluar daripada CikguHub?')) keluar?.(); });
  nav.querySelector('#nbQr').addEventListener('click', async () => {
    const teks = await imbasQR();
    if (teks) kendalikanQR(teks);
  });
}

function kendalikanQR(teks) {
  for (const fn of pengendali) { try { if (fn(teks)) return; } catch (e) { console.error(e); } }
  const mmi = kodMMI(teks);
  if (mmi) { location.href = 'mmi.html?k=' + encodeURIComponent(mmi); return; }
  // lalai: pautan web → tanya sebelum buka; lain-lain → papar teks
  if (/^https?:\/\//i.test(teks)) {
    let host = teks; try { host = new URL(teks).host; } catch {}
    if (confirm(`Buka pautan ini?\n\n${teks.length > 120 ? teks.slice(0, 117) + '…' : teks}\n\n(${host})`)) location.href = teks;
  } else {
    alert('Kandungan kod QR:\n\n' + teks);
  }
}

// ---------- pengimbas ----------
let jsQR = null;
export async function imbasQR({ tajuk = 'Imbas kod QR' } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) { alert('Pelayar ini tidak menyokong kamera.'); return null; }
  const lapis = document.createElement('div');
  lapis.className = 'qr-lapis';
  lapis.innerHTML = `
    <div class="qr-atas"><b>${tajuk}</b><button type="button" class="qr-tutup" aria-label="Tutup">✕</button></div>
    <div class="qr-tingkap"><video playsinline muted></video><div class="qr-bingkai"><i></i><i></i><i></i><i></i><span class="qr-garis"></span></div></div>
    <p class="qr-nota" role="status">Halakan kamera ke kod QR</p>`;
  document.body.appendChild(lapis);
  const video = lapis.querySelector('video'), nota = lapis.querySelector('.qr-nota');
  let strim = null, henti = false, selesai;
  const hasil = new Promise(r => (selesai = r));
  const tamat = teks => {
    if (henti) return; henti = true;
    strim?.getTracks().forEach(t => t.stop());
    lapis.remove();
    selesai(teks);
  };
  lapis.querySelector('.qr-tutup').addEventListener('click', () => tamat(null));
  const esc = e => { if (e.key === 'Escape') { document.removeEventListener('keydown', esc); tamat(null); } };
  document.addEventListener('keydown', esc);

  try {
    strim = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    video.srcObject = strim; await video.play();
  } catch (e) {
    nota.textContent = e.name === 'NotAllowedError' ? 'Kebenaran kamera ditolak. Benarkan kamera untuk laman ini dalam tetapan pelayar.' : 'Kamera tidak dapat dibuka: ' + e.message;
    return hasil;
  }

  // BarcodeDetector (Chrome Android) atau jsQR sebagai sandaran
  let pengesan = null;
  if ('BarcodeDetector' in window) {
    try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) pengesan = new BarcodeDetector({ formats: ['qr_code'] }); } catch {}
  }
  if (!pengesan && !jsQR) {
    try { jsQR = (await import('https://cdn.jsdelivr.net/npm/jsqr@1.4.0/+esm')).default; }
    catch { nota.textContent = 'Pengimbas QR gagal dimuatkan. Semak sambungan internet.'; return hasil; }
  }
  const kanvas = document.createElement('canvas'), ctx = kanvas.getContext('2d', { willReadFrequently: true });
  const imbas = async () => {
    if (henti) return;
    if (video.readyState >= 2) {
      try {
        let teks = null;
        if (pengesan) {
          const kod = await pengesan.detect(video);
          teks = kod[0]?.rawValue ?? null;
        } else {
          const w = 480, h = Math.round(480 * video.videoHeight / video.videoWidth) || 360;
          kanvas.width = w; kanvas.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          teks = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
        }
        if (teks) { navigator.vibrate?.(60); document.removeEventListener('keydown', esc); return tamat(teks); }
      } catch (e) { console.error(e); }
    }
    setTimeout(imbas, 180);
  };
  imbas();
  return hasil;
}
