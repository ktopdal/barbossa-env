-- Barbossa ENV - temel şema
-- Roller: yonetici, satinalma, usta
-- Fiyatlar ayrı tablolarda tutulur; ustalar bu tablolara hiç erişemez (RLS).

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------
-- Tipler
-- ---------------------------------------------------------------
do $$ begin
  create type rol as enum ('yonetici', 'satinalma', 'usta');
exception when duplicate_object then null; end $$;

do $$ begin
  create type sayfa_turu as enum ('tekne', 'genel', 'sablon');
exception when duplicate_object then null; end $$;

do $$ begin
  create type talep_durumu as enum ('talep', 'siparis', 'alindi', 'takildi', 'gerek_yok');
exception when duplicate_object then null; end $$;

-- ---------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------
create table if not exists profiller (
  id uuid primary key references auth.users (id) on delete cascade,
  kullanici_adi text not null unique,
  ad_soyad text not null default '',
  rol rol not null default 'usta',
  kilitli boolean not null default false,
  olusturma timestamptz not null default now()
);

create table if not exists urun_gruplari (
  id bigint generated always as identity primary key,
  ad text not null unique,
  sira int not null default 0
);

create table if not exists usta_gruplari (
  kullanici_id uuid not null references profiller (id) on delete cascade,
  grup_id bigint not null references urun_gruplari (id) on delete cascade,
  primary key (kullanici_id, grup_id)
);

-- Sayfa = tekne, Genel (sarf malzemeleri) veya Şablon. İleride yeni türler eklenebilir.
create table if not exists sayfalar (
  id bigint generated always as identity primary key,
  ad text not null,
  tur sayfa_turu not null,
  sira int not null default 0,
  aktif boolean not null default true,
  olusturma timestamptz not null default now()
);

create table if not exists kalemler (
  id bigint generated always as identity primary key,
  sayfa_id bigint not null references sayfalar (id) on delete cascade,
  grup_id bigint not null references urun_gruplari (id),
  kod text,                -- K001 gibi
  urun text not null,
  aciklama text not null default '',
  adet numeric,
  birim text not null default '',
  tedarikci text not null default '',
  tedarikci_kodu text not null default '',
  durum text not null default '',
  sira int not null default 0,
  olusturan uuid references profiller (id),
  olusturma timestamptz not null default now()
);
create index if not exists kalemler_sayfa_idx on kalemler (sayfa_id, grup_id);

-- Fiyatlar: yalnızca yönetici ve satınalma
create table if not exists kalem_fiyatlari (
  kalem_id bigint primary key references kalemler (id) on delete cascade,
  birim_fiyat numeric,
  fiyat numeric,           -- satır toplamı = adet x birim fiyat (tetikleyici hesaplar)
  para_birimi text not null default 'TL'
);

-- Tekne notları (AppNotlar) - yalnızca yönetici ve satınalma
create table if not exists sayfa_notlari (
  id bigint generated always as identity primary key,
  sayfa_id bigint not null references sayfalar (id) on delete cascade,
  kalem text not null,
  detay text not null default '',
  durum_notu text not null default '',
  sira int not null default 0
);

-- Paketler / opsiyonlar (AppPaketler) - yalnızca yönetici ve satınalma
create table if not exists paketler (
  id bigint generated always as identity primary key,
  sayfa_id bigint references sayfalar (id) on delete cascade,
  ad text not null,
  fiyat numeric,
  fiyat_metin text not null default '',
  para_birimi text not null default 'EUR',
  opsiyonel boolean not null default false,
  secili boolean not null default false,
  sira int not null default 0
);

create table if not exists talepler (
  id bigint generated always as identity primary key,
  sayfa_id bigint not null references sayfalar (id),
  grup_id bigint not null references urun_gruplari (id),
  kalem_id bigint references kalemler (id) on delete set null,
  yeni_kalem_adi text,     -- listede olmayan kalem
  yeni_kalem_onayli boolean not null default false,
  adet numeric not null check (adet > 0),
  birim text not null default 'AD',
  notlar text not null default '',
  foto_yolu text,
  durum talep_durumu not null default 'talep',
  tedarikci text not null default '',
  olusturan uuid not null references profiller (id) default auth.uid(),
  olusturma timestamptz not null default now(),
  guncelleme timestamptz not null default now(),
  check (kalem_id is not null or coalesce(trim(yeni_kalem_adi), '') <> '')
);
create index if not exists talepler_durum_idx on talepler (durum, sayfa_id);

