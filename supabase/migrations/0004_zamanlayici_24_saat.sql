-- Web Push sayfasından her saate bildirim eklenebildiği için zamanlayıcı bütün gün çalışır (önce Türkiye saatiyle 06.00 - 23.45 arasıydı).
-- Aynı adla yeniden kurmak var olan zamanlayıcıyı değiştirir, ikincisini eklemez.
select cron.schedule('barbossa-gunluk', '*/15 * * * *', 'select ozel.gunluk_cagir()');
