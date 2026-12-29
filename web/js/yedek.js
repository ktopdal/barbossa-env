// Barbossa ERP - bütün kayıtları tek Excel dosyasına indirir
import { hepsiniGetir, hataVarsa, sayfalarYukle, indir, D } from './ortak.js';
import { xlsx } from './excel.js';
import { V, yukle, tekneOzeti, bugun, sipAd, harEUR, ayarYaz } from './veri.js';

// Tablo -> satırlar; önde okunur ek kolonlar, ardından veritabanındaki bütün alanlar
const tablo = (l, ek = {}) => {
  if (!l.length) return [['Kayıt yok']];
  const alan = [...new Set(l.flatMap((r) => Object.keys(r).filter((k) => k[0] !== '_')))];
  return [[...Object.keys(ek), ...alan], ...l.map((r) => [...Object.values(ek).map((f) => f(r)), ...alan.map((k) => (r[k] !== null && typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]))])];
};

export async function yedekIndir() {
  const [, , ...t] = await Promise.all([yukle(), sayfalarYukle(), ...['kalemler', 'sayfa_notlari', 'paketler', 'talepler', 'talep_hareketleri', 'profiller', 'usta_gruplari:kullanici_id', 'kalem_fiyatlari:kalem_id', 'talep_fiyatlari:talep_id'].map((x) => { const [ad, sira] = x.split(':'); return hepsiniGetir(ad, '*', sira || 'id'); })]);
  t.forEach((r) => hataVarsa(r.error));
  const [kalem, not, paket, talep, talepHar, kisi, ustaGrup, kalemFiyat, talepFiyat] = t.map((r) => r.data);
  const sayfaAd = (id) => D.sayfalar.find((s) => s.id === id)?.ad || '', grupAd = (id) => D.gruplar.find((g) => g.id === id)?.ad || '';
  const tekne = { tekne: (r) => sipAd(r.siparis_id) }, liste = { liste: (r) => sayfaAd(r.sayfa_id) };
  const simdi = new Date(), saat = `${String(simdi.getHours()).padStart(2, '0')}${String(simdi.getMinutes()).padStart(2, '0')}`;
  const blob = xlsx([
    ['Özet', [['Bilgi', 'Değer', 'Para'], ['Yedek tarihi', bugun(), `saat ${saat.slice(0, 2)}.${saat.slice(2)}`], ['Elimizde kalan', V.h.kasaEUR, '€'], ['Kasadaki TL', V.h.kasa.TRY || 0, 'TL'], ['Müşterilerden alacak', V.siparisler.reduce((a, s) => a + (tekneOzeti(s).kalan || 0), 0), '€'],
      ...V.siparisler.map((s) => [`${s.ad}, kalan alacak`, tekneOzeti(s).kalan, '€'])]],
    ['Tekneler', tablo(V.siparisler, { 'tahsil edilen': (s) => tekneOzeti(s).tahsil, 'kalan alacak': (s) => tekneOzeti(s).kalan })],
    ['Para hareketleri', tablo(V.hareket, { ...tekne, 'euro karşılığı': harEUR })],
    ['Plan', tablo(V.plan, { ...tekne, kalan: (p) => p._kalan })],
    ['Siparişler', tablo(V.maliyet.filter((m) => m.kapsam === 'satinalma'), tekne)],
    ['Maliyet ve üretim', tablo(V.maliyet.filter((m) => m.kapsam !== 'satinalma'), tekne)],
    ['Malzeme listeleri', tablo(kalem, { ...liste, grup: (k) => grupAd(k.grup_id) })],
    ['Malzeme fiyatları', tablo(kalemFiyat)], ['Liste notları', tablo(not, liste)], ['Paketler', tablo(paket, liste)],
    ['Usta talepleri', tablo(talep, liste)], ['Talep geçmişi', tablo(talepHar)], ['Talep fiyatları', tablo(talepFiyat)],
    ['Listeler', tablo(D.sayfalar)], ['Ürün grupları', tablo(D.gruplar)], ['Kullanıcılar', tablo(kisi)], ['Usta grupları', tablo(ustaGrup)], ['Ayarlar', tablo(Object.values(V.ayar))],
  ]);
  const dosya = new File([blob], `Barbossa_ERP_Yedek_${bugun()}_${saat}.xlsx`, { type: blob.type });
  // Telefonda paylaş menüsü (Dosyalar, WhatsApp, e-posta), bilgisayarda doğrudan indirme
  let bitti = false;
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [dosya] })) {
    try { await navigator.share({ files: [dosya] }); bitti = true; } catch (e) { if (e.name === 'AbortError') return null; }
  }
  if (!bitti) indir(dosya);
  await ayarYaz('son_yedek', `${bugun()} ${saat.slice(0, 2)}:${saat.slice(2)}`);
  return dosya.name;
}
