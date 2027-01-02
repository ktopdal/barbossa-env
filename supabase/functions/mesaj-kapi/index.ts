// Mesaj kapısı: Meta, WhatsApp'a gelen her mesajı ve "ulaştı, okundu" haberlerini buraya yollar.
// Sıra değişmez: imza denetlenir, ham kayıt veritabanına yazılır, sonra işlenir. Yazılamazsa 500 döner ve Meta aynı kaydı 7 gün boyunca yeniden yollar; iki kez gelen bir kez işlenir.
// Meta'nın imzalamadığı istek geri çevrilir. Zamanlayıcı (ozel.mesaj_bakim_cagir) işlenemeyenleri ve inmeyen dosyaları yeniden denetir: { is: 'bakim' }, x-gizli başlığıyla.
import webpush from 'npm:web-push@3.6.7';
import { anahtarlar, db, esit, graph, MetaHatasi, rpc } from './ortak.ts';
import { coz } from './cozucu.ts';

type Gelen = { kayit: number; gorusme: number; kisi: number; hat: string; tur: string; metin: string; ek: Record<string, unknown>; z: number; silinecek?: string };
const ENCOK = 50 * 1024 * 1024; // deponun tek dosya sınırı
const arkada = (is: Promise<unknown>) => { const p = is.catch((e) => console.error('arkada', e)); (globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(p); return p; };

async function imzaTamam(ham: BufferSource, baslik: string | null, gizli: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(gizli), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const i = [...new Uint8Array(await crypto.subtle.sign('HMAC', k, ham))].map((b) => b.toString(16).padStart(2, '0')).join('');
  return esit(baslik ?? '', `sha256=${i}`);
}

async function isle(id: number, govde: unknown, deneme = 0): Promise<Gelen[]> {
  try {
    const l = coz(govde), yeni = l.length ? await rpc<Gelen[]>('mesaj_al', { p_liste: l }) : [];
    await db.from('mesaj_olay').update({ islendi: new Date().toISOString(), hata: null }).eq('id', id);
    return yeni;
  } catch (e) {
    console.error('islenemedi', id, e);
    await db.from('mesaj_olay').update({ deneme: deneme + 1, hata: String((e as Error)?.message ?? e).slice(0, 500) }).eq('id', id);
    return [];
  }
}

// ------------------------------------------------------------------ gelen dosya: Meta 7 gün saklar, bizim kapalı depoya alınır
const UZANTI: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'video/mp4': 'mp4', 'video/3gpp': '3gp', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3', 'audio/mp4': 'm4a', 'audio/aac': 'aac', 'audio/amr': 'amr', 'application/pdf': 'pdf' };
async function indir(k: { kayit: number; gorusme: number; hat: string; ek: Record<string, unknown> }) {
  const sayi = Number(k.ek.indirme ?? 0) + 1;
  try {
    const { anahtar } = await anahtarlar();
    if (!anahtar) throw new Error('Meta anahtarı girilmemiş');
    const b = await graph<{ url: string; mime_type?: string; file_size?: number }>(`${k.ek.medya}?phone_number_id=${k.hat}`, { anahtar });
    if (Number(b.file_size ?? 0) > ENCOK) { await rpc('mesaj_ek', { p_kayit: k.kayit, p_ek: { indirme: 99, boy: Number(b.file_size), hata: 'Dosya 50 MB’tan büyük, alınmadı.' } }); return; }
    const r = await fetch(b.url, { headers: { Authorization: `Bearer ${anahtar}` }, signal: AbortSignal.timeout(90000) });
    if (!r.ok) throw new Error(`Dosya ${r.status}`);
    const v = new Uint8Array(await r.arrayBuffer()), cins = String(k.ek.mime ?? b.mime_type ?? r.headers.get('content-type') ?? 'application/octet-stream').split(';')[0].trim();
    const ad = String(k.ek.ad ?? ''), uz = UZANTI[cins] ?? (/\.([a-z0-9]{1,8})$/i.exec(ad)?.[1]?.toLowerCase() ?? 'bin'), yol = `gelen/${k.gorusme}/${k.kayit}.${uz}`;
    const { error } = await db.storage.from('mesaj').upload(yol, v, { contentType: cins, upsert: true });
    if (error) throw new Error(error.message);
    await rpc('mesaj_ek', { p_kayit: k.kayit, p_ek: { dosya: yol, boy: v.length } });
  } catch (e) {
    console.error('dosya', k.kayit, e);
    await rpc('mesaj_ek', { p_kayit: k.kayit, p_ek: { indirme: e instanceof MetaHatasi && e.durum === 404 ? 99 : sayi, hata: String((e as Error)?.message ?? e).slice(0, 200) } });
  }
}

// ------------------------------------------------------------------ telefona bildirim
const TUR: Record<string, string> = { foto: 'Fotoğraf', video: 'Video', ses: 'Ses kaydı', dosya: 'Belge', konum: 'Konum', kisi: 'Kişi kartı', cikartma: 'Çıkartma', bilinmeyen: 'Mesaj' };
type Abone = { id: number; endpoint: string; p256dh: string; auth: string };
async function kimlere(): Promise<Abone[]> { // cevap yazanların bildirime izin verdiği cihazlar
  const p = await db.from('profiller').select('id').in('rol', ['yonetici']).eq('kilitli', false);
  const { data } = await db.from('push_abonelikleri').select('*').in('kullanici_id', (p.data ?? []).map((x) => x.id));
  if (data?.length) webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT') ?? 'mailto:bildirim@barbossa.com.tr', Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!);
  return data ?? [];
}
const telefona = (kime: Abone[], veri: unknown) => Promise.all(kime.map(async (k) => {
  try { await webpush.sendNotification({ endpoint: k.endpoint, keys: { p256dh: k.p256dh, auth: k.auth } }, JSON.stringify(veri), { TTL: 6 * 3600, urgency: 'high', timeout: 15000 }); } catch (e) {
    const x = e as { statusCode?: number; body?: string };
    if (x.statusCode === 404 || x.statusCode === 410) await db.from('push_abonelikleri').delete().eq('id', k.id); else console.error('bildirim', x.statusCode, x.body);
  }
}));
function kisiBildirimi(no: number, ad: string | undefined, son: { metin: string; tur: string }, yeni: number) {
  const metin = (son.metin || TUR[son.tur] || 'Mesaj').replace(/\s+/g, ' ').slice(0, 180);
  return { baslik: ad || 'Yeni mesaj', metin: yeni > 1 ? `${metin}\n${yeni} okunmamış mesaj` : metin, grup: `mesaj-${no}`, url: `./#/crm/mesajlar/g${no}` };
}
const saatIstanbul = () => new Date().toLocaleTimeString('tr-TR', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit' });
async function bildir(yeni: Gelen[]) {
  const { data: a } = await db.from('mesaj_ayar').select('deger').eq('anahtar', 'bildirim').maybeSingle();
  const ayar = { acik: true, tek: true, sessiz: { acik: true, bas: '22:00', bit: '08:00' }, ...(a?.deger ?? {}) } as { acik: boolean; tek: boolean; sessiz: { acik: boolean; bas: string; bit: string } };
  const s = saatIstanbul(), { bas, bit } = ayar.sessiz;
  if (!ayar.acik || (ayar.sessiz.acik && (bas <= bit ? s >= bas && s < bit : s >= bas || s < bit))) return;
  const kime = await kimlere();
  if (!kime.length) return;
  for (const no of new Set(yeni.map((x) => x.gorusme))) {
    const l = yeni.filter((x) => x.gorusme === no), { data: g } = await db.from('mesaj_gorusme').select('yeni, kisi:mesaj_kisi(ad)').eq('id', no).single();
    if (!g?.yeni) continue; // program açıkken okunmuş
    // Üst üste yazınca telefon her mesajda çalmaz: önceki okunmamış mesajından iki dakika geçmediyse yeni bildirim gitmez
    if (ayar.tek && g.yeni > l.length) {
      const { data: o } = await db.from('mesaj_kayit').select('z').eq('gorusme_id', no).eq('yon', 'gelen').lt('id', Math.min(...l.map((x) => x.kayit))).order('id', { ascending: false }).limit(1).maybeSingle();
      if (o && l[0].z * 1000 - Date.parse(o.z) < 120000) continue;
    }
    const son = l[l.length - 1];
    await telefona(kime, kisiBildirimi(no, (g.kisi as unknown as { ad: string })?.ad, son, g.yeni));
  }
}
// Sessiz saatler bitince: o arada yazanlar tek bildirimde
async function geceBildir(l: { gorusme: number; ad: string; yeni: number; metin: string; tur: string }[]) {
  const kime = await kimlere(), adlar = l.slice(0, 3).map((x) => x.ad).join(', ');
  if (kime.length) await telefona(kime, l.length === 1 ? kisiBildirimi(l[0].gorusme, l[0].ad, l[0], l[0].yeni) : { baslik: `Gece ${l.length} kişi yazdı`, metin: l.length > 3 ? `${adlar} ve ${l.length - 3} kişi daha` : adlar, grup: 'mesaj-gece', url: './#/crm/mesajlar' });
}
async function sonra(yeni: Gelen[]) {
  const sil = yeni.map((x) => x.silinecek).filter((x): x is string => !!x), l = yeni.filter((x) => x.kayit);
  if (sil.length) await db.storage.from('mesaj').remove(sil);
  await Promise.all([l.length ? bildir(l) : null, ...l.filter((x) => x.ek.medya).map((x) => indir(x))]);
}

async function bakim() {
  const { data, error } = await db.from('mesaj_olay').select('id, govde, deneme').is('islendi', null).lt('deneme', 20).order('id').limit(50);
  if (error) throw new Error(error.message);
  const yeni: Gelen[] = [];
  for (const o of data) yeni.push(...await isle(o.id, o.govde, o.deneme));
  await sonra(yeni);
  const inmeyen = await rpc<{ id: number; gorusme_id: number; ek: Record<string, unknown> }[]>('mesaj_inmeyen');
  if (inmeyen.length) {
    const { data: g } = await db.from('mesaj_gorusme').select('id, hat').in('id', inmeyen.map((x) => x.gorusme_id));
    for (const k of inmeyen) await indir({ kayit: k.id, gorusme: k.gorusme_id, hat: g?.find((x) => x.id === k.gorusme_id)?.hat ?? '', ek: k.ek });
  }
  const gece = await rpc<Parameters<typeof geceBildir>[0] | null>('mesaj_gece', { p_al: true });
  if (gece) await geceBildir(gece);
  return { islenen: data.length, dosya: inmeyen.length, gece: gece?.length ?? 0 };
}

Deno.serve(async (req) => {
  const u = new URL(req.url), cevap = (m: string, durum = 200) => new Response(m, { status: durum, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  try {
    if (req.method === 'GET') { // Meta adresin bizim olduğunu doğruluyor
      const p = u.searchParams, { dogrulama } = await anahtarlar(true);
      return p.get('hub.mode') === 'subscribe' && dogrulama && esit(p.get('hub.verify_token') ?? '', dogrulama) ? cevap(p.get('hub.challenge') ?? '') : cevap('yok', 403);
    }
    if (req.method !== 'POST') return cevap('yok', 405);
    const gizliBaslik = req.headers.get('x-gizli');
    if (gizliBaslik) return esit(gizliBaslik, Deno.env.get('PUSH_GIZLI') ?? '') ? Response.json(await bakim()) : cevap('yok', 401);

    const ham = new Uint8Array(await req.arrayBuffer());
    if (ham.length > 4_000_000) return cevap('büyük', 413);
    let { gizli } = await anahtarlar();
    if (!gizli) return cevap('kurulmadı', 503);
    const imza = req.headers.get('x-hub-signature-256');
    if (!(await imzaTamam(ham, imza, gizli))) { // anahtar az önce değişmiş olabilir
      ({ gizli } = await anahtarlar(true));
      if (!gizli || !(await imzaTamam(ham, imza, gizli))) return cevap('imza tutmuyor', 401);
    }
    const govde = JSON.parse(new TextDecoder().decode(ham));
    const { data, error } = await db.from('mesaj_olay').insert({ govde }).select('id').single();
    if (error) { console.error('yazilamadi', error.message); return cevap('yazılamadı', 500); }
    const yeni = await isle(data.id, govde);
    if (yeni.length) arkada(sonra(yeni));
    return cevap('tamam');
  } catch (e) {
    console.error(e);
    return cevap('hata', 500);
  }
});
