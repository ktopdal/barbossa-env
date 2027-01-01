// Barbossa ERP - değişiklik geçmişi: ne, ne zaman değişti; yanlış olan geri alınır
import { sb, D, $, $$, icerik, esc, ikon, adetFmt, baslik, bekci, bildir, hataVarsa, sade, gezinti, genisYazi } from './ortak.js';
import { V, yukle, kalemAyir, dv, gunAy, sipAd, bugun, gunEkle, katAdi, ayYaz, notMetni, SIKLIK, PLAN_DURUM } from './veri.js';
import { anahtarAlani } from './gunluk.js';
import { ASAMA } from './musteri.js';
import { secimFarki } from './kisisel.js';
import { BELGE } from './belge.js';

const ALAN = { ad: 'Ad', model: 'Model', motor: 'Motor', sozlesme_bedeli: 'Sözleşme', onceden_alinan: 'Önceden alınan', acilis_alacagi: 'Başlangıç alacağı', teslim_hedefi: 'Teslim', notlar: 'Not', acilis_notu: 'Açılış notu', motor_maliyeti: 'Motor alış fiyatı', para_birimi: 'Para birimi',
  kalem: 'Adı', karsi_taraf: 'Kime ya da kimden', tutar: 'Tutar', doviz: 'Para birimi', vade: 'Gün', tarih: 'Tarih', kategori: 'Tür', kanal: 'Ödeme şekli', belge: 'Belge', siparis_id: 'Tekne', sozlesme_dovizinde: 'Euro karşılığı', durum: 'Durum', ozel_kur: 'Özel kur', yon: 'Yön',
  urun: 'Ürün', marka: 'Marka, ölçü', tedarikci: 'Tedarikçi', miktar: 'Miktar', birim: 'Birim', plan_birim: 'Birim fiyat', plan_toplam: 'Plan', gerceklesen: 'Gerçekleşen €', odenen: 'Ödenen', kalan_odeme: 'Kalan ödeme', odeme_gunu: 'Ödeme günü', hazir: 'Gelen / hazır', hedef: 'Hedef', bolum: 'Bölüm', sistem: 'Kaynak', kod: 'Kod',
  aciklama: 'Bilgi', adet: 'Miktar', tedarikci_kodu: 'Tedarikçi kodu', grup_id: 'Ürün grubu', birim_fiyat: 'Birim fiyat', fiyat: 'Toplam', aktif: 'Kullanımda', sira: 'Sıra', tel: 'Telefon', yetkili: 'Yetkili', eposta: 'E-posta', iban: 'IBAN', urunler: 'Ne alıyoruz', liste: 'Liste türü', tur: 'Ürün türü', olcu: 'Ölçü', yer: 'Yer', adres: 'Adres', not: 'Not', asama: 'Aşama', teklif: 'Teklif', takip: 'Aranacak gün', kaynak: 'Nereden geldi', vergi: 'Vergi', siparisler: 'Siparişi', deger: 'Değer',
  gorev: 'Görevi', maaslar: 'Aylık maaş', basla: 'İlk ayı', bitis: 'Bitişi', devreden: 'Geçmişten kalan', aylar: 'Farklı aylar', siklik: 'Ne sıklıkta', ilk: 'Başladığı gün', tahmini: 'Ortalama tutar', gunler: 'Farklı günler', mesaj: 'Mesaj', gun: 'Gün', saat: 'Saat', tekrar: 'Tekrar' };
