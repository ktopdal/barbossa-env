// Barbossa ERP - Kanal Oran APP: satış fiyatından her kanalda elde kalan, istenen netten her kanalın satış fiyatı (yalnızca yönetici)
// Oranlar nakit_ayarlar 'app:kanal' kaydında durur; kayıt yoksa aşağıdaki başlangıç oranları kullanılır.
import { $, $$, icerik, esc, ikon, baslik, bekci, bildir, modal, sayiOku, excelDugme, genisYazi } from './ortak.js';
import { yukle, ayar, ayarYaz, bugun, gunAy } from './veri.js';
import { formModal } from './formlar.js';
import { listeIndir } from './yedek.js';

// Bir kanal: c ödeme komisyonu % (KDV dahil fiyattan), f işlem başına TL, k komisyona KDV eklenir, m mağazanın payı % (KDV hariç fiyattan),
// v KDV'yi mağaza öder, d dijital hizmet vergisi düşülür, s stopaj kesilir, b mağaza payını sonradan faturalar, kademe aylık satışa göre değişen oran listesi
const ILK = {
  ad: 'Kanal Oran APP', kdv: 20, dhv: 2.5, stopaj: 1, gun: '2026-12-30',
  l: [
    { id: 'paytr', ad: 'Site, PayTR', c: 2.19, not: 'Başlangıç oranı. Sözleşmeyi imzalayınca kendi oranını yaz.' },
    { id: 'shopier1', ad: 'Site, Shopier (ayda 15.000 TL altı)', c: 5.99, f: 0.49, k: 1, s: 1, kademe: 'shopier', not: 'Yeni hesap ve ayda 15.000 TL\'nin altında satış için.' },
    { id: 'shopier2', ad: 'Site, Shopier (ayda 1,5 milyon TL üstü)', c: 2.99, f: 0.49, k: 1, s: 1, kademe: 'shopier', not: 'Shopier\'in en düşük oranı; aylık satış 1,5 milyon TL\'yi geçince.' },
    { id: 'google', ad: 'Google Play', m: 15, v: 1, d: 1, not: 'Yüzde 10 Google\'ın payı, yüzde 5 Google\'ın ödeme sistemi. Yılda 1 milyon dolara kadar ve aboneliklerde. Dijital hizmet vergisini Google\'ın geliştiriciden düşüp düşmediği kesin değil, ilk ödemede bakıp düzelt.' },
    { id: 'google2', ad: 'Google Play, kendi ödememizle', m: 10, c: 2.19, b: 1, not: 'Ödeme PayTR\'den alınır, Google yüzde 10 payını ayrıca faturalar. Google\'a kayıt gerekir.' },
    { id: 'apple', ad: 'App Store, küçük işletme', m: 15, v: 1, d: 1, not: 'Küçük işletme programı: yılda 1 milyon dolara kadar.' },
    { id: 'apple2', ad: 'App Store', m: 30, v: 1, d: 1, not: 'Program dışındaki normal oran.' },
  ],
};
// Shopier: aylık satış bu tutarın altındaysa oran
const KADEME = { shopier: [['15.000 TL altı', 5.99], ['15.000 - 59.999 TL', 5.49], ['60.000 - 149.999 TL', 4.99], ['150.000 - 299.999 TL', 4.49], ['300.000 - 749.999 TL', 3.99], ['750.000 - 1.499.999 TL', 3.49], ['1.500.000 TL ve üstü', 2.99]] };

const oku = () => { try { const k = JSON.parse(ayar('app:kanal') || 'null'); return k?.l ? { ...ILK, ...k } : structuredClone(ILK); } catch { return structuredClone(ILK); } };
const yaz = async (k, oran = true) => { if (oran) k.gun = bugun(); await ayarYaz('app:kanal', JSON.stringify(k)); };
export const kanalAdi = () => oku().ad || ILK.ad;

