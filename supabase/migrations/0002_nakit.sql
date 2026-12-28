-- Barbossa ENV - Nakit ve maliyet bölümü (yalnızca yönetici)
-- Kaynak: Barbossa_Nakit_ve_Teslimat_Plani.xlsx V31 (Nakit Özeti, İlk 13 Hafta, Siparişler,
-- Nakit Kalemleri, Ayarlar, kalıp / kabuk / üretim / motor / tekne sekmeleri)

-- Ayarlar: kasa kesim tarihi, açılış bakiyeleri, plan kurları, gecikme, plan sonu
create table if not exists nakit_ayarlar (
  anahtar text primary key,
  deger text,
  aciklama text not null default ''
);

-- Tekne siparişleri (müşteri sözleşmeleri)
create table if not exists siparisler (
  id bigint generated always as identity primary key,
  ad text not null unique,
  model text not null default '',
  sayfa_id bigint references sayfalar (id) on delete set null,
  para_birimi text not null default 'EUR',
  sozlesme_bedeli numeric,
  onceden_alinan numeric,          -- kasa kesiminden önce alınan (nakit planına girmez)
  acilis_alacagi numeric,          -- kasa kesimindeki kalan alacak
  acilis_notu text not null default '',
  teslim_hedefi date,
  motor text not null default '',
  motor_maliyeti numeric,
  notlar text not null default '',
  sira int not null default 0
);

-- Planlanan tahsilat ve ödemeler (Nakit Kalemleri)
create table if not exists nakit_plan (
  id bigint generated always as identity primary key,
  yon text not null check (yon in ('giris', 'cikis')),
  kategori text not null,
  siparis_id bigint references siparisler (id) on delete set null,
  kalem text not null default '',          -- kalem / karşı taraf
  vade date,
  doviz text not null default 'TRY',
  tutar numeric,                            -- boşsa "tutar eksik"
  ozel_kur numeric,
  durum text not null default 'bekliyor' check (durum in ('bekliyor', 'kesin', 'opsiyonel', 'odendi', 'iptal')),
  notlar text not null default '',
  sira int not null default 0,
  olusturma timestamptz not null default now()
);

-- Gerçekleşen giriş ve çıkışlar (kasa hareketleri)
create table if not exists nakit_hareketleri (
  id bigint generated always as identity primary key,
  tarih date not null default current_date,
  yon text not null check (yon in ('giris', 'cikis')),
  kategori text not null,
  siparis_id bigint references siparisler (id) on delete set null,
  plan_id bigint references nakit_plan (id) on delete set null,
  karsi_taraf text not null default '',
  kanal text not null default '',
  doviz text not null default 'TRY',
  tutar numeric not null check (tutar > 0),
  sozlesme_dovizinde numeric,              -- tahsilatın sözleşme dövizindeki karşılığı (mahsup)
  tl_karsiligi numeric,                    -- fiilî TL (varsa)
  belge text not null default '',
  notlar text not null default '',
  olusturan uuid references profiller (id) default auth.uid(),
  olusturma timestamptz not null default now()
);

-- Maliyet kalemleri: tekne bazında motor, elektrik, opsiyon, üretim aşaması; kalıp; kabuk malzemeleri
create table if not exists maliyet_kalemleri (
  id bigint generated always as identity primary key,
  kapsam text not null,                    -- 'tekne' | 'kalip' | 'kabuk' | 'uretim'
  siparis_id bigint references siparisler (id) on delete cascade,
  model text not null default '',          -- Sky 11 / Alya 8 (kabuk ve kalıp için)
  bolum text not null default '',          -- Motor Bileşenleri, Genel Elektrik, Kimyasallar ...
  sistem text not null default '',
  kod text not null default '',
  urun text not null,
  marka text not null default '',
  tedarikci text not null default '',
  miktar numeric,
  birim text not null default '',
  plan_birim numeric,
  plan_toplam numeric,
  gerceklesen numeric,
  odenen numeric,
  kalan_odeme numeric,
  doviz text not null default 'EUR',
  odeme_gunu date,
  hazir numeric,
  hedef numeric,
  notlar text not null default '',
  sira int not null default 0
);

create index if not exists nakit_plan_vade on nakit_plan (vade);
create index if not exists nakit_har_tarih on nakit_hareketleri (tarih);
create index if not exists maliyet_kapsam on maliyet_kalemleri (kapsam, siparis_id);

-- Güvenlik: yalnızca kilitli olmayan yönetici
do $$
declare t text;
begin
  foreach t in array array['nakit_ayarlar', 'siparisler', 'nakit_plan', 'nakit_hareketleri', 'maliyet_kalemleri'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_yonetici', t);
    execute format('create policy %I on %I for all to authenticated using (benim_rolum() = ''yonetici'') with check (benim_rolum() = ''yonetici'')', t || '_yonetici', t);
    execute format('revoke all on %I from anon', t);
    execute format('grant select, insert, update, delete on %I to authenticated', t);
  end loop;
end $$;
