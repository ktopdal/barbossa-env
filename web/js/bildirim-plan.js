// Barbossa ERP - telefona giden bildirimlerin planı: hangi gün, saat kaçta, ne gider. Başka dosyaya bağlı değildir.
// AYNI DOSYA İKİ YERDE DURUR: web/js/bildirim-plan.js (Web Push sayfası) ve supabase/functions/gunluk/bildirim-plan.js (gönderen program).
// Birini değiştirince öbürüne de kopyala; listede görünen ile telefona giden böylece hep aynı kalır.

const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const gunEkle = (g, n) => new Date(Date.parse(g + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const farkGun = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
export const haftaGunu = (g) => new Date(g + 'T00:00:00Z').getUTCDay();
export const gunAy = (g) => `${Number(g.slice(8))} ${AYLAR[Number(g.slice(5, 7)) - 1]}`;
export const dakika = (s) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
const para = (n, d) => `${n.toLocaleString('tr-TR', Number.isInteger(n) ? { maximumFractionDigits: 0 } : { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${{ TRY: 'TL', EUR: '€', USD: '$' }[d] ?? d}`;
// Türkiye saatiyle o an: { gun: '2026-12-30', saat: '09:00' }
export function istanbul(an = Date.now()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(an)).map((x) => [x.type, x.value]));
  return { gun: `${p.year}-${p.month}-${p.day}`, saat: `${p.hour}:${p.minute}` };
}

// Programın kendiliğinden eklediği bildirimler. Saati nakit_ayarlar'da 'ayar' adıyla durur; yazılmadıysa 'saat', 'yok' yazılıysa kapalıdır
export const PROGRAM = [
  { id: 'h', tur: 'hatirlatma', ad: 'Ödeme ve alacak hatırlatması', ayar: 'bildirim_hatirlatma', saat: '09:00' },
  { id: 's', tur: 'kur', ad: 'Sabah kuru', ayar: 'bildirim_sabah', saat: '09:00' },
  { id: 'o', tur: 'kur', ad: 'Öğle kuru', ayar: 'bildirim_ogle', saat: '12:30' },
];
// Gitmeyen bildirim kaç dakika boyunca yeniden denenir: bir kezlik olanlar bir gün, tekrarlayanlar üç saat
export const sure = (x) => (x.tur === 'ozel' && !x.tekrar ? 1440 : 180);

// Eklenen bir bildirimin verilen günden başlayarak ilk gideceği gün; artık gitmeyecekse ''
export function sonrakiGun(k, gun) {
  if (!k.tekrar) return k.gun >= gun ? k.gun : '';
  if (k.gun >= gun) return k.gun;
  return k.tekrar === 'gun' ? gun : gunEkle(gun, (haftaGunu(k.gun) - haftaGunu(gun) + 7) % 7);
}