// ------------------------------------------------------------------ hesap
const y2 = (n) => Math.round(n * 100) / 100;
// Satış fiyatından (KDV dahil) elde kalana, adım adım
export function hesapla(P, x, G) {
  const K = G.kdv / 100, M = P / (1 + K), kdv = P - M, odeme = P * (x.c || 0) / 100 + (x.f || 0), odemeKdv = x.k ? odeme * K : 0, magaza = M * (x.m || 0) / 100, dhv = x.d ? M * G.dhv / 100 : 0, stopaj = x.s ? M * G.stopaj / 100 : 0;
  const yatan = P - (x.v ? kdv : 0) - odeme - odemeKdv - (x.b ? 0 : magaza) - dhv - stopaj, odenecek = x.v ? 0 : kdv - odemeKdv, net = yatan - odenecek - (x.b ? magaza : 0);
  return { P, kdv, odeme, odemeKdv, magaza, dhv, stopaj, yatan, odenecek, net, kesinti: odeme + odemeKdv + magaza + dhv + stopaj };
}
// İstenen netten satış fiyatına; oranlar toplamı fiyatı aşıyorsa null
export function fiyatBul(net, x, G) {
  const pay = (1 - ((x.m || 0) + (x.d ? G.dhv : 0) + (x.s ? G.stopaj : 0)) / 100) / (1 + G.kdv / 100) - (x.c || 0) / 100;
  return pay > 0.0001 ? (net + (x.f || 0)) / pay : null;
}
// Yazılabilir fiyat: yukarı yuvarlanır ki istenen net eksik kalmasın
const yuvarla = (P) => { const a = P < 100 ? 1 : P < 1000 ? 5 : 10; return Math.ceil(P / a - 1e-9) * a; };

