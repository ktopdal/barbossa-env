// Barbossa ENV - ana uygulama (derleme gerektirmez)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';
import { SUPABASE_URL, SUPABASE_ANON_KEY, VAPID_PUBLIC_KEY, GIRIS_ALANI, PARA_BIRIMI } from './config.js';
import { gorNakit } from './nakit.js';

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, storageKey: 'barbossa-env-oturum' },
});

// ------------------------------------------------------------------
// Durum ve yardımcılar
// ------------------------------------------------------------------
const D = { ben: null, gruplar: [], sayfalar: [], kanal: null };
const $ = (s, k = document) => k.querySelector(s);
const $$ = (s, k = document) => [...k.querySelectorAll(s)];
const icerik = $('#icerik');

const DURUMLAR = {
  talep: 'Talep',
  siparis: 'Sipariş verildi',
  alindi: 'Alındı',
  takildi: 'Takıldı',
  gerek_yok: 'Gerek yok',
};
const ROL_ADI = { yonetici: 'Yönetici', satinalma: 'Satınalma', usta: 'Usta' };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sayiFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const para = (n, birim = PARA_BIRIMI) => (n == null || n === '' ? '–' : sayiFmt.format(Number(n)) + (birim ? ' ' + birim : ''));
const adetFmt = (n) => (n == null ? '' : new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 }).format(Number(n)));
const tarih = (t) => new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const rozet = (d) => `<span class="rozet d-${d}">${esc(DURUMLAR[d] || d)}</span>`;
const yetkili = () => D.ben && ['yonetici', 'satinalma'].includes(D.ben.rol);
const yonetici = () => D.ben?.rol === 'yonetici';
const trKucuk = (s) => String(s ?? '').toLocaleLowerCase('tr-TR');
const sayiOku = (s) => {
  s = String(s ?? '').trim();
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
};

let bildirimZaman;
function bildir(metin, hata = false) {
  const b = $('#bildirim');
  b.textContent = metin;
  b.className = hata ? 'hata' : '';
  b.hidden = false;
  clearTimeout(bildirimZaman);
  bildirimZaman = setTimeout(() => (b.hidden = true), hata ? 5000 : 2500);
}
function hataVarsa(error) {
  if (error) {
    console.error(error);
    bildir(error.message || String(error), true);
    throw error;
  }
}
function baslik(m, geri = true) {
  $('#baslik').textContent = m;
  $('#geri').hidden = !geri;
  document.title = m === 'Barbossa ENV' ? m : `${m} · Barbossa ENV`;
}

function modal(html, hazir) {
  const arka = document.createElement('div');
  arka.className = 'modal-arka';
  arka.innerHTML = `<div class="modal">${html}</div>`;
  const kapat = () => arka.remove();
  arka.addEventListener('click', (e) => { if (e.target === arka || e.target.closest('[data-kapat]')) kapat(); });
  document.body.appendChild(arka);
  hazir?.(arka.firstElementChild, kapat);
  return kapat;
}

// ------------------------------------------------------------------
// Oturum
// ------------------------------------------------------------------
async function profilYukle() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) { D.ben = null; return null; }
  const { data, error } = await sb.from('profiller').select('*').eq('id', session.user.id).maybeSingle();
  if (error || !data || data.kilitli) {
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

async function sayfalarYukle() {
  const s = await sb.from('sayfalar').select('*').order('sira').order('id');
  D.sayfalar = s.data || [];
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
// Uygulamaya geri dönüldüğünde de kontrol et (realtime kopmuş olabilir)
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !D.ben) return;
  const { data } = await sb.from('profiller').select('kilitli').eq('id', D.ben.id).maybeSingle();
  if (!data || data.kilitli) cikis('Hesabınız kilitlendi. Yöneticinizle görüşün.');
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
  $('#menu-btn').hidden = true;
  $('#menu').hidden = true;
  if (mesaj) sessionStorage.setItem('cikis-mesaji', mesaj);
  location.hash = '#/giris';
  rota();
}

function menuKur() {
  $('#menu-btn').hidden = false;
  const m = $('#menu');
  m.innerHTML = `
    <div class="kim">${esc(D.ben.ad_soyad || D.ben.kullanici_adi)} · ${ROL_ADI[D.ben.rol]}</div>
    <a href="#/">Ana sayfa</a>
    <a href="#/talep-ac">Talep aç</a>
    <a href="#/talepler">Talepler</a>
    ${yetkili() ? '<a href="#/satinalma">Satınalma</a>' : ''}
    ${yonetici() ? '<a href="#/nakit">Nakit ve maliyet</a>' : ''}
    ${yonetici() ? '<a href="#/yonetim">Yönetim</a>' : ''}
    <a href="#/kurulum">Kurulum ve bildirimler</a>
    <button id="cikis-btn">Çıkış yap</button>`;
  $('#cikis-btn').onclick = () => cikis();
}
$('#menu-btn').onclick = (e) => { e.stopPropagation(); $('#menu').hidden = !$('#menu').hidden; };
document.addEventListener('click', (e) => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });
$('#geri').onclick = () => (history.length > 1 ? history.back() : (location.hash = '#/'));

