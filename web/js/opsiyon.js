// Barbossa ERP - opsiyonlar: müşterinin tekneyle birlikte aldığı ekler, satın alma listesine girişi ve durumu
// Kayıt: nakit_ayarlar 'opsiyon:<sipariş>' { s: ['ac', 'spot'], not: { ac: '…' }, ek: [{ k, ad, not, al }], kabin: 'ranza' | 'tek' }
import { V, kayitYaz, kalemAnahtar, ekKalem, kodlar } from './veri.js';
import { sade } from './ortak.js';

// Teklif sayfamızdaki opsiyonlar. m: modeller (s Sky, f Fly, a Alya); al: satın alınacak ürünler [ürün, ölçü, miktar, birim]; al boşsa atölyede yapılır. Fiyat yazılmaz.
const KATALOG = [
  { k: 'ac', m: 'sf', ad: 'Klimalı enerji paketi', not: 'IcyNova 12.000 BTU klima, dokunmatik panel, 4 × 100 Ah lityum akü, 2 × 400 W güneş paneli, 80–100 A MPPT', al: [['Klima', 'IcyNova 12.000 BTU, dokunmatik panelli', 1, 'adet'], ['Lityum akü', '100 Ah', 4, 'adet'], ['Güneş paneli', '400 W', 2, 'adet'], ['MPPT şarj regülatörü', '80–100 A', 1, 'adet']] },
  { k: 'canvas', m: 'sf', ad: 'Mevsimlik branda', not: 'Yaz ve kış için; Sunbrella kumaş, PVC pencereler, antrasit', al: [['Mevsimlik branda', 'Sunbrella kumaş, PVC pencereli, antrasit', 1, 'takım']] },
  { k: 'antifouling', m: 'sf', ad: 'Zehirli boya', not: 'Moravia ya da SeaJet; zımpara, astar, 2 kat, 2 sezon (57 m²)', al: [['Zehirli boya', 'Moravia ya da SeaJet, 57 m² için 2 kat', 1, 'takım'], ['Zehirli boya astarı', '57 m² için', 1, 'takım']] },
  { k: 'woodfloor', m: 'sf', ad: 'Doğal ağaç iç zemin', not: 'Salon, alt hol ve kamaralar; huş ve kavak', al: [['Doğal ağaç zemin', 'Huş ve kavak; salon, alt hol ve kamaralar', 1, 'takım']] },
  { k: 'lseat', m: 'sf', ad: 'L biçiminde havuzluk oturması', not: 'İlave oturma ve döşeme', al: [['Havuzluk L oturma döşemesi', 'İlave oturma için', 1, 'takım']] },
  { k: 'slideseat', m: 'sf', ad: 'Kızaklı kıç koltuk', not: 'Havuzluğu gerektiğinde büyütür', al: [['Kıç koltuk kızağı', '', 1, 'takım']] },
  { k: 'spot', m: 'sf', ad: 'Power LED projektörler', not: 'Başta uzaktan kumandalı 360°, kıçta sabit (2 adet)', al: [['360° LED projektör', 'Uzaktan kumandalı', 1, 'adet'], ['Sabit arka aydınlatma projektörü', '', 1, 'adet']] },
  { k: 'leather', m: 'sf', ad: 'Deri detaylar', not: 'Salon ve kamaralarda; krem, mocha, gri, beyaz ya da ceviz', al: [['Döşemelik deri', 'Salon ve kamaralar için', 1, 'takım']] },
  { k: 'uwled', m: 'sf', ad: 'Sualtı LED aydınlatma', not: 'Kıçta 2 adet, beyaz ya da mavi', al: [['Su altı LED aydınlatması', '', 2, 'adet']] },
  { k: 'compass', m: 'sf', ad: 'Manyetik pusula', not: '', al: [['Manyetik pusula', '', 1, 'adet']] },
  { k: 'rod', m: 'sf', ad: 'Olta tutacağı, ABS (2 adet)', not: 'Havuzlukta iskele ve sancak', al: [['Olta tutacağı', 'ABS', 2, 'adet']] },
  { k: 'rodx', m: 'sf', ad: 'Olta tutacağı, krom (2 adet)', not: 'Havuzlukta iskele ve sancak', al: [['Olta tutacağı', 'Krom', 2, 'adet']] },
  { k: 'liftplat', m: 'sf', ad: 'Hidrolik hareketli kıç platform', not: '', al: [['Hidrolik platform takımı', '', 1, 'takım']] },
  { k: 'awning', m: 'sf', ad: 'Baş güneşlenme alanı tentesi', not: 'Tente ve boruları', al: [['Baş tente ve boruları', '', 1, 'takım']] },
  { k: 'cabin3', m: 'sf', ad: 'Üçüncü kabin ya da ikinci WC', not: 'Yerleşimi birlikte planlanır', al: [] },
  { k: 'flyhelm', m: 'f', ad: 'Flybridge’de ikinci kumanda istasyonu', not: '', al: [['İkinci kumanda istasyonu', 'Flybridge için', 1, 'takım']] },
  { k: 'solar300', m: 'a', ad: 'Güneş panelini 300 W’a yükseltme', not: '', al: [['Güneş paneli', '300 W', 1, 'takım']] },
  { k: 'inv2000', m: 'a', ad: 'İnverteri 2000 W’a yükseltme', not: '', al: [['İnverter', '2000 W', 1, 'adet']] },
  { k: 'fridge90', m: 'a', ad: '90 lt buzdolabı', not: 'İskele tarafındaki yerleşik mutfakla', al: [['Buzdolabı', '90 lt', 1, 'adet']] },
  { k: 'chain', m: 'a', ad: 'Daha uzun çıpa zinciri', not: 'Standart 40 m', al: [['Çıpa zinciri', '40 m’den uzun', 1, 'adet']] },
  { k: 'tanks', m: 'a', ad: 'Daha büyük yakıt ve su depoları', not: '', al: [['Yakıt deposu', 'Büyük boy', 1, 'adet'], ['Su deposu', 'Büyük boy', 1, 'adet']] },
  { k: 'pulpit', m: 'sfa', ad: 'Minber platformu', not: '', al: [['Minber platformu', '', 1, 'adet']] },
];
// Ek ücret olmadan tekneye dahil olanlar (teklif sayfasının "Teknenize dahil donanımlar" bölümü)
const DAHIL = [
  ['sf', 'Açılır yan bordalar', 'Elektro-hidrolik, iki yan bağımsız, cam panelli'], ['sf', 'İki bölge, iki renk jelkot', 'Borda, güverte ve tavan ayakları için özel RAL renkleri'], ['sf', 'MG Board sentetik tik güverte', ''],
  ['sf', 'Lityum enerji paketi', '200 Ah LiFePO4 servis aküsü, transfer şalteri'], ['sf', 'Webasto dizel ısıtıcı ve boyler', 'Havalandırma kiti ve kontrol paneli; banyoya sıcak su'], ['sf', 'Akordeon salon kapısı', 'Alüminyum doğrama, kilitli, temperli füme cam'],
  ['sf', 'Wet bar ve BBQ standı', 'Dolaplı, eviye ve armatürlü (mangal ünitesi hariç)'], ['sf', '140 lt marin buzdolabı', 'A+ sınıfı, 12 V, tezgâh altına gömme'], ['sf', 'Baş oturma grubu, masa ve güneşlenme alanı', 'Bardaklıklarla'],
  ['sf', 'Kalıptan 50 cm uzun kıç platform', 'Düz ve eşiksiz; toplam boy 11,50 m'], ['sfa', '183 RAL rengi arasından tekne rengi', 'Gövde boyanmaz, kalıptan renkli çıkar'],
];
export const KABIN = { ranza: 'Ranza (üst ve alt yatak)', tek: 'Tek kişilik yatak ve boy dolabı' }; // misafir kabini, Sky ve Fly
export const modelHarfi = (m) => (/fly/i.test(m || '') ? 'f' : /alya/i.test(m || '') ? 'a' : /sky/i.test(m || '') ? 's' : '');
export const katalog = (model) => { const h = modelHarfi(model); return KATALOG.filter((o) => h && o.m.includes(h)); };
export const dahiller = (model) => { const h = modelHarfi(model); return DAHIL.filter(([m]) => h && m.includes(h)).map(([, ad, not]) => ({ ad, not })); };