-- Talep fiyatı (sipariş verilirken girilir) - yalnızca yönetici ve satınalma
create table if not exists talep_fiyatlari (
  talep_id bigint primary key references talepler (id) on delete cascade,
  birim_fiyat numeric,
  fiyat numeric,           -- toplam = talep adedi x birim fiyat
  para_birimi text not null default 'TL'
);

-- Her durum değişikliği: kim, ne zaman
create table if not exists talep_hareketleri (
  id bigint generated always as identity primary key,
  talep_id bigint not null references talepler (id) on delete cascade,
  durum talep_durumu not null,
  aciklama text not null default '',
  kullanici_id uuid references profiller (id),
  zaman timestamptz not null default now()
);
create index if not exists talep_hareketleri_talep_idx on talep_hareketleri (talep_id);

create table if not exists push_abonelikleri (
  id bigint generated always as identity primary key,
  kullanici_id uuid not null references profiller (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  olusturma timestamptz not null default now()
);

-- Dışarıya açık olmayan ayarlar (push fonksiyon adresi ve gizli anahtar)
create schema if not exists ozel;
revoke all on schema ozel from public, anon, authenticated;
create table if not exists ozel.ayarlar (
  anahtar text primary key,
  deger text not null
);

-- ---------------------------------------------------------------
-- Toplam fiyat = adet x birim fiyat (birim fiyat girilmişse)
-- ---------------------------------------------------------------
create or replace function kalem_toplam_hesapla() returns trigger
language plpgsql security definer set search_path = public as $$
declare a numeric;
begin
  if new.birim_fiyat is not null then
    select adet into a from kalemler where id = new.kalem_id;
    new.fiyat := round(coalesce(a, 0) * new.birim_fiyat, 2);
  end if;
  return new;
end $$;
drop trigger if exists kalem_toplam_tg on kalem_fiyatlari;
create trigger kalem_toplam_tg before insert or update on kalem_fiyatlari
  for each row execute function kalem_toplam_hesapla();

create or replace function kalem_adet_degisti() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update kalem_fiyatlari set fiyat = round(coalesce(new.adet, 0) * birim_fiyat, 2)
    where kalem_id = new.id and birim_fiyat is not null;
  return new;
end $$;
drop trigger if exists kalem_adet_tg on kalemler;
create trigger kalem_adet_tg after update of adet on kalemler
  for each row execute function kalem_adet_degisti();

create or replace function talep_toplam_hesapla() returns trigger
language plpgsql security definer set search_path = public as $$
declare a numeric;
begin
  if new.birim_fiyat is not null then
    select adet into a from talepler where id = new.talep_id;
    new.fiyat := round(coalesce(a, 0) * new.birim_fiyat, 2);
  end if;
  return new;
end $$;
drop trigger if exists talep_toplam_tg on talep_fiyatlari;
create trigger talep_toplam_tg before insert or update on talep_fiyatlari
  for each row execute function talep_toplam_hesapla();

-- ---------------------------------------------------------------
-- Yardımcı fonksiyonlar
-- ---------------------------------------------------------------
-- Giriş yapanın rolü; hesap kilitliyse NULL döner (her şey kapanır)
create or replace function benim_rolum() returns rol
language sql stable security definer set search_path = public as $$
  select rol from profiller where id = auth.uid() and not kilitli
$$;

create or replace function yetkili_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(benim_rolum() in ('yonetici', 'satinalma'), false)
$$;

create or replace function yonetici_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(benim_rolum() = 'yonetici', false)
$$;

create or replace function grubum_mu(g bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from usta_gruplari ug join profiller p on p.id = ug.kullanici_id
    where ug.kullanici_id = auth.uid() and ug.grup_id = g and not p.kilitli
  )
$$;

-- ---------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------
alter table profiller enable row level security;
alter table urun_gruplari enable row level security;
alter table usta_gruplari enable row level security;
alter table sayfalar enable row level security;
alter table kalemler enable row level security;
alter table kalem_fiyatlari enable row level security;
alter table sayfa_notlari enable row level security;
alter table paketler enable row level security;
alter table talepler enable row level security;
alter table talep_fiyatlari enable row level security;
alter table talep_hareketleri enable row level security;
alter table push_abonelikleri enable row level security;

-- profiller: aktif kullanıcılar isimleri görebilir (talep geçmişinde kim yaptı). Değişiklik sadece admin fonksiyonu ile.
drop policy if exists profiller_oku on profiller;
create policy profiller_oku on profiller for select to authenticated
  using (id = auth.uid() or benim_rolum() is not null);

-- ürün grupları: aktif herkes okur, yönetici yazar
drop policy if exists gruplar_oku on urun_gruplari;
create policy gruplar_oku on urun_gruplari for select to authenticated
  using (yetkili_mi() or grubum_mu(id));
drop policy if exists gruplar_yaz on urun_gruplari;
create policy gruplar_yaz on urun_gruplari for all to authenticated
  using (yonetici_mi()) with check (yonetici_mi());

drop policy if exists usta_gruplari_oku on usta_gruplari;
create policy usta_gruplari_oku on usta_gruplari for select to authenticated
  using (yetkili_mi() or (kullanici_id = auth.uid() and benim_rolum() is not null));
drop policy if exists usta_gruplari_yaz on usta_gruplari;
create policy usta_gruplari_yaz on usta_gruplari for all to authenticated
  using (yonetici_mi()) with check (yonetici_mi());

-- sayfalar: ustalar şablonu görmez
drop policy if exists sayfalar_oku on sayfalar;
create policy sayfalar_oku on sayfalar for select to authenticated
  using (yetkili_mi() or (benim_rolum() = 'usta' and tur <> 'sablon' and aktif));
drop policy if exists sayfalar_yaz on sayfalar;
create policy sayfalar_yaz on sayfalar for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());

