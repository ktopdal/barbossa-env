-- CRM > Mesajlar: WhatsApp (sonra Instagram ve Facebook) yazışmaları.
-- Yol: Meta mesajı 'mesaj-kapi' fonksiyonuna yollar; fonksiyon önce olduğu gibi mesaj_olay'a yazar, sonra mesaj_al() ile yazışmaya işler. Cevaplar 'mesaj-gonder' fonksiyonundan çıkar.
-- Depo herkese açık olduğu için anahtar, numara ve müşteri bilgisi bu dosyaya yazılmaz; anahtarlar Supabase'in gizli kasasında (Vault) durur.

-- ---------------------------------------------------------------
-- Kim görür: yönetici ve (ileride) yalnız Mesajlar'ı açan 'mesaj' rolü
-- ---------------------------------------------------------------
create or replace function mesajci_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(benim_rolum()::text in ('yonetici', 'mesaj'), false)
$$;

-- ---------------------------------------------------------------
-- Tablolar
-- ---------------------------------------------------------------
-- Hat: bize yazılan numara ya da sayfa. dinle: gelenler kaydedilir. cevap: cevap buradan yazılır (Kommo ile yan yanayken kapalı)
create table if not exists mesaj_hat (
  id text primary key,                      -- Meta'daki kimliği (phone_number_id)
  kanal text not null default 'wa' check (kanal in ('wa', 'ig', 'fb')),
  ad text not null default '',
  numara text not null default '',
  hesap text not null default '',           -- WhatsApp hesabının kimliği (WABA)
  deneme boolean not null default false,    -- Meta'nın deneme numarası
  dinle boolean not null default true,
  cevap boolean not null default false,
  durum jsonb not null default '{}',        -- kalite notu, günlük sınır, son denetim
  sablonlar jsonb not null default '[]',
  olusturma timestamptz not null default now()
);

create table if not exists mesaj_kisi (
  id bigint generated always as identity primary key,
  ad text not null default '',
  ad_bizden boolean not null default false, -- adı biz yazdıysak WhatsApp'taki ad üstüne yazmaz
  hitap text not null default '',
  tel text,                                 -- yalnız rakam, ülke koduyla: 905320000000
  kadi text,                                -- kullanıcı adı
  kaynak text not null default '',
  reklam jsonb,                             -- ilk reklam: başlık, adres, resim
  musteri text,                             -- ERP'deki müşteri kartı
  etiket text[] not null default '{}',
  kampanyasiz boolean not null default false,
  olusturma timestamptz not null default now()
);
create unique index if not exists mesaj_kisi_tel on mesaj_kisi (tel) where tel is not null;

create table if not exists mesaj_gorusme (
  id bigint generated always as identity primary key,
  kisi_id bigint not null references mesaj_kisi (id),
  kanal text not null default 'wa',
  hat text not null references mesaj_hat (id),
  karsi text not null,                      -- karşı tarafın kalıcı kimliği; bilinmiyorsa numarası
  tel text,
  yeni int not null default 0,              -- okunmamış
  yildiz boolean not null default false,
  kapali text,                              -- kapatanın adı; boşsa açık
  hatirlat timestamptz,
  ilk_z timestamptz,
  son_z timestamptz,
  son_yon text not null default '',
  gelen_z timestamptz,                      -- müşterinin son mesajı: 24 saat buradan sayılır
  bekleyen_z timestamptz,                   -- cevapsız kalan ilk mesajı
  gonderen text,                            -- sıradaki mesajları şu an gönderen iş
  gonderen_z timestamptz,
  olusturma timestamptz not null default now()
);
create unique index if not exists mesaj_gorusme_karsi on mesaj_gorusme (hat, karsi);
create index if not exists mesaj_gorusme_son on mesaj_gorusme (son_z desc);
create index if not exists mesaj_gorusme_kisi on mesaj_gorusme (kisi_id);