const GIZLI = new Set(['sira', 'tl_karsiligi', 'acilis', 'plan_id', 'gerceklesen', 'sayfa_id']);
// Maaş, farklı ay ve farklı gün listeleri okunur yazılır
const LISTE = { maaslar: (v) => v.map((x) => `${dv(x.tutar, 'TRY')} (${ayYaz(x.ay)})`), aylar: (v) => Object.entries(v).map(([a, x]) => `${ayYaz(a)} ${dv(x.tutar, 'TRY')}`), gunler: (v) => Object.entries(v).map(([g, x]) => `${gunAy(g)} ${[x.atla ? 'atlandı' : '', x.tutar != null ? adetFmt(x.tutar) : '', x.gun ? gunAy(x.gun) + ' oldu' : ''].filter(Boolean).join(', ')}`) };
const degerYaz = (k, v) => (v == null || v === '' ? 'boş' : LISTE[k] ? LISTE[k](v).join(', ') || 'yok' : k === 'notlar' ? notMetni(v).slice(0, 70) || 'boş' : /^\d{4}-\d\d$/.test(v) ? ayYaz(v) : k === 'siklik' ? SIKLIK[v] || v : k === 'tekrar' ? { gun: 'her gün', hafta: 'her hafta' }[v] || v : /^\d{4}-\d\d-\d\d$/.test(v) ? gunAy(v, true) : k === 'siparis_id' ? sipAd(v) || 'yok' : k === 'siparisler' ? v.map(sipAd).join(', ') || 'yok' : k === 'grup_id' ? D.gruplar.find((g) => g.id === v)?.ad || v : k === 'asama' ? ASAMA[v] || v : k === 'durum' ? PLAN_DURUM[v] || v : k === 'kategori' ? katAdi(v) : k === 'doviz' ? { TRY: 'TL', EUR: '€', USD: '$' }[v] || v : typeof v === 'number' ? adetFmt(v) : typeof v === 'boolean' ? (v ? 'evet' : 'hayır') : String(v).length > 70 ? String(v).slice(0, 70) + '…' : String(v));
// Nota yazı eklendiyse yalnız eklenen gösterilir
const notEki = (k, o, s) => { if (k !== 'notlar' || !notMetni(o)) return ''; const a = notMetni(o), b = notMetni(s); return b.length > a.length && b.startsWith(a) ? esc(`eklendi, ${b.slice(a.length).replace(/^[\s·]+/, '')}`) : ''; };
const json = (x) => { try { return JSON.parse(x || '{}'); } catch { return {}; } };
const ASAMA_AD = (n) => (n == null ? 'girilmedi' : Number(n) >= 1 ? 'bitti' : Number(n) > 0 ? 'yapılıyor' : 'başlanmadı');