// O günün ödeme, alacak ve müşteri özeti hatırlatması. q programın yazdığı 'bildirim_kuyrugu':
// l kalemler { a ad, n tutar, d döviz, v vade, g alacak, s senet, o kaç gün önce, e ertelendiği gün }, b müşteri özetleri { a ad, g gün }.
// bugun verilirse ileriki bir gün içindir: arada vadesi gelecek olanlar gününde ödenmiş sayılır
export function hatirlatmaBildirimi(q, gun, bugun = gun) {
  const l = (q.l ?? []).filter((x) => x.o >= 0 && !(x.e && x.e > gun) && gunEkle(x.v, -x.o) <= gun && !(x.v >= bugun && x.v < gun)).map((x) => ({ ...x, k: farkGun(gun, x.v) })).sort((a, b) => a.v.localeCompare(b.v)), oz = (q.b ?? []).filter((x) => x.g <= gun);
  if (!l.length && !oz.length) return null;
  const adlar = (x) => x.map((y) => `${y.a}${y.s ? ' (senet)' : ''} ${para(y.n, y.d)}`).join(', ');
  const gunAdi = (g) => (g === gun ? 'Bugün' : g === gunEkle(gun, 1) ? 'Yarın' : gunAy(g));
  const topla = (x) => ['TRY', 'EUR', 'USD'].map((d) => [x.filter((y) => y.d === d).reduce((t, y) => t + y.n, 0), d]).filter(([n]) => n).map(([n, d]) => para(Math.round(n * 100) / 100, d)).join(' + ');
  const ileri = l.filter((x) => x.k >= 0), gec = l.filter((x) => x.k < 0), satir = [];
  const ekle = (ad, x) => { if (x.length) satir.push(`${ad}: ${adlar(x)}`); };
  ekle('Geciken ödeme', gec.filter((x) => !x.g));
  for (const g of [...new Set(ileri.map((x) => x.v))]) { const x = ileri.filter((y) => y.v === g); ekle(`${gunAdi(g)} ödenecek`, x.filter((y) => !y.g)); ekle(`${gunAdi(g)} gelecek`, x.filter((y) => y.g)); }
  ekle('Geciken alacak', gec.filter((x) => x.g));
  if (oz.length) satir.push(`Müşteri özeti gidecek: ${oz.map((x) => x.a).join(', ')}`);
  const od = ileri.find((x) => !x.g), al = ileri.find((x) => x.g), gecOd = gec.filter((x) => !x.g);
  const baslik = od ? `${gunAdi(od.v)} ${topla(ileri.filter((x) => !x.g && x.v === od.v))} ödenecek` : gecOd.length ? `${topla(gecOd)} ödeme gecikti` : al ? `${gunAdi(al.v)} ${topla(ileri.filter((x) => x.g && x.v === al.v))} gelecek` : gec.length ? `${topla(gec)} alacak gecikti` : 'Müşteriye özet günü geldi';
  return { baslik, metin: satir.join('\n').slice(0, 900), sayi: l.length + oz.length };
}

// Bir günün bütün bildirimleri, saat sırasıyla.
// v: { ayar(anahtar), kuyruk, kartlar: eklenenler [{ id, mesaj, gun, saat, tekrar: '' | 'gun' | 'hafta', kaynak: 'sohbet' ise Barbossa sohbetinden geldi }], istisna: { gün: { id: 0 (o gün silindi) ya da { saat, metin } (yalnız o gün değişti) } } }
export function gunPlani(gun, v, bugun = gun) {
  const l = [], ist = v.istisna?.[gun] ?? {};
  for (const p of PROGRAM) {
    const saat = v.ayar(p.ayar) || p.saat, h = p.id === 'h' ? hatirlatmaBildirimi(v.kuyruk ?? {}, gun, bugun) : null;
    if (saat === 'yok' || (p.id === 'h' && !h)) continue;
    l.push({ id: p.id, tur: p.tur, gun, saat, tekrar: 'gun', baslik: h ? h.baslik : p.ad, metin: h ? h.metin : 'ING alış, Merkez Bankası satış', sayi: h ? h.sayi : 0, silindi: false, degisti: false });
  }
  for (const k of v.kartlar ?? []) if (k.gun && k.saat && sonrakiGun(k, gun) === gun) l.push({ id: k.id, tur: 'ozel', gun, saat: k.saat, tekrar: k.tekrar || '', baslik: 'Hatırlatma', metin: k.mesaj || '', sayi: 0, silindi: false, degisti: false, kaynak: k.kaynak || '' });
  return l.map((x) => {
    const d = ist[x.id];
    if (d === 0) return { ...x, silindi: true };
    if (!d) return x;
    const y = { ...x, saat: d.saat || x.saat, degisti: true };
    if (d.metin && x.id === 'h') { const [ilk, ...kalan] = d.metin.split('\n'); y.baslik = ilk; y.metin = kalan.join('\n'); } else if (d.metin) y.metin = d.metin; // hatırlatmada ilk satır başlıktır
    return y;
  }).sort((a, b) => a.saat.localeCompare(b.saat));
}
