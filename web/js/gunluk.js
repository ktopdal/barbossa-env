// Barbossa ERP - değişiklik günlüğü: her kaydın önceki ve sonraki hâli saklanır (Değişiklik geçmişi, geri alma)
// Kayıtlar nakit_ayarlar tablosunda 'gecmis:<zaman>' anahtarıyla tutulur; başka hiçbir hesaba girmez.
import { SUPABASE_URL } from './config.js';

const REST = SUPABASE_URL + '/rest/v1/';
const IZLENEN = new Set(['siparisler', 'nakit_plan', 'nakit_hareketleri', 'maliyet_kalemleri', 'kalemler', 'kalem_fiyatlari', 'sayfalar', 'sayfa_notlari', 'paketler', 'urun_gruplari', 'nakit_ayarlar']);
const SESSIZ_AYAR = /^(gecmis:|deneme:|son_yedek$|hatirlatma$|kur_|bildirim_(son|kuyrugu)$)/;
export const anahtarAlani = (t) => (t === 'nakit_ayarlar' ? 'anahtar' : t === 'kalem_fiyatlari' ? 'kalem_id' : 'id');
let kapali = 0;
// Tek düğmeyle yapılan iş birden çok satır yazabilir; aynı dokunuşun kayıtları aynı işlem numarasını taşır ve birlikte geri alınır
const OTURUM = Date.now().toString(36);
let islem = 0;
['click', 'change'].forEach((o) => addEventListener(o, () => { islem++; }, true));
// Yedekten dönme gibi toplu işler günlüğe satır satır yazılmaz
export const gunluksuz = async (f) => { kapali++; try { return await f(); } finally { kapali--; } };

const oku = async (r) => { try { const v = await r.json(); return Array.isArray(v) ? v : v ? [v] : []; } catch { return []; } };
const fark = (o, s) => Object.keys(s).filter((k) => JSON.stringify(o[k] ?? null) !== JSON.stringify(s[k] ?? null));

export async function izliFetch(adres, s = {}) {
  const url = typeof adres === 'string' ? adres : adres.url || String(adres), is = (s.method || 'GET').toUpperCase();
  if (kapali || is === 'GET' || is === 'HEAD' || !url.startsWith(REST) || url.startsWith(REST + 'rpc/')) return fetch(adres, s);
  const u = new URL(url), t = u.pathname.split('/').pop(), ka = anahtarAlani(t), a = `${OTURUM}.${islem}`;
  if (!IZLENEN.has(t)) return fetch(adres, s);
  let govde = [];
  try { const v = JSON.parse(s.body || 'null'); govde = Array.isArray(v) ? v : v ? [v] : []; } catch { /* gövdesiz */ }
  if (t === 'nakit_ayarlar' && govde.length && govde.every((x) => SESSIZ_AYAR.test(x.anahtar || ''))) return fetch(adres, s);
  const h = new Headers(s.headers), okuBas = new Headers(h);
  okuBas.delete('Prefer'); okuBas.delete('Content-Type'); okuBas.set('Accept', 'application/json');
  const ustune = /resolution=merge/.test(h.get('Prefer') || '');
  let once = [];
  if (is !== 'POST' || ustune) {
    const g = new URL(url);
    ['select', 'columns', 'on_conflict'].forEach((k) => g.searchParams.delete(k));
    if (is === 'POST') g.searchParams.set(ka, `in.(${govde.map((x) => `"${x[ka]}"`).join(',')})`);
    g.searchParams.set('select', '*');
    try { const r = await fetch(g, { headers: okuBas }); if (r.ok) once = await oku(r); } catch { /* önceki hâl okunamadı: yalnız geri alma eksik kalır */ }
  }
  if (is === 'POST' && !/return=representation/.test(h.get('Prefer') || '')) h.set('Prefer', [h.get('Prefer'), 'return=representation'].filter(Boolean).join(','));
  const r = await fetch(adres, { ...s, headers: h });
  if (!r.ok) return r;
  try {
    let l = [], i;
    if (is === 'PATCH') { i = 'degis'; const y = govde[0] || {}; l = once.map((o) => { const f = fark(o, y); return f.length ? { k: o[ka], b: baglam(t, o), o: sec(o, f), s: sec(y, f) } : null; }).filter(Boolean); }
    else if (is === 'DELETE') { i = 'sil'; l = once.map((o) => ({ k: o[ka], b: baglam(t, o), o })); }
    else {
      const don = await oku(r.clone());
      i = ustune && once.length ? 'degis' : 'ekle';
      l = govde.map((y, n) => {
        const k = don[n]?.[ka] ?? y[ka], o = once.find((x) => String(x[ka]) === String(k));
        if (o) { const f = fark(o, y); return f.length ? { k, b: baglam(t, o), o: sec(o, f), s: sec(y, f) } : null; }
        return { k, b: baglam(t, y), s: y };
      }).filter(Boolean);
    }
    if (l.length) yaz({ z: new Date().toISOString(), t, i, a, n: l.length, l: l.slice(0, 250) }, okuBas);
  } catch (e) { console.error(e); }
  return r;
}
const sec = (x, alanlar) => Object.fromEntries(alanlar.map((k) => [k, x[k] ?? null]));
// Satırın listede tanınması için gereken en az bilgi
const BAGLAM = { siparisler: ['ad'], nakit_plan: ['kalem', 'yon', 'siparis_id', 'tutar', 'doviz'], nakit_hareketleri: ['karsi_taraf', 'yon', 'siparis_id', 'tutar', 'doviz', 'kategori', 'notlar'], maliyet_kalemleri: ['kapsam', 'urun', 'kod', 'siparis_id', 'sistem', 'model', 'tedarikci'],
  kalemler: ['urun', 'sayfa_id'], kalem_fiyatlari: ['kalem_id'], sayfalar: ['ad'], sayfa_notlari: ['kalem', 'sayfa_id'], paketler: ['ad'], urun_gruplari: ['ad'], nakit_ayarlar: ['anahtar'] };
const baglam = (t, x) => Object.fromEntries((BAGLAM[t] || []).filter((k) => x[k] != null && x[k] !== '').map((k) => [k, x[k]]));

function yaz(kayit, bas) {
  const h = new Headers(bas);
  h.set('Content-Type', 'application/json'); h.set('Prefer', 'return=minimal');
  const body = JSON.stringify({ anahtar: `gecmis:${kayit.z}:${Math.random().toString(36).slice(2, 6)}`, deger: JSON.stringify(kayit), aciklama: '' });
  // keepalive: sayfa hemen kapansa da kayıt gider
  const gonder = (keepalive) => fetch(REST + 'nakit_ayarlar', { method: 'POST', headers: h, body, keepalive });
  gonder(body.length < 15000).then((r) => { if (!r.ok && r.status !== 409) throw new Error(r.status); }).catch(() => gonder(false)).catch(() => { /* çevrimdışı: günlük satırı atlanır */ });
}
