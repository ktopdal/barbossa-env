// Barbossa ERP - Mesajlar'ın örnek yazışmaları. Kişiler, numaralar ve konuşmalar uydurmadır; bu depo herkese açık olduğu için gerçek müşteri bilgisi ve fiyat buraya yazılmaz.
// Zamanlar "şu andan kaç dakika önce" diye yazılır: program hangi saatte açılırsa açılsın süre saatleri doğru görünür.
const SA = 60, GUN = 1440;
const F = (...l) => l.map((ad) => `img/hazir/${ad}.jpg`);
const SKY = F('sky-1', 'sky-5', 'sky-2', 'sky-3', 'sky-7', 'sky-4', 'sky-9', 'sky-6', 'sky-8'), ALYA = F('alya-3', 'alya-1', 'alya-2', 'alya-6', 'alya-4', 'alya-5');

const gelen = (dk, metin, ek = {}) => ({ yon: 'gelen', tur: 'yazi', dk, metin, ...ek });
const biz = (dk, metin, ek = {}) => ({ yon: 'giden', tur: 'yazi', dk, metin, kim: 'Kerem', durum: 'okundu', ...ek });
const not = (dk, metin, kim = 'Kerem') => ({ yon: 'not', tur: 'not', dk, metin, kim });
const olay = (dk, metin, ek = {}) => ({ yon: 'olay', tur: 'olay', dk, metin, ...ek });

const kisiler = () => [
  { id: 'k1', ad: 'Deniz Yılmaz', hitap: 'Deniz Bey', tel: '0532 000 00 01', kadi: 'deniz.ylmz', kaynak: 'Sitedeki teklif sayfası', musteri: 'Aday', etiket: ['Bodrum', 'Aranacak'], yeniIstek: true,
    istek: { model: 'Alyssa Sky 11', foto: 'img/hazir/sky-2.jpg', satir: [['Motor', '2 × 300 HP dıştan takma'], ['Gövde', 'Beyaz'], ['Opsiyon', 'Klimalı enerji paketi, elektrikli sunroof']] } },
  { id: 'k2', ad: 'Cem A.', kadi: 'cem.a_tekne', hitap: 'Cem Bey', kaynak: 'Instagram reklamı', reklam: 'Alyssa Sky 11, 10 fotoğraf', etiket: [] },
  { id: 'k3', ad: 'Poyraz Denizcilik', tel: '0532 000 00 02', hitap: '', kaynak: 'Fuar', musteri: 'Siparişi var', etiket: ['Fuar'], siparis: { ad: 'Alyssa Sky 11', satir: [['Yapım', 'Üst yapı yapılıyor'], ['Teslim', '1 Mayıs']] } },
  { id: 'k4', ad: 'mavi_rota35', kadi: 'mavi_rota35', kaynak: 'Instagram, kendisi yazdı', etiket: [] },
  { id: 'k5', ad: 'Elif Karaca', hitap: 'Elif Hanım', kaynak: 'Facebook sayfası', etiket: [] },
  { id: 'k6', ad: 'Selin K.', kadi: 'selink.denizde', kaynak: 'Instagram hikâyesi', etiket: [] },
  { id: 'k7', ad: 'James Carter', tel: '+385 00 000 0003', kaynak: 'Site, İngilizce sayfa', etiket: ['Yurt dışı'] },
  { id: 'k8', ad: 'Murat T.', kadi: 'murat.tekneci', hitap: 'Murat Bey', kaynak: 'Instagram reklamı', reklam: 'Alya 8, sahilde', etiket: [] },
  { id: 'k9', ad: 'Burak S.', tel: '0532 000 00 05', hitap: 'Burak Bey', kaynak: 'Tavsiye', etiket: ['Ödeme planı'] },
  { id: 'k10', ad: 'kaptan.arda', kadi: 'kaptan.arda', tel: '0532 000 00 06', kaynak: 'Instagram, kendisi yazdı', etiket: [] },
  { id: 'k11', ad: 'Serkan Aksoy', tel: '0532 000 00 07', hitap: 'Serkan Bey', kaynak: 'Instagram', musteri: 'Teklif verildi', etiket: ['Aranacak'], takip: 'Teklif gideli 5 gün oldu. 7. gün hatırlatılacak.',
    istek: { model: 'Alyssa Sky 11', foto: 'img/hazir/sky-4.jpg', satir: [['Motor', 'İçten takma ya da dıştan takma, karar vermedi'], ['Gövde', 'Gri']] } },
  { id: 'k12', ad: 'Nazlı Ergin', hitap: 'Nazlı Hanım', kaynak: 'Facebook sayfası', etiket: ['Ziyaret'] },
  { id: 'k13', ad: 'Okan D.', kadi: 'okand_35', hitap: 'Okan Bey', kaynak: 'Instagram reklamı', reklam: 'Alya 8, sahilde', etiket: [] },
  { id: 'k14', ad: 'Fatih Y.', tel: '0532 000 00 08', hitap: 'Fatih Bey', kaynak: 'Fuar', etiket: ['Bu sezon değil'] },
  { id: 'k15', ad: 'sahil.rota', kadi: 'sahil.rota', kaynak: 'Instagram, kendisi yazdı', etiket: [], kampanyasiz: true },
  { id: 'k16', ad: 'Hülya M.', hitap: 'Hülya Hanım', kaynak: 'Facebook sayfası', etiket: [] },
  { id: 'k17', ad: 'Tolga B.', kadi: 'tolgab.sea', kaynak: 'Instagram', etiket: [] },
];