// Kayıt -> [alan, eski, yeni] farkları
function farklar(x, k) {
  let o = x.o || {}, s = x.s || {};
  if (k.t === 'nakit_ayarlar' && /^(tedarikci|musteri|personel|duzenli|bildirim):/.test(String(x.k))) { o = json(o.deger); s = json(s.deger); }
  if (k.t === 'kalemler') { const ac = (y) => { if (!('aciklama' in y) && !('durum' in y)) return y; const { aciklama, durum, ...z } = y, { liste, tur, marka, olcu, yer } = kalemAyir({ aciklama }); return { ...z, ...('aciklama' in y ? { liste, tur, marka, olcu, yer } : {}), ...('durum' in y ? { not: durum } : {}) }; }; o = ac(o); s = ac(s); }
  return [...new Set([...Object.keys(o), ...Object.keys(s)])].filter((a) => !GIZLI.has(a) && JSON.stringify(o[a] ?? null) !== JSON.stringify(s[a] ?? null) && !(o[a] == null && s[a] === '') && !(o[a] === '' && s[a] == null)).map((a) => [a, o[a], s[a]]);
}
// Bir kaydın Türkçe özeti: { ne, ad, yer, bolum, git, duz: ayrıntı satırı gereksiz }
function anlat(k) {
  const x = k.l[0] || {}, b = { ...x.b, ...x.o, ...x.s }, s = x.s || {}, n = k.n, sil = k.i === 'sil', ekle = k.i === 'ekle', yalniz = (f) => k.i === 'degis' && k.l.every((y) => Object.keys(y.s).every((z) => z === f)), adlar = (f, cok) => { const l = [...new Set(k.l.map((y) => ({ ...y.b, ...y.o, ...y.s })[f]).filter(Boolean))]; return l.length > 4 ? `${l.slice(0, 3).join(', ')} ve ${n - 3} ${cok} daha` : l.join(', '); };
  if (k.t === 'yedek') return { ne: 'Yedekten dönüldü', ad: `${x.ad || ''}, ${n} kayıt`, bolum: 'ayar' };
  if (k.t === 'nakit_hareketleri') return { ne: `${/^Ek masraf/.test(b.notlar || '') ? 'Ek masraf' : b.kategori === 'İade' ? 'İade' : b.kategori === 'Tahsilat iadesi' ? 'Tahsilat iadesi' : b.yon === 'giris' ? 'Para girişi' : b.kategori === 'Personel' ? 'Personele ödeme' : 'Ödeme'}${ekle ? '' : sil ? ' silindi' : ' düzeltildi'}`, ad: k.l.map((y) => { const z = { ...y.b, ...y.o, ...y.s }; return [z.karsi_taraf || katAdi(z.kategori), z.tutar != null ? dv(z.tutar, z.doviz) : ''].filter(Boolean).join(', '); }).join('; '), yer: b.siparis_id ? sipAd(b.siparis_id) : '', bolum: 'para', git: '#/nakit/hareket' };
  if (k.t === 'nakit_plan') return { ne: `${b.yon === 'giris' ? 'Beklenen tahsilat' : 'Planlı ödeme'} ${ekle ? 'eklendi' : sil ? 'silindi' : yalniz('durum') && s.durum === 'odendi' ? 'kapandı' : yalniz('durum') && s.durum === 'iptal' ? 'iptal edildi' : 'değişti'}`, ad: adlar('kalem', 'satır') || katAdi(b.kategori), yer: b.siparis_id ? sipAd(b.siparis_id) : '', bolum: 'para', git: `#/nakit/plan/${b.yon === 'cikis' ? 2 : 1}`, duz: yalniz('durum') };
  if (k.t === 'siparisler') return { ne: `Sipariş ${ekle ? 'açıldı' : sil ? 'silindi' : 'değişti'}`, ad: b.ad, bolum: 'siparis', git: sil ? '' : `#/tekne/${x.k}` };
  if (k.t === 'maliyet_kalemleri') {
    const yer = b.siparis_id ? sipAd(b.siparis_id) : b.kapsam === 'satinalma' ? 'Genel' : b.model || '', ad = adlar('urun', 'ürün');
    if (b.kapsam === 'satinalma') {
      const ort = { yer, bolum: 'alim', git: `#/satinalma/${b.kod}` };
      if (yalniz('odeme_gunu')) return { ...ort, ne: 'Ödeme günü', ad: `${b.kod}, ${s.odeme_gunu ? gunAy(s.odeme_gunu, true) : 'silindi'}`, duz: true };
      if (b.sistem === 'fis') return { ...ort, ne: `Fiş toplamı ${ekle ? 'yazıldı' : sil ? 'silindi' : 'değişti'}`, ad: b.odenen != null ? dv(b.odenen, b.doviz) : b.kod };
      if (yalniz('model')) return { ...ort, ne: { gonderildi: 'Talep gönderildi', taslak: 'Talep taslağa döndü' }[s.model] || 'Talep gönderilmedi sayıldı', ad: b.kod, duz: true };
      if (yalniz('tedarikci')) return { ...ort, ne: 'Ürünün tedarikçisi seçildi', ad: `${ad}: ${s.tedarikci || 'Piyasa'}`, duz: true };
      if (ekle) return { ...ort, ne: b.hazir != null ? 'Mal geldi' : b.model === 'taslak' ? 'Satın alma taslağı kaydedildi' : 'Satın alma talebi', ad };
      if (sil) return { ...ort, ne: 'Satın alma satırı silindi', ad };
      if ('hazir' in s) return { ...ort, ne: s.hazir == null ? 'Gelmedi sayıldı' : 'Mal geldi', ad, duz: true };
      return { ...ort, ne: 'Satın alma düzeltildi', ad };
    }
    const durum = k.i === 'degis' && k.l.every((y) => 'hazir' in y.s && Object.keys(y.s).every((z) => ['hazir', 'birim', 'marka'].includes(z))); // günler durumla birlikte kendiliğinden yazılır
    if (b.kapsam === 'uretim') return { ne: durum ? 'Üretim' : `Üretim ${ekle ? 'aşaması eklendi' : sil ? 'aşaması silindi' : 'bilgisi değişti'}`, ad: durum ? `${b.urun} ${ASAMA_AD(s.hazir)}` : ad, yer, bolum: 'uretim', git: '#/uretim', duz: durum };
    return { ne: `${{ kabuk: 'Kabuk malzemesi', kalip: 'Kalıp maliyeti', tekne: 'Motor ve maliyet kalemi' }[b.kapsam] || 'Maliyet'} ${ekle ? 'eklendi' : sil ? 'silindi' : 'değişti'}`, ad, yer, bolum: 'maliyet', git: { kabuk: '#/maliyet/kabuk', kalip: '#/maliyet/kalip', tekne: `#/maliyet/tekne/${b.siparis_id}` }[b.kapsam] };
  }
  if (k.t === 'kalemler') return { ne: `Envanter ürünü ${ekle ? 'eklendi' : sil ? 'silindi' : 'değişti'}`, ad: adlar('urun', 'ürün'), yer: D.sayfalar.find((y) => y.id === b.sayfa_id)?.ad || '', bolum: 'envanter', git: b.sayfa_id ? `#/envanter/${b.sayfa_id}` : '#/envanter' };
  if (k.t === 'kalem_fiyatlari') { const u = V.kalemler?.find((y) => y.id === Number(x.k)); return { ne: 'Liste fiyatı değişti', ad: u?.urun || '', bolum: 'envanter', git: u ? `#/envanter/${u.sayfa_id}` : '#/envanter' }; }
  const ne = ekle ? 'eklendi' : sil ? 'silindi' : 'değişti';
  if (k.t === 'nakit_ayarlar') {
    const a = String(x.k ?? b.anahtar ?? ''), kart = k.l.map((y) => json((y.s || y.o || {}).deger).ad).filter(Boolean), v = { ad: kart.length > 5 ? `${kart.slice(0, 4).join(', ')} ve ${kart.length - 4} kayıt daha` : kart.join(', ') };
    if (/^tedarikci:/.test(a)) return { ne: `Tedarikçi ${ne}`, ad: v.ad || '', bolum: 'kisi', git: '#/tedarikciler' };
    if (/^musteri:/.test(a)) return { ne: `Müşteri ${ne}`, ad: v.ad || '', bolum: 'kisi', git: '#/musteriler' };
    if (/^teslim:/.test(a)) return { ne: 'Tekne teslim bilgileri', ad: V.siparisler.find((s) => String(s.id) === a.slice(7))?.ad || '', bolum: 'siparis', git: `#/tekne/${a.slice(7)}`, duz: true };
    if (/^unvan:/.test(a)) return { ne: 'Yazılardaki tam unvan', ad: k.l.map((y) => json((y.s || y.o || {}).deger).unvan).filter(Boolean).join(', '), bolum: 'kisi', git: '#/musteriler', duz: true };
    if (/^personel:/.test(a)) return { ne: `Personel kartı ${ne}`, ad: v.ad || '', bolum: 'kisi', git: '#/personel' };
    if (/^duzenli:/.test(a)) return { ne: `Düzenli ödeme ${ne}`, ad: v.ad || '', bolum: 'para', git: '#/nakit/duzenli' };
    if (/^bildirim:/.test(a)) { const y = json((x.s || x.o || {}).deger); return { ne: `Telefon bildirimi ${ne}${/^sohbet/.test(k.a || '') ? ' (Barbossa sohbetinden)' : ''}`, ad: [y.mesaj, y.gun && `${gunAy(y.gun)} saat ${String(y.saat).replace(':', '.')}`].filter(Boolean).join(', '), bolum: 'ayar', git: '#/app/bildirim' }; }
    if (a === 'bildirim_istisna') return { ne: 'Telefon bildirimi tek gün için değişti', ad: '', bolum: 'ayar', git: '#/app/bildirim', duz: true };
    if (a === 'app:kanal') return { ne: 'Satış kanalı oranları değişti', ad: '', bolum: 'ayar', git: '#/app/kanal', duz: true };
    if (/^bilgi:/.test(a)) { const r = json((x.s || x.o || {}).deger); return { ne: sil ? 'Müşteri özeti kaydı silindi' : r.yol === 'elle' ? 'Müşteriye elden bilgi verildi' : ekle ? 'Müşteri özeti gönderildi' : 'Müşteri özeti yeniden gönderildi', ad: [r.ad, r.no && `${r.no}. bilgilendirme`].filter(Boolean).join(', '), yer: sipAd(Number(a.split(':')[1])), bolum: 'kisi', git: `#/ozet/${a.split(':')[1]}`, duz: true }; }
    if (/^deneme:/.test(a)) return { ne: `Deneme siparişi ${sil ? 'silindi' : 'açıldı'}`, ad: k.l.map((y) => (/:siparisler:/.test(y.k) ? json((y.s || y.o || {}).deger).ad : '')).filter(Boolean).join(', '), bolum: 'siparis', git: '#/siparisler', duz: true };
    const sec = a.match(/^(opsiyon|kisisel|belge):(\d+)(?::(\w+))?/);
    if (sec) return { ne: sec[1] === 'belge' ? `${BELGE[sec[3]] || 'Belge'} ${sil ? 'silindi' : ekle ? 'yüklendi' : 'değişti'}` : `${sec[1] === 'opsiyon' ? 'Müşterinin opsiyonları' : 'Kişiselleştirme'} ${sil ? 'silindi' : 'değişti'}`, ad: k.l.map((y) => secimFarki(sec[1], json(y.o?.deger), json(y.s?.deger))).filter(Boolean).join('; '), yer: sipAd(Number(sec[2])), bolum: 'siparis', git: sec[1] === 'belge' ? `#/tekne/${sec[2]}` : `#/secim/${sec[2]}${sec[1] === 'opsiyon' ? '/opsiyon' : ''}`, duz: true };
    return { ne: 'Ayar değişti', ad: { bilgi_gun: 'müşteri özetinin aralığı', bildirim_sabah: 'sabah bildiriminin saati', bildirim_ogle: 'öğle bildiriminin saati', bildirim_hatirlatma: 'ödeme ve alacak hatırlatmasının saati', hatirlat_gun: 'hatırlatmanın kaç gün önce başlayacağı', kabuk_notlari: 'kabuk notları', motor_notlari: 'motor notları', kur_eur: 'euro plan kuru', kur_usd: 'dolar plan kuru', satinalmaci_tel: 'satın almacının telefonu', satinalmaci_eposta: 'satın almacının e-postası', kasa_kesim: 'kasanın sayıldığı gün', kart_gun: 'kart ekstresinin günü', plan_sonu: 'plan sonu' }[a] || a.replace(/_/g, ' '), bolum: 'ayar', git: '#/ayarlar' };
  }
  return { ne: `${{ sayfalar: 'Malzeme listesi', sayfa_notlari: 'Liste notu', paketler: 'Paket', urun_gruplari: 'Ürün grubu' }[k.t] || k.t} ${ne}`, ad: b.ad || b.kalem || '', bolum: 'envanter', git: '#/envanter' };
}
// Aynı işin satırları tek cümlede: "Mal geldi: Tank, Rekor, Maceratör"
function birlestir(l) {
  const g = new Map();
  for (const x of l) { const a = `${x.ne}|${x.yer || ''}`; if (!g.has(a)) g.set(a, { ...x, adlar: [] }); const y = g.get(a); if (x.ad && !y.adlar.includes(x.ad)) y.adlar.push(x.ad); }
  return [...g.values()].map((x) => ({ yazi: `${x.ne}${x.adlar.length ? `: ${x.adlar.length > 5 ? `${x.adlar.slice(0, 4).join(', ')} ve ${x.adlar.length - 4} tane daha` : x.adlar.join(', ')}` : ''}`, yer: x.yer, git: x.git }));
}
// Sipariş ve liste silmek ya da açmak, bağlı kayıtları da etkilediği için buradan geri alınmaz. Belgeler de: silinen sayfanın dosyası depodan gittiği için kaydı geri gelse de açılmaz
const alinabilir = (k) => !k.g && k.t !== 'yedek' && k.l.length === k.n && !(k.t === 'nakit_ayarlar' && k.l.some((x) => /^belge:/.test(x.k))) && !(['siparisler', 'sayfalar', 'urun_gruplari'].includes(k.t) && k.i !== 'degis');
async function geriAl(k) {
  const a = anahtarAlani(k.t);
  if (k.i === 'ekle') hataVarsa((await sb.from(k.t).delete().in(a, k.l.map((x) => x.k))).error);
  else if (k.i === 'sil') hataVarsa((await sb.from(k.t).insert(k.l.map((x) => { const { id, ...y } = x.o; return a === 'id' ? y : x.o; }))).error);
  else (await Promise.all(k.l.map((x) => sb.from(k.t).update(x.o).eq(a, x.k)))).forEach((r) => hataVarsa(r.error));
  const { _k, ...d } = k;
  hataVarsa((await sb.from('nakit_ayarlar').upsert({ anahtar: _k, deger: JSON.stringify({ ...d, g: 1 }), aciklama: '' })).error);
  k.g = 1;
}
async function sonradanDegisti(k) {
  if (k.i !== 'degis') return false;
  const a = anahtarAlani(k.t), r = await sb.from(k.t).select('*').in(a, k.l.map((x) => x.k));
  hataVarsa(r.error);
  return k.l.some((x) => { const s = r.data.find((y) => String(y[a]) === String(x.k)); return !s || Object.keys(x.s).some((f) => String(s[f] ?? '') !== String(x.s[f] ?? '')); });
}