-- Yazışmanın her satırı: gelen, giden, not (müşteri görmez) ve olay ("Kerem kapattı")
create table if not exists mesaj_kayit (
  id bigint generated always as identity primary key,
  gorusme_id bigint not null references mesaj_gorusme (id) on delete cascade,
  yon text not null check (yon in ('gelen', 'giden', 'not', 'olay')),
  tur text not null default 'yazi',
  metin text not null default '',
  ek jsonb not null default '{}',           -- dosya, konum, düğme, tepki, hikâye, yanıtlanan mesaj
  dis_id text,                              -- Meta'nın verdiği numara (wamid)
  kim text not null default '',
  durum text not null default '' check (durum in ('', 'sirada', 'gidiyor', 'gitti', 'ulasti', 'okundu', 'gitmedi', 'iptal')),
  neden text not null default '',
  paket text not null default '',
  is_no uuid,                               -- birlikte gönderilenler (hazır paket)
  z timestamptz not null default now(),
  olusturma timestamptz not null default now()
);
create unique index if not exists mesaj_kayit_dis on mesaj_kayit (dis_id) where dis_id is not null;
create index if not exists mesaj_kayit_gorusme on mesaj_kayit (gorusme_id, z desc, id desc);
create index if not exists mesaj_kayit_sira on mesaj_kayit (gorusme_id, id) where durum in ('sirada', 'gidiyor');

create table if not exists mesaj_paket (
  id text primary key,
  ad text not null,
  sira int not null default 0,
  deger jsonb not null default '{}',        -- adımlar, simge, kapak, yalnız hangi kanalda
  silindi boolean not null default false
);
create table if not exists mesaj_ayar (
  anahtar text primary key,                 -- bildirim, etiketler
  deger jsonb not null
);

-- Meta'dan gelen ham kayıt. Önce buraya yazılır; işlenemezse burada durur, yeniden denenir. 30 gün sonra silinir
create table if not exists mesaj_olay (
  id bigint generated always as identity primary key,
  govde jsonb not null,
  geldi timestamptz not null default now(),
  islendi timestamptz,
  deneme int not null default 0,
  hata text
);
create index if not exists mesaj_olay_bekleyen on mesaj_olay (id) where islendi is null;
-- "Ulaştı, okundu" haberi bazen mesajın numarası yazılmadan gelir; burada bekler. Başka programın (Kommo) gönderdiklerinin haberi de burada kalır
create table if not exists mesaj_durum (
  dis_id text not null,
  durum text not null,
  z timestamptz not null,
  ek jsonb not null default '{}',
  primary key (dis_id, durum)
);

-- ---------------------------------------------------------------
-- Yetkiler
-- ---------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['mesaj_hat', 'mesaj_kisi', 'mesaj_gorusme', 'mesaj_kayit', 'mesaj_paket', 'mesaj_ayar', 'mesaj_olay', 'mesaj_durum'] loop
    execute format('alter table %I enable row level security', t);
    execute format('revoke all on %I from anon, authenticated', t);
    execute format('grant all on %I to service_role', t);
  end loop;
  foreach t in array array['mesaj_hat', 'mesaj_kisi', 'mesaj_gorusme', 'mesaj_kayit', 'mesaj_paket', 'mesaj_ayar'] loop
    execute format('drop policy if exists %I on %I', t || '_oku', t);
    execute format('create policy %I on %I for select to authenticated using ((select mesajci_mi()))', t || '_oku', t);
    execute format('grant select on %I to authenticated', t);
  end loop;
  foreach t in array array['mesaj_kisi', 'mesaj_paket', 'mesaj_ayar'] loop
    execute format('drop policy if exists %I on %I', t || '_yaz', t);
    execute format('create policy %I on %I for all to authenticated using ((select mesajci_mi())) with check ((select mesajci_mi()))', t || '_yaz', t);
    execute format('grant insert, update on %I to authenticated', t);
  end loop;
end $$;
-- Yazışmanın programdan değişen alanları; gerisini yalnız sunucu yazar
drop policy if exists mesaj_gorusme_degis on mesaj_gorusme;
create policy mesaj_gorusme_degis on mesaj_gorusme for update to authenticated using ((select mesajci_mi())) with check ((select mesajci_mi()));
grant update (yeni, yildiz, kapali, hatirlat, kisi_id) on mesaj_gorusme to authenticated;
-- Programdan yalnız not ve olay yazılır ve silinir; gelen ve giden mesaj silinemez, değiştirilemez
drop policy if exists mesaj_kayit_ekle on mesaj_kayit;
create policy mesaj_kayit_ekle on mesaj_kayit for insert to authenticated with check ((select mesajci_mi()) and yon in ('not', 'olay'));
drop policy if exists mesaj_kayit_sil on mesaj_kayit;
create policy mesaj_kayit_sil on mesaj_kayit for delete to authenticated using ((select mesajci_mi()) and yon in ('not', 'olay'));
grant insert, delete on mesaj_kayit to authenticated;

