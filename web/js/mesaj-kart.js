// Barbossa ERP - Mesajlar: kişi kartı. Kim olduğu, müşteri mi, isteği, siparişi, takibi, etiketleri, notları, öteki kanaldaki yazışması
import { $, esc, bildir, modal, sade } from './ortak.js';
import { M, kisi, sonKayit, hal, digerYazismalar, ilkYazdi, kartYaz, etiketAc, birlestir, musterisi, musteriBagla, musteriListesi, musteriYap, notYaz, hatirlat } from './mesaj-veri.js';
import { KANAL, im, av, rozetK, acilir, goster, ileriZaman, listeZaman, menuAc, saatSec, tamZaman } from './mesaj-ortak.js';

const HAL = { bekliyor: 'Bekliyor', cevap: 'Cevaplandı', kapali: 'Kapalı' };
const bolum = (ad, ic, dugme = '') => `<section class="mj-kb"><h3>${ad}${dugme}</h3>${ic}</section>`;
const kutu = (x) => `<div class="mj-istek">${x.foto ? `<img src="${x.foto}" alt="">` : ''}<div><b>${esc(x.model || x.ad)}</b>${x.satir.map(([a, d]) => `<span><em>${esc(a)}</em>${esc(d)}</span>`).join('')}</div></div>`;
const hepsi = (g) => [g, ...digerYazismalar(g)];
const fotolar = (g) => hepsi(g).flatMap((x) => x.kayitlar).filter((r) => r.tur === 'foto').sort((a, b) => b.z - a.z).flatMap((r) => r.dosya);

