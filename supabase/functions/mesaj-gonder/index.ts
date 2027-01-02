// Programın Mesajlar sayfasından istenen işler: cevap, yeniden gönderme, durdurma, yeni yazışma, şablonlar; yöneticiye ayrıca Meta bağlantısı.
// Cevap önce sıraya yazılır, sonra arkada tek tek gönderilir. Sıra bozulmasın diye bir öncekinin ulaşması kısa süre beklenir.
// Anahtarlar gizli kasadadır; program onları yazabilir, geri okuyamaz. Yanıtlarda yalnız "var" ya da "yok" bilgisi döner.
import { anahtarlar, db, graph, MetaHatasi, nedenYaz, rpc, esit } from './ortak.ts';

const PROGRAM = 'https://env.barbossa.com.tr/';
const KENDI = `${Deno.env.get('SUPABASE_URL')}/functions/v1/`;
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const yanit = (veri: unknown, durum = 200) => new Response(JSON.stringify(veri), { status: durum, headers: { ...cors, 'Content-Type': 'application/json' } });
const arkada = (is: Promise<unknown>) => { const p = is.catch((e) => console.error('arkada', e)); (globalThis as { EdgeRuntime?: { waitUntil: (p: Promise<unknown>) => void } }).EdgeRuntime?.waitUntil(p); };
const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
class Yok extends Error { constructor(m: string, public durum = 400) { super(m); } } // kullanıcıya olduğu gibi gösterilen hata

// deno-lint-ignore no-explicit-any
type Ham = any;
type Kayit = { id: number; gorusme_id: number; tur: string; metin: string; ek: Ham; durum: string; is_no: string | null };
type Hat = { id: string; kanal: string; ad: string; numara: string; hesap: string; deneme: boolean; dinle: boolean; cevap: boolean; sablonlar: Ham[] };
type Gorusme = { id: number; hat: string; karsi: string; tel: string | null; gelen_z: string | null; kisi_id: number };

async function gorusmeAl(id: unknown): Promise<[Gorusme, Hat]> {
  const { data: g } = await db.from('mesaj_gorusme').select('id, hat, karsi, tel, gelen_z, kisi_id').eq('id', Number(id)).maybeSingle();
  if (!g) throw new Yok('Görüşme bulunamadı', 404);
  const { data: h } = await db.from('mesaj_hat').select('*').eq('id', g.hat).single();
  return [g, h];
}

// ------------------------------------------------------------------ Meta'ya giden biçim
async function adresi(ek: Ham): Promise<string> { // kendi sitemizdeki dosya olduğu gibi, cihazdan yüklenen geçici adresle gider
  if (ek.dosya) {
    const { data, error } = await db.storage.from('mesaj').createSignedUrl(String(ek.dosya), 3600);
    if (error) throw new Error(error.message);
    return data.signedUrl;
  }
  return new URL(String(ek.adres ?? ''), PROGRAM).href;
}
async function bicim(r: Kayit): Promise<Record<string, unknown>> {
  const { tur, metin, ek } = r, alt = metin ? { caption: metin } : {};
  switch (tur) {
    case 'yazi': return { type: 'text', text: { body: metin, preview_url: true } };
    case 'foto': return { type: 'image', image: { link: await adresi(ek), ...alt } };
    case 'video': return { type: 'video', video: { link: await adresi(ek), ...alt } };
    case 'ses': return { type: 'audio', audio: { link: await adresi(ek) } };
    case 'dosya': return { type: 'document', document: { link: await adresi(ek), filename: String(ek.ad ?? 'belge.pdf'), ...alt } };
    case 'konum': return { type: 'location', location: { latitude: ek.enlem, longitude: ek.boylam, name: ek.yer, address: ek.alt } };
    case 'sablon': return { type: 'template', template: { name: ek.sablon.ad, language: { code: ek.sablon.dil }, ...(ek.sablon.parca?.length ? { components: ek.sablon.parca } : {}) } };
    default: throw new Yok('Bu tür gönderilemiyor');
  }
}

