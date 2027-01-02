// Barbossa ERP - oturum, menü ve yönlendirme (derleme gerektirmez)
import { GIRIS_ALANI } from './config.js';
import { sb, D, $, $$, icerik, esc, ikon, ROL_ADI, yetkili, yonetici, bildir, baslik, modal, sayfalarYukle, gezinti, sifreTamamla } from './ortak.js';
import { V, yukle, kalemleriYukle, denemeAdresi, ayir, gercekte } from './veri.js';
import { gorPanel } from './panel.js';
import { gorSiparisler, gorTekne, gorUretim, yeniTekne } from './tekne.js';
import { gorMusteriler, gorMusteri, musteriFormu } from './musteri.js';
import { gorSatinalma } from './satinalma.js';
import { gorFis } from './fis.js';
import { gorTedarikciler, gorTedarikci } from './tedarikci.js';
import { gorEnvanter } from './malzeme.js';
import { gorKabukKalip, gorTekneMaliyet } from './maliyet.js';
import { gorFinans } from './nakit.js';
import { gorPersonel, paraDagit } from './personel.js';
import { gorGecmis } from './gecmis.js';
import { gorHatirlatma, hatirlatmaFormu, gunlukHatirlatma, aktifSayi, kuyrukYaz } from './hatirlatma.js';
import { gorOzet } from './ozet.js';
import { gorSecim } from './secim.js';
import { gorBelgelerim } from './belgelerim.js';
import { gorUstaAna, gorTalepAc, gorTalepler, gorTalep, gorTalepSatinalma } from './talep.js';
import { gorAyarlar, gorYonetim } from './yonetim.js';
import { gorKanal, kanalAdi } from './kanal.js';
import { gorWebPush, bildirimFormu } from './webpush.js';
import { gorKurulum, pushSessizYenile } from './kurulum.js';
import { paraGirisi, odeme } from './formlar.js';
import { aramaAc } from './arama.js';
import { yedekIndir } from './yedek.js';

// ------------------------------------------------------------------
// Oturum
// ------------------------------------------------------------------
async function profilYukle() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { D.ben = null; return null; }
  const { data, error } = await sb.from('profiller').select('*').eq('id', session.user.id).maybeSingle();
  if (error) { // bağlantı yok: oturumu kapatma, yeniden denet
    D.ben = null; D.baglantiYok = true;
    return null;
  }
  if (!data || data.kilitli) {
    await cikis(data?.kilitli ? 'Hesabınız kilitlendi. Yöneticinizle görüşün.' : 'Oturum açılamadı.');
    return null;
  }
  D.ben = data;
  const g = await sb.from('urun_gruplari').select('*').order('sira');
  D.gruplar = g.data || [];
  await sayfalarYukle();
  kilitDinle();
  menuKur();
  return data;
}

// Hesap kilitlenirse anında dışarı at
function kilitDinle() {
  if (D.kanal) sb.removeChannel(D.kanal);
  D.kanal = sb.channel('ben-' + D.ben.id)
    .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'profiller', filter: `id=eq.${D.ben.id}` }, (p) => {
      if (p.new.kilitli) cikis('Hesabınız kilitlendi. Yöneticinizle görüşün.');
      else if (p.new.rol !== D.ben.rol) location.reload();
    })
    .subscribe();
}
// Uygulamaya geri dönüldüğünde de kontrol et (bağlantı kopmuş olabilir)
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !D.ben) return;
  const { data, error } = await sb.from('profiller').select('kilitli').eq('id', D.ben.id).maybeSingle();
  if (!error && (!data || data.kilitli)) cikis('Hesabınız kilitlendi. Yöneticinizle görüşün.');
});

async function cikis(mesaj) {
  if (D.kanal) { sb.removeChannel(D.kanal); D.kanal = null; }
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const ab = await reg?.pushManager?.getSubscription();
    if (ab && D.ben) await sb.from('push_abonelikleri').delete().eq('endpoint', ab.endpoint);
  } catch { /* yoksay */ }
  await sb.auth.signOut({ scope: 'local' });
  D.ben = null;
  menuKur();
  if (mesaj) sessionStorage.setItem('cikis-mesaji', mesaj);
  if (location.hash === '#/giris') rota(); else location.hash = '#/giris';
}

