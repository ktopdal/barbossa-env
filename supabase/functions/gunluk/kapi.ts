// GitHub kapısı: Barbossa uygulamasının sohbeti telefona alarm ve bildirim gönderir.
// Paylaşılan şifre ya da anahtar yoktur. İstek GitHub Actions'tan gelir; GitHub'ın o iş için verdiği kısa ömürlü kimlik jetonuna (OIDC) bakılır, aşağıdaki koşulların biri bile tutmazsa kapı açılmaz.
// Bu dosya yalnız 'bildirim:' ile başlayan kayıtlara, gönderme kaydına ve telefon sayısına dokunur; finans, müşteri ve satın alma kayıtlarını okumaz, değiştirmez.
// İstekler (POST, x-github başlığında jeton):
//   { is: 'alarm-ekle', mesaj, gun: '2026-12-31', saat: '16:30', tekrar: '' | 'gun' | 'hafta' } → { id, telefon }
//   { is: 'alarm-sil', id } → { silindi }      { is: 'alarm-liste' } → { telefon, alarmlar }      { is: 'alarm-simdi', mesaj } → { gitti }
// Gitmeyen bildirimin nedeni yanıtta da yazar: hata: [{ kod: 410, neden: 'Unregistered' }]. kod telefonun bildirim servisinin döndüğü koddur, 0 ise servise hiç gidilemedi
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'npm:jose@6.3.1';
import type { SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { dakika, gunEkle, istanbul, sonrakiGun } from './bildirim-plan.js';

const GITHUB = 'https://token.actions.githubusercontent.com';
// repository_owner_id: hesabın değişmeyen numarası; hesap adı bir gün başkasına geçse de kapı ona açılmaz
const KOSUL: Record<string, string> = { repository: 'ktopdal/alyssa-kaynak', repository_owner_id: '344066862', ref: 'refs/heads/ajan/alarm' };
const anahtarlar = createRemoteJWKSet(new URL(Deno.env.get('GITHUB_JWKS') ?? `${GITHUB}/.well-known/jwks`));

// Jeton geçerliyse içindekiler, değilse tutmayan koşulun adı
export async function jetonaBak(jeton: string | null): Promise<{ jeton?: JWTPayload; hata?: string }> {
  if (!jeton) return { hata: 'x-github başlığı yok' };
  try {
    const { payload } = await jwtVerify(jeton, anahtarlar, { issuer: GITHUB, audience: 'barbossa-erp', algorithms: ['RS256'], requiredClaims: ['exp', 'jti'], clockTolerance: 30 });
    const tutmayan = Object.keys(KOSUL).find((k) => payload[k] !== KOSUL[k]);
    return tutmayan ? { hata: `${tutmayan} tutmuyor` } : { jeton: payload };
  } catch (e) {
    const x = e as { code?: string; claim?: string };
    return { hata: x.claim ? `${x.claim} tutmuyor` : `jeton geçersiz (${x.code ?? 'okunamadı'})` };
  }
}

export type Hata = { kod: number; neden: string };
// Gönderme kaydında neden tek satır yazı olarak durur: '410 Unregistered', 'yok' (kayıtlı telefon yok), 'yarim' (gönderme bitmedi)
export const hataYaz = (h: Hata) => `${h.kod || ''} ${h.neden}`.trim();
export const hataCoz = (e?: string): Hata[] => (!e ? [] : [e === 'yok' ? { kod: 0, neden: 'Kayıtlı telefon yok' } : e === 'yarim' ? { kod: 0, neden: 'Gönderme bitmedi' } : { kod: Number(/^\d{3}(?= )/.exec(e)?.[0] ?? 0), neden: e.replace(/^\d{3} /, '') }]);

type Kart = { id: string; mesaj: string; gun: string; saat: string; tekrar?: string };
type Satir = { anahtar: string; deger: string; aciklama: string };
export type Araclar = {
  db: SupabaseClient; an: number; telefonSayisi: () => Promise<number>;
  gonder: (gun: string, id: string, baslik: string, mesaj: string, vakit: string, saat: string, ek: Record<string, unknown>) => Promise<{ gitti: number; hata: Hata[] }>; // gitti: kaç cihaza
};

// Aynı jetonla yinelenen aynı istek aynı numarayı alır: bağlantı koptuğu için yeniden gönderilen istek ikinci bir alarm açmaz
const numara = async (...x: unknown[]) => 'g' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(x))))].slice(0, 8).map((b) => b.toString(16).padStart(2, '0')).join('');
const gunMu = (g: string) => /^\d{4}-\d\d-\d\d$/.test(g) && !Number.isNaN(Date.parse(g)) && new Date(g).toISOString().startsWith(g);

