// Simpan fail ke Google Drive pengguna (skop drive.file: hanya fail yang dicipta CikguHub).
// Guna: await keDrive({ blob, nama, folder: ['TEACH IN', 'MINGGU 1'], emel, balik: 'tab=minggu' }) → { pautan } atau null (pengguna sedang dihantar ke Google).
//       selepas kembali: const h = await sambungDrive();  → null jika tiada kerja tertunda, { pautan, nama } atau { ralat }
import { sb } from './db.js?v=10';
const TOKEN = 'opr_drive', TUNGGU = 'drive_tunggu'; // token dikongsi dengan Jana OPR
const token = () => { try { const t = JSON.parse(sessionStorage.getItem(TOKEN)); return t?.tamat > Date.now() ? t.t : null; } catch { return null; } };

async function gd(url, o = {}) {
  const r = await fetch(url, { ...o, headers: { Authorization: 'Bearer ' + token(), ...o.headers } });
  if (!r.ok) { const e = new Error((await r.json().catch(() => null))?.error?.message || 'ralat ' + r.status); if (r.status === 401) { sessionStorage.removeItem(TOKEN); e.message = 'kebenaran Google Drive tamat, cuba sekali lagi'; } throw e; }
  return r.json();
}
async function folder(nama, induk) {
  const q = `name='${nama.replace(/['\\]/g, '\\$&')}' and mimeType='application/vnd.google-apps.folder' and trashed=false` + (induk ? ` and '${induk}' in parents` : '');
  const { files } = await gd('https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(q));
  return files[0]?.id ?? (await gd('https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: nama, mimeType: 'application/vnd.google-apps.folder', ...(induk && { parents: [induk] }) }) })).id;
}
async function naik(blob, nama, laluan) {
  let induk = null; for (const f of laluan) induk = await folder(f, induk);
  // fail bernama sama dalam folder itu diganti, bukan digandakan
  const { files } = await gd('https://www.googleapis.com/drive/v3/files?fields=files(id)&q=' + encodeURIComponent(`name='${nama.replace(/['\\]/g, '\\$&')}' and trashed=false and '${induk}' in parents`));
  const b = new FormData(), lama = files[0]?.id;
  b.append('metadata', new Blob([JSON.stringify(lama ? { name: nama } : { name: nama, parents: [induk] })], { type: 'application/json' })); b.append('file', blob);
  const h = await gd(`https://www.googleapis.com/upload/drive/v3/files${lama ? '/' + lama : ''}?uploadType=multipart&fields=webViewLink`, { method: lama ? 'PATCH' : 'POST', body: b });
  return { pautan: h.webViewLink, nama };
}
const jadiUrl = b => new Promise((ya, tak) => { const r = new FileReader(); r.onload = () => ya(r.result); r.onerror = tak; r.readAsDataURL(b); });

export async function keDrive({ blob, nama, folder: laluan, emel }) {
  if (token()) return naik(blob, nama, laluan);
  sessionStorage.setItem(TUNGGU, JSON.stringify({ url: await jadiUrl(blob), nama, laluan }));
  const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { scopes: 'https://www.googleapis.com/auth/drive.file', redirectTo: `${location.origin}${location.pathname}?drive=1`, queryParams: { login_hint: emel, include_granted_scopes: 'true' } } });
  if (error) { sessionStorage.removeItem(TUNGGU); throw error; }
  return null;
}
export async function sambungDrive() {
  const p = new URLSearchParams(location.search); if (!p.has('drive')) return null;
  const gagal = p.get('error') || /error=/.test(location.hash), { data } = await sb.auth.getSession(), t = data.session?.provider_token;
  history.replaceState(null, '', location.pathname);
  let k = null; try { k = JSON.parse(sessionStorage.getItem(TUNGGU)); } catch {} sessionStorage.removeItem(TUNGGU);
  if (!k) return null; if (gagal || !t) return { ralat: 'Google Drive tidak disambungkan. Muat turun PDF sebagai ganti.' };
  sessionStorage.setItem(TOKEN, JSON.stringify({ t, tamat: Date.now() + 50 * 6e4 }));
  try { return await naik(await (await fetch(k.url)).blob(), k.nama, k.laluan); } catch (e) { return { ralat: `Tidak dapat menyimpan ke Google Drive (${e.message}).` }; }
}