// ------------------------------------------------------------------
// Yönlendirme (eklenebilir bölümler: ROTALAR'a yeni satır eklemek yeterli)
// ------------------------------------------------------------------
const ROTALAR = [
  [/^#\/giris$/, gorGiris, { acik: true }],
  [/^#\/?$/, gorAna],
  [/^#\/sayfa\/(\d+)$/, gorSayfa],
  [/^#\/talep-ac(?:\?(.*))?$/, gorTalepAc],
  [/^#\/talepler(?:\?(.*))?$/, gorTalepler],
  [/^#\/talep\/(\d+)$/, gorTalep],
  [/^#\/satinalma(?:\/(\w+))?$/, gorSatinalma, { yetki: yetkili }],
  [/^#\/yonetim(?:\/(\w+))?$/, gorYonetim, { yetki: yonetici }],
  [/^#\/nakit(?:\/(\w+))?(?:\/(\d+))?$/, (s, a) => gorNakit({ sb, D, $, $$, icerik, esc, baslik, bildir, hataVarsa, modal, sayiOku }, s, a), { yetki: yonetici }],
  [/^#\/kurulum$/, gorKurulum, { acik: true }],
];

async function rota() {
  const h = location.hash || '#/';
  for (const [re, fn, ops = {}] of ROTALAR) {
    const m = h.match(re);
    if (!m) continue;
    if (!ops.acik && !D.ben) { location.hash = '#/giris'; return; }
    if (ops.yetki && !ops.yetki()) { location.hash = '#/'; return; }
    window.scrollTo(0, 0);
    try { await fn(...m.slice(1)); } catch (e) { console.error(e); icerik.innerHTML = `<div class="bos">Bir hata oluştu: ${esc(e.message)}</div>`; }
    return;
  }
  location.hash = '#/';
}
window.addEventListener('hashchange', rota);

// ------------------------------------------------------------------
// Giriş
// ------------------------------------------------------------------
async function gorGiris() {
  if (D.ben) { location.hash = '#/'; return; }
  baslik('Barbossa ENV', false);
  const mesaj = sessionStorage.getItem('cikis-mesaji');
  sessionStorage.removeItem('cikis-mesaji');
  icerik.innerHTML = `
    <form class="giris kart" id="giris-form">
      <img src="icons/icon-192.png" alt="">
      ${mesaj ? `<p class="ipucu">${esc(mesaj)}</p>` : ''}
      <label for="g-ad">Kullanıcı adı</label>
      <input id="g-ad" autocomplete="username" autocapitalize="none" autocorrect="off" required>
      <label for="g-sifre">Şifre</label>
      <div class="sifre-kutu"><input id="g-sifre" type="text" autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false" required>
        <button type="button" id="g-goz" aria-label="Şifreyi gizle" aria-pressed="true"></button></div>
      <div class="ara"></div>
      <button class="btn tam">Giriş yap</button>
      <p class="soluk">Kullanıcı adı ve şifrenizi yöneticiniz verir.</p>
      <p class="soluk"><a href="#/kurulum">Uygulamayı telefona kurma rehberi</a></p>
    </form>`;
  // Göz: varsayılan açık (yazılan görünür), dokununca gizler
  const goz = $('#g-goz'), sifre = $('#g-sifre');
  const gozCiz = () => {
    const acik = sifre.type === 'text';
    goz.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${acik ? '' : '<path d="M4 4l16 16"/>'}</svg>`;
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
    const { error } = await sb.auth.signInWithPassword({ email: `${ad}@${GIRIS_ALANI}`, password: $('#g-sifre').value });
    btn.disabled = false;
    if (error) {
      bildir(/banned/i.test(error.message) ? 'Hesabınız kilitli. Yöneticinizle görüşün.' : 'Kullanıcı adı veya şifre hatalı.', true);
      return;
    }
    if (await profilYukle()) { location.hash = '#/'; pushSessizYenile(); }
  };
}

// ------------------------------------------------------------------
// Ana sayfa
// ------------------------------------------------------------------
async function gorAna() {
  baslik('Barbossa ENV', false);
  await sayfalarYukle();
  const acikSay = await sb.from('talepler').select('id', { count: 'exact', head: true }).in('durum', ['talep', 'siparis', 'alindi']);
  const sayfaKart = (s) => `<a class="kart" href="#/sayfa/${s.id}">
      <h2>${esc(s.ad)}</h2>
      <div class="soluk">${s.tur === 'genel' ? 'Sarf malzemeleri' : s.tur === 'sablon' ? 'Yeni tekneler için şablon' : 'Tekne'}${s.aktif ? '' : ' · pasif'}</div></a>`;
  const genel = D.sayfalar.filter((s) => s.tur === 'genel');
  const tekneler = D.sayfalar.filter((s) => s.tur === 'tekne');
  const sablon = D.sayfalar.filter((s) => s.tur === 'sablon');
  icerik.innerHTML = `
    <div class="dugmeler" style="margin-top:0">
      <a class="btn" href="#/talep-ac" style="flex:1">+ Talep aç</a>
      <a class="btn ikincil" href="#/talepler" style="flex:1">Talepler${acikSay.count ? ` (${acikSay.count} açık)` : ''}</a>
    </div>
    ${yetkili() ? `<div class="dugmeler"><a class="btn ikincil" href="#/satinalma" style="flex:1">Satınalma</a>
      ${yonetici() ? '<a class="btn ikincil" href="#/yonetim" style="flex:1">Yönetim</a>' : ''}</div>` : ''}
    <h3 style="margin:18px 4px 8px">Tekneler</h3>
    <div class="izgara">${tekneler.map(sayfaKart).join('') || '<div class="soluk">Henüz tekne yok.</div>'}</div>
    <h3 style="margin:18px 4px 8px">Genel</h3>
    <div class="izgara">${genel.map(sayfaKart).join('')}</div>
    ${yetkili() ? `<h3 style="margin:18px 4px 8px">Şablon</h3>
      <div class="izgara">${sablon.map(sayfaKart).join('')}</div>
      <div class="ara"></div><button class="btn ikincil tam" id="yeni-tekne">+ Şablondan yeni tekne aç</button>` : ''}
    ${!window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone
      ? '<p class="ipucu" style="margin-top:16px">Uygulamayı telefona kurmak ve bildirim almak için <a href="#/kurulum">kurulum rehberine</a> bakın.</p>' : ''}`;
  $('#yeni-tekne')?.addEventListener('click', yeniTekne);
}

function yeniTekne() {
  const kaynaklar = D.sayfalar.filter((s) => s.tur !== 'genel');
  modal(`<h2>Yeni tekne</h2>
    <label>Tekne adı</label><input id="yt-ad" placeholder="Örn. Alyssa 12">
    <label>Kopyalanacak liste</label>
    <select id="yt-kaynak">${kaynaklar.map((s) => `<option value="${s.id}" ${s.tur === 'sablon' ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>
    <p class="soluk">Kalemler, adetler, tedarikçiler, fiyatlar ve paketler kopyalanır; durumlar boş başlar.</p>
    <div class="dugmeler"><button class="btn" id="yt-tamam">Oluştur</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
  (m, kapat) => {
    $('#yt-tamam', m).onclick = async () => {
      const ad = $('#yt-ad', m).value.trim();
      if (!ad) return bildir('Tekne adı yazın', true);
      const { data, error } = await sb.rpc('tekne_olustur', { p_ad: ad, p_kaynak: Number($('#yt-kaynak', m).value) });
      hataVarsa(error);
      kapat();
      bildir('Tekne oluşturuldu');
      location.hash = `#/sayfa/${data}`;
    };
  });
}

// ------------------------------------------------------------------
// Sayfa (tekne / Genel / Şablon)
// ------------------------------------------------------------------
async function gorSayfa(id) {
  id = Number(id);
  const sayfa = D.sayfalar.find((s) => s.id === id) || (await sb.from('sayfalar').select('*').eq('id', id).single()).data;
  if (!sayfa) { icerik.innerHTML = '<div class="bos">Sayfa bulunamadı.</div>'; return; }
  baslik(sayfa.ad);
  const sorgular = [
    sb.from('kalemler').select('*').eq('sayfa_id', id).order('sira').order('id'),
    sb.from('kalem_son_talep').select('kalem_id,durum'),
  ];
  if (yetkili()) {
    sorgular.push(sb.from('kalem_fiyatlari').select('kalem_id,birim_fiyat,fiyat,para_birimi'));
    sorgular.push(sb.from('sayfa_notlari').select('*').eq('sayfa_id', id).order('sira'));
    sorgular.push(sb.from('paketler').select('*').eq('sayfa_id', id).order('sira'));
  }
  const [k, st, f, n, p] = await Promise.all(sorgular);
  hataVarsa(k.error);
  const kalemler = k.data;
  const sonDurum = new Map((st.data || []).map((x) => [x.kalem_id, x.durum]));
  const fiyat = new Map((f?.data || []).map((x) => [x.kalem_id, x]));
  const notlar = n?.data || [];
  const paketler = p?.data || [];

  let sekme = sessionStorage.getItem('sayfa-sekme') || 'liste';
  if (!yetkili()) sekme = 'liste';
  let arama = '';

  const ciz = () => {
    const sekmeHtml = yetkili() ? `<div class="sekmeler">
      ${[['liste', 'Malzeme listesi'], ['notlar', `Notlar (${notlar.length})`], ['paketler', `Paketler (${paketler.length})`], ['ayar', 'Sayfa ayarları']]
        .map(([k2, a]) => `<button data-sekme="${k2}" class="${sekme === k2 ? 'secili' : ''}">${a}</button>`).join('')}</div>` : '';
    let govde = '';
    if (sekme === 'liste') govde = listeHtml();
    else if (sekme === 'notlar') govde = notlarHtml();
    else if (sekme === 'paketler') govde = paketHtml(paketler);
    else govde = ayarHtml();
    icerik.innerHTML = sekmeHtml + govde;
    $$('[data-sekme]').forEach((b) => (b.onclick = () => { sekme = b.dataset.sekme; sessionStorage.setItem('sayfa-sekme', sekme); ciz(); }));
    baglaListe();
  };

  const listeHtml = () => {
    const q = trKucuk(arama);
    const filtre = kalemler.filter((x) => !q || trKucuk(`${x.urun} ${x.aciklama} ${x.tedarikci} ${x.kod} ${x.tedarikci_kodu}`).includes(q));
    const gruplar = D.gruplar.filter((g) => filtre.some((x) => x.grup_id === g.id));
    let genelToplam = 0;
    const html = gruplar.map((g) => {
      const ks = filtre.filter((x) => x.grup_id === g.id);
      const toplam = ks.reduce((t, x) => t + (Number(fiyat.get(x.id)?.fiyat) || 0), 0);
      genelToplam += toplam;
      return `<details class="grup" ${q || gruplar.length === 1 ? 'open' : ''}>
        <summary><span>${esc(g.ad)} <span class="soluk">(${ks.length})</span></span>${yetkili() ? `<span class="fiyat">${para(toplam)}</span>` : ''}</summary>
        <div class="liste">${ks.map((x) => `
          <div class="kalem" data-kalem="${x.id}">
            <div class="esnek">
              <div class="ad">${esc(x.urun)}</div>
              <div class="soluk">${esc([x.aciklama, x.tedarikci, x.tedarikci_kodu].filter(Boolean).join(' · '))}</div>
              ${x.durum ? `<div class="soluk">Not: ${esc(x.durum)}</div>` : ''}
            </div>
            <div class="sag">
              <div>${adetFmt(x.adet)} ${esc(x.birim)}</div>
              ${yetkili() ? `<div class="fiyat soluk">${fiyat.get(x.id)?.birim_fiyat != null ? `${para(fiyat.get(x.id).birim_fiyat)} × ${adetFmt(x.adet)} = ` : ''}${para(fiyat.get(x.id)?.fiyat)}</div>` : ''}
              ${sonDurum.get(x.id) ? rozet(sonDurum.get(x.id)) : ''}
            </div>
          </div>`).join('')}</div></details>`;
    }).join('');
    return `<input class="arama" id="arama" type="search" placeholder="Kalem ara…" value="${esc(arama)}">
      ${yetkili() ? `<div class="kart satir"><div class="esnek"><b>Toplam${q ? ' (filtreli)' : ''}</b><div class="soluk">${filtre.length} kalem</div></div><b>${para(genelToplam)}</b></div>` : ''}
      ${html || '<div class="bos">Bu sayfada görebileceğiniz kalem yok.</div>'}
      ${yetkili() ? '<button class="btn ikincil tam" id="kalem-ekle">+ Kalem ekle</button>' : ''}`;
  };

  const notlarHtml = () => `<div class="kart"><table>
      <tr><th>Kalem</th><th>Detay</th><th>Durum notu</th></tr>
      ${notlar.map((x) => `<tr data-not="${x.id}"><td>${esc(x.kalem)}</td><td>${esc(x.detay)}</td><td>${esc(x.durum_notu)}</td></tr>`).join('')}
    </table></div><button class="btn ikincil tam" id="not-ekle">+ Not ekle</button>`;

  const ayarHtml = () => `<div class="kart">
      <label>Sayfa adı</label><input id="s-ad" value="${esc(sayfa.ad)}">
      <label class="satir"><input type="checkbox" id="s-aktif" ${sayfa.aktif ? 'checked' : ''}> Aktif (pasif sayfalar ustalara görünmez)</label>
      <label>Sıra</label><input id="s-sira" type="number" value="${sayfa.sira}">
      <div class="dugmeler"><button class="btn" id="s-kaydet">Kaydet</button>
      ${sayfa.tur === 'tekne' && yonetici() ? '<button class="btn tehlike" id="s-sil">Sayfayı sil</button>' : ''}</div></div>`;

  const baglaListe = () => {
    const a = $('#arama');
    if (a) a.oninput = () => { arama = a.value; const pos = a.selectionStart; ciz(); const b = $('#arama'); b.focus(); b.setSelectionRange(pos, pos); };
    $$('[data-kalem]').forEach((el) => (el.onclick = () => {
      const x = kalemler.find((y) => y.id === Number(el.dataset.kalem));
      if (yetkili()) kalemDuzenle(x, fiyat.get(x.id), sayfa, () => gorSayfa(id));
      else if (sayfa.tur !== 'sablon') location.hash = `#/talep-ac?sayfa=${id}&kalem=${x.id}`;
    }));
    $('#kalem-ekle')?.addEventListener('click', () => kalemDuzenle(null, null, sayfa, () => gorSayfa(id)));
    $('#not-ekle')?.addEventListener('click', () => notDuzenle(null, id, () => gorSayfa(id)));
    $$('[data-not]').forEach((el) => (el.onclick = () => notDuzenle(notlar.find((x) => x.id === Number(el.dataset.not)), id, () => gorSayfa(id))));
    paketBagla(paketler, id, () => gorSayfa(id));
    $('#s-kaydet')?.addEventListener('click', async () => {
      const { error } = await sb.from('sayfalar').update({
        ad: $('#s-ad').value.trim() || sayfa.ad, aktif: $('#s-aktif').checked, sira: Number($('#s-sira').value) || 0,
      }).eq('id', id);
      hataVarsa(error);
      await sayfalarYukle();
      bildir('Kaydedildi');
      gorSayfa(id);
    });
    $('#s-sil')?.addEventListener('click', async () => {
      if (!confirm(`"${sayfa.ad}" ve tüm kalemleri silinsin mi? Bu geri alınamaz.`)) return;
      const { error } = await sb.from('sayfalar').delete().eq('id', id);
      if (error) return bildir('Silinemedi: bu sayfada talepler var. Bunun yerine pasif yapın.', true);
      await sayfalarYukle();
      location.hash = '#/';
    });
  };
  ciz();
}

function kalemDuzenle(x, f, sayfa, sonra) {
  const yeni = !x;
  x = x || { urun: '', aciklama: '', adet: 1, birim: 'AD', tedarikci: '', tedarikci_kodu: '', durum: '', grup_id: D.gruplar[0]?.id };
  modal(`<h2>${yeni ? 'Yeni kalem' : esc(x.urun)}</h2>
    <label>Ürün grubu</label><select id="k-grup">${D.gruplar.map((g) => `<option value="${g.id}" ${g.id === x.grup_id ? 'selected' : ''}>${esc(g.ad)}</option>`).join('')}</select>
    <label>Ürün</label><input id="k-urun" value="${esc(x.urun)}">
    <label>Açıklama</label><input id="k-acik" value="${esc(x.aciklama)}">
    <div class="satir"><div class="esnek"><label>Adet</label><input id="k-adet" inputmode="decimal" value="${esc(adetFmt(x.adet))}"></div>
      <div class="esnek"><label>Birim</label><input id="k-birim" value="${esc(x.birim)}"></div></div>
    <div class="satir"><div class="esnek"><label>Tedarikçi</label><input id="k-ted" value="${esc(x.tedarikci)}"></div>
      <div class="esnek"><label>Tedarikçi kodu</label><input id="k-kod" value="${esc(x.tedarikci_kodu)}"></div></div>
    <div class="satir"><div class="esnek"><label>Birim fiyat</label><input id="k-bfiyat" inputmode="decimal" value="${f?.birim_fiyat != null ? esc(String(f.birim_fiyat).replace('.', ',')) : ''}"></div>
      <div class="esnek"><label>Toplam (adet × birim)</label><input id="k-toplam" disabled value="${para(f?.fiyat)}"></div></div>
    <label>Not / durum</label><input id="k-durum" value="${esc(x.durum)}">
    <div class="dugmeler">
      <button class="btn" id="k-kaydet">Kaydet</button>
      ${!yeni && sayfa.tur !== 'sablon' ? '<button class="btn ikincil" id="k-talep">Talep aç</button>' : ''}
      ${!yeni ? '<button class="btn tehlike" id="k-sil">Sil</button>' : ''}
      <button class="btn ikincil" data-kapat>Vazgeç</button>
    </div>`,
  (m, kapat) => {
    const toplamGoster = () => {
      const a = sayiOku($('#k-adet', m).value); const b = sayiOku($('#k-bfiyat', m).value);
      $('#k-toplam', m).value = b == null ? para(f?.fiyat) : para((a || 0) * b);
    };
    $('#k-adet', m).oninput = toplamGoster; $('#k-bfiyat', m).oninput = toplamGoster;
    $('#k-kaydet', m).onclick = async () => {
      const kayit = {
        sayfa_id: sayfa.id, grup_id: Number($('#k-grup', m).value), urun: $('#k-urun', m).value.trim(),
        aciklama: $('#k-acik', m).value.trim(), adet: sayiOku($('#k-adet', m).value), birim: $('#k-birim', m).value.trim(),
        tedarikci: $('#k-ted', m).value.trim(), tedarikci_kodu: $('#k-kod', m).value.trim(), durum: $('#k-durum', m).value.trim(),
      };
      if (!kayit.urun) return bildir('Ürün adı gerekli', true);
      let kid = x.id;
      if (yeni) {
        kayit.sira = 100000;
        const r = await sb.from('kalemler').insert(kayit).select('id').single();
        hataVarsa(r.error);
        kid = r.data.id;
      } else {
        hataVarsa((await sb.from('kalemler').update(kayit).eq('id', kid)).error);
      }
      const bf = sayiOku($('#k-bfiyat', m).value);
      if (bf != null || f) hataVarsa((await sb.from('kalem_fiyatlari').upsert({ kalem_id: kid, birim_fiyat: bf, fiyat: bf == null ? null : (kayit.adet || 0) * bf })).error);
      kapat();
      bildir('Kaydedildi');
      sonra();
    };
    $('#k-talep', m)?.addEventListener('click', () => { kapat(); location.hash = `#/talep-ac?sayfa=${sayfa.id}&kalem=${x.id}`; });
    $('#k-sil', m)?.addEventListener('click', async () => {
      if (!confirm('Kalem silinsin mi?')) return;
      hataVarsa((await sb.from('kalemler').delete().eq('id', x.id)).error);
      kapat();
      sonra();
    });
  });
}

function notDuzenle(x, sayfaId, sonra) {
  const yeni = !x;
  x = x || { kalem: '', detay: '', durum_notu: '' };
  modal(`<h2>${yeni ? 'Yeni not' : 'Not'}</h2>
    <label>Kalem</label><input id="n-kalem" value="${esc(x.kalem)}">
    <label>Detay</label><input id="n-detay" value="${esc(x.detay)}">
    <label>Durum notu</label><input id="n-durum" value="${esc(x.durum_notu)}">
    <div class="dugmeler"><button class="btn" id="n-kaydet">Kaydet</button>
    ${yeni ? '' : '<button class="btn tehlike" id="n-sil">Sil</button>'}<button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
  (m, kapat) => {
    $('#n-kaydet', m).onclick = async () => {
      const k = { sayfa_id: sayfaId, kalem: $('#n-kalem', m).value.trim(), detay: $('#n-detay', m).value.trim(), durum_notu: $('#n-durum', m).value.trim() };
      if (!k.kalem) return bildir('Kalem adı gerekli', true);
      hataVarsa((yeni ? await sb.from('sayfa_notlari').insert({ ...k, sira: 10000 }) : await sb.from('sayfa_notlari').update(k).eq('id', x.id)).error);
      kapat(); sonra();
    };
    $('#n-sil', m)?.addEventListener('click', async () => { hataVarsa((await sb.from('sayfa_notlari').delete().eq('id', x.id)).error); kapat(); sonra(); });
  });
}

// Paketler (sayfa ve satınalma ekranında ortak)
function paketHtml(paketler) {
  const temel = paketler.filter((p) => !p.opsiyonel);
  const ops = paketler.filter((p) => p.opsiyonel);
  const toplam = temel.reduce((t, p) => t + (Number(p.fiyat) || 0), 0) + ops.filter((p) => p.secili).reduce((t, p) => t + (Number(p.fiyat) || 0), 0);
  const satir = (p) => `<tr>
      <td>${p.opsiyonel ? `<input type="checkbox" data-paket-sec="${p.id}" ${p.secili ? 'checked' : ''}> ` : ''}<span data-paket="${p.id}" style="cursor:pointer">${esc(p.ad)}</span></td>
      <td class="sayi">${p.fiyat != null ? para(p.fiyat, p.para_birimi) : esc(p.fiyat_metin || '–')}</td></tr>`;
  return `<div class="kart"><h3>Paket</h3><table>${temel.map(satir).join('')}</table></div>
    <div class="kart"><h3>İlave opsiyonel ürünler</h3><p class="soluk">İşaretlenenler toplama eklenir.</p><table>${ops.map(satir).join('')}</table></div>
    <div class="kart satir"><b class="esnek">Toplam</b><b>${para(toplam, 'EUR')}</b></div>
    <button class="btn ikincil tam" data-paket-ekle>+ Paket / opsiyon ekle</button>`;
}
function paketBagla(paketler, sayfaId, sonra) {
  $$('[data-paket-sec]').forEach((c) => (c.onchange = async () => {
    hataVarsa((await sb.from('paketler').update({ secili: c.checked }).eq('id', Number(c.dataset.paketSec))).error);
    sonra();
  }));
  const duzenle = (p) => {
    const yeni = !p;
    p = p || { ad: '', fiyat: null, para_birimi: 'EUR', opsiyonel: true };
    modal(`<h2>${yeni ? 'Yeni paket / opsiyon' : esc(p.ad)}</h2>
      <label>Ad</label><input id="p-ad" value="${esc(p.ad)}">
      <div class="satir"><div class="esnek"><label>Fiyat</label><input id="p-fiyat" inputmode="decimal" value="${p.fiyat != null ? esc(String(p.fiyat).replace('.', ',')) : ''}"></div>
      <div class="esnek"><label>Para birimi</label><input id="p-pb" value="${esc(p.para_birimi)}"></div></div>
      <label class="satir"><input type="checkbox" id="p-ops" ${p.opsiyonel ? 'checked' : ''}> Opsiyonel</label>
      <div class="dugmeler"><button class="btn" id="p-kaydet">Kaydet</button>${yeni ? '' : '<button class="btn tehlike" id="p-sil">Sil</button>'}
      <button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
    (m, kapat) => {
      $('#p-kaydet', m).onclick = async () => {
        const fv = sayiOku($('#p-fiyat', m).value);
        const k = { sayfa_id: sayfaId, ad: $('#p-ad', m).value.trim(), fiyat: fv, fiyat_metin: fv == null ? '' : $('#p-fiyat', m).value.trim(),
          para_birimi: $('#p-pb', m).value.trim() || 'EUR', opsiyonel: $('#p-ops', m).checked };
        if (!k.ad) return bildir('Ad gerekli', true);
        hataVarsa((yeni ? await sb.from('paketler').insert({ ...k, sira: 1000 }) : await sb.from('paketler').update(k).eq('id', p.id)).error);
        kapat(); sonra();
      };
      $('#p-sil', m)?.addEventListener('click', async () => { hataVarsa((await sb.from('paketler').delete().eq('id', p.id)).error); kapat(); sonra(); });
    });
  };
  $$('[data-paket]').forEach((el) => (el.onclick = () => duzenle(paketler.find((x) => x.id === Number(el.dataset.paket)))));
  $('[data-paket-ekle]')?.addEventListener('click', () => duzenle(null));
}

// ------------------------------------------------------------------
// Talep aç: 3 adım
// ------------------------------------------------------------------
async function gorTalepAc(qs) {
  baslik('Talep aç');
  await sayfalarYukle();
  const p = new URLSearchParams(qs || '');
  const t = { sayfa: Number(p.get('sayfa')) || null, kalem: null, yeniAd: '', grup: null, adet: '', birim: 'AD', not: '', foto: null };
  let adim = 1;
  let kalemler = [];
  const secilebilir = D.sayfalar.filter((s) => s.tur !== 'sablon' && s.aktif);
  const benimGruplar = D.gruplar; // RLS ustaya zaten sadece kendi gruplarını döndürür

  if (p.get('kalem')) {
    const r = await sb.from('kalemler').select('*').eq('id', Number(p.get('kalem'))).maybeSingle();
    if (r.data) { t.sayfa = r.data.sayfa_id; t.kalem = r.data; t.birim = r.data.birim || 'AD'; adim = 3; }
  } else if (t.sayfa) adim = 2;

  const kalemYukle = async () => {
    const r = await sb.from('kalemler').select('*').eq('sayfa_id', t.sayfa).order('sira');
    kalemler = r.data || [];
  };
  if (adim === 2) await kalemYukle();

  const ust = () => `<div class="adimlar">${[1, 2, 3].map((i) => `<span class="${i <= adim ? 'tamam' : ''}"></span>`).join('')}</div>`;
  const sayfaAd = () => D.sayfalar.find((s) => s.id === t.sayfa)?.ad || '';

  const ciz = () => {
    if (adim === 1) {
      icerik.innerHTML = `${ust()}<h2>1. Nerede kullanılacak?</h2>
        <div class="izgara">${secilebilir.map((s) => `<button class="kart btn ikincil" data-s="${s.id}" style="text-align:left">
          <b>${esc(s.ad)}</b><div class="soluk">${s.tur === 'genel' ? 'Genel / sarf' : 'Tekne'}</div></button>`).join('')}</div>`;
      $$('[data-s]').forEach((b) => (b.onclick = async () => { t.sayfa = Number(b.dataset.s); t.kalem = null; await kalemYukle(); adim = 2; ciz(); }));
    } else if (adim === 2) {
      icerik.innerHTML = `${ust()}<h2>2. Hangi kalem?</h2><p class="soluk">${esc(sayfaAd())}</p>
        <input class="arama" id="ta-ara" type="search" placeholder="Listede ara…">
        <div id="ta-liste"></div>
        <div class="kart"><h3>Listede yok mu?</h3>
          <label>Yeni kalem adı</label><input id="ta-yeni" value="${esc(t.yeniAd)}" placeholder="Sadece adını yazın">
          <label>Ürün grubu</label><select id="ta-grup">${benimGruplar.map((g) => `<option value="${g.id}" ${g.id === t.grup ? 'selected' : ''}>${esc(g.ad)}</option>`).join('')}</select>
          <div class="ara"></div><button class="btn tam" id="ta-yeni-btn">Yeni kalemle devam et</button>
          <p class="soluk">Yeni kalem satınalma onaylayınca listeye eklenir.</p></div>
        <button class="btn ikincil tam" id="ta-geri">‹ Geri</button>`;
      const liste = () => {
        const q = trKucuk($('#ta-ara').value);
        const f = kalemler.filter((x) => !q || trKucuk(`${x.urun} ${x.aciklama}`).includes(q)).slice(0, q ? 80 : 40);
        $('#ta-liste').innerHTML = `<div class="liste" style="border-radius:12px;margin-bottom:10px">${f.map((x) => `<div class="kalem" data-k="${x.id}">
          <div class="esnek"><div class="ad">${esc(x.urun)}</div><div class="soluk">${esc([x.aciklama, D.gruplar.find((g) => g.id === x.grup_id)?.ad].filter(Boolean).join(' · '))}</div></div>
          <div class="soluk">${adetFmt(x.adet)} ${esc(x.birim)}</div></div>`).join('') || '<div class="bos">Sonuç yok</div>'}
          ${!q && kalemler.length > 40 ? '<div class="soluk" style="padding:10px 14px">Daha fazlası için arayın…</div>' : ''}</div>`;
        $$('[data-k]').forEach((el) => (el.onclick = () => {
          t.kalem = kalemler.find((x) => x.id === Number(el.dataset.k)); t.yeniAd = ''; t.birim = t.kalem.birim || 'AD'; adim = 3; ciz();
        }));
      };
      $('#ta-ara').oninput = liste;
      liste();
      $('#ta-yeni-btn').onclick = () => {
        t.yeniAd = $('#ta-yeni').value.trim();
        t.grup = Number($('#ta-grup').value);
        if (!t.yeniAd) return bildir('Kalem adını yazın', true);
        if (!t.grup) return bildir('Size atanmış ürün grubu yok', true);
        t.kalem = null; adim = 3; ciz();
      };
      $('#ta-geri').onclick = () => { adim = 1; ciz(); };
    } else {
      icerik.innerHTML = `${ust()}<h2>3. Adet ve ayrıntı</h2>
        <div class="kart"><b>${esc(t.kalem ? t.kalem.urun : t.yeniAd)}</b> ${t.kalem ? '' : '<span class="rozet d-yeni">Yeni kalem</span>'}
          <div class="soluk">${esc(sayfaAd())}${t.kalem?.aciklama ? ' · ' + esc(t.kalem.aciklama) : ''}</div></div>
        <div class="satir"><div class="esnek"><label>Adet *</label><input id="ta-adet" inputmode="decimal" value="${esc(t.adet)}" required></div>
          <div class="esnek"><label>Birim</label><input id="ta-birim" value="${esc(t.birim)}"></div></div>
        <label>Not (isteğe bağlı)</label><textarea id="ta-not">${esc(t.not)}</textarea>
        <label>Fotoğraf (isteğe bağlı)</label><input id="ta-foto" type="file" accept="image/*">
        <img id="ta-onizleme" class="foto" hidden>
        <div class="ara"></div>
        <button class="btn tam" id="ta-gonder">Talebi gönder</button>
        <div class="ara"></div><button class="btn ikincil tam" id="ta-geri">‹ Geri</button>`;
      $('#ta-adet').focus();
      $('#ta-foto').onchange = async (e) => {
        const dosya = e.target.files[0];
        if (!dosya) return;
        t.foto = await fotoKucult(dosya);
        const o = $('#ta-onizleme'); o.src = URL.createObjectURL(t.foto); o.hidden = false;
      };
      $('#ta-geri').onclick = async () => { if (!kalemler.length) await kalemYukle(); adim = 2; ciz(); };
      $('#ta-gonder').onclick = async (e) => {
        const adet = sayiOku($('#ta-adet').value);
        if (!adet || adet <= 0) return bildir('Adet girin', true);
        e.target.disabled = true;
        try {
          let foto_yolu = null;
          if (t.foto) {
            foto_yolu = `${D.ben.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
            const up = await sb.storage.from('talep-fotolari').upload(foto_yolu, t.foto, { contentType: 'image/jpeg' });
            hataVarsa(up.error);
          }
          const kayit = {
            sayfa_id: t.sayfa, grup_id: t.kalem ? t.kalem.grup_id : t.grup, kalem_id: t.kalem?.id ?? null,
            yeni_kalem_adi: t.kalem ? null : t.yeniAd, adet, birim: $('#ta-birim').value.trim() || 'AD',
            notlar: $('#ta-not').value.trim(), foto_yolu, olusturan: D.ben.id,
          };
          const r = await sb.from('talepler').insert(kayit).select('id').single();
          hataVarsa(r.error);
          bildir('Talep gönderildi');
          location.hash = `#/talep/${r.data.id}`;
        } catch { e.target.disabled = false; }
      };
    }
  };
  ciz();
}

// Fotoğrafı en fazla 1600 px JPEG'e küçült (mobil veri için)
async function fotoKucult(dosya) {
  try {
    const bmp = await createImageBitmap(dosya);
    const o = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * o); c.height = Math.round(bmp.height * o);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
  } catch {
    return dosya;
  }
}

// ------------------------------------------------------------------
// Talepler
// ------------------------------------------------------------------
async function gorTalepler(qs) {
  baslik('Talepler');
  const p = new URLSearchParams(qs || '');
  let durum = p.get('durum') || 'acik';
  let sayfa = p.get('sayfa') || '';
  const ciz = async () => {
    let q = sb.from('talep_listesi').select('*').order('guncelleme', { ascending: false }).limit(300);
    if (durum === 'acik') q = q.in('durum', ['talep', 'siparis', 'alindi']);
    else if (durum === 'benim') q = q.eq('olusturan', D.ben.id);
    else if (durum === 'yeni') q = q.is('kalem_id', null).neq('durum', 'gerek_yok');
    else if (durum !== 'hepsi') q = q.eq('durum', durum);
    if (sayfa) q = q.eq('sayfa_id', Number(sayfa));
    const { data, error } = await q;
    hataVarsa(error);
    const sekmeler = [['acik', 'Açık'], ['talep', 'Talep'], ['siparis', 'Sipariş'], ['alindi', 'Alındı'], ['takildi', 'Takıldı'], ['gerek_yok', 'Gerek yok'],
      ['benim', 'Benim'], ...(yetkili() ? [['yeni', 'Yeni kalem']] : []), ['hepsi', 'Hepsi']];
    icerik.innerHTML = `<div class="sekmeler">${sekmeler.map(([k, a]) => `<button data-d="${k}" class="${durum === k ? 'secili' : ''}">${a}</button>`).join('')}</div>
      <select id="tl-sayfa" style="margin-bottom:10px"><option value="">Tüm sayfalar</option>
        ${D.sayfalar.filter((s) => s.tur !== 'sablon').map((s) => `<option value="${s.id}" ${String(s.id) === sayfa ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>
      ${data.map(talepKart).join('') || '<div class="bos">Talep yok.</div>'}
      <a class="btn tam" href="#/talep-ac">+ Talep aç</a>`;
    $$('[data-d]').forEach((b) => (b.onclick = () => { durum = b.dataset.d; ciz(); }));
    $('#tl-sayfa').onchange = (e) => { sayfa = e.target.value; ciz(); };
  };
  await ciz();
}

const talepKart = (t) => `<a class="kart" href="#/talep/${t.id}">
  <div class="satir"><div class="esnek"><b>${esc(t.urun)}</b> ${t.kalem_id ? '' : '<span class="rozet d-yeni">Yeni kalem</span>'}</div>${rozet(t.durum)}</div>
  <div class="soluk">${adetFmt(t.adet)} ${esc(t.birim)} · ${esc(t.sayfa_ad)} · ${esc(t.grup_ad)}</div>
  <div class="soluk">${esc(t.olusturan_ad_soyad || t.olusturan_adi)} · ${tarih(t.olusturma)}${t.tedarikci_ad ? ' · ' + esc(t.tedarikci_ad) : ''}</div></a>`;

async function gorTalep(id) {
  id = Number(id);
  baslik('Talep');
  const [t, h, f] = await Promise.all([
    sb.from('talep_listesi').select('*').eq('id', id).maybeSingle(),
    sb.from('talep_hareketleri').select('*').eq('talep_id', id).order('zaman'),
    yetkili() ? sb.from('talep_fiyatlari').select('*').eq('talep_id', id).maybeSingle() : Promise.resolve({ data: null }),
  ]);
  if (!t.data) { icerik.innerHTML = '<div class="bos">Talep bulunamadı veya görme yetkiniz yok.</div>'; return; }
  const x = t.data;
  // Hareketteki kişilerin adları
  const kisiler = new Map();
  {
    const ids = [...new Set(h.data.map((y) => y.kullanici_id).filter(Boolean))];
    if (ids.length) (await sb.from('profiller').select('id,kullanici_adi,ad_soyad').in('id', ids)).data?.forEach((k) => kisiler.set(k.id, k.ad_soyad || k.kullanici_adi));
  }
  kisiler.set(x.olusturan, x.olusturan_ad_soyad || x.olusturan_adi);
  kisiler.set(D.ben.id, D.ben.ad_soyad || D.ben.kullanici_adi);

  // Talebe birim fiyat girilmemişse listedeki birim fiyat önerilir
  if (yetkili() && f.data?.birim_fiyat == null && x.kalem_id) {
    const kf = (await sb.from('kalem_fiyatlari').select('birim_fiyat').eq('kalem_id', x.kalem_id).maybeSingle()).data;
    if (kf?.birim_fiyat != null) f.data = { ...(f.data || {}), birim_fiyat: kf.birim_fiyat, oneri: true };
  }
  let fotoUrl = null;
  if (x.foto_yolu) fotoUrl = (await sb.storage.from('talep-fotolari').createSignedUrl(x.foto_yolu, 3600)).data?.signedUrl;

  const ben = D.ben;
  const butonlar = [];
  if (yetkili()) {
    if (x.durum === 'talep') butonlar.push(['siparis', 'Sipariş verildi', '']);
    if (x.durum === 'siparis') butonlar.push(['alindi', 'Alındı', 'yesil']);
    if (x.durum === 'alindi') butonlar.push(['takildi', 'Takıldı', 'yesil']);
    if (!['gerek_yok', 'takildi'].includes(x.durum)) butonlar.push(['gerek_yok', 'Gerek yok', 'ikincil']);
    if (['gerek_yok', 'takildi'].includes(x.durum)) butonlar.push(['talep', 'Yeniden aç', 'ikincil']);
  } else {
    if (x.durum === 'alindi') butonlar.push(['takildi', 'Takıldı', 'yesil']);
    if (x.durum === 'talep' && x.olusturan === ben.id) butonlar.push(['gerek_yok', 'Gerek yok (iptal)', 'ikincil']);
  }

  icerik.innerHTML = `<div class="kart">
      <div class="satir"><h2 class="esnek">${esc(x.urun)}</h2>${rozet(x.durum)}</div>
      ${x.kalem_id ? '' : `<p><span class="rozet d-yeni">Yeni kalem${x.yeni_kalem_onayli ? ' · onaylandı' : ' · onay bekliyor'}</span></p>`}
      <table>
        <tr><td class="soluk">Adet</td><td>${adetFmt(x.adet)} ${esc(x.birim)}</td></tr>
        <tr><td class="soluk">Yer</td><td><a href="#/sayfa/${x.sayfa_id}">${esc(x.sayfa_ad)}</a></td></tr>
        <tr><td class="soluk">Grup</td><td>${esc(x.grup_ad)}</td></tr>
        ${x.kalem_aciklama ? `<tr><td class="soluk">Açıklama</td><td>${esc(x.kalem_aciklama)}</td></tr>` : ''}
        ${x.tedarikci_ad ? `<tr><td class="soluk">Tedarikçi</td><td>${esc(x.tedarikci_ad)}${x.tedarikci_kodu ? ' · ' + esc(x.tedarikci_kodu) : ''}</td></tr>` : ''}
        ${yetkili() ? `<tr><td class="soluk">Fiyat</td><td>${f.data?.birim_fiyat != null ? `${para(f.data.birim_fiyat)} × ${adetFmt(x.adet)} = ${para(Number(f.data.birim_fiyat) * Number(x.adet))}${f.data.oneri ? ' (liste)' : ''}` : para(f.data?.fiyat)}</td></tr>` : ''}
        ${x.notlar ? `<tr><td class="soluk">Not</td><td>${esc(x.notlar)}</td></tr>` : ''}
      </table>
      ${fotoUrl ? `<a href="${esc(fotoUrl)}" target="_blank"><img class="foto" src="${esc(fotoUrl)}" alt="Talep fotoğrafı"></a>` : ''}
    </div>
    ${butonlar.length ? `<div class="kart"><label>Açıklama (isteğe bağlı)</label><input id="tt-aciklama">
      <div class="dugmeler">${butonlar.map(([d, a, c]) => `<button class="btn ${c}" data-durum="${d}">${a}</button>`).join('')}</div></div>` : ''}
    ${yetkili() ? `<div class="kart"><h3>Satınalma bilgisi</h3>
      <div class="satir"><div class="esnek"><label>Tedarikçi</label><input id="tt-ted" value="${esc(x.tedarikci || x.tedarikci_ad || '')}"></div>
      <div class="esnek"><label>Birim fiyat</label><input id="tt-fiyat" inputmode="decimal" value="${f.data?.birim_fiyat != null ? esc(String(f.data.birim_fiyat).replace('.', ',')) : ''}"></div></div>
      <p class="soluk">Toplam = ${adetFmt(x.adet)} × birim fiyat${f.data?.oneri ? ' (birim fiyat listeden önerildi, kaydedince talebe yazılır)' : ''}</p>
      <div class="dugmeler"><button class="btn ikincil" id="tt-kaydet">Kaydet</button>
      ${!x.kalem_id ? '<button class="btn" id="tt-onay">Yeni kalemi listeye ekle</button>' : ''}</div></div>` : ''}
    <div class="kart"><h3>Geçmiş</h3><div class="zaman">
      ${h.data.map((y) => `<div>${rozet(y.durum)} <b>${esc(kisiler.get(y.kullanici_id) || '–')}</b><div class="soluk">${tarih(y.zaman)}${y.aciklama ? ' · ' + esc(y.aciklama) : ''}</div></div>`).join('')}
    </div></div>`;

  $$('[data-durum]').forEach((b) => (b.onclick = async () => {
    b.disabled = true;
    if (yetkili() && b.dataset.durum === 'siparis') await satinalmaBilgiKaydet(x, true);
    const { error } = await sb.rpc('talep_durum_degistir', { p_talep: id, p_durum: b.dataset.durum, p_aciklama: $('#tt-aciklama').value.trim() });
    if (error) { b.disabled = false; return hataVarsa(error); }
    bildir(DURUMLAR[b.dataset.durum]);
    gorTalep(id);
  }));
  $('#tt-kaydet')?.addEventListener('click', async () => { await satinalmaBilgiKaydet(x); bildir('Kaydedildi'); gorTalep(id); });
  $('#tt-onay')?.addEventListener('click', async () => {
    const ad = prompt('Listeye eklenecek kalem adı:', x.urun);
    if (ad === null) return;
    await satinalmaBilgiKaydet(x, true);
    const { error } = await sb.rpc('yeni_kalem_onayla', { p_talep: id, p_urun: ad, p_tedarikci: $('#tt-ted').value.trim() });
    hataVarsa(error);
    bildir('Kalem listeye eklendi');
    gorTalep(id);
  });
}

async function satinalmaBilgiKaydet(x, sessiz = false) {
  const ted = $('#tt-ted')?.value.trim() ?? '';
  const fv = sayiOku($('#tt-fiyat')?.value);
  const r1 = await sb.from('talepler').update({ tedarikci: ted, guncelleme: new Date().toISOString() }).eq('id', x.id);
  const r2 = await sb.from('talep_fiyatlari').upsert({ talep_id: x.id, birim_fiyat: fv, fiyat: fv == null ? null : Number(x.adet) * fv });
  if (!sessiz) { hataVarsa(r1.error); hataVarsa(r2.error); }
}

// ------------------------------------------------------------------
// Satınalma
// ------------------------------------------------------------------
// Supabase tek sorguda en fazla 1000 satır döndürür; toplamlar için hepsini sayfa sayfa çek
async function hepsiniGetir(tablo, alanlar, sira = 'id') {
  const tum = [];
  for (let bas = 0; ; bas += 1000) {
    const r = await sb.from(tablo).select(alanlar).order(sira).range(bas, bas + 999);
    if (r.error) return { data: tum, error: r.error };
    tum.push(...r.data);
    if (r.data.length < 1000) return { data: tum, error: null };
  }
}

async function gorSatinalma(sekme = 'siparis') {
  baslik('Satınalma');
  const sekmeler = [['siparis', 'Sipariş listesi'], ['maliyet', 'Maliyetler'], ['paketler', 'Paketler']];
  const ust = `<div class="sekmeler">${sekmeler.map(([k, a]) => `<button data-sek="${k}" class="${sekme === k ? 'secili' : ''}">${a}</button>`).join('')}</div>`;
  const bagla = () => $$('[data-sek]').forEach((b) => (b.onclick = () => (location.hash = `#/satinalma/${b.dataset.sek}`)));

  if (sekme === 'siparis') {
    const { data, error } = await sb.from('talep_listesi').select('*').eq('durum', 'talep').order('tedarikci');
    hataVarsa(error);
    const gruplar = new Map();
    for (const t of data) {
      const k = t.tedarikci_ad || 'Tedarikçi belirtilmemiş';
      if (!gruplar.has(k)) gruplar.set(k, []);
      gruplar.get(k).push(t);
    }
    const sirali = [...gruplar.entries()].sort((a, b) => a[0].localeCompare(b[0], 'tr'));
    icerik.innerHTML = ust + (sirali.length ? '' : '<div class="bos">Sipariş bekleyen talep yok.</div>') + sirali.map(([ted, ts], i) => `
      <div class="kart"><div class="satir"><h3 class="esnek">${esc(ted)}</h3><span class="soluk">${ts.length} kalem</span></div>
        <table>${ts.map((t) => `<tr><td><a href="#/talep/${t.id}">${esc(t.urun)}</a>${t.kalem_aciklama ? `<div class="soluk">${esc(t.kalem_aciklama)}</div>` : ''}
          <div class="soluk">${esc(t.sayfa_ad)}${t.tedarikci_kodu ? ' · Kod: ' + esc(t.tedarikci_kodu) : ''}</div></td>
          <td class="sayi">${adetFmt(t.adet)} ${esc(t.birim)}</td></tr>`).join('')}</table>
        <div class="dugmeler"><button class="btn yesil" data-wa="${i}">WhatsApp ile paylaş</button>
        <button class="btn ikincil" data-kopya="${i}">Kopyala</button>
        <button class="btn ikincil" data-hepsi="${i}">Hepsi sipariş verildi</button></div></div>`).join('');
    const metin = (i) => {
      const [ted, ts] = sirali[i];
      return `*Barbossa ENV sipariş listesi*\nTedarikçi: ${ted}\nTarih: ${new Date().toLocaleDateString('tr-TR')}\n\n` +
        ts.map((t, j) => `${j + 1}. ${t.urun}${t.kalem_aciklama ? ' (' + t.kalem_aciklama + ')' : ''}${t.tedarikci_kodu ? ' [' + t.tedarikci_kodu + ']' : ''} - ${adetFmt(t.adet)} ${t.birim}${t.sayfa_tur === 'tekne' ? ' · ' + t.sayfa_ad : ''}`).join('\n');
    };
    $$('[data-wa]').forEach((b) => (b.onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(metin(Number(b.dataset.wa))), '_blank')));
    $$('[data-kopya]').forEach((b) => (b.onclick = async () => { await navigator.clipboard.writeText(metin(Number(b.dataset.kopya))); bildir('Kopyalandı'); }));
    $$('[data-hepsi]').forEach((b) => (b.onclick = async () => {
      const [ted, ts] = sirali[Number(b.dataset.hepsi)];
      if (!confirm(`${ted}: ${ts.length} talep "Sipariş verildi" yapılsın mı?`)) return;
      for (const t of ts) hataVarsa((await sb.rpc('talep_durum_degistir', { p_talep: t.id, p_durum: 'siparis', p_aciklama: '' })).error);
      bildir('Sipariş verildi olarak işaretlendi');
      gorSatinalma('siparis');
    }));
  } else if (sekme === 'maliyet') {
    await sayfalarYukle();
    const [k, f, t, tf] = await Promise.all([
      hepsiniGetir('kalemler', 'id,sayfa_id,grup_id'),
      hepsiniGetir('kalem_fiyatlari', 'kalem_id,fiyat', 'kalem_id'),
      hepsiniGetir('talepler', 'id,sayfa_id,grup_id,kalem_id,durum'),
      hepsiniGetir('talep_fiyatlari', 'talep_id,fiyat', 'talep_id'),
    ]);
    const fm = new Map(f.data.map((x) => [x.kalem_id, Number(x.fiyat) || 0]));
    const tfm = new Map(tf.data.map((x) => [x.talep_id, Number(x.fiyat) || 0]));
    // liste maliyeti + listede olmayan (yeni kalem) taleplerin fiyatı
    const tablo = new Map();
    const ekle = (s, g, liste, talep) => {
      const a = `${s}|${g}`;
      const v = tablo.get(a) || { s, g, liste: 0, talep: 0 };
      v.liste += liste; v.talep += talep; tablo.set(a, v);
    };
    k.data.forEach((x) => ekle(x.sayfa_id, x.grup_id, fm.get(x.id) || 0, 0));
    t.data.filter((x) => x.durum !== 'gerek_yok').forEach((x) => ekle(x.sayfa_id, x.grup_id, 0, tfm.get(x.id) || 0));
    const sayfalar = D.sayfalar.filter((s) => s.tur !== 'sablon');
    const sec = sessionStorage.getItem('maliyet-sayfa') || 'ozet';
    const ozet = sayfalar.map((s) => {
      const vs = [...tablo.values()].filter((v) => v.s === s.id);
      return { s, liste: vs.reduce((a, v) => a + v.liste, 0), talep: vs.reduce((a, v) => a + v.talep, 0) };
    });
    let govde;
    if (sec === 'ozet') {
      govde = `<div class="kart"><table><tr><th>Sayfa</th><th class="sayi">Liste</th><th class="sayi">Talep fiyatları</th></tr>
        ${ozet.map((o) => `<tr><td>${esc(o.s.ad)}</td><td class="sayi">${para(o.liste)}</td><td class="sayi">${para(o.talep)}</td></tr>`).join('')}
        <tr class="toplam"><td>Toplam</td><td class="sayi">${para(ozet.reduce((a, o) => a + o.liste, 0))}</td><td class="sayi">${para(ozet.reduce((a, o) => a + o.talep, 0))}</td></tr></table>
        <p class="soluk">"Liste": sayfadaki kalemlerin fiyat toplamı. "Talep fiyatları": satınalmanın taleplere girdiği fiyatlar (Gerek yok hariç).</p></div>`;
    } else {
      const sid = Number(sec);
      const satir = D.gruplar.map((g) => ({ g, v: tablo.get(`${sid}|${g.id}`) })).filter((x) => x.v && (x.v.liste || x.v.talep));
      govde = `<div class="kart"><table><tr><th>Ürün grubu</th><th class="sayi">Liste</th><th class="sayi">Talep fiyatları</th></tr>
        ${satir.map((x) => `<tr><td>${esc(x.g.ad)}</td><td class="sayi">${para(x.v.liste)}</td><td class="sayi">${para(x.v.talep)}</td></tr>`).join('')}
        <tr class="toplam"><td>Toplam</td><td class="sayi">${para(satir.reduce((a, x) => a + x.v.liste, 0))}</td><td class="sayi">${para(satir.reduce((a, x) => a + x.v.talep, 0))}</td></tr></table></div>`;
    }
    icerik.innerHTML = ust + `<select id="m-sayfa" style="margin-bottom:10px"><option value="ozet">Tekne ve Genel özeti</option>
      ${sayfalar.map((s) => `<option value="${s.id}" ${String(s.id) === sec ? 'selected' : ''}>${esc(s.ad)}: grup bazında</option>`).join('')}</select>` + govde;
    $('#m-sayfa').onchange = (e) => { sessionStorage.setItem('maliyet-sayfa', e.target.value); gorSatinalma('maliyet'); };
  } else {
    await sayfalarYukle();
    const tekneler = D.sayfalar.filter((s) => s.tur !== 'genel');
    const sid = Number(sessionStorage.getItem('paket-sayfa')) || tekneler[0]?.id;
    const { data } = await sb.from('paketler').select('*').eq('sayfa_id', sid).order('sira');
    icerik.innerHTML = ust + `<select id="p-sayfa" style="margin-bottom:10px">${tekneler.map((s) => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>` + paketHtml(data || []);
    $('#p-sayfa').onchange = (e) => { sessionStorage.setItem('paket-sayfa', e.target.value); gorSatinalma('paketler'); };
    paketBagla(data || [], sid, () => gorSatinalma('paketler'));
  }
  bagla();
}

// ------------------------------------------------------------------
// Yönetim
// ------------------------------------------------------------------
async function adminCagir(govde) {
  const { data, error } = await sb.functions.invoke('admin-users', { body: govde });
  if (error) {
    let m = error.message;
    try { m = (await error.context.json()).hata || m; } catch { /* yoksay */ }
    bildir(m, true);
    throw error;
  }
  return data;
}

async function gorYonetim(sekme = 'kullanicilar') {
  baslik('Yönetim');
  const ust = `<div class="sekmeler">${[['kullanicilar', 'Kullanıcılar'], ['gruplar', 'Ürün grupları']]
    .map(([k, a]) => `<button data-sek="${k}" class="${sekme === k ? 'secili' : ''}">${a}</button>`).join('')}</div>`;
  if (sekme === 'gruplar') {
    icerik.innerHTML = ust + `<div class="kart"><table>${D.gruplar.map((g) => `<tr><td>${esc(g.ad)}</td><td class="sayi">
      <button class="btn ikincil kucuk" data-gad="${g.id}">Adı değiştir</button></td></tr>`).join('')}</table></div>
      <div class="kart"><label>Yeni ürün grubu</label><div class="satir"><input id="yg-ad" class="esnek"><button class="btn" id="yg-ekle">Ekle</button></div></div>`;
    $('#yg-ekle').onclick = async () => {
      const ad = $('#yg-ad').value.trim().toLocaleUpperCase('tr-TR');
      if (!ad) return;
      hataVarsa((await sb.from('urun_gruplari').insert({ ad, sira: D.gruplar.length + 1 })).error);
      D.gruplar = (await sb.from('urun_gruplari').select('*').order('sira')).data;
      gorYonetim('gruplar');
    };
    $$('[data-gad]').forEach((b) => (b.onclick = async () => {
      const g = D.gruplar.find((x) => x.id === Number(b.dataset.gad));
      const ad = prompt('Yeni ad:', g.ad);
      if (!ad) return;
      hataVarsa((await sb.from('urun_gruplari').update({ ad: ad.trim() }).eq('id', g.id)).error);
      D.gruplar = (await sb.from('urun_gruplari').select('*').order('sira')).data;
      gorYonetim('gruplar');
    }));
  } else {
    const [p, ug] = await Promise.all([
      sb.from('profiller').select('*').order('rol').order('kullanici_adi'),
      sb.from('usta_gruplari').select('*'),
    ]);
    hataVarsa(p.error);
    const grupSay = (id) => ug.data.filter((x) => x.kullanici_id === id).length;
    icerik.innerHTML = ust + `<button class="btn tam" id="ky-ekle">+ Kullanıcı ekle</button><div class="ara"></div>
      ${p.data.map((k) => `<div class="kart kalem" data-ky="${k.id}" style="border:0">
        <div class="esnek"><b>${esc(k.ad_soyad || k.kullanici_adi)}</b>
          <div class="soluk">@${esc(k.kullanici_adi)} · ${ROL_ADI[k.rol]}${k.rol === 'usta' ? ` · ${grupSay(k.id)} grup` : ''}</div></div>
        ${k.kilitli ? '<span class="rozet" style="background:#fbdad6;color:#8a1f12">Kilitli</span>' : ''}</div>`).join('')}`;
    $('#ky-ekle').onclick = () => kullaniciFormu(null, [], () => gorYonetim());
    $$('[data-ky]').forEach((el) => (el.onclick = () => {
      const k = p.data.find((x) => x.id === el.dataset.ky);
      kullaniciFormu(k, ug.data.filter((x) => x.kullanici_id === k.id).map((x) => x.grup_id), () => gorYonetim());
    }));
  }
  $$('[data-sek]').forEach((b) => (b.onclick = () => (location.hash = `#/yonetim/${b.dataset.sek}`)));
}

function kullaniciFormu(k, gruplari, sonra) {
  const yeni = !k;
  k = k || { kullanici_adi: '', ad_soyad: '', rol: 'usta', kilitli: false };
  modal(`<h2>${yeni ? 'Yeni kullanıcı' : esc(k.ad_soyad || k.kullanici_adi)}</h2>
    <label>Kullanıcı adı</label><input id="u-ad" value="${esc(k.kullanici_adi)}" ${yeni ? '' : 'disabled'} autocapitalize="none" placeholder="örn. ahmet">
    <label>Ad soyad</label><input id="u-adsoyad" value="${esc(k.ad_soyad)}">
    <label>Rol</label><select id="u-rol">${Object.entries(ROL_ADI).map(([r, a]) => `<option value="${r}" ${k.rol === r ? 'selected' : ''}>${a}</option>`).join('')}</select>
    ${yeni ? '<label>Şifre</label><input id="u-sifre" autocomplete="new-password" placeholder="En az 6 karakter">' : ''}
    <div id="u-gruplar-kutu"><label>Görebileceği ürün grupları (usta)</label>
      <div class="kart" style="max-height:240px;overflow:auto">${D.gruplar.map((g) => `<label class="satir" style="margin:6px 0;color:inherit">
        <input type="checkbox" value="${g.id}" ${gruplari.includes(g.id) ? 'checked' : ''}> ${esc(g.ad)}</label>`).join('')}</div></div>
    <div class="dugmeler"><button class="btn" id="u-kaydet">${yeni ? 'Oluştur' : 'Kaydet'}</button><button class="btn ikincil" data-kapat>Kapat</button></div>
    ${yeni ? '' : `<hr style="margin:18px 0;border:0;border-top:1px solid var(--cizgi)">
      <label>Yeni şifre</label><div class="satir"><input id="u-yeni-sifre" class="esnek" autocomplete="new-password"><button class="btn ikincil" id="u-sifirla">Sıfırla</button></div>
      <div class="dugmeler">${k.id !== D.ben.id ? `<button class="btn ${k.kilitli ? 'yesil' : 'tehlike'}" id="u-kilit">${k.kilitli ? 'Kilidi aç' : 'Hesabı kilitle'}</button>` : ''}</div>`}`,
  (m, kapat) => {
    const grupGoster = () => ($('#u-gruplar-kutu', m).hidden = $('#u-rol', m).value !== 'usta');
    $('#u-rol', m).onchange = grupGoster; grupGoster();
    const seciliGruplar = () => $$('#u-gruplar-kutu input:checked', m).map((c) => Number(c.value));
    $('#u-kaydet', m).onclick = async (e) => {
      e.target.disabled = true;
      try {
        const rol = $('#u-rol', m).value;
        const grs = rol === 'usta' ? seciliGruplar() : [];
        if (yeni) {
          await adminCagir({ islem: 'olustur', kullanici_adi: $('#u-ad', m).value.trim().toLowerCase(), ad_soyad: $('#u-adsoyad', m).value.trim(), rol, sifre: $('#u-sifre', m).value, gruplar: grs });
        } else {
          await adminCagir({ islem: 'guncelle', id: k.id, rol, ad_soyad: $('#u-adsoyad', m).value.trim() });
          hataVarsa((await sb.from('usta_gruplari').delete().eq('kullanici_id', k.id)).error);
          if (grs.length) hataVarsa((await sb.from('usta_gruplari').insert(grs.map((g) => ({ kullanici_id: k.id, grup_id: g })))).error);
        }
        kapat(); bildir('Kaydedildi'); sonra();
      } catch { e.target.disabled = false; }
    };
    $('#u-sifirla', m)?.addEventListener('click', async () => {
      await adminCagir({ islem: 'sifre', id: k.id, sifre: $('#u-yeni-sifre', m).value });
      bildir('Şifre değiştirildi');
      $('#u-yeni-sifre', m).value = '';
    });
    $('#u-kilit', m)?.addEventListener('click', async () => {
      if (!k.kilitli && !confirm(`${k.kullanici_adi} kilitlensin mi? Hemen oturumu kapanır.`)) return;
      await adminCagir({ islem: 'kilit', id: k.id, kilitli: !k.kilitli });
      kapat(); bildir(k.kilitli ? 'Kilit açıldı' : 'Hesap kilitlendi'); sonra();
    });
  });
}

// ------------------------------------------------------------------
// Kurulum rehberi ve bildirimler
// ------------------------------------------------------------------
let kurulumOlayi = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); kurulumOlayi = e; });

async function gorKurulum() {
  baslik('Kurulum ve bildirimler', !!D.ben);
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const kurulu = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const pushDestek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const izin = 'Notification' in window ? Notification.permission : 'yok';
  icerik.innerHTML = `
    ${kurulu ? '<div class="kart ipucu">Uygulama ana ekrana kurulu. ✓</div>' : ''}
    <div class="kart"><h2>iPhone (Safari)</h2>
      <ol class="adim-liste">
        <li>Bu sayfayı <b>Safari</b> ile açın (Chrome'da bildirim çalışmaz).</li>
        <li>Alttaki <b>Paylaş</b> düğmesine dokunun (yukarı ok olan kare).</li>
        <li>Listeyi kaydırıp <b>Ana Ekrana Ekle</b>'yi seçin, sonra sağ üstten <b>Ekle</b>'ye dokunun.</li>
        <li>Ana ekrandaki <b>Barbossa ENV</b> simgesinden uygulamayı açın ve giriş yapın.</li>
        <li>Aşağıdaki <b>Bildirimleri aç</b> düğmesine basıp <b>İzin Ver</b>'i seçin.</li>
      </ol>
      <p class="soluk">Bildirimler için iOS 16.4 veya üstü gerekir ve uygulama ana ekrandan açılmış olmalıdır.</p></div>
    <div class="kart"><h2>Android (Chrome)</h2>
      ${kurulumOlayi ? '<button class="btn tam" id="kur-btn">Uygulamayı yükle</button>' : `<ol class="adim-liste">
        <li>Sayfayı <b>Chrome</b> ile açın.</li>
        <li>Sağ üstteki <b>⋮</b> menüsünden <b>Uygulamayı yükle</b> ya da <b>Ana ekrana ekle</b>'yi seçin.</li>
        <li>Ana ekrandaki simgeden açıp giriş yapın, sonra bildirimleri açın.</li></ol>`}</div>
    <div class="kart"><h2>Bildirimler</h2>
      <p class="soluk">${!pushDestek ? (ios && !kurulu ? 'Önce uygulamayı ana ekrana ekleyin ve oradan açın.' : 'Bu tarayıcı bildirimleri desteklemiyor.')
        : izin === 'granted' ? 'Bildirim izni verilmiş.' : izin === 'denied' ? 'Bildirimler engellenmiş. Telefon ayarlarından Barbossa ENV için bildirimlere izin verin.' : 'Talep, sipariş ve teslim bildirimleri için açın.'}</p>
      ${pushDestek && D.ben ? '<button class="btn tam" id="push-btn">Bildirimleri aç</button><div class="ara"></div><button class="btn ikincil tam" id="push-test">Bu cihazın kaydını yenile</button>' : ''}
      ${!D.ben ? '<p class="soluk">Bildirimleri açmak için önce giriş yapın.</p>' : ''}</div>
    ${!D.ben ? '<a class="btn tam" href="#/giris">Giriş sayfasına dön</a>' : ''}`;
  $('#kur-btn')?.addEventListener('click', async () => { kurulumOlayi.prompt(); await kurulumOlayi.userChoice; kurulumOlayi = null; gorKurulum(); });
  $('#push-btn')?.addEventListener('click', () => pushAc(true));
  $('#push-test')?.addEventListener('click', () => pushAc(true));
}

function b64(s) {
  const p = '='.repeat((4 - (s.length % 4)) % 4);
  const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from([...r].map((c) => c.charCodeAt(0)));
}

async function pushAc(gorunur = false) {
  try {
    const izin = await Notification.requestPermission();
    if (izin !== 'granted') { if (gorunur) bildir('Bildirim izni verilmedi', true); return; }
    const reg = await navigator.serviceWorker.ready;
    let ab = await reg.pushManager.getSubscription();
    if (!ab) ab = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC_KEY) });
    const j = ab.toJSON();
    await sb.from('push_abonelikleri').delete().eq('endpoint', j.endpoint);
    const { error } = await sb.from('push_abonelikleri').insert({ kullanici_id: D.ben.id, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
    if (error && !/duplicate/i.test(error.message)) throw error;
    if (gorunur) bildir('Bildirimler açık');
  } catch (e) {
    console.error(e);
    if (gorunur) bildir('Bildirim açılamadı: ' + e.message, true);
  }
}
// İzin zaten verildiyse aboneliği sessizce bu kullanıcıya bağla
function pushSessizYenile() {
  if ('Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) pushAc(false);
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
