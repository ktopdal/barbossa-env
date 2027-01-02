# Barbossa ERP

Telefona kurulan (PWA) tekne üretim, satın alma ve para takibi. Adres: env.barbossa.com.tr. Arayüz GitHub Pages'te, veritabanı ve giriş Supabase'de çalışır.

"Sipariş" yalnız müşterinin tekne siparişidir; malzeme tarafında "satın alma talebi / fişi" denir.

## Klasörler

| Yol | İçerik |
| --- | --- |
| `web/` | Uygulamanın kendisi (derleme gerekmez). Ayarlar: `web/js/config.js` |
| `web/js/app.js`, `ortak.js`, `ikon.js` | Oturum, menü, yönlendirme; ortak yardımcılar; ikonlar |
| `web/js/veri.js` | Bütün veriler ve hesaplar. Ekranlar yalnız buradan okur |
| `web/js/formlar.js` | Kayıt pencereleri (para girişi, ödeme, plan, sipariş, maliyet) |
| `web/js/panel.js`, `nakit.js` | Ana panel; Finans (özet, hareketler, düzenli ödemeler, plan, 13 hafta) |
| `web/js/hatirlatma.js` | Hatırlatmalar: günü yaklaşan ödeme ve alacaklar, senetler, erteleme; zil ve günlük pencere |
| `web/js/personel.js`, `duzenli.js` | Personel (maaş, alacak, verilen para); düzenli ödemeler ve abonelikler |
| `web/js/tekne.js`, `musteri.js` | Siparişler, teslim takvimi, tekne sayfası, üretim takibi; müşteriler ve cari |
| `web/js/mesaj.js`, `mesaj-veri.js`, `mesaj-gercek.js`, `mesaj-paket.js`, `mesaj-kart.js`, `mesaj-bagla.js`, `mesaj-ortak.js`, `mesaj-ornek.js`, `web/css/mesaj.css` | CRM > Mesajlar (`#/crm/mesajlar`): WhatsApp, Instagram ve Facebook yazışmaları tek ekranda. Liste, yazışma ve kişi kartı; hazır paketler, şablonlar, notlar. Yalnız açılınca iner, sınıfları `mj-` ile başlar. Ekranlar yalnız `mesaj-veri.js`'ten okur ve oraya yazar: bağlı numara varsa iş `mesaj-gercek.js`'e gider (`mesaj_*` tabloları, canlı dinlenir), yoksa `mesaj-ornek.js`'teki örnekler bellekte durur, hiçbir şey yazılmaz ve gönderilmez. Numara `mesaj-bagla.js` penceresinden bağlanır. "Müşteri yap" ERP'nin kendi müşteri kartını açar |
| `web/js/satinalma.js`, `fis.js`, `siparisdosya.js` | Satın alma ekranı ve sekmeleri; fiş (mal gelişi, ödeme, ek masraf); satın almacıya giden metin, PDF, Excel, CSV (hiçbirinde fiyat yazmaz) |
| `web/js/tedarikci.js`, `malzeme.js`, `maliyet.js` | Tedarikçi seçme penceresi ve kartları; envanter; kabuk, kalıp ve tekne maliyeti |
| `web/js/gunluk.js`, `gecmis.js` | Değişiklik günlüğü (her yazmanın önceki ve sonraki hâli) ve geri alma |
| `web/js/arama.js` | Programın her yerinde arama |
| `web/js/yazi.js`, `belgelerim.js` | Karşı tarafa imzalatılan yazılar: virman yazısı, iade yazısı (şirket ve şahıs ayrı), tekne teslim tutanağı. Dolu hâli kayıttan çıkar; örnek ve boş hâlleri Belgelerim sayfasında (`#/belgelerim`) |
| `web/js/cikti.js` | Belgenin adının yanındaki yazdır ve paylaş tuşları, belge penceresi. Aynı çizim PDF'e, kâğıda ve ekrana gider |
| `web/js/bilgi.js`, `ozet.js`, `ozetbelge.js` | Müşteri özeti: 15 günde bir giden PDF. İlk sayfa yapım ve hesap; kişiselleştirme ve opsiyon girildiyse arkasında onların sayfaları. `tuval.js` aynı sayfaları ekranda çizer, `web/img/hazir/` modelin hazır fotoğrafları |
| `web/js/secim.js`, `kisisel.js`, `opsiyon.js` | Müşterinin seçimleri (`#/secim/<sipariş>`): gövde rengi, mobilya, dört döşeme alanı, tik, zemin, tezgâh; opsiyonlar ve satın alma listesine girişleri |
| `web/js/secenek.js`, `gorsel.js` | Sitedeki Tasarla sayfasının renk, ahşap ve kumaş listesi (fiyatsız); teknenin seçilen renklerdeki fotoğrafı. Fotoğraf katmanları `barbossa.com.tr/assets/configure/` altından okunur |
| `web/js/belge.js` | İmzalı belgeler: sözleşme, motor sözleşmesi, opsiyon sözleşmesi. Sayfa sayfa fotoğraf ya da PDF; kapalı depoda durur, tek PDF olarak verilir. Silinen sayfanın dosyası da silinir (`0006_belge_silme.sql`). PDF okumak için `web/js/vendor/pdfjs/` (Apache 2.0) yalnız gerekince iner |
| `web/js/deneme.js` | Deneme siparişi: satırları sipariş ve para tablolarına hiç yazılmaz, `nakit_ayarlar` içinde `deneme:<no>:…` kartları olarak durur. Sayfası açıkken yazmalar bu kartlara çevrilir |
| `web/js/kur.js`, `kurulum.js` | Finans > Kurlar (ING alış, Merkez Bankası satış); telefona kurulum ve bildirimleri açma |
| `web/js/kanal.js` | Diğer APP > Kanal Oran APP: satış kanallarında fiyat ve net hesabı |
| `web/js/webpush.js`, `bildirim-plan.js` | Diğer APP > Web Push: telefona giden bütün bildirimlerin listesi, elle eklenenler, saatler. Hangi gün ne gideceği `bildirim-plan.js` içindedir; aynı dosya `supabase/functions/gunluk/` altında da durur, birini değiştirince öbürüne kopyalanır |
| `web/js/yedek.js`, `excel.js`, `pdf.js` | Yedek indirme ve yedekten dönme; kütüphanesiz .xlsx yazıcı/okuyucu ve PDF yazıcı |
| `supabase/migrations/` | Veritabanı şeması, roller ve satır güvenliği (RLS) kuralları |
| `supabase/seed.sql` | Eski başlangıç verisi (repoda yok). Güncel liste V31 "Sky 11 Envanter" sayfasından aktarıldı (28.12.2026) |
| `supabase/functions/admin-users` | Yönetici işlemleri: kullanıcı ekleme, şifre sıfırlama, kilitleme |
| `supabase/functions/push` | Usta talepleri için web push bildirimleri |
| `supabase/functions/gunluk` | Zamanlayıcının çağırdığı iş: kurları kaydeder, vakti gelen telefon bildirimlerini dakikasında gönderir. Zamanlayıcı (`0005_her_dakika.sql`) her dakika bakar, çeyrek saatler dışında yalnız o dakikaya yazılmış bir bildirim varsa çağırır. `kapi.ts`: Barbossa uygulamasının sohbetinden gelen alarm istekleri; şifre yoktur, GitHub Actions'ın kimlik jetonuna (OIDC) bakılır |
| `supabase/functions/mesaj-kapi` | Meta'nın WhatsApp mesajlarını yolladığı adres. İmzayı denetler, ham kaydı `mesaj_olay`'a yazar, yazışmaya işler (`cozucu.ts`), gelen dosyayı kapalı `mesaj` deposuna alır, telefona bildirim gönderir. 5 dakikada bir çalışan zamanlayıcı işlenemeyeni yeniden denetir ve sabah bildirimini gönderir |
| `supabase/functions/mesaj-gonder` | Programdan giden mesajlar: sıraya yazar, Meta'ya tek tek ve sırayla yollar. Meta bağlantısını da kurar: anahtarlar Supabase'in gizli kasasında (Vault) durur, programa geri verilmez. `ortak.ts` iki fonksiyonda aynıdır, birini değiştirince öbürüne kopyalanır |
| `scripts/veri_uret.py` | Excel "App Veri" sayfasının CSV'sinden `seed.sql` üretir |
| `scripts/test/` | Yerel PostgreSQL üzerinde RLS testleri |

