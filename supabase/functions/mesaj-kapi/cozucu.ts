// Meta'nın yolladığı ham kaydı bizim satırlara çevirir. Yan etkisi yoktur: aynı kayıttan her zaman aynı satırlar çıkar.
// Çıkan satırları mesaj_al() işler (0007_mesajlar.sql). Tanınmayan mesaj türü kaybolmaz, 'bilinmeyen' olarak yazılır.
import { nedenYaz } from './ortak.ts';

// deno-lint-ignore no-explicit-any
type Ham = any;
export type Satir = { tip: 'mesaj' | 'durum' | 'tepki' | 'geri' | 'duzeltme' | 'kimlik'; hat: string; [alan: string]: unknown };

const DURUM: Record<string, string> = { sent: 'gitti', delivered: 'ulasti', read: 'okundu', played: 'okundu', failed: 'gitmedi' };
const dolu = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const medya = (m: Ham) => ({ medya: m?.id, mime: m?.mime_type });

// [tür, yazı, ek]
function icerik(m: Ham): [string, string, Record<string, unknown>] {
  switch (m.type) {
    case 'text': return ['yazi', m.text?.body ?? '', {}];
    case 'image': return ['foto', m.image?.caption ?? '', medya(m.image)];
    case 'video': return ['video', m.video?.caption ?? '', medya(m.video)];
    case 'audio': return ['ses', '', { ...medya(m.audio), kayit: m.audio?.voice === true }];
    case 'sticker': return ['cikartma', '', medya(m.sticker)];
    case 'document': return ['dosya', m.document?.caption ?? '', { ...medya(m.document), ad: m.document?.filename }];
    case 'location': return ['konum', '', { enlem: m.location?.latitude, boylam: m.location?.longitude, yer: m.location?.name, alt: m.location?.address }];
    case 'contacts': {
      const l = (m.contacts ?? []).map((k: Ham) => ({ ad: k.name?.formatted_name ?? '', tel: (k.phones ?? []).map((t: Ham) => t.phone ?? t.wa_id).filter(Boolean) }));
      return ['kisi', l.map((k: Ham) => [k.ad, ...k.tel].filter(Boolean).join(', ')).join('\n'), { kisiler: l }];
    }
    case 'button': return ['yazi', m.button?.text ?? '', { dugme: m.button?.payload ?? true }];
    case 'interactive': {
      const i = m.interactive ?? {}, y = i.button_reply ?? i.list_reply;
      return y ? ['yazi', [y.title, y.description].filter(Boolean).join('\n'), { dugme: y.id ?? true }] : ['yazi', i.nfm_reply?.body ?? 'Form dolduruldu', { form: i.nfm_reply?.response_json }];
    }
    case 'order': return ['yazi', [m.order?.text, `Katalogdan ${m.order?.product_items?.length ?? 0} ürün seçti`].filter(Boolean).join('\n'), {}];
    default: return ['bilinmeyen', '', { cins: m.unsupported?.type ?? m.type, hata: m.errors?.[0]?.error_data?.details ?? m.errors?.[0]?.title }];
  }
}
const reklam = (r: Ham) => (r ? dolu({ baslik: r.headline, yazi: r.body, adres: r.source_url, resim: r.image_url ?? r.thumbnail_url, video: r.video_url, kimlik: r.source_id, cins: r.source_type, karsilama: r.welcome_message?.text }) : undefined);

export function coz(govde: Ham): Satir[] {
  const cikti: Satir[] = [];
  if (govde?.object !== 'whatsapp_business_account') return cikti;
  for (const e of govde.entry ?? []) for (const c of e.changes ?? []) {
    const v = c.value, hat = String(v?.metadata?.phone_number_id ?? '');
    if (c.field !== 'messages' || !hat) continue;

    for (const m of v.messages ?? []) {
      if (m.group_id) continue; // grup yazışması alınmaz
      // Numara her zaman gelmeyebilir; kalıcı kimlik (user_id) varsa asıl odur
      const k = (v.contacts ?? []).find((x: Ham) => (m.from_user_id && x.user_id === m.from_user_id) || (m.from && x.wa_id === m.from)) ?? (v.messages.length === 1 ? v.contacts?.[0] : undefined);
      const tel = String(m.from ?? k?.wa_id ?? '').replace(/\D/g, ''), z = Number(m.timestamp);
      const kimden = { hat, karsi: m.from_user_id ?? k?.user_id ?? tel, tel, z };
      if (m.type === 'reaction') { cikti.push({ tip: 'tepki', ...kimden, dis_id: m.reaction?.message_id, metin: m.reaction?.emoji ?? '' }); continue; }
      if (m.type === 'revoke') { cikti.push({ tip: 'geri', ...kimden, dis_id: m.revoke?.original_message_id }); continue; }
      if (m.type === 'edit') { const y = m.edit?.message ?? {}; cikti.push({ tip: 'duzeltme', ...kimden, dis_id: m.edit?.original_message_id, metin: y.text?.body ?? y[y.type]?.caption }); continue; }
      if (m.type === 'system') {
        const s = m.system ?? {}, yeniTel = String(s.wa_id ?? s.new_wa_id ?? '').replace(/\D/g, ''), yeni = s.user_id ?? '';
        if (/^user_changed/.test(s.type ?? '') && (yeniTel || yeni)) cikti.push({ tip: 'kimlik', hat, eski: m.from ?? m.from_user_id, karsi: yeni, tel: yeniTel, dis_id: m.id, z });
        continue;
      }
      const [tur, metin, ek] = icerik(m);
      cikti.push({ tip: 'mesaj', ...kimden, dis_id: m.id, ad: k?.profile?.name ?? '', kadi: k?.profile?.username ?? k?.username ?? '', tur, metin,
        ek: dolu({ ...ek, yanit: m.context?.id, iletildi: m.context?.forwarded || m.context?.frequently_forwarded || undefined, reklam: reklam(m.referral) }) });
    }

    for (const s of v.statuses ?? []) {
      const durum = DURUM[s.status];
      if (!durum || !s.id || s.recipient_type === 'group') continue;
      cikti.push({ tip: 'durum', hat, dis_id: s.id, durum, z: Number(s.timestamp), karsi: s.recipient_user_id ?? '', tel: String(s.recipient_id ?? '').replace(/\D/g, ''), ...(durum === 'gitmedi' ? { neden: nedenYaz(s.errors?.[0]) } : {}) });
    }
  }
  return cikti;
}