export async function alarm(g: Record<string, unknown>, jeton: JWTPayload, { db, an, telefonSayisi, gonder }: Araclar): Promise<[unknown, number?]> {
  const tablo = () => db.from('nakit_ayarlar'), { gun: bugun, saat: simdi } = istanbul(an), yok = (hata: string, durum = 400): [unknown, number] => [{ hata }, durum];
  const kontrol = <T>(r: { data: T; error: { message: string } | null }) => { if (r.error) throw new Error(r.error.message); return r.data; };
  const kartlar = async (): Promise<Kart[]> => kontrol(await tablo().select('anahtar, deger').like('anahtar', 'bildirim:%'))!.map((x) => ({ ...JSON.parse(x.deger || '{}'), id: x.anahtar.slice('bildirim:'.length) }));
  // Değişiklik geçmişine de yazılır: sohbetin eklediği ve sildiği programda görünür, oradan geri alınabilir
  const gecmise = async (i: 'ekle' | 'sil', s: Satir) => {
    const z = new Date(an).toISOString();
    await tablo().insert({ anahtar: `gecmis:${z}:${crypto.randomUUID().slice(0, 4)}`, deger: JSON.stringify({ z, t: 'nakit_ayarlar', i, a: `sohbet.${s.anahtar}.${i}`, n: 1, l: [{ k: s.anahtar, b: { anahtar: s.anahtar }, [i === 'ekle' ? 's' : 'o']: s }] }), aciklama: '' });
  };
  const yazi = (x: unknown) => (typeof x === 'string' ? x.trim() : ''), mesaj = yazi(g.mesaj);
  if ((g.is === 'alarm-ekle' || g.is === 'alarm-simdi') && (!mesaj || mesaj.length > 500)) return yok('mesaj 1 ile 500 karakter arasında olmalı');

  const sonuc = ({ gitti, hata }: { gitti: number; hata: Hata[] }) => (hata.length ? { gitti, hata } : { gitti });
  if (g.is === 'alarm-simdi') return [sonuc(await gonder(bugun, await numara(jeton.jti, g.is, mesaj), 'Barbossa', mesaj, simdi, simdi, { k: 'simdi' }))];

  if (g.is === 'alarm-liste') {
    const giden = kontrol(await tablo().select('anahtar, aciklama').like('anahtar', 'bildirim_giden:%'))!, bak = new Map(giden.map((x) => [x.anahtar.slice('bildirim_giden:'.length), x.aciklama]));
    const durum = (k: Kart) => (k.tekrar ? 'sirada' : bak.get(`${k.gun}:${k.id}`) === 'gitti' ? 'gitti' : k.gun > bugun || (k.gun === bugun && k.saat >= simdi) ? 'sirada' : 'gitmedi');
    const l = (await kartlar()).sort((a, b) => `${a.gun} ${a.saat}`.localeCompare(`${b.gun} ${b.saat}`));
    // Son gönderimi başarısız olan alarmların nedeni; yalnız bu alarmların kaydı okunur
    const son = new Map<string, string>();
    for (const a of bak.keys()) { const id = a.split(':')[1]; if ((son.get(id) ?? '') < a) son.set(id, a); }
    const gitmeyen = l.map((k) => son.get(k.id)).filter((a): a is string => !!a && bak.get(a) !== 'gitti').slice(0, 50);
    const neden = new Map(gitmeyen.length ? kontrol(await tablo().select('anahtar, deger').in('anahtar', gitmeyen.map((a) => `bildirim_giden:${a}`)))!.map((x) => [x.anahtar.split(':')[2], hataCoz(JSON.parse(x.deger || '{}').e)]) : []);
    return [{ telefon: await telefonSayisi(), alarmlar: l.map((k) => ({ id: k.id, mesaj: k.mesaj, gun: k.gun, saat: k.saat, tekrar: k.tekrar || '', durum: durum(k), ...(neden.get(k.id)?.length ? { hata: neden.get(k.id) } : {}) })) }];
  }

  if (g.is === 'alarm-sil') {
    const id = yazi(g.id);
    if (!/^[a-z0-9]{4,40}$/.test(id)) return yok('id geçersiz');
    const silinen = kontrol(await tablo().delete().eq('anahtar', `bildirim:${id}`).select('anahtar, deger, aciklama'))!;
    if (!silinen.length) return yok('Bu numarayla bildirim yok', 404);
    await gecmise('sil', silinen[0]);
    return [{ silindi: id }];
  }

  if (g.is === 'alarm-ekle') {
    const gun = yazi(g.gun), saat = yazi(g.saat), tekrar = String(g.tekrar ?? '');
    if (!gunMu(gun)) return yok('gun 2026-12-31 biçiminde olmalı');
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(saat)) return yok('saat 16:30 biçiminde olmalı');
    if (!['', 'gun', 'hafta'].includes(tekrar)) return yok('tekrar boş, "gun" ya da "hafta" olmalı');
    const gec = (Date.parse(bugun) - Date.parse(gun)) / 6e4 + dakika(simdi) - dakika(saat); // dakika; eksi ise vakti gelmedi
    if (!tekrar && gec > 30) return yok(`Bu saat geçti (Türkiye saati ${bugun} ${simdi})`);
    // Sayfadaki gibi: tekrarlayan, bugünkü saati geçtiyse sıradaki günden başlar
    let ilk = gun;
    if (tekrar) { ilk = sonrakiGun({ gun, tekrar }, bugun); if (ilk === bugun && saat <= simdi) ilk = sonrakiGun({ gun, tekrar }, gunEkle(bugun, 1)); }
    const l = await kartlar(), ayni = l.find((k) => k.mesaj === mesaj && k.gun === ilk && k.saat === saat && (k.tekrar || '') === tekrar);
    let id = ayni?.id;
    if (!id) {
      if (l.length >= 400) return yok('En çok 400 bildirim kayıtlı olabilir, önce eskileri sil', 409); // program ayarları tek seferde okur, liste sınırsız büyümesin
      id = await numara(jeton.jti, g.is, mesaj, gun, saat, tekrar);
      const satir = { anahtar: `bildirim:${id}`, deger: JSON.stringify({ mesaj, gun: ilk, saat, tekrar, kaynak: 'sohbet' }), aciklama: '' }, { error } = await tablo().insert(satir);
      if (error && error.code !== '23505') throw new Error(error.message);
      if (!error) await gecmise('ekle', satir);
    }
    const { hata } = !tekrar && gec >= 0 ? await gonder(gun, id, 'Hatırlatma', mesaj, saat, simdi, {}) : { hata: [] as Hata[] }; // GitHub işi geç başlattıysa beklemeden gider
    return [{ id, telefon: await telefonSayisi(), ...(hata.length ? { hata } : {}) }];
  }
  return yok('Bilinmeyen istek');
}
