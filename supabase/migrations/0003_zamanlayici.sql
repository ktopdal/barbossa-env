-- Zamanlayıcı: 'gunluk' fonksiyonunu 15 dakikada bir çağırır (Türkiye saatiyle 06.00 - 23.45).
-- Hangi işin vakti geldiğine fonksiyon bakar: kurlar, sabah ve gün ortası telefon bildirimleri.
create extension if not exists pg_cron;

create or replace function ozel.gunluk_cagir() returns void
language plpgsql security definer set search_path = '' as $$
declare
  adres text;
  gizli text;
  anon text;
begin
  select deger into adres from ozel.ayarlar where anahtar = 'gunluk_url';
  select deger into gizli from ozel.ayarlar where anahtar = 'push_gizli';
  select deger into anon from ozel.ayarlar where anahtar = 'anon';
  if adres is null or gizli is null then return; end if;
  perform net.http_post(
    url := adres,
    body := '{"is":"zaman"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gizli', gizli, 'Authorization', 'Bearer ' || coalesce(anon, '')),
    timeout_milliseconds := 60000
  );
  delete from cron.job_run_details where end_time < now() - interval '3 days'; -- çalışma kayıtları birikmesin
end $$;
revoke all on function ozel.gunluk_cagir() from public, anon, authenticated;

-- Kurulumda bir kez yazılır (adres ve herkese açık anahtar): insert into ozel.ayarlar values ('gunluk_url', '...'), ('anon', '...')
select cron.schedule('barbossa-gunluk', '*/15 3-20 * * *', 'select ozel.gunluk_cagir()');
