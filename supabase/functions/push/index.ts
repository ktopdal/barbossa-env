// Web push gönderimi. Veritabanı tetikleyicisi (bildirim_gonder) her talep hareketinde çağırır.
// talep    -> satınalma + yönetici
// siparis  -> talebi açan usta
// alindi   -> talebi açan usta
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const ETIKET: Record<string, string> = {
  talep: 'Yeni talep',
  siparis: 'Sipariş verildi',
  alindi: 'Malzeme alındı',
};

Deno.serve(async (req) => {
  if (req.headers.get('x-gizli') !== Deno.env.get('PUSH_GIZLI')) return new Response('yetki yok', { status: 401 });
  const { talep_id, durum } = await req.json();
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
  webpush.setVapidDetails(
    Deno.env.get('VAPID_SUBJECT') ?? 'mailto:bildirim@barbossa.com.tr',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );

  const { data: t } = await db.from('talep_listesi').select('*').eq('id', talep_id).single();
  if (!t) return new Response('talep yok', { status: 404 });

  let alicilar: string[] = [];
  if (durum === 'talep') {
    const { data } = await db.from('profiller').select('id').in('rol', ['satinalma', 'yonetici']).eq('kilitli', false);
    alicilar = (data ?? []).map((x) => x.id).filter((id) => id !== t.olusturan);
  } else if (durum === 'siparis' || durum === 'alindi') {
    alicilar = [t.olusturan];
  }
  if (!alicilar.length) return new Response('alıcı yok');

  const { data: abonelikler } = await db.from('push_abonelikleri').select('*').in('kullanici_id', alicilar);
  const yuk = JSON.stringify({
    baslik: `${ETIKET[durum] ?? 'Güncelleme'} · ${t.sayfa_ad}`,
    metin: `${t.urun} × ${t.adet} ${t.birim}${durum === 'talep' ? ` (${t.olusturan_ad_soyad || t.olusturan_adi})` : ''}`,
    url: `./#/talep/${t.id}`,
    etiket: `talep-${t.id}`,
  });

  let gonderilen = 0;
  await Promise.all((abonelikler ?? []).map(async (a) => {
    try {
      await webpush.sendNotification({ endpoint: a.endpoint, keys: { p256dh: a.p256dh, auth: a.auth } }, yuk, { TTL: 86400 });
      gonderilen++;
    } catch (e) {
      const kod = (e as { statusCode?: number }).statusCode;
      if (kod === 404 || kod === 410) await db.from('push_abonelikleri').delete().eq('id', a.id);
    }
  }));
  return new Response(JSON.stringify({ gonderilen }), { headers: { 'Content-Type': 'application/json' } });
});