const gorusmeler = () => [
  { id: 'g1', kisi: 'k1', kanal: 'wa', yeni: 1, yildiz: true, kayitlar: [
    gelen(94, 'Merhaba, teklif sayfasından seçimim:\nAlyssa Sky 11, 2 × 300 HP dıştan takma, beyaz gövde.\n\nTeslim süresini öğrenebilir miyim?'),
    olay(94, 'İstek açıldı: Alyssa Sky 11', { tur: 'istek' }),
    biz(86, 'Merhaba Deniz Bey, seçimleriniz bize ulaştı. Fotoğrafları ve teknik sayfayı gönderiyorum.'),
    biz(86, '', { tur: 'foto', dosya: SKY, paket: 'Fotoğraflar, 11 metre' }),
    biz(85, '', { tur: 'dosya', ad: 'Alyssa Sky 11 teknik sayfa.pdf', boy: '2,4 MB', paket: 'Fotoğraflar, 11 metre' }),
    gelen(79, '', { tur: 'ses', sure: 18 }),
    not(76, 'Bodrum’da kullanacak, haziranda istiyor. Akşam telefonla aranacak.', 'Ülkü'),
    gelen(41, 'Tekne burada duracak', { tur: 'konum', yer: 'Yalıkavak', alt: 'Bodrum, Muğla' }),
    gelen(12, 'Teşekkürler. Görmeye ne zaman gelebiliriz?'),
  ] },
  { id: 'g2', kisi: 'k2', kanal: 'ig', yeni: 2, kayitlar: [
    olay(2 * GUN + 40, 'Alyssa Sky 11, 10 fotoğraf', { tur: 'reklam', foto: 'img/hazir/sky-1.jpg' }),
    gelen(2 * GUN + 39, 'Merhaba, fiyat ve bilgi alabilir miyim?'),
    biz(2 * GUN + 12, 'Merhaba Cem Bey, 11 metre modelimizin bilgilerini gönderiyorum.', { kim: 'Ülkü' }),
    biz(2 * GUN + 11, '', { kim: 'Ülkü', tur: 'foto', dosya: SKY, paket: '11 metre kampanya' }),
    biz(2 * GUN + 11, '', { kim: 'Ülkü', tur: 'dosya', ad: 'Alyssa 11 katalog.pdf', boy: '15 MB', paket: '11 metre kampanya' }),
    gelen(22 * SA + 24, 'Çok güzel olmuş, elinize sağlık 👏'),
    gelen(22 * SA + 22, 'Motor içten takma olabiliyor mu?'),
  ] },
  { id: 'g3', kisi: 'k3', kanal: 'wa', yeni: 1, kayitlar: [
    gelen(5 * GUN + 120, 'Merhaba, teknede son durum nedir?'),
    biz(5 * GUN + 84, 'Merhaba, alt gövde bitti. Bu hafta üst yapıya geçiyoruz.'),
    biz(5 * GUN + 83, 'Yüzme platformunun tik kaplaması da böyle olacak.', { tur: 'foto', dosya: F('sky-7'), tepki: '❤️' }),
    gelen(17 * SA + 52, 'Harika görünüyor.'),
    gelen(17 * SA + 50, 'Fuarda hangi gün oradasınız?'),
  ] },
  { id: 'g4', kisi: 'k4', kanal: 'ig', yeni: 1, kayitlar: [
    gelen(14 * SA, 'Merhaba, tekneleriniz çok güzel'),
    biz(13 * SA + 49, 'Teşekkür ederiz. Hangi boy tekneyle ilgileniyorsunuz?'),
    gelen(101, '11 metrenin fiyatı nedir?'),
  ] },
  { id: 'g5', kisi: 'k5', kanal: 'fb', yeni: 1, kayitlar: [
    gelen(26, 'Merhaba, 8 metre modeli İzmir’de görebilir miyim?'),
  ] },
  { id: 'g6', kisi: 'k6', kanal: 'ig', yeni: 2, acan: 'Ülkü', kayitlar: [
    gelen(21, 'Bu renk çok yakışmış 😍', { hikaye: 'img/hazir/sky-6.jpg' }),
    gelen(20, 'Başka hangi renkler var?'),
  ] },
  { id: 'g7', kisi: 'k7', kanal: 'wa', yeni: 2, kayitlar: [
    gelen(49, 'We like this one', { tur: 'foto', dosya: F('fly-2') }),
    gelen(47, 'Hello, is the engine included in the price? The boat will stay in Croatia.'),
  ] },
  { id: 'g8', kisi: 'k8', kanal: 'ig', yeni: 1, kayitlar: [
    olay(5 * SA + 2, 'Alya 8, sahilde', { tur: 'reklam', foto: 'img/hazir/alya-3.jpg' }),
    gelen(5 * SA, 'Merhaba, katalog gönderebilir misiniz?'),
    biz(4 * SA + 52, 'Merhaba Murat Bey. Numaranızı yazarsanız kataloğu, donanım listesini ve videoları WhatsApp’tan gönderelim.', { kim: 'Ülkü' }),
    gelen(2 * SA + 48, '0532 000 00 04, teşekkürler'),
  ] },
  { id: 'g9', kisi: 'k9', kanal: 'wa', yeni: 0, kayitlar: [
    biz(3 * GUN + 400, 'Merhaba Burak Bey, 8 metre modelimizin bilgileri bunlar.', { durum: 'okundu' }),
    biz(3 * GUN + 399, '', { tur: 'foto', dosya: ALYA, paket: '8 metre kampanya' }),
    gelen(3 * GUN + 210, 'Ödeme planı yapıyor musunuz?'),
  ] },
  { id: 'g10', kisi: 'k10', kanal: 'ig', yeni: 0, kayitlar: [
    gelen(4 * GUN + 90, 'Fly modelinde kaç kişi yatabiliyor?'),
  ] },
  { id: 'g11', kisi: 'k11', kanal: 'wa', yeni: 0, kayitlar: [
    gelen(6 * SA + 40, 'İçten takma ile dıştan takmayı karşılaştıran bir belge var mı?'),
    biz(6 * SA + 12, 'Var, hemen gönderiyorum.'),
    biz(6 * SA + 11, '', { tur: 'dosya', ad: 'Motor karşılaştırma raporu.pdf', boy: '1,1 MB', durum: 'gitmedi', neden: 'Dosya yüklenirken bağlantı koptu.' }),
  ] },
  { id: 'g12', kisi: 'k12', kanal: 'fb', yeni: 0, hatirlat: [6, 10], kayitlar: [
    gelen(25 * SA + 10, 'Haftaya tersaneye gelsek olur mu?'),
    biz(24 * SA + 40, 'Elbette Nazlı Hanım. Bir gün önce haber verirseniz sizi bekleriz.', { kim: 'Ülkü' }),
    biz(24 * SA + 39, '', { kim: 'Ülkü', tur: 'konum', yer: 'Barbossa tersanesi', alt: 'İzmir' }),
  ] },
  { id: 'g13', kisi: 'k13', kanal: 'ig', yeni: 0, kayitlar: [
    olay(10 * SA + 21, 'Alya 8, sahilde', { tur: 'reklam', foto: 'img/hazir/alya-3.jpg' }),
    gelen(10 * SA + 20, 'Fiyat alabilir miyim?'),
    biz(10 * SA, 'Merhaba Okan Bey, 8 metre modelimizin fotoğrafları bunlar. Hangi motoru düşünüyorsunuz?', { durum: 'gitti' }),
    biz(10 * SA, '', { tur: 'foto', dosya: ALYA, paket: 'Fotoğraflar, 8 metre', durum: 'gitti' }),
  ] },
  { id: 'g14', kisi: 'k1', kanal: 'ig', yeni: 0, kapali: 'Ülkü', kayitlar: [
    gelen(21 * GUN, 'Merhaba, 11 metre için bilgi alabilir miyim?'),
    biz(21 * GUN - 30, 'Merhaba Deniz Bey, sitemizdeki teklif sayfasından motor ve renkleri kendiniz seçebilirsiniz.', { kim: 'Ülkü' }),
    gelen(21 * GUN - 90, 'Teşekkürler, bakacağım'),
    olay(21 * GUN - 91, 'Ülkü kapattı'),
  ] },
  { id: 'g15', kisi: 'k14', kanal: 'wa', yeni: 0, kapali: 'Kerem', hatirlat: [58, 9], kayitlar: [
    gelen(12 * GUN, 'Bu sezon değil, bahara bakacağım'),
    biz(12 * GUN - 9, 'Anladım Fatih Bey, mart başında yeniden yazarım.'),
    not(12 * GUN - 10, 'Martta yeniden yazılacak.'),
    olay(12 * GUN - 10, 'Kerem kapattı'),
  ] },
  { id: 'g16', kisi: 'k15', kanal: 'ig', yeni: 0, kapali: 'Ülkü', kayitlar: [
    gelen(9 * GUN, 'Kampanya mesajı istemiyorum, teşekkürler'),
    biz(9 * GUN - 20, 'Notunuzu aldık, iyi günler dileriz.', { kim: 'Ülkü' }),
    olay(9 * GUN - 20, 'Ülkü kapattı'),
  ] },
  { id: 'g17', kisi: 'k16', kanal: 'fb', yeni: 0, kapali: 'Ülkü', kayitlar: [
    biz(7 * GUN + 300, 'İyi seyirler dileriz Hülya Hanım.', { kim: 'Ülkü' }),
    gelen(7 * GUN, '👍'),
    olay(7 * GUN - 4, 'Ülkü kapattı'),
  ] },
  { id: 'g18', kisi: 'k17', kanal: 'ig', yeni: 0, kapali: 'Kerem', kayitlar: [
    gelen(15 * GUN, 'Takas yapıyor musunuz?'),
    biz(15 * GUN - 42, 'Tekneye göre değişiyor, modelini ve yılını yazar mısınız?'),
    gelen(15 * GUN - 300, '', { tur: 'silindi' }),
    olay(15 * GUN - 420, 'Kerem kapattı'),
  ] },
];