export const opsiyonKaydi = (id) => { try { return JSON.parse(V.ayar[`opsiyon:${id}`]?.deger || 'null') || {}; } catch { return {}; } };
export const opsiyonYaz = (id, y) => kayitYaz('opsiyon:', { ...y, _k: `opsiyon:${id}` });
// Seçilen opsiyonlar: önce katalogdakiler kendi sırasıyla, sonra elle yazılanlar
export function opsiyonlar(s, r = opsiyonKaydi(s.id)) {
  const sec = new Set(r.s || []);
  return [...KATALOG.filter((o) => sec.has(o.k)).map((o) => ({ ...o, not: r.not?.[o.k] ?? o.not, al: o.al.map(([urun, olcu, miktar, birim]) => ({ urun, olcu, miktar, birim })) })),
    ...(r.ek || []).map((e) => ({ k: e.k, ad: e.ad, not: e.not || '', elle: true, al: e.al ? [{ urun: e.ad, olcu: e.not || '', miktar: 1, birim: 'adet' }] : [] }))];
}
// Opsiyonların satın alınacak ürünleri. Teknenin listesinde "Opsiyonel" diye duran ürünün kendi kodu kullanılır; ötekiler o:<opsiyon>:<sıra>
export function opsiyonUrunleri(s) {
  const liste = (V.kalemler || []).filter((k) => k.sayfa_id === s.sayfa_id && ekKalem(k) === 'Opsiyonel');
  return opsiyonlar(s).flatMap((o) => o.al.map((u, i) => { const kalem = liste.find((x) => sade(x.urun) === sade(u.urun)) || null; return { ...u, ...(kalem ? { urun: kalem.urun, olcu: kalem.olcu || u.olcu, miktar: Number(kalem.adet) || u.miktar, birim: kalem.birim || u.birim } : {}), o, kalem, a: kalem ? kalemAnahtar(kalem) : `o:${o.k}:${i}` }; }));
}
// Her opsiyonun satın alma durumu: once = istenenler(tekne)
const DURUM = { is: ['Atölye işi', ''], yok: ['Alınacak', 'uyari'], istendi: ['İstendi', 'bilgi'], kismi: ['Bir kısmı geldi', 'bilgi'], geldi: ['Geldi', 'tamam'] };
export function opsiyonDurumlari(s, once) {
  const u = opsiyonUrunleri(s);
  return opsiyonlar(s).map((o) => {
    const l = u.filter((x) => x.o.k === o.k).map((x) => kodlar(x.a).map((k) => once.get(k))[0] || ''), n = (d) => l.filter((x) => x === d).length;
    const d = !l.length ? 'is' : n('geldi') === l.length ? 'geldi' : n('geldi') ? 'kismi' : n('istendi') ? 'istendi' : 'yok';
    return { o, d, eksik: n(''), yazi: d === 'istendi' && n('') ? `${n('istendi')} / ${l.length} istendi` : DURUM[d][0], sinif: DURUM[d][1] };
  });
}