export function kartHtml(g) {
  const k = kisi(g), mus = musterisi(k), diger = digerYazismalar(g).filter(sonKayit), foto = [...new Set(fotolar(g))], notlar = hepsi(g).flatMap((x) => x.kayitlar).filter((r) => r.yon === 'not').sort((a, b) => b.z - a.z), kanallar = [...new Set(hepsi(g).map((x) => x.kanal))];
  const satir = (ad, deger) => `<div><dt>${ad}</dt><dd>${deger}</dd></div>`;
  return `<header class="mj-kart-bas"><button type="button" class="cb mj-dar" data-is="karttan" aria-label="Yazışmaya dön">${im('geri', 22)}</button><b class="mj-dar">Kişi kartı</b></header>
    <div class="mj-kk">${av(k.ad, '', 'buyuk')}<div><h2>${esc(k.ad)}</h2><p>${mus ? `<span class="mj-cip yes">${esc(mus.asama)}</span>` : '<span class="mj-cip">Müşteri değil</span>'}${kanallar.map(rozetK).join('')}</p></div></div>
    <dl class="mj-bilgi">
      ${mus?.adres ? satir('Müşteri', `<a class="mj-musteri" href="${mus.adres}" title="Müşteri kartını aç">${esc(mus.ad)}</a>`) : ''}
      ${satir('Telefon', k.tel ? `<a href="tel:${esc(k.tel.replace(/[^\d+]/g, ''))}">${esc(k.tel)}</a><button type="button" class="mj-minik" data-is="kopyala" data-v="${esc(k.tel)}" aria-label="Telefonu kopyala" title="Kopyala">${im('kopya', 15)}</button>` : '<button type="button" class="metin-btn ic" data-is="telYaz">Ekle</button>')}
      ${k.kadi ? satir(kanallar.includes('ig') ? 'Instagram' : 'Kullanıcı', `@${esc(k.kadi)}`) : ''}
      ${satir('Hitap', `<button type="button" class="metin-btn ic" data-is="hitapYaz" title="Hazır yazılar bu adla başlar">${k.hitap ? esc(k.hitap) : 'Ekle'}</button>`)}
      ${satir('Nereden', `${esc(k.kaynak)}${k.reklam ? `<small>${esc(k.reklam)}</small>` : ''}`)}
      ${ilkYazdi(g) ? satir('İlk yazdı', tamZaman(Math.min(...hepsi(g).map(ilkYazdi).filter(Boolean)))) : ''}
    </dl>
    ${mus ? '' : `<div class="mj-kkutu"><b>Müşteri kartı yok</b><p>Ciddi görüşme başlayınca aç; her yazan müşteri listesine girmez.</p><div><button type="button" class="btn kucuk" data-is="musteriYap">${im('kisiArti', 16)}Müşteri yap</button><button type="button" class="btn kucuk ikincil" data-is="bagla">${im('bag', 15)}Var olana bağla</button></div></div>`}
    ${mus?.siparis ? bolum('Sipariş', kutu(mus.siparis)) : ''}
    ${k.istek ? bolum('İstek', `${kutu(k.istek)}<button type="button" class="btn tam" data-is="teklif">${im('teklif', 17)}Teklif hazırla</button>`) : ''}
    ${bolum('Takip', g.hatirlat ? `<div class="mj-takip">${im('zil', 17)}<span>${ileriZaman(g.hatirlat)}</span><button type="button" class="mj-minik" data-is="hatirSil" aria-label="Hatırlatmayı kaldır" title="Kaldır">${im('kapat', 14)}</button></div>` : `<p class="mj-sol-yazi">${esc(k.takip || (k.istek ? 'Teklif gidince 2., 7. ve 10. gün hatırlatılır.' : 'Hatırlatma kurulmadı.'))}</p>`, `<button type="button" class="metin-btn ic" data-is="hatirlat">Hatırlat</button>`)}
    ${bolum('Etiketler', `<div class="mj-cipler">${k.etiket.map((e) => `<span class="mj-cip">${esc(e)}<button type="button" data-is="etiketSil" data-v="${esc(e)}" aria-label="${esc(e)} etiketini kaldır">${im('kapat', 11)}</button></span>`).join('')}<button type="button" class="mj-cip ekle" data-is="etiket">${im('arti', 12)}Etiket</button></div>`)}
    ${bolum('Notlar', notlar.length ? notlar.map((r) => `<div class="mj-knot"><p>${esc(r.metin)}</p><small>${esc(r.kim)}, ${listeZaman(r.z)}</small></div>`).join('') : '<p class="mj-sol-yazi">Not yazılmadı.</p>', '<button type="button" class="metin-btn ic" data-is="kartNot">Not ekle</button>')}
    ${diger.length ? bolum('Öteki yazışmalar', diger.map((x) => { const r = sonKayit(x); return `<a class="mj-diger" href="#/crm/mesajlar/${x.id}">${rozetK(x.kanal)}<span><b>${KANAL[x.kanal].ad}</b><small>${esc(r?.metin || 'Fotoğraf')}</small></span><em>${HAL[hal(x)]}<br>${listeZaman(r.z)}</em></a>`; }).join('')) : ''}
    ${foto.length ? bolum('Fotoğraflar', `<div class="mj-kfoto">${foto.slice(0, 6).map((x, i) => `<button type="button" data-is="kartFoto" data-v="${i}" aria-label="${i + 1}. fotoğraf"><img src="${esc(x)}" alt="" loading="lazy">${i === 5 && foto.length > 6 ? `<span>+${foto.length - 6}</span>` : ''}</button>`).join('')}</div>`) : ''}
    <label class="mj-anahtar"><span><b>Kampanya mesajı istemiyor</b><small>İşaretlenirse ona kampanya şablonu gönderilemez.</small></span><input type="checkbox" data-is="kampanya" ${k.kampanyasiz ? 'checked' : ''}><i></i></label>`;
}