// Gönderme boşuna denenmesin: bu hatalarda paketin kalanı da gitmez
const BITIREN = new Set([10, 190, 200, 131005, 131026, 131030, 131031, 131042, 131047, 131048, 131050, 133010]);
const BEKLETEN = new Set([4, 80007, 130429, 131016, 131056]);
async function yolla(h: Hat, g: Gorusme, r: Kayit): Promise<string> {
  const { anahtar } = await anahtarlar();
  if (!anahtar) throw new Yok('Meta anahtarı girilmemiş');
  const govde = { messaging_product: 'whatsapp', recipient_type: 'individual', ...(g.tel ? { to: `+${g.tel}` } : { recipient: g.karsi }), ...(r.ek.yanit ? { context: { message_id: r.ek.yanit } } : {}), ...(await bicim(r)) };
  for (let i = 1; ; i++) {
    try {
      const s = await graph<{ messages?: { id: string }[] }>(`${h.id}/messages`, { anahtar, govde, ms: 45000 });
      if (!s.messages?.[0]?.id) throw new Error('Meta mesaj numarası vermedi');
      return s.messages[0].id;
    } catch (e) {
      if (i < 4 && e instanceof MetaHatasi && BEKLETEN.has(e.hata.code ?? 0)) { await bekle(i * 2500); continue; }
      throw e;
    }
  }
}
async function ulasti(id: number, ms: number): Promise<boolean> {
  for (const son = Date.now() + ms; Date.now() < son;) {
    await bekle(450);
    const { data } = await db.from('mesaj_kayit').select('durum').eq('id', id).maybeSingle();
    if (!data || ['ulasti', 'okundu', 'gitmedi'].includes(data.durum)) return true;
  }
  return false;
}
async function gorulduYaz(h: Hat, g: Gorusme) { // müşterinin son mesajı, biz cevap yazınca okundu görünür; açıp bakınca değil
  try {
    const { data: r } = await db.from('mesaj_kayit').select('dis_id').eq('gorusme_id', g.id).eq('yon', 'gelen').not('dis_id', 'is', null).order('id', { ascending: false }).limit(1).maybeSingle(), { anahtar } = await anahtarlar();
    if (r && anahtar) await graph(`${h.id}/messages`, { anahtar, govde: { messaging_product: 'whatsapp', status: 'read', message_id: r.dis_id } });
  } catch (e) { console.error('okundu', String(e)); }
}