-- ---------------------------------------------------------------
-- Gizli kasa: Meta anahtarları. Yazan da okuyan da yalnız sunucudaki fonksiyonlardır; programdan okunamaz
-- ---------------------------------------------------------------
create or replace function mesaj_anahtar_yaz(p_ad text, p_deger text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_ad !~ '^[a-z_]{3,30}$' then raise exception 'Anahtar adı geçersiz'; end if;
  select id into v_id from vault.secrets where name = 'mesaj_' || p_ad;
  if coalesce(p_deger, '') = '' then
    delete from vault.secrets where id = v_id;
  elsif v_id is null then
    perform vault.create_secret(p_deger, 'mesaj_' || p_ad, 'Barbossa ERP, Mesajlar');
  else
    perform vault.update_secret(v_id, p_deger);
  end if;
end $$;
create or replace function mesaj_anahtarlar() returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(substr(name, 7), decrypted_secret), '{}'::jsonb) from vault.decrypted_secrets where name like 'mesaj\_%'
$$;

-- ---------------------------------------------------------------
-- Gelenler
-- ---------------------------------------------------------------
create or replace function mesaj_sira(p_durum text) returns int
language sql immutable as $$
  select case p_durum when 'sirada' then 1 when 'gidiyor' then 2 when 'gitti' then 3 when 'ulasti' then 4 when 'okundu' then 5 else 0 end
$$;

-- Cevap bekleyen ilk mesaj: bizden giden son mesajdan (gitmeyenler sayılmaz) sonraki ilk gelen
create or replace function mesaj_hesapla(p_gorusme bigint) returns void
language sql security definer set search_path = public as $$
  with son as (select max(z) as z from mesaj_kayit where gorusme_id = p_gorusme and yon = 'giden' and durum not in ('gitmedi', 'iptal'))
  update mesaj_gorusme g set
    bekleyen_z = (select min(k.z) from mesaj_kayit k, son where k.gorusme_id = g.id and k.yon = 'gelen' and k.tur <> 'silindi' and (son.z is null or k.z > son.z)),
    son_yon = coalesce((select k.yon from mesaj_kayit k where k.gorusme_id = g.id and k.yon in ('gelen', 'giden') and k.durum not in ('gitmedi', 'iptal') order by k.z desc, k.id desc limit 1), '')
  where g.id = p_gorusme
$$;

