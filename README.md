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
| `web/js/satinalma.js`, `fis.js`, `siparisdosya.js` | Satın alma ekranı ve sekmeleri; fiş (mal gelişi, ödeme, ek masraf); satın almacıya giden metin, PDF, Excel, CSV (hiçbirinde fiyat yazmaz) |
| `web/js/tedarikci.js`, `malzeme.js`, `maliyet.js` | Tedarikçi seçme penceresi ve kartları; envanter; kabuk, kalıp ve tekne maliyeti |
| `web/js/gunluk.js`, `gecmis.js` | Değişiklik günlüğü (her yazmanın önceki ve sonraki hâli) ve geri alma |
| `web/js/arama.js` | Programın her yerinde arama |
| `web/js/yedek.js`, `excel.js`, `pdf.js` | Yedek indirme ve yedekten dönme; kütüphanesiz .xlsx yazıcı/okuyucu ve PDF yazıcı |
| `supabase/migrations/` | Veritabanı şeması, roller ve satır güvenliği (RLS) kuralları |
| `supabase/seed.sql` | Eski başlangıç verisi (repoda yok). Güncel liste V31 "Sky 11 Envanter" sayfasından aktarıldı (28.12.2026) |
| `supabase/functions/admin-users` | Yönetici işlemleri: kullanıcı ekleme, şifre sıfırlama, kilitleme |
| `supabase/functions/push` | Web push bildirimleri |
| `scripts/veri_uret.py` | Excel "App Veri" sayfasının CSV'sinden `seed.sql` üretir |
| `scripts/test/` | Yerel PostgreSQL üzerinde RLS testleri |

## Roller

- **Yönetici**: her şeyi görür; kullanıcı ekler, şifre sıfırlar, hesap kilitler.
- **Satın alma**: usta taleplerinden alınacaklar listesi, maliyet ve paket ekranları.
- **Usta**: yalnızca kendisine atanan ürün gruplarını görür (her tekne ve Genel'de). Fiyat, not ve paket tablolarına veritabanı seviyesinde erişemez.

Kilitlenen kullanıcının tüm veri erişimi RLS ile anında kesilir; uygulama canlı olarak bunu fark edip oturumu kapatır.

## Satın alma kayıtları

Talepler `maliyet_kalemleri` tablosunda `kapsam = 'satinalma'` satırlarıdır; alanların anlamı `web/js/veri.js` içinde yazılıdır. Ödenen tutar saklanmaz, notunda talep numarası geçen kasa çıkışlarından tedarikçiye ve para birimine göre hesaplanır.

Müşteri, tedarikçi, personel ve düzenli ödeme kartları ile değişiklik günlüğü, `nakit_ayarlar` tablosunda `musteri:…`, `tedarikci:…`, `personel:…`, `duzenli:…` ve `gecmis:…` anahtarlı JSON kayıtlardır. Aylık maaşlar ve düzenli ödemelerin vadeleri bu kartlardan hesaplanır, ayrıca satır yazılmaz; kartla yapılan ödemeler kasadan değil kart borcundan düşer.

## Önceki görünüme dönüş

Bu görünümden önceki son sürüm: `8828293`. Dönmek için `git revert` ya da o sürümdeki `web/` klasörünü geri koymak yeter; veritabanı aynıdır.

## Talep akışı

Talep → Satın alınıyor → Alındı → Takıldı (ayrıca Gerek yok). Her değişiklik `talep_hareketleri` tablosuna kim ve ne zaman bilgisiyle yazılır.
Bildirimler: talep açılınca satın almaya ve yöneticiye; satın alınırken ve alınınca talebi açan ustaya.

## Yeni bölüm eklemek

`web/js/app.js` içindeki `ROTALAR` listesine bir satır ve bir `gorXxx()` fonksiyonu eklemek yeterlidir. Yeni sayfa türleri için `sayfa_turu` enum'una değer eklenir.