-- kalemler: usta sadece atanmış gruplar (şablon hariç)
drop policy if exists kalemler_oku on kalemler;
create policy kalemler_oku on kalemler for select to authenticated
  using (
    yetkili_mi()
    or (grubum_mu(grup_id) and exists (
      select 1 from sayfalar s where s.id = sayfa_id and s.tur <> 'sablon' and s.aktif))
  );
drop policy if exists kalemler_yaz on kalemler;
create policy kalemler_yaz on kalemler for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());

-- fiyat, not ve paket tabloları: sadece yönetici / satınalma
drop policy if exists kalem_fiyatlari_hepsi on kalem_fiyatlari;
create policy kalem_fiyatlari_hepsi on kalem_fiyatlari for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());
drop policy if exists sayfa_notlari_hepsi on sayfa_notlari;
create policy sayfa_notlari_hepsi on sayfa_notlari for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());
drop policy if exists paketler_hepsi on paketler;
create policy paketler_hepsi on paketler for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());
drop policy if exists talep_fiyatlari_hepsi on talep_fiyatlari;
create policy talep_fiyatlari_hepsi on talep_fiyatlari for all to authenticated
  using (yetkili_mi()) with check (yetkili_mi());

-- talepler: usta kendi gruplarındakini görür ve sadece kendi grubuna talep açar
drop policy if exists talepler_oku on talepler;
create policy talepler_oku on talepler for select to authenticated
  using (yetkili_mi() or grubum_mu(grup_id));
drop policy if exists talepler_ekle on talepler;
create policy talepler_ekle on talepler for insert to authenticated
  with check (
    olusturan = auth.uid() and durum = 'talep' and not yeni_kalem_onayli
    and (foto_yolu is null or foto_yolu like auth.uid()::text || '/%')
    and (yetkili_mi() or (grubum_mu(grup_id) and exists (
      select 1 from sayfalar s where s.id = sayfa_id and s.tur <> 'sablon' and s.aktif)))
    and (kalem_id is null or exists (
      select 1 from kalemler k where k.id = kalem_id and k.sayfa_id = talepler.sayfa_id and k.grup_id = talepler.grup_id))
  );
-- Durum değişiklikleri talep_durum_degistir() ile yapılır; doğrudan güncelleme sadece yetkililere
drop policy if exists talepler_guncelle on talepler;
create policy talepler_guncelle on talepler for update to authenticated
  using (yetkili_mi()) with check (yetkili_mi());
