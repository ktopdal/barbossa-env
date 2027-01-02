// 'mesaj-kapi' ve 'mesaj-gonder' fonksiyonlarının ortak parçası. Aynı dosya iki klasörde de durur: birini değiştirince öbürüne kopyala.
import { createClient } from 'npm:@supabase/supabase-js@2';

// Meta'nın sürümü: iki yıl geçerlidir, yenisi çıkınca buradan değişir. Sürüm listesi: developers.facebook.com/documentation/development/graph-api/changelog
const SURUM = 'v27.0';
const GRAPH = Deno.env.get('GRAPH_ADRES') ?? 'https://graph.facebook.com';
export const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });

export type Hata = { code?: number; title?: string; message?: string; error_data?: { details?: string }; error_user_msg?: string };
export class MetaHatasi extends Error {
  constructor(public hata: Hata, public durum: number) { super(nedenYaz(hata)); }
}

export async function rpc<T>(ad: string, veri: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await db.rpc(ad, veri);
  if (error) throw new Error(`${ad}: ${error.message}`);
  return data as T;
}

// Gizli kasadaki anahtarlar: uygulama (kimliği), gizli (imza anahtarı), anahtar (erişim), dogrulama (adres doğrulama sözü)
export type Anahtarlar = { uygulama?: string; gizli?: string; anahtar?: string; dogrulama?: string };
let kasa: { z: number; a: Anahtarlar } | null = null;
export async function anahtarlar(taze = false): Promise<Anahtarlar> {
  if (taze || !kasa || Date.now() - kasa.z > 60000) kasa = { z: Date.now(), a: await rpc<Anahtarlar>('mesaj_anahtarlar') };
  return kasa.a;
}

// Meta'ya istek. Hata gelirse Meta'nın koduyla birlikte MetaHatasi atar
export async function graph<T = Record<string, unknown>>(yol: string, { anahtar, govde, sil = false, ms = 20000 }: { anahtar: string; govde?: unknown; sil?: boolean; ms?: number }): Promise<T> {
  const r = await fetch(`${GRAPH}/${SURUM}/${yol}`, {
    method: sil ? 'DELETE' : govde === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${anahtar}`, ...(govde === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(govde === undefined ? {} : { body: JSON.stringify(govde) }), signal: AbortSignal.timeout(ms),
  });
  const v = await r.json().catch(() => ({}));
  if (!r.ok || v.error) throw new MetaHatasi(v.error ?? { message: `Meta ${r.status}` }, r.status);
  return v as T;
}

// Meta'nın hata kodunun Türkçesi. Listede yoksa Meta'nın kendi açıklaması yazılır
const NEDEN: Record<number, string> = {
  4: 'Meta’nın istek sınırı doldu, biraz sonra yeniden dene.', 80007: 'Meta’nın istek sınırı doldu, biraz sonra yeniden dene.', 130429: 'Kısa sürede çok mesaj gitti, biraz sonra yeniden dene.',
  10: 'Meta uygulamamıza bu iş için izin vermiyor.', 131005: 'Meta uygulamamıza bu iş için izin vermiyor.', 200: 'Meta uygulamamıza bu iş için izin vermiyor.',
  190: 'Meta anahtarı geçersiz ya da süresi dolmuş. Ayarlardan yenisini gir.',
  130472: 'WhatsApp bu mesajı kendi denemesi nedeniyle göndermedi.', 131000: 'WhatsApp bir sorun yaşadı, yeniden dene.', 131016: 'WhatsApp şu an cevap vermiyor, yeniden dene.',
  131021: 'Gönderen ve alan numara aynı.', 131026: 'Bu numara WhatsApp kullanmıyor ya da mesajı alamıyor.', 131030: 'Bu telefon, deneme numarasının izinli telefonları arasında değil.',
  131031: 'WhatsApp hesabı kısıtlanmış. WhatsApp Manager’a bak.', 131042: 'WhatsApp hesabının ödeme yöntemi sorunlu.', 131047: '24 saat doldu. Yalnız onaylı şablon gider.',
  131048: 'Numara çok şikâyet aldığı için gönderme kısıtlandı.', 131049: 'WhatsApp bu kişiye şu an kampanya mesajı göndermiyor. En az 24 saat sonra dene.', 131050: 'Kişi kampanya mesajı almak istemiyor.',
  131051: 'WhatsApp bu mesaj türünü desteklemiyor.', 131052: 'Gelen dosya indirilemedi.', 131053: 'WhatsApp dosyayı kabul etmedi. Türü ya da boyu uygun değil.', 131056: 'Aynı kişiye çok hızlı mesaj gitti, biraz bekle.',
  131057: 'WhatsApp hesabı bakımda.', 132000: 'Şablonun boş yerleri eksik.', 132001: 'Şablon onaylı değil ya da bu dilde yok.', 132007: 'Şablon WhatsApp kurallarına uymuyor.', 132012: 'Şablonun boş yerlerinden biri yanlış yazılmış.',
  132015: 'Şablon düşük puan aldığı için durduruldu.', 132016: 'Şablon kalıcı olarak kapatıldı.', 133010: 'Numara WhatsApp’a kayıtlı değil.',
};
export function nedenYaz(h?: Hata): string {
  if (!h) return 'Nedeni bildirilmedi.';
  const m = (h.code && NEDEN[h.code]) || h.error_data?.details || h.error_user_msg || h.message || h.title || 'Nedeni bildirilmedi.';
  return `${m}${h.code ? ` (${h.code})` : ''}`.slice(0, 300);
}

// İki sözü, ilk farkta durmadan karşılaştırır: süresinden doğru harf tahmin edilemez
export function esit(a: string, b: string) {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let f = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) f |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return f === 0;
}
