\set ON_ERROR_STOP 1
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a'),('00000000-0000-0000-0000-00000000000b','b'),('00000000-0000-0000-0000-00000000000c','c');
insert into profiller (id,kullanici_adi,rol) values ('00000000-0000-0000-0000-00000000000a','admin','yonetici'),('00000000-0000-0000-0000-00000000000b','satin','satinalma'),('00000000-0000-0000-0000-00000000000c','usta1','usta');
insert into usta_gruplari select '00000000-0000-0000-0000-00000000000c', id from urun_gruplari where ad in ('ELEKTRİK','NALBURİYE');
insert into kalemler (sayfa_id,grup_id,urun,adet) select s.id,g.id,'ASETON',1 from sayfalar s, urun_gruplari g where s.ad='Genel' and g.ad='NALBURİYE';
select id as motor from urun_gruplari where ad='MOTOR' \gset
set role authenticated;
select set_config('test.uid','00000000-0000-0000-0000-00000000000c',false);
select 'usta kalem', s.ad, count(*) from kalemler k join sayfalar s on s.id=k.sayfa_id group by 2 order by 2;
select 'usta sayfa', string_agg(ad, ',') from sayfalar;
select 'usta fiyat', count(*) from kalem_fiyatlari;
select 'usta paket', count(*) from paketler;
select 'usta not', count(*) from sayfa_notlari;
select 'usta grup', string_agg(ad, ',') from urun_gruplari;
-- talep aç (listeden)
insert into talepler (sayfa_id,grup_id,kalem_id,adet) select k.sayfa_id,k.grup_id,k.id,2 from kalemler k where k.urun='ASETON';
-- yeni kalem
insert into talepler (sayfa_id,grup_id,yeni_kalem_adi,adet) select s.id,g.id,'YENİ KABLO',3 from sayfalar s, urun_gruplari g where s.ad='Alyssa 11' and g.ad='ELEKTRİK';
select 'usta talep', count(*) from talep_listesi;
-- yetkisiz grup
-- beklenen: RLS hatası (yetkisiz grup)
\set ON_ERROR_STOP 0
insert into talepler (sayfa_id,grup_id,yeni_kalem_adi,adet) values (1, :motor, 'X', 1);
\set ON_ERROR_STOP 1
do $$ begin
  perform talep_durum_degistir((select min(id) from talepler), 'siparis');
  raise notice 'HATA: usta sipariş verdi';
exception when others then raise notice 'OK usta sipariş veremez: %', sqlerrm; end $$;
do $$ begin
  update talepler set durum='alindi'; 
  if (select count(*) from talepler where durum='alindi')>0 then raise notice 'HATA update'; else raise notice 'OK update etkisiz'; end if;
end $$;
select set_config('test.uid','00000000-0000-0000-0000-00000000000b',false);
select 'satin kalem', count(*) from kalemler;
select 'satin fiyat', count(*) from kalem_fiyatlari;
select talep_durum_degistir(id, 'siparis') from talepler;
select talep_durum_degistir(id, 'alindi') from talepler;
select 'onay', yeni_kalem_onayla(id) from talepler where kalem_id is null;
select 'yeni tekne', tekne_olustur('Alyssa 12');
select s.ad, count(k.*), count(f.*), (select count(*) from paketler p where p.sayfa_id=s.id) from sayfalar s left join kalemler k on k.sayfa_id=s.id left join kalem_fiyatlari f on f.kalem_id=k.id group by s.id order by s.id;
select set_config('test.uid','00000000-0000-0000-0000-00000000000c',false);
select talep_durum_degistir(id, 'takildi') from talepler;
select talep_id, durum, kullanici_id is not null from talep_hareketleri order by id;
reset role;
update profiller set kilitli=true where kullanici_adi='usta1';
set role authenticated;
select 'kilitli usta kalem', count(*) from kalemler;
select 'kilitli usta talep', count(*) from talepler;