// "Müşteri yazsın" düğmesinin sırayla söylettiği sözler
export const SONRAKI = {
  g1: ['Cumartesi öğleden sonra uygun mu?', 'Tamam, cumartesi 14:00’te oradayız.'],
  g2: ['Nanni 270 takılabilir mi?', 'Peki, teşekkür ederim.'],
  g4: ['Motor dahil mi?', 'Teslim süresi ne kadar?'],
  g5: ['Hafta sonu açık mısınız?'],
  g6: ['Lacivert gövde var mı?'],
  g7: ['Thank you. What is the delivery time?'],
  '': ['Teşekkürler, inceleyip döneceğim.', 'Bir de fotoğraf gönderebilir misiniz?', 'Tamamdır.'],
};

// ------------------------------------------------------------------ hazır paketler
// Yazılar, fotoğraflar ve PDF'ler onun kendi "Hazır Yazılar" sayfasından okunur (kart: o sayfadaki kartın kimliği). Sayfaya ulaşılamazsa aşağıdaki kısa yazı durur.
const HY = 'https://ktopdal.github.io/hazir-yazilar/';
export const HAZIR_YAZILAR = `${HY}veri.json`;
const ON = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `${HY}Photos/11ONBLG/AA${n}.jpeg`);
const KATALOG = { tur: 'dosya', ad: 'Alyssa 11 katalog.pdf', boy: '15 MB', adres: `${HY}11-Files/Alyssa-Sky11-Fly11-Katalog-2.pdf` };
const RENK = { tur: 'dosya', ad: 'Alyssa renkler ve malzemeler.pdf', boy: '5,5 MB', adres: `${HY}11-Files/Alyssa-Size-Ozel-Renkler-Malzemeler-2.pdf` };
const MOTOR = { tur: 'dosya', ad: 'Motor karşılaştırma raporu.pdf', boy: '1,1 MB', adres: `${HY}11-Files/${encodeURIComponent('Motor-Karşılaştırma-Raporu-072026-2.pdf')}` };