-- Çözülmüş kayıtları yazışmaya işler. Aynı mesaj iki kez gelirse bir kez yazılır. Yeni gelen mesajları döndürür (bildirim ve dosya indirme için)
-- p_liste: [{ tip: 'mesaj' | 'durum' | 'tepki' | 'geri' | 'duzeltme' | 'kimlik', hat, karsi, tel, ad, kadi, dis_id, z, tur, metin, ek, durum, neden }]
create or replace function mesaj_al(p_liste jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  o jsonb;
  h mesaj_hat;
  g mesaj_gorusme;
  v_kisi bigint;
  v_kayit bigint;
  v_karsi text;
  v_tel text;
  v_z timestamptz;
  cikti jsonb := '[]';
begin
  for o in select * from jsonb_array_elements(p_liste) loop
    v_z := to_timestamp(coalesce((o ->> 'z')::double precision, extract(epoch from now())));
    v_karsi := nullif(o ->> 'karsi', '');
    v_tel := nullif(o ->> 'tel', '');
    select * into h from mesaj_hat where id = o ->> 'hat';
    if not found or not h.dinle then continue; end if; -- tanımadığımız ya da kapalı hat

    if o ->> 'tip' = 'mesaj' then
      if exists (select 1 from mesaj_kayit where dis_id = o ->> 'dis_id') then continue; end if;
      v_karsi := coalesce(v_karsi, v_tel);
      if v_karsi is null then continue; end if;
      perform pg_advisory_xact_lock(hashtextextended(h.id || ':' || coalesce(v_tel, v_karsi), 0)); -- aynı kişinin iki mesajı aynı anda gelirse iki kart açılmaz

      select * into g from mesaj_gorusme where hat = h.id and (karsi in (v_karsi, v_tel) or (v_tel is not null and tel = v_tel)) order by (karsi = v_karsi) desc limit 1;
      if not found then
        select id into v_kisi from mesaj_kisi where v_tel is not null and tel = v_tel;
        if v_kisi is null then
          insert into mesaj_kisi (ad, tel, kadi, kaynak, reklam)
            values (coalesce(nullif(o ->> 'ad', ''), nullif(o ->> 'kadi', ''), v_tel, 'Adsız'), v_tel, nullif(o ->> 'kadi', ''),
                    case when o -> 'ek' ? 'reklam' then 'Reklam' else 'Kendisi yazdı' end, o -> 'ek' -> 'reklam')
            returning id into v_kisi;
        end if;
        insert into mesaj_gorusme (kisi_id, kanal, hat, karsi, tel, ilk_z) values (v_kisi, h.kanal, h.id, v_karsi, v_tel, v_z) returning * into g;
      else
        update mesaj_gorusme set karsi = v_karsi, tel = coalesce(v_tel, tel) where id = g.id and (karsi <> v_karsi or tel is distinct from coalesce(v_tel, tel));
        update mesaj_kisi set ad = case when ad_bizden then ad else coalesce(nullif(o ->> 'ad', ''), ad) end, kadi = coalesce(nullif(o ->> 'kadi', ''), kadi)
          where id = g.kisi_id and (not ad_bizden or kadi is distinct from coalesce(nullif(o ->> 'kadi', ''), kadi));
        if v_tel is not null and not exists (select 1 from mesaj_kisi where tel = v_tel) then
          update mesaj_kisi set tel = v_tel where id = g.kisi_id and tel is null;
        end if;
      end if;

      insert into mesaj_kayit (gorusme_id, yon, tur, metin, ek, dis_id, z)
        values (g.id, 'gelen', coalesce(o ->> 'tur', 'yazi'), coalesce(o ->> 'metin', ''), coalesce(o -> 'ek', '{}'), o ->> 'dis_id', v_z)
        on conflict (dis_id) where dis_id is not null do nothing returning id into v_kayit;
      if v_kayit is null then continue; end if;
      update mesaj_gorusme set yeni = yeni + 1, kapali = null, ilk_z = coalesce(ilk_z, v_z), son_z = greatest(coalesce(son_z, v_z), v_z), gelen_z = greatest(coalesce(gelen_z, v_z), v_z) where id = g.id;
      perform mesaj_hesapla(g.id);
      cikti := cikti || jsonb_build_object('kayit', v_kayit, 'gorusme', g.id, 'kisi', g.kisi_id, 'hat', h.id, 'tur', o ->> 'tur', 'metin', coalesce(o ->> 'metin', ''), 'ek', coalesce(o -> 'ek', '{}'), 'z', extract(epoch from v_z));

    elsif o ->> 'tip' = 'durum' then
      insert into mesaj_durum (dis_id, durum, z, ek) values (o ->> 'dis_id', o ->> 'durum', v_z, jsonb_strip_nulls(jsonb_build_object('hat', h.id, 'karsi', v_karsi, 'tel', v_tel, 'neden', o ->> 'neden')))
        on conflict do nothing;
      update mesaj_kayit k set durum = o ->> 'durum', neden = coalesce(o ->> 'neden', '')
        where k.dis_id = o ->> 'dis_id' and k.yon = 'giden'
          and (mesaj_sira(o ->> 'durum') > mesaj_sira(k.durum) or (o ->> 'durum' = 'gitmedi' and k.durum not in ('ulasti', 'okundu')))
        returning k.gorusme_id into v_kayit;
      if found and o ->> 'durum' = 'gitmedi' then perform mesaj_hesapla(v_kayit); end if;

    elsif o ->> 'tip' = 'tepki' then -- boş gelirse tepki geri alınmıştır
      update mesaj_kayit set ek = case when coalesce(o ->> 'metin', '') = '' then ek - 'tepki' else ek || jsonb_build_object('tepki', o ->> 'metin') end where dis_id = o ->> 'dis_id';
    elsif o ->> 'tip' = 'geri' then -- müşteri mesajını geri çekti: bizde de silinir
      update mesaj_kayit set tur = 'silindi', metin = '', ek = jsonb_build_object('silinen', ek -> 'dosya') where dis_id = o ->> 'dis_id' and yon = 'gelen' returning gorusme_id into v_kayit;
      if found then
        perform mesaj_hesapla(v_kayit);
        cikti := cikti || (select coalesce(jsonb_agg(jsonb_build_object('silinecek', ek ->> 'silinen')), '[]') from mesaj_kayit where dis_id = o ->> 'dis_id' and ek ->> 'silinen' is not null);
      end if;
    elsif o ->> 'tip' = 'duzeltme' then
      update mesaj_kayit set metin = coalesce(o ->> 'metin', metin), ek = ek || '{"duzeltildi": true}' where dis_id = o ->> 'dis_id' and yon = 'gelen';
    elsif o ->> 'tip' = 'kimlik' then -- numarasını ya da kimliğini değiştirdi: yazışma aynı kişide kalır
      update mesaj_gorusme x set karsi = coalesce(v_karsi, v_tel, karsi), tel = coalesce(v_tel, tel)
        where hat = h.id and (karsi = o ->> 'eski' or tel = o ->> 'eski') and not exists (select 1 from mesaj_gorusme y where y.hat = h.id and y.karsi = coalesce(v_karsi, v_tel, x.karsi) and y.id <> x.id)
        returning id into v_kayit;
      if found then
        insert into mesaj_kayit (gorusme_id, yon, tur, metin, dis_id, z) values (v_kayit, 'olay', 'olay', 'WhatsApp numarasını değiştirdi', nullif(o ->> 'dis_id', ''), v_z) on conflict (dis_id) where dis_id is not null do nothing;
        update mesaj_kisi set tel = v_tel where id = (select kisi_id from mesaj_gorusme where id = v_kayit) and v_tel is not null and not exists (select 1 from mesaj_kisi where tel = v_tel);
      end if;
    end if;
  end loop;
  return cikti;
end $$;

-- ---------------------------------------------------------------
-- Gidenler: önce sıraya yazılır, sonra tek tek gönderilir
-- ---------------------------------------------------------------
-- p_liste: [{ tur, metin, ek }]. Yazılan satırları sırasıyla döndürür
create or replace function mesaj_siraya(p_gorusme bigint, p_kim text, p_paket text, p_is uuid, p_liste jsonb) returns setof mesaj_kayit
language plpgsql security definer set search_path = public as $$
declare o jsonb; r mesaj_kayit;
begin
  perform 1 from mesaj_gorusme where id = p_gorusme for update;
  if not found then raise exception 'Görüşme bulunamadı'; end if;
  for o in select * from jsonb_array_elements(p_liste) loop
    insert into mesaj_kayit (gorusme_id, yon, tur, metin, ek, kim, durum, paket, is_no, z)
      values (p_gorusme, 'giden', coalesce(o ->> 'tur', 'yazi'), coalesce(o ->> 'metin', ''), coalesce(o -> 'ek', '{}'), p_kim, 'sirada', coalesce(p_paket, ''), p_is, clock_timestamp())
      returning * into r;
    return next r;
  end loop;
  update mesaj_gorusme set yeni = 0, kapali = null, ilk_z = coalesce(ilk_z, now()), son_z = clock_timestamp() where id = p_gorusme;
  perform mesaj_hesapla(p_gorusme);
end $$;

-- Aynı görüşmenin sırasını aynı anda tek iş gönderir. Yarıda kalan iş 90 saniye sonra bırakmış sayılır
create or replace function mesaj_sahiplen(p_gorusme bigint, p_isci text) returns boolean
language sql security definer set search_path = public as $$
  with x as (update mesaj_gorusme set gonderen = p_isci, gonderen_z = now()
    where id = p_gorusme and (gonderen is null or gonderen = p_isci or gonderen_z < now() - interval '90 seconds') returning 1)
  select exists (select 1 from x)
$$;
create or replace function mesaj_birak(p_gorusme bigint, p_isci text) returns void
language sql security definer set search_path = public as $$
  update mesaj_gorusme set gonderen = null, gonderen_z = null where id = p_gorusme and gonderen = p_isci
$$;
create or replace function mesaj_siradaki(p_gorusme bigint, p_isci text) returns setof mesaj_kayit
language sql security definer set search_path = public as $$
  update mesaj_kayit set durum = 'gidiyor', z = clock_timestamp()
    where id = (select k.id from mesaj_kayit k join mesaj_gorusme g on g.id = k.gorusme_id where k.gorusme_id = p_gorusme and k.durum = 'sirada' and g.gonderen = p_isci order by k.id limit 1 for update of k skip locked)
    returning *
$$;
-- Meta kabul etti: numarası yazılır. "Ulaştı" haberi daha önce geldiyse o işlenir
create or replace function mesaj_gitti(p_kayit bigint, p_dis text) returns text
language plpgsql security definer set search_path = public as $$
declare v text; n text;
begin
  select durum, coalesce(ek ->> 'neden', '') into v, n from mesaj_durum where dis_id = p_dis order by (durum = 'gitmedi') desc, mesaj_sira(durum) desc limit 1;
  update mesaj_kayit set dis_id = p_dis, durum = coalesce(v, 'gitti'), neden = coalesce(n, '') where id = p_kayit and durum in ('gidiyor', 'gitmedi') returning durum into v;
  return v;
end $$;
create or replace function mesaj_gitmedi(p_kayit bigint, p_neden text) returns void
language plpgsql security definer set search_path = public as $$
declare v bigint;
begin
  update mesaj_kayit set durum = 'gitmedi', neden = left(coalesce(p_neden, ''), 300) where id = p_kayit and durum in ('sirada', 'gidiyor') returning gorusme_id into v;
  if v is not null then perform mesaj_hesapla(v); end if;
end $$;

-- Birlikte gönderilenlerin sırada bekleyenleri gönderilmez. Durdurulduysa 'iptal' olur ve ekrandan kalkar; önceki gitmediği için kaldıysa 'gitmedi' olur, ekranda durur ve yeniden gönderilebilir
drop function if exists mesaj_iptal(uuid, text);
create or replace function mesaj_iptal(p_is uuid, p_neden text default '', p_durum text default 'iptal') returns int
language plpgsql security definer set search_path = public as $$
declare v bigint; n int;
begin
  select gorusme_id into v from mesaj_kayit where is_no = p_is limit 1;
  update mesaj_kayit k set durum = case when p_durum = 'gitmedi' then 'gitmedi' else 'iptal' end, neden = left(coalesce(p_neden, ''), 300), z = clock_timestamp() + x.n * interval '1 millisecond' -- yazışmada gitmeyenin altında, kendi sırasıyla durur
    from (select id, row_number() over (order by id) as n from mesaj_kayit where is_no = p_is and durum = 'sirada') x where k.id = x.id;
  get diagnostics n = row_count;
  if n > 0 then perform mesaj_hesapla(v); end if;
  return n;
end $$;
-- Gitmeyen mesaj yeniden sıraya girer
create or replace function mesaj_yeniden(p_kayit bigint) returns mesaj_kayit
language plpgsql security definer set search_path = public as $$
declare r mesaj_kayit;
begin
  update mesaj_kayit set durum = 'sirada', neden = '', dis_id = null, is_no = null, z = clock_timestamp() where id = p_kayit and yon = 'giden' and durum = 'gitmedi' returning * into r;
  if not found then raise exception 'Yeniden gönderilecek mesaj bulunamadı'; end if;
  update mesaj_gorusme set yeni = 0, kapali = null, son_z = r.z where id = r.gorusme_id;
  perform mesaj_hesapla(r.gorusme_id);
  return r;
end $$;
-- Satırın ekine alan ekler (inen dosyanın yeri, boyu)
create or replace function mesaj_ek(p_kayit bigint, p_ek jsonb) returns void
language sql security definer set search_path = public as $$
  update mesaj_kayit set ek = ek || p_ek where id = p_kayit and tur <> 'silindi'
$$;
-- Dosyası henüz inmemiş gelenler. Meta dosyayı 7 gün saklar
create or replace function mesaj_inmeyen() returns setof mesaj_kayit
language sql stable security definer set search_path = public as $$
  select * from mesaj_kayit where yon = 'gelen' and ek ? 'medya' and not ek ? 'dosya' and coalesce((ek ->> 'indirme')::int, 0) < 6 and z > now() - interval '7 days' and z < now() - interval '1 minute' order by id limit 10
$$;
-- Yeni numarayla yazışma: bize yazmamış birine ilk mesaj yalnız onaylı şablonla gider
create or replace function mesaj_yeni(p_hat text, p_tel text, p_ad text) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_kisi bigint; v_gorusme bigint; h mesaj_hat;
begin
  select * into h from mesaj_hat where id = p_hat;
  if not found then raise exception 'Hat bulunamadı'; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_hat || ':' || p_tel, 0));
  select id into v_gorusme from mesaj_gorusme where hat = p_hat and (tel = p_tel or karsi = p_tel) limit 1;
  if found then return v_gorusme; end if;
  select id into v_kisi from mesaj_kisi where tel = p_tel;
  if v_kisi is null then insert into mesaj_kisi (ad, ad_bizden, tel, kaynak) values (coalesce(nullif(trim(p_ad), ''), p_tel), coalesce(trim(p_ad), '') <> '', p_tel, 'Biz yazdık') returning id into v_kisi; end if;
  insert into mesaj_gorusme (kisi_id, kanal, hat, karsi, tel) values (v_kisi, h.kanal, p_hat, p_tel, p_tel) returning id into v_gorusme;
  return v_gorusme;
