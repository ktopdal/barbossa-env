# Barbossa ERP

Telefona kurulan (PWA) tekne üretim, satınalma ve para takibi. Adres: env.barbossa.com.tr. Arayüz GitHub Pages'te, veritabanı ve giriş Supabase'de çalışır.

## Klasörler

| Yol | İçerik |
| --- | --- |
| `web/` | Uygulamanın kendisi (derleme gerekmez). Ayarlar: `web/js/config.js` |
| `web/js/veri.js` | Para ve tekne verileri, bütün hesaplar. Ekranlar yalnız buradan okur |
| `web/js/formlar.js` | Kayıt pencereleri (para girişi, ödeme, plan, tekne, maliyet) |
| `web/js/panel.js`, `tekne.js`, `satinalma.js`, `nakit.js`, `malzeme.js` | Ekranlar |
| `web/js/siparisdosya.js` | Satınalmacıya giden metin, PDF, Excel ve CSV (hiçbirinde fiyat yazmaz) |
| `web/js/pdf.js`, `excel.js` | Kütüphanesiz PDF ve .xlsx yazıcı |
| `web/js/yedek.js` | Bütün kayıtları tek Excel dosyasına indirir |
| `supabase/migrations/` | Veritabanı şeması, roller ve satır güvenliği (RLS) kuralları |
| `supabase/seed.sql` | Eski başlangıç verisi (repoda yok). Güncel liste V31 "Sky 11 Envanter" sayfasından aktarıldı (28.12.2026) |
| `supabase/functions/admin-users` | Yönetici işlemleri: kullanıcı ekleme, şifre sıfırlama, kilitleme |
| `supabase/functions/push` | Web push bildirimleri |
| `scripts/veri_uret.py` | Excel "App Veri" sayfasının CSV'sinden `seed.sql` üretir |
| `scripts/test/` | Yerel PostgreSQL üzerinde RLS testleri |

## Roller

- **Yönetici**: her şeyi görür; kullanıcı ekler, şifre sıfırlar, hesap kilitler.
- **Satınalma**: her şeyi görür; sipariş, maliyet ve paket ekranları.
- **Usta**: yalnızca kendisine atanan ürün gruplarını görür (her tekne ve Genel'de). Fiyat, not ve paket tablolarına veritabanı seviyesinde erişemez.

Kilitlenen kullanıcının tüm veri erişimi RLS ile anında kesilir; uygulama canlı olarak bunu fark edip oturumu kapatır.

## Satınalma siparişleri

Siparişler `maliyet_kalemleri` tablosunda `kapsam = 'satinalma'` satırlarıdır; alanların anlamı `web/js/veri.js` içinde yazılıdır. Ödenen tutar saklanmaz, notunda sipariş numarası geçen kasa çıkışlarından hesaplanır.

## Önceki görünüme dönüş

Yeni görünümden önceki son sürüm: `75e4f33`. Dönmek için `git revert` ya da o sürümdeki `web/` klasörünü geri koymak yeter; veritabanı aynıdır.

## Talep akışı

Talep → Sipariş verildi → Alındı → Takıldı (ayrıca Gerek yok). Her değişiklik `talep_hareketleri` tablosuna kim ve ne zaman bilgisiyle yazılır.
Bildirimler: talep açılınca satınalma ve yöneticiye; sipariş verilince ve alınınca talebi açan ustaya.

## Yeni bölüm eklemek

`web/js/app.js` içindeki `ROTALAR` listesine bir satır ve bir `gorXxx()` fonksiyonu eklemek yeterlidir. Yeni sayfa türleri için `sayfa_turu` enum'una değer eklenir.