const paketler = () => [
  { id: 'p11', ad: '11 metre kampanya', kapak: 'img/hazir/sky-1.jpg', adim: [
    { tur: 'yazi', kart: 'kmwy0akuwihdx', metin: '*Alyssa Sky 11, 11.50 metre*\n\n* Motorsuz, standart donanımla tekne bedeli *{fiyat}*\n* 270 HP ile 500 HP arası içten takma, 2 × 140 HP ile 2 × 400 HP arası dıştan takma motorlara uygundur.' },
    { tur: 'foto', dosya: ON }, KATALOG] },
  { id: 'p8', ad: '8 metre kampanya', kapak: 'img/hazir/alya-3.jpg', adim: [
    { tur: 'yazi', kart: 'kmwy24x0yxkyu', metin: '*Alya 8, 7.90 metre*\n\n* Motorsuz, standart donanımla tekne bedeli *{fiyat}*\n* 140 HP ile 300 HP arası motor seçebilirsiniz.' },
    { tur: 'foto', dosya: ALYA }] },
  { id: 'pf11', ad: 'Fotoğraflar, 11 metre', kapak: 'img/hazir/sky-2.jpg', adim: [{ tur: 'foto', dosya: ON }] },
  { id: 'pf8', ad: 'Fotoğraflar, 8 metre', kapak: 'img/hazir/alya-1.jpg', adim: [{ tur: 'foto', dosya: ALYA }] },
  { id: 'pv', ad: 'Videolar', kapak: 'img/hazir/sky-4.jpg', adim: [{ tur: 'video', ad: 'Sky 11 seyir', sure: 42, kapak: 'img/hazir/sky-4.jpg' }, { tur: 'video', ad: 'İç mekân turu', sure: 67, kapak: 'img/hazir/sky-5.jpg' }] },
  { id: 'pr', ad: 'Renkler', simge: 'dosya', adim: [{ tur: 'yazi', metin: 'Gövde, döşeme, mobilya ve zemin renklerinin tamamı bu dosyada. Beğendiklerinizi yazarsanız sizin teknenizin görselini hazırlarız.' }, RENK] },
  { id: 'pmk', ad: 'Motor karşılaştırma', simge: 'dosya', adim: [{ tur: 'yazi', metin: 'İçten takma ve dıştan takma motorların farkını bu raporda bulabilirsiniz.' }, MOTOR] },
  { id: 'pms', ad: 'Motor seçenekleri', simge: 'yazi', adim: [{ tur: 'yazi', kart: 'kmwy1wz53gtx9', bas: /^[\s\S]*?(?=\n\nDilerseniz)/, metin: 'Motor fiyat örnekleri\n* Dıştan takma 2 × 140 HP: {fiyat}\n* İçten takma 270 HP dizel: {fiyat}' }] },
  { id: 'pa8', ad: 'Alya 8 bilgisi', simge: 'yazi', adim: [{ tur: 'yazi', kart: 'k1', metin: 'Merhaba,\n\nAlya 8, 7.90 metre modelimizin motorsuz fiyatı {fiyat}. Döşeme, mobilya ve tekne rengini siz seçersiniz.' }] },
  { id: 'pwa', ad: 'WhatsApp’a davet', simge: 'yazi', yalniz: ['ig', 'fb'], adim: [{ tur: 'yazi', kart: 'kmwy1wz53gtx9', bas: /Numaranızı yazabilirseniz[\s\S]*$/, metin: 'Numaranızı yazarsanız kataloğu, donanım listesini, teklifi, fotoğraf ve videoları WhatsApp’tan gönderelim.' }] },
  { id: 'pt', ad: 'Tersane ve teslim süresi', simge: 'konum', adim: [{ tur: 'yazi', kart: 'kmwy1b2qz8i9e', bas: /^\* Tersanemiz[^\n]*\n\* Tekne yapım[^\n]*/m, metin: 'Tersanemiz İzmir’dedir. Pazar dahil dilediğiniz gün gelip yapılmakta olan tekneleri yerinde görebilirsiniz.' }] },
  { id: 'ph', ad: 'Hangi model?', simge: 'yazi', adim: [{ tur: 'yazi', kart: 'kmwy2drh5jye2', metin: 'Hangi modelimizle ilgilendiğinizi yazar mısınız? Ona göre ayrıntılı bilgi gönderelim.' }] },
];