// Tek satırlık bilgi: düğmenin yanında küçük pencere
function alanYaz(b, ad, deger, kaydet, ek = {}) {
  acilir(b, `<form class="mj-alan"><label>${ad}<input value="${esc(deger)}" autocomplete="off" ${ek.tel ? 'type="tel" inputmode="tel"' : ''} placeholder="${esc(ek.ornek || '')}"></label><div><button class="btn kucuk">Kaydet</button><button type="button" class="btn kucuk ikincil" data-kapat>Vazgeç</button></div></form>`, (m, kapat) => {
    const i = $('input', m); i.focus(); i.select();
    $('form', m).onsubmit = (e) => { e.preventDefault(); kapat(); kaydet(i.value.trim()); };
  });
}
// Telefonu kayıtlı bir kişi bulunursa iki kart birleşir
export function telKaydet(g, tel) {
  const k = kisi(g), r = tel.replace(/\D/g, '').slice(-10);
  if (r.length < 10) { bildir('Telefon eksik görünüyor', true); return; }
  const ayni = [...M.kisiler.values()].find((x) => x !== k && x.tel?.replace(/\D/g, '').slice(-10) === r);
  if (ayni) { birlestir(k, ayni); bildir(`${ayni.ad} ile aynı kişi; kartlar birleşti`); } else { kartYaz(k, { tel }); bildir('Telefon karta yazıldı'); }
}
const yarin = (gun, saat) => { const d = new Date(); d.setDate(d.getDate() + gun); d.setHours(saat, 0, 0, 0); return d.getTime(); };
export function hatirlatAc(b, g) {
  const aksam = yarin(0, 18), l = [['1', 'saat', '1 saat sonra', ileriZaman(Date.now() + 36e5)], ...(aksam - Date.now() > 72e5 ? [['aksam', 'saat', 'Bu akşam', '18:00']] : []), ['yarin', 'takvim', 'Yarın sabah', '09:00'], ['3', 'takvim', '3 gün sonra', ileriZaman(yarin(3, 9))], ['7', 'takvim', 'Haftaya', ileriZaman(yarin(7, 9))], ['sec', 'takvim', 'Gün ve saat seç']];
  const kur = (z) => { hatirlat(g, z); bildir(`Hatırlatma: ${ileriZaman(z)}`, false, { ad: 'Geri al', yap: () => hatirlat(g, null) }); };
  menuAc(b, l, (x) => {
    if (x !== 'sec') { kur(x === '1' ? Date.now() + 36e5 : x === 'aksam' ? aksam : x === 'yarin' ? yarin(1, 9) : yarin(Number(x), 9)); return; }
    const gun = (n) => new Date(yarin(n, 12)).toISOString().slice(0, 10);
    acilir(b, `<form class="mj-alan"><div><label>Gün<input type="date" value="${gun(1)}" min="${gun(0)}" required></label><label>Saat${saatSec('09:00', 15)}</label></div><p class="mj-ne"></p><div><button class="btn kucuk">Kur</button><button type="button" class="btn kucuk ikincil" data-kapat>Vazgeç</button></div></form>`, (m, kapat) => {
      const f = $('form', m), zaman = () => new Date(`${$('input', m).value}T${$('select', m).value}`).getTime();
      const oku = () => { const z = zaman(); $('.mj-ne', m).textContent = z > Date.now() ? `Hatırlatma ${ileriZaman(z)}` : 'Geçmiş bir zaman'; $('.btn', m).disabled = !(z > Date.now()); };
      f.oninput = oku; oku();
      f.onsubmit = (e) => { e.preventDefault(); kapat(); kur(zaman()); };
    });
  }, 'Ne zaman hatırlatsın?');
}
export function etiketSec(b, k) {
  acilir(b, '<form class="mj-etiket"><h2 class="mj-dar">Etiketler</h2><label class="mj-pk-ara"><input type="text" placeholder="Etiket ara ya da yaz" aria-label="Etiket" autocomplete="off" maxlength="24"></label><div class="mj-menu"></div><button type="button" class="btn mj-dar" data-kapat>Tamam</button></form>', (m, kapat) => {
    const i = $('input', m), kutu2 = $('.mj-menu', m);
    const ciz = () => {
      const w = sade(i.value), l = M.etiketler.filter((e) => sade(e).includes(w)), yeni = i.value.trim() && !M.etiketler.some((e) => sade(e) === w);
      kutu2.innerHTML = `${l.map((e) => `<button type="button" data-e="${esc(e)}" ${k.etiket.includes(e) ? 'aria-pressed="true"' : ''}><span>${esc(e)}</span>${k.etiket.includes(e) ? im('tik', 16) : ''}</button>`).join('')}${yeni ? `<button type="button" data-e="${esc(i.value.trim())}">${im('arti', 16)}<span>“${esc(i.value.trim())}” etiketini aç</span></button>` : ''}`;
    };
    i.oninput = ciz; ciz();
    $('form', m).onsubmit = (e) => { e.preventDefault(); const v = i.value.trim(); if (v) { etiketAc(k, M.etiketler.find((x) => sade(x) === sade(v)) || v); kapat(); } };
    kutu2.onclick = (e) => { const d = e.target.closest('[data-e]'); if (!d) return; etiketAc(k, d.dataset.e); i.value = ''; ciz(); };
    if (matchMedia('(hover: hover)').matches) i.focus();
  });
}