end $$;

-- ---------------------------------------------------------------
-- Okuma: görüşmeler, kişileri ve son satırlarıyla tek seferde
-- ---------------------------------------------------------------
create or replace function mesaj_liste(p_id bigint default null, p_son int default 15, p_sinir int default 400) returns jsonb
language sql stable security invoker set search_path = public as $$
  select coalesce(jsonb_agg(x.j), '[]'::jsonb) from (
    select (to_jsonb(g) - 'gonderen' - 'gonderen_z') || jsonb_build_object('kisi', to_jsonb(k),
      'kayitlar', (select coalesce(jsonb_agg(to_jsonb(r) order by r.z, r.id), '[]'::jsonb) from (select * from mesaj_kayit y where y.gorusme_id = g.id order by y.z desc, y.id desc limit least(p_son, 500)) r)) as j
    from mesaj_gorusme g join mesaj_kisi k on k.id = g.kisi_id
    where p_id is null or g.id = p_id
    order by (g.kapali is null) desc, g.son_z desc nulls last limit least(p_sinir, 1000)
  ) x
$$;

-- Aynı kişinin iki kartı tek kartta birleşir
create or replace function mesaj_birlestir(p_kisi bigint, p_hedef bigint) returns void
language plpgsql security definer set search_path = public as $$
declare a mesaj_kisi;
begin
  if not mesajci_mi() then raise exception 'Yetki yok'; end if;
  if p_kisi = p_hedef then return; end if;
  select * into a from mesaj_kisi where id = p_kisi for update;
  if not found or not exists (select 1 from mesaj_kisi where id = p_hedef) then raise exception 'Kişi bulunamadı'; end if;
  update mesaj_gorusme set kisi_id = p_hedef where kisi_id = p_kisi;
  delete from mesaj_kisi where id = p_kisi;
  update mesaj_kisi set tel = coalesce(tel, a.tel), kadi = coalesce(kadi, a.kadi), reklam = coalesce(reklam, a.reklam), hitap = case when hitap = '' then a.hitap else hitap end,
    kampanyasiz = kampanyasiz or a.kampanyasiz, etiket = (select coalesce(array_agg(distinct e order by e), '{}') from unnest(etiket || a.etiket) e) where id = p_hedef;