// Müşterinin son sözüne bakıp paket önerir; kendiliğinden göndermez
export const ONERI = [
  [/renk|dos(e|em)|mobilya|kumas|lacivert|color|colour/, ['pr']],
  [/icten|distan|motor|hp\b|engine|nanni|yanmar|suzuki/, ['pmk', 'pms']],
  [/fiyat|ne kadar|kac (euro|para|tl)|kampanya|price|ucret|taksit|odeme plani/, ['?11:p11', '?8:p8', 'ph']],
  [/katalog|bilgi|brosur/, ['?11:p11', '?8:pa8', 'p11', 'p8']],
  [/foto|resim|gorsel|photo/, ['?8:pf8', 'pf11']],
  [/video/, ['pv']],
  [/gorebilir|gormeye|gelebilir|gelsek|nerede|adres|tersane|ziyaret|teslim|delivery|acik misiniz/, ['pt']],
];

// Örnek WhatsApp şablonları. Gerçek olanlar Meta hesabında kayıtlıdır, bağlantı kurulunca oradan gelir.
const sablonlar = () => [
  { id: 's1', ad: 'Görüşünüz var mı', tur: 'Pazarlama', metin: 'Merhaba {1}, size gönderdiğimiz {2} bilgilerini inceleyebildiniz mi? Sorunuz varsa buradan yazabilirsiniz.', alan: [['Ad', 'hitap'], ['Konu', 'model']], dugme: ['Evet, inceledim', 'Sonra yazın'] },
  { id: 's2', ad: 'Renk kataloğu', tur: 'Pazarlama', metin: 'Merhaba {1}, renk ve malzeme kataloğumuz hazır. Göndermemizi ister misiniz?', alan: [['Ad', 'hitap']], dugme: ['Evet, gönderin', 'Şimdi değil'] },
  { id: 's3', ad: 'Fuar daveti', tur: 'Pazarlama', metin: 'Merhaba {1}, {2} tarihleri arasında fuardayız. Tekneyi yerinde görmek ister misiniz?', alan: [['Ad', 'hitap'], ['Tarih', '6–14 Şubat']], dugme: ['Geleceğim', 'Gelemiyorum'] },
  { id: 's4', ad: 'Teklifiniz hazır', tur: 'Hizmet', metin: 'Merhaba {1}, {2} için teklifiniz hazır. Göndermemizi ister misiniz?', alan: [['Ad', 'hitap'], ['Tekne', 'model']], dugme: ['Evet, gönderin'] },
];

export const ornek = () => ({ kisiler: kisiler(), gorusmeler: gorusmeler(), paketler: paketler(), sablonlar: sablonlar(), etiketler: ['Aranacak', 'Bodrum', 'Bu sezon değil', 'Fuar', 'Ödeme planı', 'Takas', 'Yurt dışı', 'Ziyaret'] });
