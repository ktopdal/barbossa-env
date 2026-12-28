// Yönetici işlemleri: kullanıcı ekle, şifre sıfırla, kilitle/aç, rol ve ad güncelle.
// Sadece kilitli olmayan "yonetici" rolündeki kullanıcı çağırabilir.
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALAN = 'barbossa-env.local'; // kullanıcı adı -> sahte e-posta (e-posta hiç gönderilmez)
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const yanit = (veri: unknown, durum = 200) =>
  new Response(JSON.stringify(veri), { status: durum, headers: { ...cors, 'Content-Type': 'application/json' } });

const ROLLER = ['yonetici', 'satinalma', 'usta'];
const adKontrol = (s: string) => /^[a-z0-9._-]{3,32}$/.test(s);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const servis = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const jwt = (req.headers.get('Authorization') ?? '').replace('Bearer ', '');
    const { data: u, error: ue } = await servis.auth.getUser(jwt);
    if (ue || !u?.user) return yanit({ hata: 'Oturum geçersiz' }, 401);
    const { data: ben } = await servis.from('profiller').select('rol, kilitli').eq('id', u.user.id).single();
    if (!ben || ben.rol !== 'yonetici' || ben.kilitli) return yanit({ hata: 'Yetki yok' }, 403);

    const g = await req.json();
    switch (g.islem) {
      case 'olustur': {
        const ad = String(g.kullanici_adi ?? '').trim().toLowerCase();
        if (!adKontrol(ad)) return yanit({ hata: 'Kullanıcı adı 3-32 karakter olmalı (a-z, 0-9, . _ -)' }, 400);
        if (!ROLLER.includes(g.rol)) return yanit({ hata: 'Geçersiz rol' }, 400);
        if (String(g.sifre ?? '').length < 6) return yanit({ hata: 'Şifre en az 6 karakter olmalı' }, 400);
        const { data, error } = await servis.auth.admin.createUser({
          email: `${ad}@${ALAN}`,
          password: g.sifre,
          email_confirm: true,
          user_metadata: { kullanici_adi: ad },
        });
        if (error) return yanit({ hata: error.message.includes('already') ? 'Bu kullanıcı adı zaten var' : error.message }, 400);
        const { error: pe } = await servis.from('profiller').insert({
          id: data.user.id, kullanici_adi: ad, ad_soyad: String(g.ad_soyad ?? ''), rol: g.rol,
        });
        if (pe) {
          await servis.auth.admin.deleteUser(data.user.id);
          return yanit({ hata: pe.message }, 400);
        }
        if (Array.isArray(g.gruplar) && g.gruplar.length) {
          await servis.from('usta_gruplari').insert(g.gruplar.map((x: number) => ({ kullanici_id: data.user.id, grup_id: x })));
        }
        return yanit({ id: data.user.id });
      }
      case 'sifre': {
        if (String(g.sifre ?? '').length < 6) return yanit({ hata: 'Şifre en az 6 karakter olmalı' }, 400);
        const { error } = await servis.auth.admin.updateUserById(g.id, { password: g.sifre });
        if (error) return yanit({ hata: error.message }, 400);
        return yanit({ tamam: true });
      }
      case 'kilit': {
        if (g.id === u.user.id) return yanit({ hata: 'Kendi hesabınızı kilitleyemezsiniz' }, 400);
        const kilitli = !!g.kilitli;
        // Profil bayrağı: RLS anında tüm erişimi keser, uygulama canlı dinleyip çıkış yapar
        const { error: pe } = await servis.from('profiller').update({ kilitli }).eq('id', g.id);
        if (pe) return yanit({ hata: pe.message }, 400);
        // Yasak: yeni giriş ve oturum yenileme engellenir
        await servis.auth.admin.updateUserById(g.id, { ban_duration: kilitli ? '876000h' : 'none' });
        if (kilitli) await servis.from('push_abonelikleri').delete().eq('kullanici_id', g.id);
        return yanit({ tamam: true });
      }
      case 'guncelle': {
        const deg: Record<string, unknown> = {};
        if (g.rol !== undefined) {
          if (!ROLLER.includes(g.rol)) return yanit({ hata: 'Geçersiz rol' }, 400);
          if (g.id === u.user.id && g.rol !== 'yonetici') return yanit({ hata: 'Kendi yönetici rolünüzü kaldıramazsınız' }, 400);
          deg.rol = g.rol;
        }
        if (g.ad_soyad !== undefined) deg.ad_soyad = String(g.ad_soyad);
        const { error } = await servis.from('profiller').update(deg).eq('id', g.id);
        if (error) return yanit({ hata: error.message }, 400);
        return yanit({ tamam: true });
      }
      case 'sil': {
        if (g.id === u.user.id) return yanit({ hata: 'Kendi hesabınızı silemezsiniz' }, 400);
        const { count } = await servis.from('talepler').select('id', { count: 'exact', head: true }).eq('olusturan', g.id);
        if (count) return yanit({ hata: 'Bu kullanıcının talepleri var; silmek yerine kilitleyin' }, 400);
        const { error } = await servis.auth.admin.deleteUser(g.id);
        if (error) return yanit({ hata: error.message }, 400);
        return yanit({ tamam: true });
      }
      default:
        return yanit({ hata: 'Bilinmeyen işlem' }, 400);
    }
  } catch (e) {
    return yanit({ hata: String(e) }, 500);
  }
});