// ------------------------------------------------------------------
// Menü: bilgisayarda hep solda, telefonda soldan açılır; altta beş ana bölüm, en sağda hızlı ekleme
// ------------------------------------------------------------------
// Mesajlar'ın yanında cevap bekleyen görüşme sayısı durur. Bağlı numara yokken 'örnek', yalnız deneme numarası varken 'deneme' yazar
let mesajYazi = 'örnek', mesajZ = 0;
export function mesajSay(x) { if (x === mesajYazi) return; mesajYazi = x; menuSay(); }
async function mesajSayGetir() {
  if (!yonetici() || document.visibilityState !== 'visible' || Date.now() - mesajZ < 60000) return;
  mesajZ = Date.now();
  const { data: l } = await sb.from('mesaj_hat').select('deneme, mesaj_gorusme(count)').is('mesaj_gorusme.kapali', null).not('mesaj_gorusme.bekleyen_z', 'is', null);
  if (l) mesajSay(l.length ? l.reduce((a, h) => a + (h.mesaj_gorusme[0]?.count || 0), 0) || (l.every((h) => h.deneme) ? 'deneme' : 0) : 'örnek');
}
document.addEventListener('visibilitychange', () => mesajSayGetir().catch(() => {}));
const acikAlim = () => V.alim.filter((a) => !a.bitti && !a.taslak).length;
const MENU = [
  ['YÖNETİM', [
    ['Ana panel', '#/', /^#?\/?$/, 'panel'],
    ['Hatırlatmalar', '#/hatirlatma', /^#\/hatirlatma/, 'zil', aktifSayi, true],
    ['Siparişler', '#/siparisler', /^#\/(siparisler|tekne\/|secim\/)/, 'tekne', () => V.siparisler.length],
    ['Finans', '#/nakit', /^#\/nakit/, 'finans'],
    ['Personel', '#/personel', /^#\/personel/, 'personel', () => V.personel.filter((p) => !p.ayrildi).length],
    ['Belgelerim', '#/belgelerim', /^#\/belgelerim/, 'dosya'],
  ]],
  ['CRM', [
    ['Mesajlar', '#/crm/mesajlar', /^#\/crm\/mesajlar/, 'mesaj', () => mesajYazi],
    ['Müşteriler', '#/musteriler', /^#\/(musteri|ozet)/, 'musteri'],
  ]],
  ['ÜRETİM VE TEDARİK', [
    ['Üretim takibi', '#/uretim', /^#\/uretim/, 'uretim'],
    ['Satın alma', '#/satinalma', /^#\/satinalma/, 'satinalma', acikAlim, true],
    ['Tedarikçiler', '#/tedarikciler', /^#\/tedarikci/, 'tedarikci', () => V.ted.size],
    ['Envanter', '#/envanter', /^#\/(envanter|sayfa)/, 'envanter'],
    ['Kabuk ve kalıp maliyeti', '#/maliyet/kabuk', /^#\/maliyet\/(kabuk|kalip)/, 'kabuk'],
    ['Tekne bazlı maliyet', '#/maliyet/tekne', /^#\/maliyet\/tekne/, 'maliyet'],
  ]],
  ['SİSTEM', [
    ['Değişiklik geçmişi', '#/gecmis', /^#\/gecmis/, 'gecmis'],
    ['Ayarlar ve yedek', '#/ayarlar', /^#\/(ayarlar|yonetim|kurulum|talep)/, 'ayar'],
  ]],
];
// Menünün en altındaki "Diğer APP": basınca küçük menüsü açılır. Yeni bir ekran buraya bir satır olarak eklenir: [ad, adres, desen, simge, güncel adı]
const DIGER = [['Kanal Oran APP', '#/app/kanal', /^#\/app\/kanal/, 'oran', kanalAdi], ['Web Push', '#/app/bildirim', /^#\/app\/bildirim/, 'gonder', () => 'Web Push']];
// Usta ve satın alma hesapları (kullanılırsa) yalnız kendi ekranlarını görür
const menuDiger = () => [['', [
  ['Ana sayfa', '#/', /^#?\/?$/, 'panel'], ['Talep aç', '#/talep-ac', /^#\/talep-ac/, 'arti'], ['Talepler', '#/talepler', /^#\/talep(ler|\/)/, 'dosya'],
  ...(yetkili() ? [['Satın alma listesi', '#/satinalma', /^#\/satinalma/, 'satinalma'], ['Envanter', '#/envanter', /^#\/(envanter|sayfa)/, 'envanter']] : []),
  ['Kurulum', '#/kurulum', /^#\/kurulum/, 'ayar']]]];
const menu = () => (yonetici() ? MENU : menuDiger());
const duzMenu = () => [...menu().flatMap(([, l]) => l), ...(yonetici() ? DIGER : [])];
const aramaMenusu = () => [...MENU.flatMap(([, l]) => l), ...DIGER.map(([ad, h, d, ik, guncel]) => [V.h ? guncel() : ad, h, d, ik])];
// Telefonda alt çubuk: [menüdeki adı, kısa adı]. CRM şimdilik Mesajlar'ı açar; Teklif de onun içine gelecek
const ALT = [['Ana panel', 'Panel'], ['Siparişler', 'Siparişler'], ['Mesajlar', 'CRM'], ['Satın alma', 'Satın alma'], ['Finans', 'Finans']];

function menuKur() {
  const acik = !!D.ben, yon = yonetici();
  document.body.classList.toggle('girisli', acik);
  $('#yan').hidden = !acik; $('#alt').hidden = !acik;
  ['#menu-ac', '#cikis'].forEach((x) => ($(x).hidden = !acik));
  ['#ara-ac', '#yedek-al', '#zil'].forEach((x) => ($(x).hidden = !yon));
  menuKapat();
  if (!acik) { $('#yan').innerHTML = ''; $('#alt').innerHTML = ''; return; }
  $('#yan').innerHTML = `<a class="logo" href="#/" aria-label="Barbossa, ana panel"><img src="icons/logo-beyaz.webp" alt="Barbossa Marine &amp; Yacht" width="48" height="84"></a><div class="ustad">BARBOSSA ERP</div>
    ${menu().map(([bolum, l]) => `${bolum ? `<div class="bolum-ad">${bolum}</div>` : '<div class="bolum-ad"></div>'}${l.map(([ad, h, , ik], i) => `<a class="md" href="${h}" data-md="${bolum}${i}">${ikon(ik)}<span>${ad}</span></a>`).join('')}`).join('')}
    ${yon ? `<div class="bolum-ad"></div><button type="button" class="md" id="diger-ac" aria-expanded="false" aria-controls="diger-liste">${ikon('app')}<span>Diğer APP</span>${ikon('asagi', 15)}</button>
    <div class="alt-menu" id="diger-liste" hidden>${DIGER.map(([ad, h, , ik]) => `<a class="md" href="${h}">${ikon(ik, 18)}<span>${ad}</span></a>`).join('')}</div>` : ''}
    <div class="bosluk"></div><div class="kim">${esc(D.ben.ad_soyad || D.ben.kullanici_adi)}${yon ? '' : ' · ' + ROL_ADI[D.ben.rol]}</div>`;
  const duz = menu().flatMap(([, l]) => l);
  const alt = yon ? ALT.map(([a, k, ik]) => { const m = a && duz.find((x) => x[0] === a); return [k, m?.[1], ik || m[3]]; }) : duz.slice(0, 4).map((m) => [m[0], m[1], m[3]]);
  const dugme = ([ad, h, ik]) => (h ? `<a href="${h}">${ikon(ik, 19)}<span>${ad}</span></a>` : `<button type="button" data-yakinda="${ad}">${ikon(ik, 19)}<span>${ad}</span></button>`);
  $('#alt').innerHTML = `${alt.map(dugme).join('')}${yon ? `<button type="button" class="hizli" id="hizli" aria-label="Hızlı ekle">${ikon('arti', 24)}</button>` : ''}`;
  $('#hizli')?.addEventListener('click', hizliEkle);
  $$('#alt [data-yakinda]').forEach((b) => (b.onclick = () => bildir(`${b.dataset.yakinda} sayfası daha hazırlanmadı`)));
  $('#diger-ac')?.addEventListener('click', () => digerAc($('#diger-liste').hidden));
  menuIsaretle(); menuSay(); mesajSayGetir().catch(() => {});
}
function digerAc(ac) {
  const l = $('#diger-liste');
  if (!l) return;
  l.hidden = !ac; $('#diger-ac').setAttribute('aria-expanded', ac);
  if (ac) l.scrollIntoView({ block: 'nearest' });
}
// Adı değiştirilen ekran menüde de yeni adıyla görünür
const digerAdlari = () => $$('#diger-liste a').forEach((a, i) => { $('span', a).textContent = DIGER[i][4](); });
window.addEventListener('app-adi', digerAdlari);
function menuIsaretle() {
  const h = (location.hash || '#/').split('?')[0], m = duzMenu().find((x) => x[2].test(h));
  if (DIGER.includes(m)) digerAc(true);
  $$('#yan a.md, #alt a').forEach((a) => (m && a.getAttribute('href') === m[1] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
}
// Menüdeki sayılar: sipariş, açık satın alma, tedarikçi. Deneme siparişinin sayfası açıkken de gerçek kayıtları sayar
export function menuSay() {
  if (!yonetici() || !V.h) return;
  if (!V.kalemler) { kalemleriYukle().then(menuSay).catch(() => {}); return; } // tedarikçi adları listelerden de gelir
  gercekte(menuYaz);
}
function menuYaz() {
  MENU.forEach(([bolum, l]) => l.forEach(([, , , , say, vurgu], i) => {
    const a = $(`[data-md="${bolum}${i}"]`);
    if (!say || !a) return;
    const n = say();
    $('.say', a)?.remove();
    if (n) a.insertAdjacentHTML('beforeend', `<span class="say ${vurgu ? 'vurgu' : ''}">${n}</span>`);
  }));
  digerAdlari();
  // Zil: zamanı gelmiş hatırlatma sayısı; kurulu programda simgenin üstünde de görünür
  const n = aktifSayi();
  $('#zil').innerHTML = `${ikon('zil', 20)}${n ? `<i>${n > 99 ? '99+' : n}</i>` : ''}`;
  $('#zil').setAttribute('aria-label', n ? `Hatırlatmalar, ${n} kalem` : 'Hatırlatmalar');
  if (navigator.setAppBadge) (n ? navigator.setAppBadge(n) : navigator.clearAppBadge()).catch(() => {});
  kuyrukYaz();
}
window.addEventListener('yazildi', menuSay);
function menuKapat() { $('#yan').classList.remove('acik'); $('#perde').hidden = true; $('#menu-ac').setAttribute('aria-expanded', 'false'); }
$('#menu-ac').innerHTML = ikon('menu', 24);
$('#geri').innerHTML = ikon('geri', 22);
$('#ara-ac').innerHTML = `${ikon('ara', 18)}<span>Programda ara</span><kbd>/</kbd>`;
$('#zil').innerHTML = ikon('zil', 20);
$('#yedek-al').innerHTML = `${ikon('indir', 19)}<span>Yedek indir</span>`;
$('#cikis').innerHTML = `${ikon('cikis', 19)}<span>Çıkış</span>`;
$('#menu-ac').onclick = () => { $('#yan').classList.add('acik'); $('#perde').hidden = false; $('#menu-ac').setAttribute('aria-expanded', 'true'); };
$('#perde').onclick = menuKapat;
$('#yan').addEventListener('click', (e) => { if (e.target.closest('a')) menuKapat(); });
$('#ara-ac').onclick = () => aramaAc(aramaMenusu());
$('#cikis').onclick = () => { if (confirm('Programdan çıkılsın mı?')) cikis(); };
$('#yedek-al').onclick = async (e) => {
  const b = e.currentTarget;
  b.disabled = true; bildir('Yedek hazırlanıyor…');
  try { if (await yedekIndir()) bildir('Yedek indi: bütün kayıtlar tek Excel dosyasında'); } finally { b.disabled = false; }
};
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') menuKapat();
  if (!yonetici() || $('.modal-arka')) return;
  if ((e.key === '/' && !e.target.closest('input, textarea, select')) || (e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey))) { e.preventDefault(); aramaAc(aramaMenusu()); }
});

// Alt çubuktaki +: en çok girilen kayıtlar tek dokunuşta
function hizliEkle() {
  const l = [['para', 'finans', 'Para girişi', 'Müşteriden ya da başka yerden gelen'], ['odeme', 'finans', 'Ödeme', 'Kasadan ya da karttan çıkan'], ['personel', 'personel', 'Personele para', 'Bir ya da birkaç kişiye verilen'], ['#/satinalma', 'satinalma', 'Satın alma talebi', 'Tekneye ya da genele alınacaklar'],
    ...(V.alim.some((a) => !a.taslak && a.gelen < a.kalemler.length) ? [['#/satinalma/talepler', 'envanter', 'Mal geldi', 'Bekleyen taleplerden birini seç']] : []),
    ['#/ozet', 'ozet', 'Müşteri özeti', 'Müşteriye gidecek bilgilendirme mektubu'], ['siparis', 'tekne', 'Yeni sipariş', 'Müşterinin tekne siparişi'], ['musteri', 'musteri', 'Yeni müşteri', 'Görüşmeye başlanan kişi ya da firma'], ['hatirlatma', 'zil', 'Hatırlatma', 'Günü olan ödeme, alacak ya da senet'], ['bildirim', 'gonder', 'Telefona bildirim', 'Seçtiğin gün ve saatte telefonuna gelecek yazı']];
  modal(`<h2>Hızlı ekle</h2><div class="liste" style="margin-top:10px">${l.map(([k, ik, ad, not]) => `<button type="button" class="kalem" data-h="${k}"><span style="color:var(--ana)">${ikon(ik, 22)}</span><span class="esnek"><span class="ad">${ad}</span><span class="soluk" style="display:block">${not}</span></span></button>`).join('')}</div>
    <div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => $$('[data-h]', m).forEach((b) => (b.onclick = async () => {
    const k = b.dataset.h;
    kapat();
    if (k[0] === '#') { location.hash = k; return; }
    if (denemeAdresi()) await new Promise((ok) => { addEventListener('hashchange', () => setTimeout(ok, 60), { once: true }); location.hash = '#/'; }); // buradan girilen kayıt gerçektir, denemeye yazılmasın
    if (!V.h) await yukle();
    ({ para: () => paraGirisi(rota), odeme: () => odeme(rota), personel: () => paraDagit(rota), hatirlatma: () => hatirlatmaFormu(rota), bildirim: () => bildirimFormu({}, () => (location.hash === '#/app/bildirim' ? rota() : (location.hash = '#/app/bildirim'))), siparis: () => yeniTekne(), musteri: () => musteriFormu({}, (key) => (location.hash = `#/musteri/${key}`)) })[k]();
  })));
}

// ------------------------------------------------------------------
// Yönlendirme
// ------------------------------------------------------------------
const Y = { yetki: yonetici };
const git = (h) => (...p) => { location.replace(typeof h === 'function' ? h(...p) : h); };
const ROTALAR = [
  [/^#\/giris$/, gorGiris, { acik: true }],
  [/^#?\/?$/, () => (yonetici() ? gorPanel() : gorUstaAna())],
  [/^#\/siparisler$/, gorSiparisler, Y],
  [/^#\/tekne\/(\d+)$/, gorTekne, Y],
  [/^#\/crm\/mesajlar(?:\/(\w+)(?:\/(kart))?)?$/, async (...p) => (await import('./mesaj.js')).gorMesajlar(...p), Y], // yalnız açılınca iner
  [/^#\/musteriler$/, gorMusteriler, Y],
  [/^#\/musteri\/([\w%:.-]+)$/, gorMusteri, Y],
  [/^#\/nakit(?:\/(ozet|hafta|hareket|duzenli|plan|kur))?(?:\/(\d+))?$/, gorFinans, Y],
  [/^#\/hatirlatma(?:\/(odeme|alacak|senet|ozet))?$/, gorHatirlatma, Y],
  [/^#\/ozet(?:\/(\d+))?$/, gorOzet, Y],
  [/^#\/secim\/(\d+)(?:\/(opsiyon))?$/, gorSecim, Y],
  [/^#\/personel(?:\/([^/]+))?$/, gorPersonel, Y],
  [/^#\/belgelerim$/, gorBelgelerim, Y],
  [/^#\/uretim$/, gorUretim, Y],
  [/^#\/satinalma(?:\?(.*))?$/, (q) => (yonetici() ? gorSatinalma('yeni', q) : gorTalepSatinalma()), { yetki: yetkili }],
  [/^#\/satinalma\/(talepler|odenecek|hortum)$/, gorSatinalma, Y],
  [/^#\/satinalma\/(S\d{6}-\d+)$/, gorFis, Y],
  [/^#\/satinalma\/(siparis|maliyet|paketler)$/, gorTalepSatinalma, { yetki: yetkili, dar: true }],
  [/^#\/tedarikciler$/, gorTedarikciler, Y],
  [/^#\/tedarikci\/([^/]+)$/, gorTedarikci, Y],
  [/^#\/envanter(?:\/(\d+))?(?:\?(.*))?$/, gorEnvanter, { yetki: yetkili }],
  [/^#\/sayfa\/(\d+)$/, gorEnvanter],
  [/^#\/maliyet\/(kabuk|kalip)(?:\/(\d+))?$/, gorKabukKalip, Y],
  [/^#\/maliyet\/tekne(?:\/(\d+))?$/, gorTekneMaliyet, Y],
  [/^#\/gecmis$/, gorGecmis, { ...Y, dar: true }],
  [/^#\/app\/kanal$/, gorKanal, Y],
  [/^#\/app\/bildirim$/, gorWebPush, Y],
  [/^#\/ayarlar$/, gorAyarlar, { ...Y, dar: true }],
  [/^#\/yonetim(?:\/(\w+))?$/, gorYonetim, { ...Y, dar: true }],
  [/^#\/talep-ac(?:\?(.*))?$/, gorTalepAc, { dar: true }],
  [/^#\/talepler(?:\?(.*))?$/, gorTalepler, { dar: true }],
  [/^#\/talep\/(\d+)$/, gorTalep, { dar: true }],
  [/^#\/kurulum$/, gorKurulum, { acik: true, dar: true }],
  // eski adresler (yer imi, bildirim)
  [/^#\/tekneler$/, git('#/siparisler')], [/^#\/satinalma\/siparisler$/, git('#/satinalma/talepler')], [/^#\/nakit\/kalip$/, git('#/maliyet/kalip')],
  [/^#\/nakit\/kabuk(?:\/(\d+))?$/, git((n) => `#/maliyet/kabuk${n ? '/' + n : ''}`)], [/^#\/nakit\/maliyet(?:\/(\d+))?$/, git((n) => `#/maliyet/tekne${n ? '/' + n : ''}`)],
  [/^#\/nakit\/siparis(?:\/(\d+))?$/, git((n) => (n ? `#/tekne/${n}` : '#/siparisler'))], [/^#\/nakit\/ayar$/, git('#/ayarlar')],
];

async function rota() {
  const h = location.hash || '#/';
  const no = ++gezinti.no;
  if (D.baglantiYok && !D.ben) return baglantiYok();
  for (const [re, fn, ops = {}] of ROTALAR) {
    const m = h.match(re);
    if (!m) continue;
    if (!ops.acik && !D.ben) { location.hash = '#/giris'; return; }
    if (ops.yetki && !ops.yetki()) { location.hash = '#/'; return; }
    $$('.modal-arka').forEach((x) => x.remove());
    const giriste = re.source.includes('giris');
    document.body.classList.toggle('giriste', giriste);
    $('#cubuk').hidden = giriste;
    $('meta[name=theme-color]').content = giriste ? '#12263A' : '#FFFFFF'; // telefonun üst çubuğu
    icerik.className = ops.dar ? 'dar' : '';
    menuKapat(); menuIsaretle();
    window.scrollTo(0, 0);
    if (V.h && (denemeAdresi()?.id || 0) !== (V.deneme?.id || 0)) ayir(); // deneme siparişine girerken ve ondan çıkarken kayıtlar değişir
    const bekle = setTimeout(() => { if (no === gezinti.no) icerik.innerHTML = '<div class="bos">Yükleniyor…</div>'; }, 300);
    try { await fn(...m.slice(1)); clearTimeout(bekle); menuSay(); if (yonetici() && V.h && no === gezinti.no && /^#?\/?$/.test(h)) gunlukHatirlatma(rota); } catch (e) {
      clearTimeout(bekle);
      console.error(e);
      if (no === gezinti.no) icerik.innerHTML = `<div class="bos">Sayfa açılamadı: ${esc(e.message)}<div class="ara"></div><button class="btn" id="yeniden">Tekrar dene</button></div>`;
      $('#yeniden')?.addEventListener('click', rota);
    }
    return;
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', rota);
$('#geri').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));

function baglantiYok() {
  $('#cubuk').hidden = false;
  baslik('Bağlantı yok', false);
  icerik.innerHTML = '<div class="kart"><p>İnternete ulaşılamadı. Oturumun açık kalıyor, kayıtların güvende.</p><button class="btn" id="yeniden">Tekrar dene</button></div>';
  $('#yeniden').onclick = () => location.reload();
}

// ------------------------------------------------------------------
// Giriş
// ------------------------------------------------------------------
async function gorGiris() {
  if (D.ben) { location.hash = '#/'; return; }
  baslik('Giriş', false);
  $('#ust').hidden = true;
  const mesaj = sessionStorage.getItem('cikis-mesaji');
  sessionStorage.removeItem('cikis-mesaji');
  icerik.innerHTML = `
    <div class="giris">
      <img class="giris-logo" src="icons/logo-beyaz.webp" alt="Barbossa Marine &amp; Yacht" width="85" height="150">
      <form class="kart" id="giris-form">
      ${mesaj ? `<p class="ipucu" style="margin-top:0">${esc(mesaj)}</p>` : ''}
      <label for="g-ad" style="margin-top:0">Kullanıcı adı</label>
      <input id="g-ad" autocomplete="username" autocapitalize="none" autocorrect="off" required>
      <label for="g-sifre">Şifre</label>
      <div class="sifre-kutu"><input id="g-sifre" type="text" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>
        <button type="button" id="g-goz" aria-label="Şifreyi gizle" aria-pressed="true"></button></div>
      <div class="ara"></div>
      <button class="btn tam">Giriş yap</button>
      <p class="soluk" style="margin:16px 0 0"><a href="#/kurulum">Telefona kurma rehberi</a></p>
      </form></div>`;
  // Göz: varsayılan açık (yazılan görünür), dokununca gizler
  const goz = $('#g-goz'), sifre = $('#g-sifre');
  const gozCiz = () => {
    const acik = sifre.type === 'text';
    goz.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${acik ? '' : '<path d="M4 4l16 16"/>'}</svg>`;
    goz.setAttribute('aria-label', acik ? 'Şifreyi gizle' : 'Şifreyi göster');
    goz.setAttribute('aria-pressed', acik);
  };
  goz.onclick = () => { sifre.type = sifre.type === 'text' ? 'password' : 'text'; gozCiz(); sifre.focus(); };
  gozCiz();
  $('#giris-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('.btn');
    btn.disabled = true;
    const ad = $('#g-ad').value.trim().toLowerCase();
    const yazilan = $('#g-sifre').value;
    let error;
    // Telefon klavyesi kelimenin sonuna boşluk ekleyebiliyor: olmazsa boşluksuz hali de denenir
    for (const s of new Set([yazilan, yazilan.trim()])) {
      ({ error } = await sb.auth.signInWithPassword({ email: `${ad}@${GIRIS_ALANI}`, password: sifreTamamla(s) }));
      if (!error) break;
    }
    btn.disabled = false;
    if (error) {
      bildir(/banned/i.test(error.message) ? 'Hesabınız kilitli. Yöneticinizle görüşün.' : /fetch|network|load failed/i.test(error.message) ? 'Bağlantı yok.' : 'Kullanıcı adı veya şifre hatalı.', true);
      return;
    }
    if (await profilYukle()) { location.hash = '#/'; pushSessizYenile(); }
  };
}

// Uzun bir ad tabloyu ekrandan taşırırsa kutu yana kaydırılır; sığıyorsa sütun adları üstte kalır
let tasmaBekler = 0;
const tasmaBak = () => { cancelAnimationFrame(tasmaBekler); tasmaBekler = requestAnimationFrame(() => $$('.kutu.yalniz-genis').forEach((k) => k.classList.toggle('tasan', (k.firstElementChild?.offsetWidth || 0) > k.clientWidth + 1))); };
new MutationObserver(tasmaBak).observe(icerik, { childList: true, subtree: true });
window.addEventListener('resize', tasmaBak);

// ------------------------------------------------------------------
// Başlat
// ------------------------------------------------------------------
// iPhone, küçük yazılı kutuya dokununca sayfayı büyütmesin
if (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) $('meta[name=viewport]').content += ', maximum-scale=1';
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker;
  sw.register('sw.js').catch(console.error);
  // Yeni sürüm yayınlanınca açık kalan program kendini yeniler; pencere açıkken ya da yazı yazılırken bekler
  let yeni = false;
  const yenilen = () => { if (yeni && document.visibilityState === 'visible' && !$('.modal-arka') && !document.activeElement?.matches('input, textarea, select')) location.reload(); };
  if (sw.controller) sw.addEventListener('controllerchange', () => { yeni = true; yenilen(); });
  window.addEventListener('hashchange', yenilen);
  document.addEventListener('visibilitychange', async () => { if (document.visibilityState !== 'visible') return; yenilen(); (await sw.getRegistration())?.update().catch(() => {}); });
}
sb.auth.onAuthStateChange((olay) => { if (olay === 'SIGNED_OUT' && D.ben) cikis(); });
(async () => {
  await profilYukle();
  if (D.ben) pushSessizYenile();
  rota();
})();