end $$;

-- ---------------------------------------------------------------
-- Bakım: 30 günlük ham kayıt ve durum haberleri silinir, yarıda kalan gönderim işaretlenir
-- ---------------------------------------------------------------
create or replace function mesaj_bakim() returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; n int := 0; s int;
begin
  -- Gidip gitmediği bilinmeyen mesaj kendiliğinden yeniden gönderilmez: müşteriye iki kez gidebilir
  for r in select k.id from mesaj_kayit k join mesaj_gorusme g on g.id = k.gorusme_id where k.durum in ('sirada', 'gidiyor') and k.z < now() - interval '5 minutes' and (g.gonderen is null or g.gonderen_z < now() - interval '2 minutes') loop
    perform mesaj_gitmedi(r.id, 'Gönderme yarıda kaldı, gidip gitmediği bilinmiyor.'); n := n + 1;
  end loop;
  delete from mesaj_olay where islendi is not null and geldi < now() - interval '30 days';
  get diagnostics s = row_count;
  delete from mesaj_durum where z < now() - interval '30 days';
  return jsonb_build_object('yarim', n, 'silinen', s);
end $$;

-- Sessiz saatlerde telefon çalmaz; saat bitince o arada yazanlar tek bildirimde toplanır. Sabah programı açıp okuduğu görüşme sayılmaz. p_al: bugünkü gönderildi diye işaretler
create or replace function mesaj_gece(p_al boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a jsonb; bas time; bit time; bugun date := (now() at time zone 'Europe/Istanbul')::date; ilk timestamptz; son timestamptz; l jsonb;
begin
  select deger into a from mesaj_ayar where anahtar = 'bildirim';
  if not coalesce((a ->> 'acik')::boolean, true) or not coalesce((a -> 'sessiz' ->> 'acik')::boolean, true) then return null; end if;
  bas := coalesce(a -> 'sessiz' ->> 'bas', '22:00')::time; bit := coalesce(a -> 'sessiz' ->> 'bit', '08:00')::time;
  son := (bugun + bit) at time zone 'Europe/Istanbul';
  ilk := (bugun + bas - case when bas >= bit then interval '1 day' else interval '0' end) at time zone 'Europe/Istanbul';
  if bas = bit or now() < son or now() >= son + interval '2 hours' or exists (select 1 from mesaj_ayar where anahtar = 'gece' and deger ->> 'gun' = bugun::text) then return null; end if;
  select jsonb_agg(jsonb_build_object('gorusme', g.id, 'ad', k.ad, 'yeni', g.yeni, 'metin', r.metin, 'tur', r.tur) order by g.gelen_z desc) into l
    from mesaj_gorusme g join mesaj_kisi k on k.id = g.kisi_id
      join lateral (select metin, tur from mesaj_kayit y where y.gorusme_id = g.id and y.yon = 'gelen' and y.olusturma >= ilk and y.olusturma < son order by y.id desc limit 1) r on true
    where g.yeni > 0 and g.kapali is null;
  if l is not null and p_al then insert into mesaj_ayar values ('gece', jsonb_build_object('gun', bugun)) on conflict (anahtar) do update set deger = excluded.deger; end if;
  return l;
end $$;

-- Sunucu işlerini programdan kimse çağıramaz
do $$
declare f text;
begin
  foreach f in array array['mesaj_anahtar_yaz(text, text)', 'mesaj_anahtarlar()', 'mesaj_hesapla(bigint)', 'mesaj_al(jsonb)', 'mesaj_siraya(bigint, text, text, uuid, jsonb)', 'mesaj_sahiplen(bigint, text)',
    'mesaj_birak(bigint, text)', 'mesaj_siradaki(bigint, text)', 'mesaj_gitti(bigint, text)', 'mesaj_gitmedi(bigint, text)', 'mesaj_bakim()', 'mesaj_ek(bigint, jsonb)', 'mesaj_inmeyen()', 'mesaj_yeni(text, text, text)', 'mesaj_iptal(uuid, text, text)', 'mesaj_yeniden(bigint)', 'mesaj_gece(boolean)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  foreach f in array array['mesajci_mi()', 'mesaj_liste(bigint, int, int)', 'mesaj_birlestir(bigint, bigint)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated, service_role', f);
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Canlı ekran: yeni satırlar açık programa kendiliğinden düşer
-- ---------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['mesaj_gorusme', 'mesaj_kayit', 'mesaj_kisi'] loop
    begin execute format('alter publication supabase_realtime add table %I', t); exception when duplicate_object then null; end;
  end loop;
end $$;

-- ---------------------------------------------------------------
-- Dosyalar: gelen fotoğraf, ses, belge ve bizim cihazdan gönderdiklerimiz. Kapalı depo, geçici adresle açılır
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit) values ('mesaj', 'mesaj', false, 52428800) on conflict (id) do nothing;
drop policy if exists mesaj_dosya_oku on storage.objects;
create policy mesaj_dosya_oku on storage.objects for select to authenticated using (bucket_id = 'mesaj' and (select mesajci_mi()));
drop policy if exists mesaj_dosya_yukle on storage.objects;
create policy mesaj_dosya_yukle on storage.objects for insert to authenticated with check (bucket_id = 'mesaj' and (select mesajci_mi()) and (storage.foldername(name))[1] in ('giden', 'paket'));

-- ---------------------------------------------------------------
-- Zamanlayıcı: 5 dakikada bir bakar; işlenmemiş ham kayıt, inmemiş dosya ya da sabah bildirimi varsa 'mesaj-kapi'yi uyandırır
-- ---------------------------------------------------------------
create or replace function ozel.mesaj_bakim_cagir() returns void
language plpgsql security definer set search_path = '' as $$
declare adres text; gizli text; anon text;
begin
  perform public.mesaj_bakim();
  if not exists (select 1 from public.mesaj_olay where islendi is null and deneme < 20 and geldi < now() - interval '1 minute') and not exists (select 1 from public.mesaj_inmeyen()) and public.mesaj_gece() is null then return; end if;
  select deger into adres from ozel.ayarlar where anahtar = 'mesaj_kapi_url';
  select deger into gizli from ozel.ayarlar where anahtar = 'push_gizli';
  select deger into anon from ozel.ayarlar where anahtar = 'anon';
  if adres is null or gizli is null then return; end if;
  perform net.http_post(url := adres, body := '{"is":"bakim"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gizli', gizli, 'Authorization', 'Bearer ' || coalesce(anon, '')), timeout_milliseconds := 60000);
end $$;
revoke all on function ozel.mesaj_bakim_cagir() from public, anon, authenticated;
-- Kurulumda bir kez: insert into ozel.ayarlar values ('mesaj_kapi_url', 'https://<proje>.supabase.co/functions/v1/mesaj-kapi')
select cron.schedule('barbossa-mesaj', '*/5 * * * *', 'select ozel.mesaj_bakim_cagir()');