export const kartIsleri = {
  kopyala: async (b) => { try { await navigator.clipboard.writeText(b.dataset.v); bildir('Kopyalandı'); } catch { bildir('Kopyalanamadı', true); } },
  telYaz: (b, g) => alanYaz(b, 'Telefon', '', (v) => v && telKaydet(g, v), { tel: true, ornek: '0532 …' }),
  hitapYaz: (b, g) => { const k = kisi(g); alanYaz(b, 'Hazır yazılar nasıl başlasın', k.hitap || '', (v) => kartYaz(k, { hitap: v }), { ornek: 'Deniz Bey' }); },
  teklif: () => bildir('Teklif ekranı CRM’in öteki bölümüyle birlikte açılacak'),
  hatirlat: hatirlatAc,
  hatirSil: (b, g) => { const z = g.hatirlat; hatirlat(g, null); bildir('Hatırlatma kaldırıldı', false, { ad: 'Geri al', yap: () => hatirlat(g, z) }); },
  etiket: (b, g) => etiketSec(b, kisi(g)),
  etiketSil: (b, g) => etiketAc(kisi(g), b.dataset.v),
  kampanya: (b, g) => kartYaz(kisi(g), { kampanyasiz: b.checked }),
  kartFoto: (b, g) => goster([...new Set(fotolar(g))], Number(b.dataset.v), kisi(g).ad),
  kartNot: (b, g) => acilir(b, '<form class="mj-alan"><label>Not<textarea rows="3" placeholder="Müşteri görmez"></textarea></label><div><button class="btn kucuk">Kaydet</button><button type="button" class="btn kucuk ikincil" data-kapat>Vazgeç</button></div></form>', (m, kapat) => { const t = $('textarea', m); t.focus(); $('form', m).onsubmit = (e) => { e.preventDefault(); if (t.value.trim()) notYaz(g, t.value.trim()); kapat(); }; }),
  musteriYap: (b, g) => {
    const k = kisi(g);
    modal(`<h2>Müşteri yap</h2><form id="mj-my"><label for="mj-my-ad">Ad soyad ya da firma</label><input id="mj-my-ad" value="${esc(/[_\d]/.test(k.ad) ? '' : k.ad)}" placeholder="${esc(k.ad)}" autocomplete="off" required><label for="mj-my-tel">Telefon</label><input id="mj-my-tel" type="tel" value="${esc(k.tel || '')}" autocomplete="off"><label for="mj-my-hitap">Hitap</label><input id="mj-my-hitap" value="${esc(k.hitap || '')}" placeholder="Deniz Bey" autocomplete="off">
      <div class="dugmeler" style="margin-top:14px"><button class="btn">Müşteri yap</button><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div></form>`, (m, kapat) => {
      $('#mj-my', m).onsubmit = async (e) => {
        e.preventDefault();
        const d = $('.btn', e.target), al = (x) => $(`#mj-my-${x}`, m).value.trim(); d.disabled = true;
        try { const var_ = await musteriYap(g, { ad: al('ad'), tel: al('tel'), hitap: al('hitap') }); kapat(); bildir(var_ ? `${var_} zaten müşteri listende; yazışma onun kartına bağlandı` : `${k.ad} müşteri listesine eklendi`); } catch (h) { d.disabled = false; bildir(h.message, true); }
      };
      if (matchMedia('(hover: hover)').matches) $('#mj-my-ad', m).focus();
    });
  },
  bagla: (b, g) => {
    const k = kisi(g), l = musteriListesi(k);
    modal(`<h2>Hangi müşteri?</h2><p class="soluk" style="margin:3px 0 10px">${esc(k.ad)} ${M.gercek ? 'bu müşterinin kartına bağlanır; siparişi yazışmanın yanında görünür.' : 'ile aynı kişiyse yazışmaları tek kartta birleşir.'}</p><input type="search" placeholder="Ad ya da telefon" aria-label="Müşteri ara" autocomplete="off"><div class="mj-baglist"></div><div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
      const ciz = () => { const w = sade($('input', m).value); $('.mj-baglist', m).innerHTML = l.filter((x) => sade(`${x.ad} ${x.tel}`).includes(w)).map((x) => `<button type="button" data-k="${x.id}">${av(x.ad)}<span><b>${esc(x.ad)}</b><small>${esc([x.asama, x.tel].filter(Boolean).join(', '))}</small></span></button>`).join('') || '<p class="soluk">Bulunamadı.</p>'; };
      $('input', m).oninput = ciz; ciz();
      $('.mj-baglist', m).onclick = async (e) => { const d = e.target.closest('[data-k]'); if (!d) return; d.disabled = true; try { const ad = await musteriBagla(g, d.dataset.k); kapat(); bildir(`${ad} kartına bağlandı`); } catch (h) { d.disabled = false; bildir(h.message, true); } };
    });
  },
};
