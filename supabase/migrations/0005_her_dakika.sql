-- Alarmlar dakikasında gitsin diye zamanlayıcı her dakika çalışır (önce 15 dakikada birdi).
-- 'gunluk' fonksiyonunu çeyrek saatlerde her zaman, öbür dakikalarda yalnız o dakikaya (ya da önceki iki dakikaya) yazılmış bir bildirim varsa çağırır.
-- Ücretsiz planın ayda 500.000 çağrılık hakkından böylece günde yaklaşık 100 çağrı gider; bakma işi veritabanının içinde yapılır, çağrı sayılmaz.
create or replace function ozel.gunluk_cagir() returns void
language plpgsql security definer set search_path = '' as $$
declare
  t timestamp := (now() + interval '30 seconds') at time zone 'Europe/Istanbul';
  dakikalar text[] := array[to_char(t, 'HH24:MI'), to_char(t - interval '1 minute', 'HH24:MI'), to_char(t - interval '2 minutes', 'HH24:MI')];
  adres text;
  gizli text;
  anon text;
begin
  if extract(minute from t)::int % 15 <> 0 and not exists (
    select 1 from public.nakit_ayarlar a, unnest(dakikalar) d
    where position(d in a.deger) > 0 and (
      a.anahtar in ('bildirim_istisna', 'bildirim_sabah', 'bildirim_ogle', 'bildirim_hatirlatma')
      or (a.anahtar like 'bildirim:%' and (position(to_char(t, 'YYYY-MM-DD') in a.deger) > 0 or position('"tekrar":"gun"' in a.deger) > 0 or position('"tekrar":"hafta"' in a.deger) > 0))
    )
  ) then return; end if;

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
  delete from cron.job_run_details where end_time < now() - interval '2 days'; -- çalışma kayıtları birikmesin
end $$;
revoke all on function ozel.gunluk_cagir() from public, anon, authenticated;

select cron.schedule('barbossa-gunluk', '* * * * *', 'select ozel.gunluk_cagir()'); -- aynı ad: var olan zamanlayıcı değişir, ikincisi eklenmez