drop policy if exists talepler_sil on talepler;
create policy talepler_sil on talepler for delete to authenticated
  using (yonetici_mi());

drop policy if exists hareketler_oku on talep_hareketleri;
create policy hareketler_oku on talep_hareketleri for select to authenticated
  using (exists (select 1 from talepler t where t.id = talep_id));

drop policy if exists push_kendi on push_abonelikleri;
create policy push_kendi on push_abonelikleri for all to authenticated
  using (kullanici_id = auth.uid() and benim_rolum() is not null)
  with check (kullanici_id = auth.uid() and benim_rolum() is not null);

-- ---------------------------------------------------------------
-- İş kuralları (RPC)
-- ---------------------------------------------------------------
-- Talep açıldığında ilk hareketi yaz
create or replace function talep_ilk_hareket() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into talep_hareketleri (talep_id, durum, kullanici_id) values (new.id, 'talep', new.olusturan);
  return new;
end $$;
drop trigger if exists talep_ilk_hareket_tg on talepler;
create trigger talep_ilk_hareket_tg after insert on talepler
  for each row execute function talep_ilk_hareket();

-- Durum değiştir: satınalma/yönetici her durumu; usta sadece Alındı -> Takıldı ve kendi talebini Gerek yok
create or replace function talep_durum_degistir(p_talep bigint, p_durum talep_durumu, p_aciklama text default '')
returns void language plpgsql security definer set search_path = public as $$
declare
  r rol := benim_rolum();
  t talepler;
begin
  if r is null then raise exception 'Yetki yok'; end if;
  select * into t from talepler where id = p_talep for update;
  if not found then raise exception 'Talep bulunamadı'; end if;
  if r = 'usta' then
    if not grubum_mu(t.grup_id) then raise exception 'Yetki yok'; end if;
    if not ((p_durum = 'takildi' and t.durum = 'alindi')
         or (p_durum = 'gerek_yok' and t.durum = 'talep' and t.olusturan = auth.uid())) then
      raise exception 'Bu durum değişikliği için yetkiniz yok';
    end if;
  end if;
  if t.durum = p_durum then return; end if;
  update talepler set durum = p_durum, guncelleme = now() where id = p_talep;
  insert into talep_hareketleri (talep_id, durum, aciklama, kullanici_id)
    values (p_talep, p_durum, coalesce(p_aciklama, ''), auth.uid());
end $$;

