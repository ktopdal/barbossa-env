// Barbossa ERP - oturum, menü ve yönlendirme (derleme gerektirmez)
import { GIRIS_ALANI } from './config.js';
import { sb, D, $, $$, icerik, esc, ROL_ADI, yetkili, yonetici, bildir, baslik, modal, sayfalarYukle, gezinti, sifreTamamla } from './ortak.js';
import { gorPanel } from './panel.js';
import { gorTekneler, gorTekne, gorUretim } from './tekne.js';
import { gorSiparisYaz, gorSiparisler, gorSiparis } from './satinalma.js';
import { gorEnvanter, gorSayfa } from './malzeme.js';
import { gorFinans } from './nakit.js';
import { gorUstaAna, gorTalepAc, gorTalepler, gorTalep, gorTalepSatinalma } from './talep.js';
import { gorAyarlar, gorYonetim } from './yonetim.js';
import { gorKurulum, pushSessizYenile } from './kurulum.js';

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
// Menü: bilgisayarda solda, telefonda altta
// ------------------------------------------------------------------
const MENU = [
  ['Ana panel', '#/', /^#?\/?$/],
  ['Tekneler', '#/tekneler', /^#\/tekne/],
  ['Üretim', '#/uretim', /^#\/uretim/],
  ['Satınalma', '#/satinalma', /^#\/satinalma/],
  ['Envanter', '#/envanter', /^#\/(envanter|sayfa)/],
  ['Finans', '#/nakit', /^#\/nakit/],
  ['Ayarlar', '#/ayarlar', /^#\/(ayarlar|yonetim|kurulum|talep)/],
];
const MENU_DIGER = [
  ['Ana sayfa', '#/', /^#?\/?$/],
  ['Talep aç', '#/talep-ac', /^#\/talep-ac/],
  ['Talepler', '#/talepler', /^#\/talep(ler|\/)/],
];
// Telefonda alt sekmeler: [menüdeki adı, kısa adı]
const ALT = [['Ana panel', 'Panel'], ['Tekneler', 'Tekneler'], ['Satınalma', 'Sipariş'], ['Finans', 'Para']];

const menuListe = () => (yonetici() ? MENU : [...MENU_DIGER, ...(yetkili() ? [['Sipariş listesi', '#/satinalma', /^#\/satinalma/], ['Envanter', '#/envanter', /^#\/(envanter|sayfa)/]] : []), ['Kurulum', '#/kurulum', /^#\/kurulum/]]);

function menuKur() {
  const acik = !!D.ben;
  document.body.classList.toggle('girisli', acik);
  $('#yan').hidden = !acik;
  $('#alt').hidden = !acik;
  if (!acik) { $('#yan').innerHTML = ''; $('#alt').innerHTML = ''; return; }
  const l = menuListe();
  $('#yan').innerHTML = `<a class="logo" href="#/" aria-label="Barbossa, ana panel"><img src="icons/logo-beyaz.webp" alt="Barbossa Marine &amp; Yacht" width="63" height="112"></a>
    ${l.map(([ad, h]) => `<a class="md" href="${h}">${ad}</a>`).join('')}
    <div class="bosluk"></div><div class="kim">${esc(D.ben.ad_soyad || D.ben.kullanici_adi)}${yonetici() ? '' : ' · ' + ROL_ADI[D.ben.rol]}</div>
    <button type="button" data-cikis>Çıkış yap</button>`;
  const alt = yonetici() ? ALT.map(([a, k]) => [k, MENU.find((m) => m[0] === a)[1]]) : l.slice(0, 3).map(([a, h]) => [a, h]);
  $('#alt').innerHTML = alt.map(([ad, h]) => `<a href="${h}">${ad}</a>`).join('') + '<button type="button" id="alt-diger">Diğer</button>';
  $('#alt-diger').onclick = () => {
    const kalan = l.filter(([, h]) => !alt.some((a) => a[1] === h));
    modal(`<h2>Diğer</h2><div class="liste" style="margin-top:12px">${kalan.map(([ad, h]) => `<a class="kalem" href="${h}" data-kapat style="color:inherit;text-decoration:none"><span class="esnek ad">${ad}</span></a>`).join('')}</div>
      <div class="dugmeler"><button class="btn ikincil" data-kapat>Kapat</button><button class="btn ikincil" data-cikis data-kapat>Çıkış yap</button></div>`, (m) => {
      $('[data-cikis]', m).addEventListener('click', () => cikis());
    });
  };
  $$('#yan [data-cikis]').forEach((b) => (b.onclick = () => cikis()));
  menuIsaretle();
}
function menuIsaretle() {
  const h = (location.hash || '#/').split('?')[0];
  const m = menuListe().find((x) => x[2].test(h));
  $$('#yan a.md, #alt a').forEach((a) => (m && a.getAttribute('href') === m[1] ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
  const d = $('#alt-diger');
  if (d) d.toggleAttribute('aria-current', !!m && !$$('#alt a').some((a) => a.getAttribute('href') === m[1]));
}

// ------------------------------------------------------------------
// Yönlendirme
// ------------------------------------------------------------------
const Y = { yetki: yonetici };
const ROTALAR = [
  [/^#\/giris$/, gorGiris, { acik: true }],
  [/^#?\/?$/, () => (yonetici() ? gorPanel() : gorUstaAna())],
  [/^#\/tekneler$/, gorTekneler, Y],
  [/^#\/tekne\/(\d+)$/, gorTekne, Y],
  [/^#\/uretim$/, gorUretim, Y],
  [/^#\/satinalma(?:\?(.*))?$/, (q) => (yonetici() ? gorSiparisYaz(q) : gorTalepSatinalma()), { yetki: yetkili }],
  [/^#\/satinalma\/siparisler$/, gorSiparisler, { ...Y, dar: true }],
  [/^#\/satinalma\/(S\d{6}-\d+)$/, gorSiparis, { ...Y, dar: true }],
  [/^#\/satinalma\/(siparis|maliyet|paketler)$/, gorTalepSatinalma, { yetki: yetkili, dar: true }],
  [/^#\/envanter$/, gorEnvanter, { yetki: yetkili, dar: true }],
  [/^#\/sayfa\/(\d+)$/, gorSayfa, { dar: true }],
  [/^#\/nakit(?:\/(\w+))?(?:\/(\d+))?$/, gorFinans, Y],
  [/^#\/ayarlar$/, gorAyarlar, { ...Y, dar: true }],
  [/^#\/yonetim(?:\/(\w+))?$/, gorYonetim, { ...Y, dar: true }],
  [/^#\/talep-ac(?:\?(.*))?$/, gorTalepAc, { dar: true }],
  [/^#\/talepler(?:\?(.*))?$/, gorTalepler, { dar: true }],
  [/^#\/talep\/(\d+)$/, gorTalep, { dar: true }],
  [/^#\/kurulum$/, gorKurulum, { acik: true, dar: true }],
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
    $('meta[name=theme-color]').content = giriste ? '#0E2A3C' : '#F3F6F8'; // telefonun üst çubuğu
    icerik.className = ops.dar ? 'dar' : '';
    document.body.classList.toggle('dar', !!ops.dar);
    menuIsaretle();
    window.scrollTo(0, 0);
    const bekle = setTimeout(() => { if (no === gezinti.no) icerik.innerHTML = '<div class="bos">Yükleniyor…</div>'; }, 300);
    try { await fn(...m.slice(1)); clearTimeout(bekle); } catch (e) {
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
      <img class="giris-logo" src="icons/logo-beyaz.webp" alt="Barbossa Marine &amp; Yacht" width="96" height="170">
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

// ------------------------------------------------------------------
// Başlat
// ------------------------------------------------------------------
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
sb.auth.onAuthStateChange((olay) => { if (olay === 'SIGNED_OUT' && D.ben) cikis(); });
(async () => {
  await profilYukle();
  if (D.ben) pushSessizYenile();
  rota();
})();
