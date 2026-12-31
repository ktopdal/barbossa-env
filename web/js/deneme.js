// Barbossa ERP - deneme siparişinin deposu. Denemenin hiçbir satırı sipariş, para, plan ve satın alma tablolarına yazılmaz; gerçek hesaplara karışması bu yüzden mümkün değildir.
// Her satırı nakit_ayarlar'da ayrı bir karttır: 'deneme:<no>:<tablo>:<satır no>'. Denemede yazılan ayar ve kartlar (müşteri, seçimler, mektuplar) 'deneme:<no>:ayar:<anahtar>'.
// Deneme sayfası açıkken o tablolara giden yazmalar burada bu kartlara çevrilir (ortak.js); formlar ve sayfalar farkı bilmez.
import { SUPABASE_URL } from './config.js';

const REST = SUPABASE_URL + '/rest/v1/', AYAR = REST + 'nakit_ayarlar';
const BOS = {
  siparisler: { model: '', sayfa_id: null, para_birimi: 'EUR', sozlesme_bedeli: null, onceden_alinan: null, acilis_alacagi: null, acilis_notu: '', teslim_hedefi: null, motor: '', motor_maliyeti: null, notlar: '', sira: 0 },
  nakit_plan: { kalem: '', vade: null, doviz: 'TRY', tutar: null, ozel_kur: null, durum: 'bekliyor', notlar: '', sira: 0 },
  nakit_hareketleri: { plan_id: null, karsi_taraf: '', kanal: '', doviz: 'TRY', sozlesme_dovizinde: null, tl_karsiligi: null, belge: '', notlar: '' },
  maliyet_kalemleri: { model: '', bolum: '', sistem: '', kod: '', marka: '', tedarikci: '', miktar: null, birim: '', plan_birim: null, plan_toplam: null, gerceklesen: null, odenen: null, kalan_odeme: null, doviz: 'EUR', odeme_gunu: null, hazir: null, hedef: null, notlar: '', sira: 0 },
};
const TABLO = Object.keys(BOS), GERCEK = /^(bildirim|gecmis:|deneme:|son_yedek$|kur_|app:)/; // bunlar deneme sayfası açıkken de programın kendi ayarıdır
const DENEME = new Map(); // no -> { siparisler, nakit_plan, nakit_hareketleri, maliyet_kalemleri: Map(satır no -> satır), ayar: Map(anahtar -> kart) }
export const denemeAnahtari = (k) => k.startsWith('deneme:');
export const denemeAl = (no) => { const d = DENEME.get(no); return d && { siparis: [...d.siparisler.values()][0], plan: [...d.nakit_plan.values()], hareket: [...d.nakit_hareketleri.values()], maliyet: [...d.maliyet_kalemleri.values()], ayar: Object.fromEntries(d.ayar) }; };
export const denemeler = () => [...DENEME.values()].map((d) => [...d.siparisler.values()][0]).filter(Boolean).sort((a, b) => a.id - b.id);

// Veritabanından okunan kartlardan kurulur (veri.js, yukle)
export function denemeleriKur(kartlar) {
  DENEME.clear();
  for (const x of kartlar) {
    const [, no, t, k] = x.anahtar.match(/^deneme:(\d+):(\w+):(.+)$/) || [];
    if (!no) continue;
    if (!DENEME.has(Number(no))) DENEME.set(Number(no), { ...Object.fromEntries(TABLO.map((y) => [y, new Map()])), ayar: new Map() });
    const d = DENEME.get(Number(no));
    if (t === 'ayar') d.ayar.set(k, { anahtar: k, deger: x.deger, aciklama: x.aciklama });
    else if (d[t]) try { d[t].set(Number(k), { ...BOS[t], ...JSON.parse(x.deger), id: Number(k), ...(t === 'siparisler' ? {} : { siparis_id: Number(no) }) }); } catch { /* bozuk kart atlanır */ }
  }
}

const kisalt = (t, r) => JSON.stringify(Object.fromEntries(Object.entries(r).filter(([k, v]) => !['id', 'siparis_id'].includes(k) && k[0] !== '_' && v !== undefined && v !== (BOS[t][k] ?? undefined))));
const kart = (no, t, r) => ({ anahtar: `deneme:${no}:${t}:${r.id}`, deger: kisalt(t, r), aciklama: '' });
const yeniNo = (d, t) => 1 + Math.max(9e6, ...d[t].keys());
// PostgREST süzgeci: alan=eq.değer, alan=in.(a,b), alan=is.null
function uyar(r, u) {
  for (const [k, v] of u.searchParams) {
    if (['select', 'columns', 'order', 'on_conflict', 'limit'].includes(k)) continue;
    const [, op, d] = v.match(/^(\w+)\.([\s\S]*)$/) || [], x = r[k] == null ? '' : String(r[k]);
    if (op === 'eq' ? x !== d : op === 'neq' ? x === d : op === 'is' ? !(d === 'null' && r[k] == null) : op === 'in' ? !liste(d).includes(x) : true) return false;
  }
  return true;
}
const liste = (d) => [...d.slice(1, -1).matchAll(/"((?:[^"\\]|\\.)*)"|([^,]+)/g)].map((m) => (m[1] != null ? m[1].replace(/\\(.)/g, '$1') : m[2]));