-- Yeni kalem onayı: talepteki yeni kalem tekne listesine eklenir
create or replace function yeni_kalem_onayla(p_talep bigint, p_urun text default null, p_tedarikci text default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  t talepler;
  yeni_id bigint;
begin
  if not yetkili_mi() then raise exception 'Yetki yok'; end if;
  select * into t from talepler where id = p_talep for update;
  if not found or t.kalem_id is not null then raise exception 'Onaylanacak yeni kalem yok'; end if;
  insert into kalemler (sayfa_id, grup_id, urun, adet, birim, tedarikci, olusturan, sira)
    values (t.sayfa_id, t.grup_id, coalesce(nullif(trim(p_urun), ''), t.yeni_kalem_adi), t.adet, t.birim,
            coalesce(p_tedarikci, t.tedarikci, ''), t.olusturan,
            (select coalesce(max(sira), 0) + 1 from kalemler where sayfa_id = t.sayfa_id))
    returning id into yeni_id;
  update talepler set kalem_id = yeni_id, yeni_kalem_onayli = true, guncelleme = now() where id = p_talep;
  return yeni_id;
end $$;

-- Şablondan yeni tekne aç (veya herhangi bir sayfayı kopyala)
create or replace function tekne_olustur(p_ad text, p_kaynak bigint default null)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  kaynak bigint := p_kaynak;
  yeni bigint;
begin
  if not yetkili_mi() then raise exception 'Yetki yok'; end if;
  if kaynak is null then
    select id into kaynak from sayfalar where tur = 'sablon' order by id limit 1;
  end if;
  insert into sayfalar (ad, tur, sira)
    values (trim(p_ad), 'tekne', (select coalesce(max(sira), 0) + 1 from sayfalar))
    returning id into yeni;
  with eski as (
    select * from kalemler where sayfa_id = kaynak
  ), eklenen as (
    insert into kalemler (sayfa_id, grup_id, kod, urun, aciklama, adet, birim, tedarikci, tedarikci_kodu, sira, olusturan)
    select yeni, grup_id, kod, urun, aciklama, adet, birim, tedarikci, tedarikci_kodu, sira, auth.uid() from eski
    returning id, kod, sira
  )
  insert into kalem_fiyatlari (kalem_id, birim_fiyat, fiyat, para_birimi)
    select e.id, f.birim_fiyat, f.fiyat, f.para_birimi
    from eklenen e
    join eski k on k.sira = e.sira and k.kod is not distinct from e.kod
    join kalem_fiyatlari f on f.kalem_id = k.id;
  insert into paketler (sayfa_id, ad, fiyat, fiyat_metin, para_birimi, opsiyonel, secili, sira)
    select yeni, ad, fiyat, fiyat_metin, para_birimi, opsiyonel, false, sira from paketler where sayfa_id = kaynak;
  return yeni;
end $$;

-- ---------------------------------------------------------------
-- Bildirim tetikleyici: her harekette push fonksiyonunu çağır
-- ---------------------------------------------------------------
create or replace function bildirim_gonder() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare
  adres text;
  gizli text;
begin
  select deger into adres from ozel.ayarlar where anahtar = 'push_url';
  select deger into gizli from ozel.ayarlar where anahtar = 'push_gizli';
  if adres is null or new.durum not in ('talep', 'siparis', 'alindi') then return new; end if;
  perform net.http_post(
    url := adres,
    body := jsonb_build_object('hareket_id', new.id, 'talep_id', new.talep_id, 'durum', new.durum),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gizli', gizli)
  );
  return new;
exception when others then
  return new; -- bildirim hatası talebi engellemesin
end $$;
drop trigger if exists bildirim_tg on talep_hareketleri;
create trigger bildirim_tg after insert on talep_hareketleri
  for each row execute function bildirim_gonder();

-- ---------------------------------------------------------------
-- Görünüm: talep listesi (RLS çağıran kullanıcıya göre uygulanır)
-- ---------------------------------------------------------------
create or replace view talep_listesi with (security_invoker = true) as
select t.*,
  coalesce(k.urun, t.yeni_kalem_adi) as urun,
  k.aciklama as kalem_aciklama,
  coalesce(nullif(t.tedarikci, ''), k.tedarikci, '') as tedarikci_ad,
  k.tedarikci_kodu,
  s.ad as sayfa_ad, s.tur as sayfa_tur,
  g.ad as grup_ad,
  p.kullanici_adi as olusturan_adi, p.ad_soyad as olusturan_ad_soyad
from talepler t
join sayfalar s on s.id = t.sayfa_id
join urun_gruplari g on g.id = t.grup_id
left join kalemler k on k.id = t.kalem_id
left join profiller p on p.id = t.olusturan;

-- Kalem başına son talep durumu (listede rozet göstermek için)
create or replace view kalem_son_talep with (security_invoker = true) as
select distinct on (kalem_id) kalem_id, id as talep_id, durum, guncelleme
from talepler where kalem_id is not null
order by kalem_id, guncelleme desc;

-- ---------------------------------------------------------------
-- Realtime: kilitlenen kullanıcı anında çıkış yapsın, talepler canlı güncellensin
-- ---------------------------------------------------------------
do $$ begin
  alter publication supabase_realtime add table profiller;
exception when others then null; end $$;
do $$ begin
  alter publication supabase_realtime add table talepler;
exception when others then null; end $$;

-- ---------------------------------------------------------------
-- Fotoğraf deposu
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('talep-fotolari', 'talep-fotolari', false, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/heic'])
on conflict (id) do nothing;

drop policy if exists foto_yukle on storage.objects;
create policy foto_yukle on storage.objects for insert to authenticated
  with check (bucket_id = 'talep-fotolari' and benim_rolum() is not null
              and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists foto_oku on storage.objects;
create policy foto_oku on storage.objects for select to authenticated
  using (bucket_id = 'talep-fotolari' and (
    yetkili_mi()
    or ((storage.foldername(name))[1] = auth.uid()::text and benim_rolum() is not null)
    or exists (select 1 from talepler t where t.foto_yolu = name)));