## Roller

- **Yönetici**: her şeyi görür; kullanıcı ekler, şifre sıfırlar, hesap kilitler.
- **Satın alma**: usta taleplerinden alınacaklar listesi, maliyet ve paket ekranları.
- **Usta**: yalnızca kendisine atanan ürün gruplarını görür (her tekne ve Genel'de). Fiyat, not ve paket tablolarına veritabanı seviyesinde erişemez.

Kilitlenen kullanıcının tüm veri erişimi RLS ile anında kesilir; uygulama canlı olarak bunu fark edip oturumu kapatır.

## Satın alma kayıtları

Talepler `maliyet_kalemleri` tablosunda `kapsam = 'satinalma'` satırlarıdır; alanların anlamı `web/js/veri.js` içinde yazılıdır. Ödenen tutar saklanmaz, notunda talep numarası geçen kasa çıkışlarından tedarikçiye ve para birimine göre hesaplanır.

Müşteri, tedarikçi, personel ve düzenli ödeme kartları ile değişiklik günlüğü, `nakit_ayarlar` tablosunda `musteri:…`, `tedarikci:…`, `personel:…`, `duzenli:…`, `bilgi:…`, `bildirim:…` ve `gecmis:…` anahtarlı JSON kayıtlardır. `kur_ing`, `kur_tcmb`, `bildirim_giden:<gün>:<no>` (giden her bildirim, 30 gün) ve `bildirim_son` kayıtlarını sunucudaki günlük iş, `bildirim_kuyrugu` (hatırlatma listesi) ve `bildirim_istisna` (tek güne özel değişiklik ve silmeler) kayıtlarını program yazar. Aylık maaşlar ve düzenli ödemelerin vadeleri bu kartlardan hesaplanır, ayrıca satır yazılmaz; kartla yapılan ödemeler kasadan değil kart borcundan düşer.

## Önceki görünüme dönüş

Bu görünümden önceki son sürüm: `8828293`. Dönmek için `git revert` ya da o sürümdeki `web/` klasörünü geri koymak yeter; veritabanı aynıdır.

## Talep akışı

Talep → Satın alınıyor → Alındı → Takıldı (ayrıca Gerek yok). Her değişiklik `talep_hareketleri` tablosuna kim ve ne zaman bilgisiyle yazılır.
Bildirimler: talep açılınca satın almaya ve yöneticiye; satın alınırken ve alınınca talebi açan ustaya.

## Yeni bölüm eklemek

`web/js/app.js` içindeki `ROTALAR` listesine bir satır ve bir `gorXxx()` fonksiyonu eklemek yeterlidir. Menünün altındaki "Diğer APP" için aynı dosyadaki `DIGER` listesine de bir satır eklenir. Yeni sayfa türleri için `sayfa_turu` enum'una değer eklenir.