const S = { ara: '', tur: '' };
const TUR = [['', 'Hepsi'], ['para', 'Para'], ['alim', 'Satın alma'], ['envanter', 'Envanter'], ['uretim', 'Üretim'], ['maliyet', 'Maliyet'], ['siparis', 'Siparişler'], ['kisi', 'Müşteri, tedarikçi, personel'], ['ayar', 'Ayarlar']];
export async function gorGecmis() {
  const gecerli = bekci();
  baslik('Değişiklik geçmişi', { geri: false, alt: genisYazi('Programda değiştirdiğin her şey burada kalır. Yanlış olanı geri alabilirsin.') });
  await yukle();
  let l = [], bas = 0, bitti = false;
  const oku = async () => {
    const r = await sb.from('nakit_ayarlar').select('anahtar,deger').like('anahtar', 'gecmis:%').order('anahtar', { ascending: false }).range(bas, bas + 199);
    hataVarsa(r.error);
    l.push(...r.data.map((x) => ({ ...json(x.deger), _k: x.anahtar })).filter((x) => x.z && x.l)); bas += 200; bitti = r.data.length < 200;
  };
  await oku();
  if (!gecerli()) return;
  // Altı aydan eski kayıtlar yer tutmasın
  if (bitti && l.length > 100) sb.from('nakit_ayarlar').delete().lt('anahtar', `gecmis:${gunEkle(bugun(), -180)}`).like('anahtar', 'gecmis:%').then(() => {});
  icerik.innerHTML = `<div class="alim-ust" style="grid-template-columns:2fr 1fr"><input id="g-ara" type="search" placeholder="Ürün, kişi ya da tekne ara" aria-label="Geçmişte ara" value="${esc(S.ara)}"><select id="g-tur" aria-label="Bölüm">${TUR.map(([k, a]) => `<option value="${k}" ${S.tur === k ? 'selected' : ''}>${a}</option>`).join('')}</select></div><div id="g-liste"></div>`;
  const ciz = () => {
    const g = []; // aynı dokunuşun kayıtları bir arada
    for (const k of l) { const y = g.find((z) => k.a && z[0].a === k.a); if (y) y.push(k); else g.push([k]); }
    const kel = sade(S.ara).split(' ').filter(Boolean);
    const satirlar = g.map((ks) => { const a = ks.map(anlat), f = ks.flatMap((k, i) => (k.i === 'degis' && !a[i].duz ? k.l.flatMap((x) => farklar(x, k).map((y) => [k.t === 'nakit_ayarlar' ? (ks.length > 1 || k.n > 1 ? json(x.s?.deger).ad || '' : '') : k.n > 1 ? x.b?.urun || x.b?.ad || x.b?.kalem || '' : '', ...y])) : [])), b = birlestir([...a].reverse()); return { ks, a, b, f, yazi: sade(b.map((x) => `${x.yazi} ${x.yer || ''}`).join(' ') + ' ' + f.map((x) => x.map(String).join(' ')).join(' ')) }; })
      .filter((x) => (!S.tur || x.a.some((y) => y.bolum === S.tur)) && kel.every((w) => x.yazi.includes(w)));
    let gun = '';
    $('#g-liste').innerHTML = (satirlar.map((x, i) => {
      const z = new Date(x.ks[0].z), iso = new Date(z.getTime() - z.getTimezoneOffset() * 6e4).toISOString().slice(0, 10), bas2 = iso !== gun ? `${gun ? '</div>' : ''}<h2 class="bb" style="margin:${gun ? 16 : 4}px 0 6px">${iso === bugun() ? 'Bugün' : iso === gunEkle(bugun(), -1) ? 'Dün' : gunAy(iso, true)}</h2><div class="liste">` : '';
      gun = iso;
      const alindi = x.ks.every((k) => k.g);
      return `${bas2}<div class="iz"><time>${String(z.getHours()).padStart(2, '0')}.${String(z.getMinutes()).padStart(2, '0')}</time><div class="esnek">${x.b.map((y) => `<div ${alindi ? 'style="text-decoration:line-through;color:var(--soluk)"' : ''}>${y.git ? `<a href="${y.git}" style="color:inherit">${esc(y.yazi)}</a>` : esc(y.yazi)}${y.yer ? `<span class="soluk"> · ${esc(y.yer)}</span>` : ''}</div>`).join('')}
        ${x.f.length ? `<ul>${x.f.slice(0, 5).map(([ad, k, o, s]) => `<li>${ad ? esc(ad) + ', ' : ''}${esc(k === 'odenen' && x.a.some((y) => y.bolum === 'alim') ? 'Tutar' : x.a.every((y) => y.bolum === 'uretim') && { birim: 'Başladığı gün', marka: 'Bitiş günü' }[k] || ALAN[k] || k)}: ${notEki(k, o, s) || `${esc(degerYaz(k, o))} → ${esc(degerYaz(k, s))}`}</li>`).join('')}${x.f.length > 5 ? `<li>ve ${x.f.length - 5} değişiklik daha</li>` : ''}</ul>` : ''}</div>
        ${alindi ? '<span class="soluk">Geri alındı</span>' : x.ks.every(alinabilir) ? `<button type="button" class="btn ikincil kucuk" data-geri="${i}">${ikon('geriAl', 15)}Geri al</button>` : ''}</div>`;
    }).join('') + (satirlar.length ? '</div>' : '')) || `<div class="kutu dolgu soluk">${l.length ? 'Bulunamadı.' : 'Henüz değişiklik yok. Bundan sonra yaptığın her kayıt burada görünecek.'}</div>`;
    if (!bitti) $('#g-liste').insertAdjacentHTML('beforeend', '<div class="dugmeler"><button type="button" class="btn ikincil" id="g-daha">Daha eskiler</button></div>');
    $('#g-daha')?.addEventListener('click', async (e) => { e.target.disabled = true; await oku(); ciz(); });
    $$('[data-geri]').forEach((b) => (b.onclick = async () => {
      const x = satirlar[b.dataset.geri];
      b.disabled = true;
      try {
        const sonra = (await Promise.all(x.ks.map(sonradanDegisti))).some(Boolean);
        if (!confirm(`${x.b.map((y) => y.yazi + (y.yer ? `, ${y.yer}` : '')).join('\n')}\n\n${sonra ? 'Bu kayıt sonradan yine değişmiş. Yine de o günkü eski hâline dönsün mü?' : 'Bu değişiklik geri alınsın mı?'}`)) { b.disabled = false; return; }
        for (const k of x.ks) await geriAl(k); // en yeniden eskiye
        bildir('Geri alındı'); gezinti.yazma++; gezinti.kalemYazma++; gorGecmis();
      } catch (e) { console.error(e); b.disabled = false; }
    }));
  };
  $('#g-ara').oninput = (e) => { S.ara = e.target.value; ciz(); };
  $('#g-tur').onchange = (e) => { S.tur = e.target.value; ciz(); };
  ciz();
}