// ------------------------------------------------------------------ yazım
const n2 = (n) => y2(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const n0 = (n) => n.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
const yz = (n) => `%${Number(n).toLocaleString('tr-TR', { maximumFractionDigits: 3 })}`;
const oranYazi = (x, G) => [x.m ? `${yz(x.m)} mağaza payı` : '', x.c || x.f ? `${x.c ? yz(x.c) : ''}${x.f ? `${x.c ? ' + ' : ''}${n2(x.f)} TL` : ''}${x.k ? ' + KDV' : ''}${x.m ? ' ödeme komisyonu' : ''}` : '', x.d ? `${yz(G.dhv)} dijital hizmet vergisi` : '', x.s ? `${yz(G.stopaj)} stopaj` : ''].filter(Boolean).join(', ') || 'Kesinti yok';
const sakla = { oku: () => { try { return JSON.parse(localStorage.getItem('barbossa-kanal') || '{}'); } catch { return {}; } }, yaz: (x) => { try { localStorage.setItem('barbossa-kanal', JSON.stringify(x)); } catch { /* depolama kapalı */ } } };

// ------------------------------------------------------------------ ekran
export async function gorKanal() {
  const gecerli = bekci(), S = { yon: 'fiyat', fiyat: 1000, net: 800, ...sakla.oku() };
  baslik(kanalAdi(), { geri: false, alt: null, eylem: excelDugme('ko-excel') });
  await yukle();
  if (!gecerli()) return;
  const G = oku(), yenile = () => gorKanal();
  baslik(G.ad, { geri: false, alt: genisYazi('KDV ve bütün kesintilerden sonra hangi kanalda elinde ne kalır.'), eylem: `${excelDugme('ko-excel')}<button type="button" class="btn ikincil simge" id="ko-ad" aria-label="Adını değiştir">${ikon('kalem', 16)}<span>Adını değiştir</span></button>` });
  icerik.innerHTML = `<section class="kart kanal-giris"><div class="uc" role="group" aria-label="Hesabın yönü">${[['fiyat', 'Satış fiyatından nete'], ['net', 'Netten satış fiyatına']].map(([k, a]) => `<button type="button" data-yon="${k}">${a}</button>`).join('')}</div>
      <label for="ko-tutar" id="ko-etiket"></label><div class="tl-kutu"><input id="ko-tutar" inputmode="decimal" autocomplete="off"><span>TL</span></div></section>
    <div id="ko-sonuc"></div>
    <div class="dugmeler" style="margin-top:12px"><button type="button" class="btn ikincil" id="ko-ekle">${ikon('arti', 16)}Kanal ekle</button><button type="button" class="btn ikincil" id="ko-genel">${ikon('ayar', 16)}KDV ve vergi oranları</button></div>
    <p class="soluk" style="margin:10px 0 0">KDV ${yz(G.kdv)}, dijital hizmet vergisi ${yz(G.dhv)}, stopaj ${yz(G.stopaj)}. Oranlar ${gunAy(G.gun, true)} günü güncellendi; değişince satıra dokunup düzelt. Stopaj kaybolmaz, yıl sonunda vergiden düşülür.</p>`;
  const kanallar = () => G.l.map((x) => { const P = S.yon === 'fiyat' ? S.fiyat : fiyatBul(S.net, x, G); return { x, r: P > 0 ? hesapla(P, x, G) : null }; })
    .sort((a, b) => (!a.r) - (!b.r) || (S.yon === 'fiyat' ? b.r.net - a.r.net : a.r.P - b.r.P));
  const ciz = () => {
    const f = S.yon === 'fiyat', t = S[S.yon], l = t > 0 ? kanallar() : [];
    $$('[data-yon]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.yon === S.yon));
    $('#ko-etiket').textContent = f ? 'Satış fiyatı, KDV dahil' : 'Elinde kalmasını istediğin, KDV ödendikten sonra';
    if (!l.length) { $('#ko-sonuc').innerHTML = '<div class="kutu dolgu soluk">Tutarı yaz.</div>'; return; }
    const ad = (x, i) => `<span class="ad">${esc(x.ad)}${i ? '' : ` <span class="rozet tamam">${f ? 'En çok kalan' : 'En düşük fiyat'}</span>`}</span><span class="soluk" style="display:block">${esc(oranYazi(x, G))}</span>`;
    $('#ko-sonuc').innerHTML = `<div class="kutu yalniz-genis"><table class="t"><thead><tr><th>Kanal</th>${f ? '<th class="n">Kanalın kestiği</th><th class="n">Hesabına yatan</th><th class="n">Ödeyeceğin KDV</th><th class="n">Net net</th><th class="n">Fiyatın yüzdesi</th>' : '<th class="n">Satış fiyatı</th><th class="n">Yuvarlak fiyat</th><th class="n">Kanalın kestiği</th><th class="n">Hesabına yatan</th><th class="n">Ödeyeceğin KDV</th>'}</tr></thead><tbody>${l.map(({ x, r }, i) => `<tr data-ac data-k="${esc(x.id)}"><th scope="row" style="font-weight:400"><button type="button" class="satir-ac">${ad(x, i)}</button></th>${!r ? '<td colspan="5" class="gec">Bu oranlarla hesap çıkmıyor</td>'
      : f ? `<td class="n">${n2(r.kesinti)}</td><td class="n">${n2(r.yatan)}</td><td class="n">${x.v ? '<span class="soluk">mağaza öder</span>' : n2(r.odenecek)}</td><td class="n"><b style="font-size:15px">${n2(r.net)} TL</b></td><td class="n">${yz(Math.round(r.net / r.P * 1000) / 10)}</td>`
      : `<td class="n"><b style="font-size:15px">${n2(r.P)} TL</b></td><td class="n">${n0(yuvarla(r.P))}</td><td class="n">${n2(r.kesinti)}</td><td class="n">${n2(r.yatan)}</td><td class="n">${x.v ? '<span class="soluk">mağaza öder</span>' : n2(r.odenecek)}</td>`}</tr>`).join('')}</tbody></table></div>
      <div class="liste dar-liste">${l.map(({ x, r }, i) => `<button type="button" class="kalem" data-k="${esc(x.id)}"><span class="esnek">${ad(x, i)}</span><span class="sag" style="white-space:nowrap">${!r ? '<span class="gec">Çıkmıyor</span>' : f ? `<b class="n" style="font-size:16px">${n2(r.net)}</b><span class="soluk" style="display:block">yatan ${n2(r.yatan)}</span>` : `<b class="n" style="font-size:16px">${n2(r.P)}</b><span class="soluk" style="display:block">yuvarlak ${n0(yuvarla(r.P))}</span>`}</span></button>`).join('')}</div>`;
    $$('#ko-sonuc [data-k]').forEach((el) => (el.onclick = () => { const z = l.find((q) => q.x.id === el.dataset.k); ayrinti(z.x, z.r, G, S, yenile); }));
  };
  const tutar = $('#ko-tutar'), yazTutar = () => { tutar.value = n0(S[S.yon]); };
  yazTutar(); ciz();
  tutar.oninput = () => { const n = sayiOku(tutar.value); S[S.yon] = n > 0 ? n : 0; sakla.yaz(S); ciz(); };
  tutar.onfocus = () => tutar.select();
  $$('[data-yon]').forEach((b) => (b.onclick = () => { S.yon = b.dataset.yon; sakla.yaz(S); yazTutar(); ciz(); }));
  $('#ko-ekle').onclick = () => kanalFormu(null, G, yenile);
  $('#ko-genel').onclick = () => formModal('KDV ve vergi oranları', [{ k: 'kdv', l: 'KDV (%)', t: 'sayi', zorunlu: true }, { k: 'dhv', l: 'Dijital hizmet vergisi (%)', t: 'sayi', zorunlu: true, ipucu: '2026 sonuna kadar yüzde 5, 1 Ocak 2027\'den başlayarak yüzde 2,5. Yalnız mağazalarda düşülür.' }, { k: 'stopaj', l: 'E-ticaret stopajı (%)', t: 'sayi', zorunlu: true }], G, async (y) => {
    if (![y.kdv, y.dhv, y.stopaj].every((n) => n >= 0 && n < 100)) { bildir('Oran 0 ile 100 arasında olmalı', true); throw new Error('oran'); }
    await yaz({ ...G, ...y }); bildir('Kaydedildi'); yenile();
  });
  $('#ko-ad').onclick = () => formModal('Adını değiştir', [{ k: 'ad', l: 'Menüde ve sayfada görünen ad', zorunlu: true }], { ad: G.ad }, async (y) => { await yaz({ ...G, ad: y.ad.slice(0, 40) }, false); dispatchEvent(new Event('app-adi')); bildir('Kaydedildi'); yenile(); });
  $('#ko-excel').onclick = () => listeIndir('Kanal_oranlari', ['Kanal', 'Oranlar', 'Satış fiyatı (KDV dahil)', 'Kanalın kestiği', 'Hesabına yatan', 'Ödeyeceğin KDV', 'Net net'], kanallar().filter((z) => z.r).map(({ x, r }) => [x.ad, oranYazi(x, G), y2(r.P), y2(r.kesinti), y2(r.yatan), y2(r.odenecek), y2(r.net)]));
}

// Satıra dokununca: hesabın adımları ve düzenleme
function ayrinti(x, r, G, S, yenile) {
  const satir = (a, n, cls = '') => `<tr class="${cls}"><th scope="row" ${cls ? '' : 'style="font-weight:400"'}>${a}</th><td class="n">${n < 0 ? '−' : ''}${n2(Math.abs(n))}</td></tr>`, eksi = (a, n) => (n > 0.004 ? satir(a, -n) : '');
  const adim = r ? `<div class="kutu" style="margin-top:10px"><table class="t"><tbody>${satir('Satış fiyatı, KDV dahil', r.P)}${x.v ? eksi(`KDV ${yz(G.kdv)}, mağaza öder`, r.kdv) : ''}${x.b ? '' : eksi(`Mağazanın payı ${yz(x.m)}`, r.magaza)}${eksi(`Ödeme komisyonu ${x.c ? yz(x.c) : ''}${x.f ? `${x.c ? ' + ' : ''}${n2(x.f)} TL` : ''}`, r.odeme)}${eksi('Komisyonun KDV\'si', r.odemeKdv)}${eksi(`Dijital hizmet vergisi ${yz(G.dhv)}`, r.dhv)}${eksi(`Stopaj ${yz(G.stopaj)}`, r.stopaj)}
      ${satir('Hesabına yatan', r.yatan, 'bant')}${x.v ? '' : eksi(r.odemeKdv ? `Ödeyeceğin KDV (${n2(r.kdv)} − ${n2(r.odemeKdv)})` : 'Ödeyeceğin KDV', r.odenecek)}${x.b ? eksi(`Mağazanın payı ${yz(x.m)}, ayrıca faturalar`, r.magaza) : ''}${satir('Net net', r.net, 'bant')}</tbody></table></div>` : '';
  const yp = r && S.yon === 'net' ? yuvarla(r.P) : 0;
  modal(`<h2>${esc(x.ad)}</h2><p class="soluk" style="margin:3px 0 0">${esc(oranYazi(x, G))}</p>${adim}
    ${yp ? `<p style="margin:9px 0 0">${n0(yp)} TL yazarsan net ${n2(hesapla(yp, x, G).net)} TL kalır.</p>` : ''}${r?.stopaj > 0.004 ? `<p class="soluk" style="margin:9px 0 0">${n2(r.stopaj)} TL stopaj kaybolmaz, yıl sonunda vergiden düşülür.</p>` : ''}${x.not ? `<p class="soluk" style="margin:9px 0 0">${esc(x.not)}</p>` : ''}
    <div class="dugmeler"><button type="button" class="btn" data-kapat>Tamam</button><button type="button" class="btn ikincil" id="ko-duz" data-kapat>Oranı düzenle</button></div>`, (m) => { $('#ko-duz', m).onclick = () => kanalFormu(x, G, yenile); });
}

function kanalFormu(x, G, yenile) {
  const kd = x && KADEME[x.kademe];
  formModal(x ? 'Oranı düzenle' : 'Kanal ekle', [
    { k: 'ad', l: 'Kanalın adı', zorunlu: true },
    ...(kd ? [{ k: 'kd', l: 'Aylık satışına göre oran', t: 'secim', s: [['', 'Elle yaz'], ...kd.map(([a, n]) => [n, `${a}: ${yz(n)}`])] }] : []),
    { k: 'c', l: 'Ödeme komisyonu (%)', t: 'sayi', yan: true, ipucu: 'KDV dahil fiyattan' }, { k: 'f', l: 'İşlem başına (TL)', t: 'sayi' },
    { k: 'k', l: 'Komisyona KDV eklenir', t: 'onay' }, { k: 's', l: 'Stopaj kesilir', t: 'onay' },
    { k: 'm', l: 'Mağazanın payı (%)', t: 'sayi', ipucu: 'KDV hariç fiyattan; Google ve Apple gibi mağazalarda' },
    { k: 'v', l: 'KDV\'yi mağaza öder', t: 'onay' }, { k: 'd', l: 'Dijital hizmet vergisi düşülür', t: 'onay' }, { k: 'b', l: 'Mağaza payını sonradan faturalar', t: 'onay' },
    { k: 'not', l: 'Not', t: 'uzun', ek: true },
  ], { kd: kd?.find(([, n]) => n === x.c)?.[1] ?? '', ...x }, async (y) => {
    const { kd: _, ...z } = y;
    if ([z.c, z.m].some((n) => n != null && !(n >= 0 && n < 100)) || (z.f != null && z.f < 0)) { bildir('Oran 0 ile 100 arasında olmalı', true); throw new Error('oran'); }
    const k = Object.fromEntries(Object.entries({ ...x, ...z, id: x?.id || `k${Date.now().toString(36)}` }).map(([a, v]) => [a, v === true ? 1 : v]).filter(([, v]) => v || v === 0));
    await yaz({ ...G, l: x ? G.l.map((q) => (q.id === x.id ? k : q)) : [...G.l, k] }); bildir('Kaydedildi'); yenile();
  }, x ? async () => { await yaz({ ...G, l: G.l.filter((q) => q.id !== x.id) }); bildir('Kanal silindi'); yenile(); } : null, {
    silSor: `${x?.ad || ''} listeden çıkarılsın mı? Değişiklik geçmişinden geri alabilirsin.`,
    hazir: (m) => { const s = $('#f-kd', m); if (s) s.onchange = () => { if (s.value) $('#f-c', m).value = s.value.replace('.', ','); }; },
  });
}