// Yazma isteğini denemenin kartlarına çevirir. Dönen: yanıt sözü; istek denemeyi ilgilendirmiyorsa null
export function denemeYaz(no, adres, s) {
  const u = new URL(typeof adres === 'string' ? adres : adres.url || String(adres)), t = u.href.startsWith(REST) ? u.pathname.split('/').pop() : '', d = DENEME.get(no), is = s.method.toUpperCase();
  if (!d || !t) return null;
  const h = new Headers(s.headers), don = /return=representation/.test(h.get('Prefer') || ''), tek = /vnd\.pgrst\.object/.test(h.get('Accept') || '');
  const v = s.body ? JSON.parse(s.body) : null, l = Array.isArray(v) ? v : v ? [v] : [];
  if (t === 'nakit_ayarlar') {
    const hedef = u.searchParams.get('anahtar') || '', adlar = is === 'POST' ? l.map((x) => x.anahtar) : hedef.startsWith('in.') ? liste(hedef.slice(3)) : hedef.startsWith('eq.') ? [hedef.slice(3)] : [];
    if (!adlar.length || adlar.some((k) => GERCEK.test(k))) return null;
    const on = `deneme:${no}:ayar:`;
    if (is === 'POST') { l.forEach((x) => d.ayar.set(x.anahtar, { ...x })); return yazdir(h, l.map((x) => ({ ...x, anahtar: on + x.anahtar })), [], don && l, tek); }
    if (is === 'DELETE') { adlar.forEach((k) => d.ayar.delete(k)); return yazdir(h, [], adlar.map((k) => on + k), don && [], tek); }
    return null;
  }
  if (!TABLO.includes(t)) return /^(kalemler|kalem_fiyatlari|sayfalar|sayfa_notlari|paketler|urun_gruplari)$/.test(t) ? Promise.resolve(new Response(JSON.stringify({ message: 'Deneme siparişinden envanter listesi değişmez' }), { status: 400, headers: { 'content-type': 'application/json' } })) : null;
  const bag = t === 'siparisler' ? {} : { siparis_id: no };
  if (is === 'POST') { const y = l.map((x) => { const r = { ...BOS[t], ...x, id: yeniNo(d, t), ...bag }; d[t].set(r.id, r); return r; }); return yazdir(h, y.map((r) => kart(no, t, r)), [], don && y, tek); }
  const r = [...d[t].values()].filter((x) => uyar(x, u));
  if (is === 'PATCH') { r.forEach((x) => Object.assign(x, v, bag)); return yazdir(h, r.map((x) => kart(no, t, x)), [], don && r, tek); }
  if (is === 'DELETE') { r.forEach((x) => d[t].delete(x.id)); return yazdir(h, [], r.map((x) => kart(no, t, x).anahtar), don && r, tek); }
  return null;
}
async function yazdir(h0, ekle, sil, don, tek) {
  const h = new Headers(h0); h.delete('Accept'); h.set('Content-Type', 'application/json'); h.set('Prefer', 'resolution=merge-duplicates,return=minimal');
  if (ekle.length) { const r = await fetch(`${AYAR}?on_conflict=anahtar`, { method: 'POST', headers: h, body: JSON.stringify(ekle.map(({ anahtar, deger, aciklama }) => ({ anahtar, deger, aciklama: aciklama || '' }))) }); if (!r.ok) return r; }
  for (let i = 0; i < sil.length; i += 60) { const r = await fetch(`${AYAR}?anahtar=in.(${encodeURIComponent(sil.slice(i, i + 60).map((k) => `"${k}"`).join(','))})`, { method: 'DELETE', headers: h }); if (!r.ok) return r; }
  return new Response(don ? JSON.stringify(tek ? don[0] ?? null : don) : null, { status: don ? 200 : 204, headers: { 'content-type': 'application/json' } });
}
// Yeni deneme: hazır satırlarıyla açılır; dönen sipariş numarası
export function denemeKartlari({ siparis, plan = [], hareket = [], maliyet = [], ayar = {} }) {
  const no = 1 + Math.max(9000, ...DENEME.keys()), l = [kart(no, 'siparisler', { ...BOS.siparisler, ...siparis, id: no })];
  [['nakit_plan', plan], ['nakit_hareketleri', hareket], ['maliyet_kalemleri', maliyet]].forEach(([t, r]) => r.forEach((x, i) => l.push(kart(no, t, { ...BOS[t], ...x, id: 9000001 + i }))));
  for (const [k, y] of Object.entries(typeof ayar === 'function' ? ayar(no) : ayar)) l.push({ anahtar: `deneme:${no}:ayar:${k}`, deger: JSON.stringify(y), aciklama: y.ad || '' });
  return { no, l };
}