// Görüşmenin sırasını boşaltır. Aynı görüşmede iki iş aynı anda göndermez; ikincisi sıraya yazar, birincisi onları da gönderir
async function sirayiGonder(no: number) {
  const isci = crypto.randomUUID(), bas = Date.now();
  for (let tur = 0; tur < 5; tur++) {
    if (!(await rpc<boolean>('mesaj_sahiplen', { p_gorusme: no, p_isci: isci }))) return;
    let giden = 0;
    try {
      const [g, h] = await gorusmeAl(no);
      let onceki = 0, sure = 6000;
      for (;;) {
        if (onceki && !(await ulasti(onceki, sure))) sure = 900; // telefonu kapalı: kalanlar için uzun beklenmez
        if (Date.now() - bas > 100000) { // arkada en çok 150 saniye çalışılabiliyor: kalanı yeni bir iş sürdürür
          await rpc('mesaj_birak', { p_gorusme: no, p_isci: isci });
          await fetch(`${KENDI}mesaj-gonder`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-gizli': Deno.env.get('PUSH_GIZLI') ?? '' }, body: JSON.stringify({ is: 'devam', gorusme: no }) });
          return;
        }
        await rpc('mesaj_sahiplen', { p_gorusme: no, p_isci: isci });
        const [r] = await rpc<Kayit[]>('mesaj_siradaki', { p_gorusme: no, p_isci: isci });
        if (!r) break;
        if (!giden++) await gorulduYaz(h, g);
        try {
          await rpc('mesaj_gitti', { p_kayit: r.id, p_dis: await yolla(h, g, r) });
          onceki = r.id;
        } catch (e) {
          const kod = e instanceof MetaHatasi ? e.hata.code ?? 0 : -1;
          console.error('gitmedi', r.id, kod, String((e as Error)?.message ?? e));
          await rpc('mesaj_gitmedi', { p_kayit: r.id, p_neden: e instanceof MetaHatasi || e instanceof Yok ? e.message : 'Bağlantı koptu, gidip gitmediği bilinmiyor.' });
          if (r.is_no && (kod === -1 || BITIREN.has(kod))) await rpc('mesaj_iptal', { p_is: r.is_no, p_neden: 'Önceki mesaj gitmediği için gönderilmedi.', p_durum: 'gitmedi' });
          onceki = 0;
        }
      }
    } finally { await rpc('mesaj_birak', { p_gorusme: no, p_isci: isci }); }
    // Bırakırken araya yeni mesaj girdiyse bir tur daha
    const { count } = await db.from('mesaj_kayit').select('id', { count: 'exact', head: true }).eq('gorusme_id', no).eq('durum', 'sirada');
    if (!count) return;
  }
}

// ------------------------------------------------------------------ istekler
const TURLER = new Set(['yazi', 'foto', 'video', 'ses', 'dosya', 'konum', 'sablon']);
async function gonder(v: Ham, kim: string) {
  const [g, h] = await gorusmeAl(v.gorusme), l: Ham[] = Array.isArray(v.liste) ? v.liste : [];
  if (!h.cevap) throw new Yok('Bu numaranın cevabı şimdilik Kommo’dan veriliyor.', 409);
  if (!l.length || l.length > 60) throw new Yok('Gönderilecek bir şey yok');
  for (const x of l) {
    if (!TURLER.has(x?.tur)) throw new Yok('Bu tür gönderilemiyor');
    if (x.tur === 'yazi' && !String(x.metin ?? '').trim()) throw new Yok('Boş mesaj gönderilmez');
    if (String(x.metin ?? '').length > (x.tur === 'yazi' || x.tur === 'sablon' ? 4096 : 1024)) throw new Yok('Yazı çok uzun');
  }
  const sablon = l.every((x) => x.tur === 'sablon');
  if (!sablon && !(g.gelen_z && Date.now() - Date.parse(g.gelen_z) < 864e5)) throw new Yok('24 saat doldu. Yalnız onaylı şablon gider.', 409);
  if (sablon && l.some((x) => x.ek?.sablon?.tur === 'MARKETING')) {
    const { data: k } = await db.from('mesaj_kisi').select('kampanyasiz').eq('id', g.kisi_id).single();
    if (k?.kampanyasiz) throw new Yok('Bu kişi kampanya mesajı istemiyor.', 409);
  }
  const kayitlar = await rpc<Kayit[]>('mesaj_siraya', { p_gorusme: g.id, p_kim: kim, p_paket: String(v.paket ?? '').slice(0, 80), p_is: l.length > 1 ? crypto.randomUUID() : null, p_liste: l.map((x) => ({ tur: x.tur, metin: String(x.metin ?? ''), ek: x.ek ?? {} })) });
  arkada(sirayiGonder(g.id));
  return { kayitlar };
}

async function sablonlariAl(h: Hat, anahtar: string) {
  const s = await graph<{ data: Ham[] }>(`${h.hesap}/message_templates?fields=id,name,language,status,category,parameter_format,components&limit=200`, { anahtar });
  const sablonlar = s.data.filter((x) => x.status === 'APPROVED').map((x) => ({ id: x.id, ad: x.name, dil: x.language, tur: x.category, bicim: x.parameter_format, parca: x.components }));
  const { error } = await db.from('mesaj_hat').update({ sablonlar }).eq('id', h.id);
  if (error) throw new Error(error.message);
  return sablonlar;
}

// Meta'nın deneme numarası: adı "Test Number" ya da +1 555 ile başlar
const denemeMi = (n: Ham) => /^test number$/i.test(n.verified_name ?? '') || /^\+?1[\s(-]*555/.test(n.display_phone_number ?? '');
async function baglanti() {
  const a = await anahtarlar(true), { data: hatlar } = await db.from('mesaj_hat').select('id, kanal, ad, numara, hesap, deneme, dinle, cevap, durum').order('olusturma');
  const c = { uygulama: a.uygulama ?? '', gizli: !!a.gizli, anahtar: !!a.anahtar, hatlar: hatlar ?? [], bulunan: [] as Ham[], bitis: 0, hata: '' };
  if (!a.uygulama || !a.gizli || !a.anahtar) return c;
  try {
    const { data: t } = await graph<{ data: Ham }>(`debug_token?input_token=${encodeURIComponent(a.anahtar)}`, { anahtar: `${a.uygulama}|${a.gizli}` });
    if (!t.is_valid) { c.hata = `Meta anahtarı geçersiz: ${t.error?.message ?? ''}`.trim(); return c; }
    if (String(t.app_id) !== a.uygulama) { c.hata = 'Bu anahtar başka bir uygulama için üretilmiş.'; return c; }
    const eksik = ['whatsapp_business_messaging', 'whatsapp_business_management'].filter((x) => !(t.scopes ?? []).includes(x));
    if (eksik.length) { c.hata = `Anahtarda eksik izin var: ${eksik.join(', ')}`; return c; }
    c.bitis = Number(t.expires_at ?? 0);
    let hesap: string[] = [...new Set<string>((t.granular_scopes ?? []).filter((x: Ham) => /^whatsapp/.test(x.scope)).flatMap((x: Ham) => x.target_ids ?? []))];
    if (!hesap.length) hesap = (await graph<{ data: Ham[] }>('me/assigned_whatsapp_business_accounts?fields=id', { anahtar: a.anahtar })).data.map((x) => String(x.id));
    for (const id of hesap) {
      const w = await graph<Ham>(`${id}?fields=id,name`, { anahtar: a.anahtar }), n = await graph<{ data: Ham[] }>(`${id}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,status`, { anahtar: a.anahtar });
      c.bulunan.push(...n.data.map((x) => ({ id: String(x.id), numara: x.display_phone_number, ad: x.verified_name ?? '', kalite: x.quality_rating ?? '', durum: x.status ?? '', hesap: id, hesapAdi: w.name ?? '', deneme: denemeMi(x) })));
    }
    if (!c.bulunan.length) c.hata = 'Anahtar hiçbir WhatsApp hesabını görmüyor. System user’a WhatsApp hesabı atanmamış olabilir.';
  } catch (e) { c.hata = String((e as Error)?.message ?? e); }
  return c;
}
async function kur(v: Ham) {
  const u = String(v.uygulama ?? '').trim(), g = String(v.gizli ?? '').trim(), t = String(v.anahtar ?? '').trim();
  if (u && !/^\d{8,20}$/.test(u)) throw new Yok('App ID yalnız rakamdan oluşur.');
  if (g && !/^[0-9a-f]{32}$/i.test(g)) throw new Yok('App secret 32 harf ve rakamdır. Eksik ya da fazla kopyalanmış olabilir.');
  if (t && (t.length < 60 || /\s/.test(t))) throw new Yok('Erişim anahtarı eksik kopyalanmış görünüyor.');
  for (const [ad, d] of [['uygulama', u], ['gizli', g], ['anahtar', t]]) if (d) await rpc('mesaj_anahtar_yaz', { p_ad: ad, p_deger: d });
  return await baglanti();
}
async function hatEkle(v: Ham) {
  const c = await baglanti(), n = c.bulunan.find((x) => x.id === String(v.id));
  if (!n) throw new Yok(c.hata || 'Bu numara anahtarın gördüğü numaralar arasında değil.');
  const a = await anahtarlar(true);
  let dogrulama = a.dogrulama;
  if (!dogrulama) { dogrulama = [...crypto.getRandomValues(new Uint8Array(20))].map((b) => b.toString(16).padStart(2, '0')).join(''); await rpc('mesaj_anahtar_yaz', { p_ad: 'dogrulama', p_deger: dogrulama }); }
  // Önce bizim adres uygulamaya yazılır (Meta o anda kapıyı yoklar), sonra uygulama bu WhatsApp hesabını dinlemeye başlar. Hesabı dinleyen başka programlara dokunulmaz
  await graph(`${a.uygulama}/subscriptions`, { anahtar: `${a.uygulama}|${a.gizli}`, govde: { object: 'whatsapp_business_account', callback_url: `${KENDI}mesaj-kapi`, verify_token: dogrulama, fields: 'messages' } });
  await graph(`${n.hesap}/subscribed_apps`, { anahtar: a.anahtar!, govde: {} });
  const { data: h, error } = await db.from('mesaj_hat').upsert({ id: n.id, kanal: 'wa', ad: n.ad, numara: n.numara, hesap: n.hesap, deneme: n.deneme, dinle: true, cevap: n.deneme || v.cevap === true, durum: { kalite: n.kalite, durum: n.durum, z: new Date().toISOString() } }).select('*').single();
  if (error) throw new Error(error.message);
  await sablonlariAl(h, a.anahtar!).catch((e) => console.error('sablonlar', String(e)));
  return await baglanti();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const v: Ham = (await req.json().catch(() => null)) ?? {}, gizli = req.headers.get('x-gizli');
    if (gizli) {
      if (!esit(gizli, Deno.env.get('PUSH_GIZLI') ?? '') || v.is !== 'devam') return yanit({ hata: 'Yetki yok' }, 401);
      arkada(sirayiGonder(Number(v.gorusme)));
      return yanit({ tamam: true });
    }
    const { data: u } = await db.auth.getUser((req.headers.get('Authorization') ?? '').replace('Bearer ', ''));
    if (!u?.user) return yanit({ hata: 'Oturum geçersiz' }, 401);
    const { data: ben } = await db.from('profiller').select('rol, kilitli, ad_soyad, kullanici_adi').eq('id', u.user.id).single();
    if (!ben || ben.kilitli || !['yonetici', 'mesaj'].includes(ben.rol)) return yanit({ hata: 'Yetki yok' }, 403);
    const kim = String(ben.ad_soyad || ben.kullanici_adi).trim().split(/\s+/)[0];

    switch (v.is) {
      case 'gonder': return yanit(await gonder(v, kim));
      case 'dur': return yanit({ iptal: await rpc<number>('mesaj_iptal', { p_is: String(v.is_no), p_neden: `${kim} durdurdu` }) });
      case 'yeniden': {
        const r = await rpc<Kayit>('mesaj_yeniden', { p_kayit: Number(v.kayit) });
        arkada(sirayiGonder(r.gorusme_id));
        return yanit({ kayitlar: [r] });
      }
      case 'yeni': {
        let tel = String(v.tel ?? '').replace(/\D/g, '');
        if (/^0?5\d{9}$/.test(tel)) tel = `90${tel.replace(/^0/, '')}`; // Türkiye cep numarası
        if (tel.startsWith('00')) tel = tel.slice(2);
        if (tel.length < 10 || tel.length > 15) throw new Yok('Telefon eksik görünüyor');
        return yanit({ gorusme: await rpc<number>('mesaj_yeni', { p_hat: String(v.hat), p_tel: tel, p_ad: String(v.ad ?? '').slice(0, 80) }) });
      }
      case 'sablonlar': {
        const { data: h } = await db.from('mesaj_hat').select('*').eq('id', String(v.hat)).maybeSingle(), { anahtar } = await anahtarlar();
        if (!h || !anahtar) throw new Yok('Hat bağlı değil', 404);
        return yanit({ sablonlar: await sablonlariAl(h, anahtar) });
      }
    }
    // Bağlantı işleri yalnız yöneticinin
    if (ben.rol !== 'yonetici') return yanit({ hata: 'Yetki yok' }, 403);
    switch (v.is) {
      case 'baglanti': return yanit(await baglanti());
      case 'kur': return yanit(await kur(v));
      case 'hat-ekle': return yanit(await hatEkle(v));
      case 'hat-ayar': {
        const d = Object.fromEntries(['dinle', 'cevap'].filter((k) => typeof v[k] === 'boolean').map((k) => [k, v[k]]));
        if (Object.keys(d).length) { const { error } = await db.from('mesaj_hat').update(d).eq('id', String(v.id)); if (error) throw new Error(error.message); }
        return yanit(await baglanti());
      }
    }
    return yanit({ hata: 'Bilinmeyen istek' }, 400);
  } catch (e) {
    if (e instanceof Yok) return yanit({ hata: e.message }, e.durum);
    if (e instanceof MetaHatasi) return yanit({ hata: nedenYaz(e.hata) }, 502);
    console.error(e);
    return yanit({ hata: String((e as Error)?.message ?? e) }, 500);
  }
});
