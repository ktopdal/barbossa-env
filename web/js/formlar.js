// Barbossa ERP - kayıt pencereleri: para girişi, ödeme, plan, tekne siparişi, maliyet
import { sb, D, $, $$, esc, ikon, bildir, hataVarsa, modal, sayiOku, sayiYaz, sade } from './ortak.js';
import { V, denemeMi, denemeSil, PIYASA, KART_ODEME, kayitYaz, katAdi, kalemKisa, bugun, gunEUR, gunEURKayit, gunKur, harEUR, bozdurulan, YOL, virman, virmanYaz, sirketMi, TAHSILAT_IADE, tahsilatIadesi, tlDeger, iadeIsareti, iadeIsaretle, iadeNotu, iadeAsli, iadeleri, iadeKalan, tamIade, kurYaz, dv, tTarih, gunAy, tedAnahtar, tedAd, ekOdemesi, notMetni, notIsareti, GIRIS_KAT, CIKIS_KAT, PLAN_DURUM, DOVIZLER, SIMGE } from './veri.js';
import { ikiTus, ikiTusBagla } from './cikti.js';
import { tedarikciSec } from './tedarikci.js';
import { duzenliPenceresi } from './duzenli.js';
import { belgeleriSil } from './belge.js';

// Alan: { k, l, t: 'sayi'|'tarih'|'secim'|'uzun'|'onay'|'ted' (tedarikçi seçimi), s: seçenekler, sayi: seçilen değer sayıdır, zorunlu, ipucu, yan: sonraki alanla yan yana, ek: "Ayrıntılar" altında }
export function formModal(baslikMetni, alanlar, kayit, kaydet, sil, { alt = '', hazir, dugme = 'Kaydet', silYazi = 'Sil', silSor = 'Silinsin mi? Değişiklik geçmişinden geri alabilirsin.' } = {}) {
  const girdi = (a) => {
    const v = kayit[a.k] ?? '', id = `id="f-${a.k}"`;
    if (a.t === 'secim') return `<select ${id}>${a.s.map(([d, l]) => `<option value="${esc(d)}" ${String(v) === String(d) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    if (a.t === 'uzun') return `<textarea ${id}>${esc(v)}</textarea>`;
    if (a.t === 'tarih') return `<input ${id} type="date" value="${esc(v)}">`;
    if (a.t === 'saat') return `<input ${id} type="time" value="${esc(v)}">`;
    if (a.t === 'sayi') return `<input ${id} inputmode="decimal" autocomplete="off" value="${esc(sayiYaz(v))}">`;
    if (a.t === 'ted') return `<button type="button" class="sec-alan ${v ? '' : 'bosta'}" data-ted="${a.k}"><span>${esc(v ? tedAd(v) : a.bos || 'Seç')}</span>${ikon('asagi', 15)}</button><input type="hidden" ${id} value="${esc(v)}">`;
    return `<input ${id} value="${esc(v)}" autocomplete="off" ${a.oneri ? `list="f-${a.k}-l"` : ''}>${a.oneri ? `<datalist id="f-${a.k}-l">${a.oneri.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>` : ''}`;
  };
  const alan = (a) => (a.t === 'onay'
    ? `<label class="satir" data-alan="${a.k}"><input type="checkbox" id="f-${a.k}" ${kayit[a.k] ? 'checked' : ''}> ${esc(a.l)}</label>`
    : `<div data-alan="${a.k}"><label for="f-${a.k}">${esc(a.l)}</label>${girdi(a)}${a.ipucu ? `<div class="soluk">${esc(a.ipucu)}</div>` : ''}</div>`);
  const diz = (l) => {
    let h = '';
    for (let i = 0; i < l.length; i++) h += l[i].yan && l[i + 1] ? `<div class="ikili-alan">${alan(l[i])}${alan(l[++i])}</div>` : alan(l[i]);
    return h;
  };
  const ana = alanlar.filter((a) => !a.ek), ek = alanlar.filter((a) => a.ek);
  modal(`<h2>${esc(baslikMetni)}</h2>${alt}${diz(ana)}<div class="canli" id="f-canli"></div>
    ${ek.length ? `<details class="ek"><summary>Ayrıntılar</summary>${diz(ek)}</details>` : ''}
    <div class="dugmeler"><button class="btn" id="f-kaydet">${esc(dugme)}</button><button class="btn ikincil" data-kapat>Vazgeç</button>
    ${sil ? `<button class="btn tehlike" id="f-sil">${esc(silYazi)}</button>` : ''}</div>`, (m, kapat) => {
    const oku = () => {
      const y = {};
      for (const a of alanlar) {
        const el = $('#f-' + a.k, m), raw = el.value;
        y[a.k] = a.t === 'onay' ? el.checked : a.t === 'sayi' ? sayiOku(raw) : a.t === 'tarih' ? raw || null : a.t === 'secim' && a.sayi ? (raw === '' ? null : Number(raw)) : raw.trim();
      }
      return y;
    };
    const eksikAc = (k) => { const el = $('#f-' + k, m); const d = el.closest('details'); if (d) d.open = true; el.focus(); };
    $('#f-kaydet', m).onclick = async (e) => {
      const y = oku();
      for (const a of alanlar) {
        if (a.t === 'sayi' && y[a.k] == null && $('#f-' + a.k, m).value.trim()) { bildir(`${a.l}: sayı olarak yaz`, true); eksikAc(a.k); return; }
        if (a.zorunlu && !$(`[data-alan="${a.k}"]`, m).hidden && (y[a.k] == null || y[a.k] === '')) { bildir(`${a.l} gerekli`, true); eksikAc(a.k); return; }
      }
      e.target.disabled = true;
      try { await kaydet(y); kapat(); } catch (x) { if (x?.alan) eksikAc(x.alan); else { console.error(x); if (x instanceof TypeError || x instanceof ReferenceError) bildir('Kaydedilemedi: ' + x.message, true); } } finally { e.target.disabled = false; }
    };
    $$('[data-ted]', m).forEach((b) => { const bos = alanlar.find((a) => a.k === b.dataset.ted).bos || 'Yazılmadı'; b.onclick = () => tedarikciSec({ secili: $('#f-' + b.dataset.ted, m).value, bos: bos === PIYASA ? '' : bos }, (ad) => {
      $('#f-' + b.dataset.ted, m).value = ad; $('span', b).textContent = ad || bos; b.classList.toggle('bosta', !ad && bos !== PIYASA);
      $('#f-' + b.dataset.ted, m).dispatchEvent(new Event('input', { bubbles: true }));
    }); });
    if (sil) $('#f-sil', m).onclick = async () => { if (confirm(silSor)) { try { await sil(); kapat(); } catch { /* hata gösterildi */ } } };
    if (hazir) { hazir(m, oku); m.addEventListener('input', () => hazir(m, oku)); }
    if (matchMedia('(pointer: fine)').matches) $('input:not([type=checkbox]):not([type=date]):not([type=time]), select, textarea', m)?.focus();
  });
}
const alanHatasi = (metin, alan) => { bildir(metin, true); return Object.assign(new Error(metin), { alan }); };

export const tekneSecenek = (bos = 'Tekneye bağlı değil') => [...(V.deneme ? [] : [['', bos]]), ...V.siparisler.map((s) => [s.id, s.ad])]; // denemede yalnız denemenin kendisi
const secenek = (l, bos) => [...new Set(l)].map((x) => [x, katAdi(x) || bos]);

// ------------------------------------------------------------------ para girişi / ödeme
// Gelen ya da geri verilen paranın yolu
const yolSecenek = (k) => [['', 'Seçilmedi'], ['Banka', 'Banka, şirket hesabı'], ['Şahsi hesap', 'Banka, şahsi hesap'], ...['Nakit', 'Talimat ile', 'Kredi kartı', 'Çek'].map((x) => [x, YOL[x]]), ...(k && !YOL[k] ? [[k, k]] : [])];
export function hareketFormu(h, sonra) {
  if (tahsilatIadesi(h)) return iadeVer(null, sonra, h);
  const asil = h;
  const yeni = !h.id, giris = h.yon === 'giris';
  const plan = h.plan_id ? V.plan.find((p) => p.id === h.plan_id) : null;
  const vr = virman(h), [, bt, bn] = (vr ? '' : h.belge || '').match(/^(Fatura|Resmî makbuz|Diğer)?(?: · )?(.*)$/) || [];
  // Düzenli bir ödemenin vadesine bağlıysa: işaret notta görünmez, kaydederken yerine konur
  const isaret = notIsareti(h.notlar), [, dk, dv_] = isaret.split(':'), duz = dk ? V.duzenli.find((d) => d.key === dk) : null, duzVade = duz?.vadeler.find((x) => x.v === dv_);
  h = { ...h, notlar: notMetni(h.notlar), belge_tur: bt || (bn ? 'Diğer' : ''), belge_no: bn || '', gonderen: vr?.ad || '', gtur: vr?.sahis ? 'sahis' : 'sirket', virman: !!vr?.alindi, plani_kapat: isaret && !yeni ? !/:kismi$/.test(isaret) : !!h._planiKapat, bagla: true };
  // Elle yazılan ödeme hangi açık borca ait: plandaki satır (adı geçiyorsa) ya da düzenli ödemenin sıradaki günü. Tutarı tam uyan, yoksa günü en yakın olan
  const bagli = yeni && !giris && !isaret && !plan;
  const bagBul = (y) => {
    const ad = sade(y.karsi_taraf);
    if (!bagli || ad.length < 3 || y.kategori === 'Personel') return null;
    const l = [...V.plan.filter((p) => p.yon === 'cikis' && p._kalan > 0 && p.doviz === y.doviz && !ekOdemesi(p) && sade(p.kalem).includes(ad)).map((p) => ({ plan: p, ad: kalemKisa(p.kalem), gun: p.vade, kalan: p._kalan, tur: p.kategori })),
      ...V.duzenli.filter((d) => d.sonraki && sade(d.ad) === ad).map((d) => ({ dz: d, ad: d.ad, gun: d.sonraki.gun, kalan: d.sonraki.kalan, tur: d.kategori }))];
    const uyan = l.filter((x) => x.kalan != null && y.tutar != null && Math.abs(x.kalan - y.tutar) < 0.005);
    const x = (uyan.length ? uyan : l).sort((a, b) => (a.gun || '9999').localeCompare(b.gun || '9999'))[0];
    return x ? { ...x, tam: !!x.dz?.tahmini || x.kalan == null || y.tutar == null || (x.dz && x.dz.doviz !== y.doviz) || y.tutar > x.kalan - 0.005 } : null;
  };
  const tutar = [{ k: 'tutar', l: giris ? 'Gelen tutar' : 'Ödenen tutar', t: 'sayi', zorunlu: true, yan: true },
    { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) }];
  const gun = [{ k: 'tarih', l: 'Tarih', t: 'tarih', zorunlu: true, yan: true },
    { k: 'kanal', l: giris ? 'Ödeme şekli' : 'Nereden ödendi', t: 'secim', s: giris ? yolSecenek(h.kanal) : secenek(['', 'Banka', 'Nakit', 'Kredi kartı', 'Çek', h.kanal || ''], 'Seçilmedi') }];
  const tur = { k: 'kategori', l: 'Tür', t: 'secim', s: secenek([...(giris ? GIRIS_KAT : CIKIS_KAT), ...(h.kategori ? [h.kategori] : []), ...(giris ? CIKIS_KAT : GIRIS_KAT)]) };
  const belge = [{ k: 'belge_tur', l: 'Belge', t: 'secim', ek: true, yan: true, s: [['', 'Girilmedi'], ['Fatura', 'Fatura'], ['Resmî makbuz', 'Resmî makbuz (vergi, SGK)'], ['Diğer', 'Diğer']] },
    { k: 'belge_no', l: 'Belge no', ek: true }];
  const son = [{ k: 'notlar', l: 'Not', t: 'uzun', ek: true }];
  if (!yeni) son.unshift({ k: 'yon', l: 'Yön', t: 'secim', s: [['giris', 'Para girişi (+)'], ['cikis', 'Ödeme (−)']], ek: true });
  const alanlar = giris ? [
    { k: 'siparis_id', l: 'Hangi tekne için', t: 'secim', s: tekneSecenek('Tekne değil, başka bir giriş'), sayi: true },
    ...tutar,
    { k: 'sozlesme_dovizinde', l: 'Kaç euro sayıldı', t: 'sayi', ipucu: 'Müşterinin borcundan yalnız bu düşer.' },
    { k: 'tl_karsiligi', l: 'Bozdurduysan eline geçen TL', t: 'sayi', ipucu: 'Kasaya bu TL girer. Bozdurmadıysan boş bırak.' },
    ...gun,
    { k: 'gonderen', l: 'Parayı gönderen, müşteriden başkasıysa', ipucu: 'Kişi ya da firma adı.', oneri: [...new Set(V.hareket.map((x) => virman(x)?.ad).filter(Boolean))] },
    { k: 'gtur', l: 'Gönderen şirket mi, şahıs mı', t: 'secim', s: [['sirket', 'Şirket'], ['sahis', 'Şahıs']], ipucu: 'Şirketten virman yazısı alınır. Şahıstan alınmaz: parayı iade edersin, müşteri kendi hesabından gönderir.' },
    { k: 'virman', l: 'Virman yazısı alındı', t: 'onay' },
    { k: 'karsi_taraf', l: 'Kimden, ne için', ek: true }, { ...tur, ek: true }, ...belge, ...son,
  ] : [
    { k: 'karsi_taraf', l: 'Kime, ne için', zorunlu: true, oneri: [...new Set([...V.personel.map((p) => p.ad), ...V.duzenli.filter((d) => d.sonraki).map((d) => d.ad), ...V.plan.filter((p) => p.yon === 'cikis' && p._kalan > 0 && !ekOdemesi(p)).map((p) => kalemKisa(p.kalem)), ...V.hareket.filter((x) => x.yon === 'cikis').slice(0, 60).map((x) => x.karsi_taraf).filter(Boolean)])] },
    ...tutar,
    { ...tur, yan: true }, { k: 'siparis_id', l: 'Tekne', t: 'secim', s: tekneSecenek(), sayi: true },
    ...gun,
    ...(plan ? [{ k: 'plani_kapat', l: `Plandaki "${plan.kalem || plan.kategori}" satırı bununla kapansın`, t: 'onay' }] : isaret ? [{ k: 'plani_kapat', l: `${gunAy(duzVade?.gun || dv_)} ödemesi bununla kapansın`, t: 'onay' }] : bagli ? [{ k: 'bagla', l: 'Bununla kapansın', t: 'onay' }] : []),
    { k: 'sozlesme_dovizinde', l: 'Euro karşılığı', t: 'sayi', ek: true, ipucu: 'Boş bırakırsan ödeme gününün Merkez Bankası satış kuruyla hesaplanır. Alım euro üzerinden anlaşıldıysa o tutarı yaz.' },
    ...belge, { k: 'tl_karsiligi', l: 'TL karşılığı (yalnız € ve $ ödemede)', t: 'sayi', ek: true }, ...son,
  ];
  formModal(yeni ? (giris ? 'Para girişi' : 'Ödeme') : giris ? 'Para girişini düzenle' : 'Ödemeyi düzenle', alanlar, h, async (y) => {
    const yon = y.yon || h.yon;
    const tekne = V.siparisler.find((x) => x.id === y.siparis_id);
    if (!(y.tutar > 0)) throw alanHatasi('Tutar sıfırdan büyük olmalı', 'tutar');
    if (yon === 'giris' && tekne && y.doviz !== tekne.para_birimi && y.sozlesme_dovizinde == null) throw alanHatasi('Kaç euro sayıldığını yaz; borçtan bu düşecek', 'sozlesme_dovizinde');
    if (yon === 'giris' && tekne && y.kategori !== 'Sipariş tahsilatı' && yeni) y.kategori = 'Sipariş tahsilatı';
    if (yon === 'giris' && !tekne && y.kategori === 'Sipariş tahsilatı') y.kategori = 'Diğer giriş';
    if (y.doviz === 'TRY') y.tl_karsiligi = y.tutar;
    // Kurdan hesaplanmış karşılık, tutar/tarih değişince yenilenir; elle yazılan korunur
    const eski = h.id && !(h.yon === 'giris' && h.siparis_id) ? gunEUR(h.tutar, h.doviz, h.tarih) : null;
    if (y.doviz === 'EUR') y.sozlesme_dovizinde = null;
    else if (y.sozlesme_dovizinde == null || (eski != null && Math.abs(y.sozlesme_dovizinde - eski) < 0.005)) y.sozlesme_dovizinde = gunEURKayit(y.tutar, y.doviz, y.tarih);
    const { belge_tur, belge_no, plani_kapat, bagla, gonderen, gtur, virman: yaziGeldi, ...alan } = y;
    const bag = bagla ? bagBul(y) : null, dz = bag?.dz, kisi = !giris && V.personel.find((p) => sade(p.ad) === sade(y.karsi_taraf));
    if (dz || (kisi && y.kategori === 'Personel')) alan.karsi_taraf = (dz || kisi).ad; // listedeki yazılışıyla
    if (isaret) alan.notlar = `${alan.notlar} [${isaret.replace(/:kismi$/, '')}${plani_kapat ? '' : ':kismi'}]`.trim();
    else if (dz) alan.notlar = `${alan.notlar} [duzenli:${dz.key}:${dz.sonraki.v}${bag.tam ? '' : ':kismi'}]`.trim();
    const kayit = { ...alan, yon, belge: yon === 'giris' && tekne && gonderen ? virmanYaz(gonderen, yaziGeldi, gtur === 'sahis') : [belge_tur, belge_no].filter(Boolean).join(' · '), plan_id: h.plan_id ?? bag?.plan?.id ?? null };
    const donen = giris && !yeni ? iadeleri(asil) : []; // günü ya da tutarı düzeltilince iadesi ona bağlı kalsın
    const r = yeni ? await sb.from('nakit_hareketleri').insert(kayit) : await sb.from('nakit_hareketleri').update(kayit).eq('id', h.id);
    hataVarsa(r.error);
    if (iadeIsaretle(kayit) !== iadeIsaretle(asil)) for (const x of donen) hataVarsa((await sb.from('nakit_hareketleri').update({ notlar: iadeNotu(kayit) }).eq('id', x.id)).error);
    const kapanan = plan ? plani_kapat && plan : bag?.tam && bag.plan;
    if (kapanan) hataVarsa((await sb.from('nakit_plan').update({ durum: 'odendi' }).eq('id', kapanan.id)).error);
    bildir('Kaydedildi');
    sonra(kayit);
  }, yeni ? null : async () => { if (giris && iadeleri(asil).length) throw alanHatasi('Önce bu paranın iadesini sil'); hataVarsa((await sb.from('nakit_hareketleri').delete().eq('id', h.id)).error); bildir('Silindi'); sonra(); }, {
    alt: yeni ? '' : giris ? (h.siparis_id && h.kategori !== 'İade' ? `<p class="soluk" style="margin:3px 0 0">${tamIade(asil) ? 'Bu para iade edildi; müşterinin borcu yeniden açıldı.' : 'Parayı geri verdiysen: <button type="button" class="metin-btn ic" style="font-size:12px" id="h-geri" data-kapat>iade et</button>'}</p>` : '') : `<p class="soluk" style="margin:3px 0 0">${/İade edildi/.test(h.notlar) ? 'Bu ödeme iade edildi; ikisi birbirini götürür.' : `Para geri geldiyse: <button type="button" class="metin-btn ic" style="font-size:12px" id="h-iade" data-kapat>iade geldi</button>`}</p>`,
    hazir(m, oku) {
      const y = oku(), kutu = $('#f-canli', m);
      const iade = $('#h-iade', m), geri = $('#h-geri', m);
      if (geri) geri.onclick = () => iadeVer(asil, sonra);
      if (iade) iade.onclick = () => iadePenceresi(h, isaret, sonra);
      const tahsilat = giris && y.siparis_id;
      // Ad personelden, plandan ya da düzenli ödemelerdense türü kendiliğinden gelir (elle değiştirilmediyse)
      const turu = $('#f-kategori', m), kisi = !giris && y.karsi_taraf && V.personel.some((p) => sade(p.ad) === sade(y.karsi_taraf));
      turu.onchange = () => { turu.dataset.elle = '1'; };
      if (yeni && !giris && !turu.dataset.elle && h.kategori === 'Genel gider') { const t = kisi ? 'Personel' : bagBul({ ...y, kategori: '' })?.tur || 'Genel gider'; if (t !== y.kategori) { turu.value = t; y.kategori = t; } }
      const bagE = $('[data-alan="bagla"]', m), bag = bagE && bagBul(y);
      if (bagE) { bagE.hidden = !bag; if (bag) bagE.lastChild.textContent = ` ${bag.gun ? `${gunAy(bag.gun)} günü ödenecek` : 'Plandaki'} "${bag.ad}" ${bag.tam ? 'bununla kapansın' : `borcundan düşsün, ${dv(bag.kalan - y.tutar, y.doviz)} kalır`}`; }
      // Plandaki tutarın azı ödendiyse satır açık kalsın (elle değiştirilmediyse)
      const kutucuk = $('#f-plani_kapat', m);
      if (kutucuk) {
        kutucuk.onchange = () => { kutucuk.dataset.elle = '1'; };
        if (plan) { if (!kutucuk.dataset.elle && plan._kalan && y.doviz === plan.doviz) kutucuk.checked = !(y.tutar < plan._kalan - 0.005); }
        else if (yeni && !kutucuk.dataset.elle && duzVade?.kalan && y.doviz === duz.doviz) kutucuk.checked = duz.tahmini || !(y.tutar < duzVade.kalan - 0.005);
      }
      const el = $('[data-alan="sozlesme_dovizinde"]', m);
      el.hidden = y.doviz === 'EUR' || (giris && !tahsilat);
      if (giris) {
        $('[data-alan="tl_karsiligi"]', m).hidden = y.doviz === 'TRY';
        $('[data-alan="gonderen"]', m).hidden = !tahsilat; 
        const gt = $('#f-gtur', m); gt.onchange = () => { gt.dataset.elle = '1'; };
        if (!vr && !gt.dataset.elle && y.gonderen) gt.value = y.gtur = sirketMi(y.gonderen) ? 'sirket' : 'sahis';
        $('[data-alan="gtur"]', m).hidden = !tahsilat || !y.gonderen; $('[data-alan="virman"]', m).hidden = !tahsilat || !y.gonderen || y.gtur === 'sahis';
        ['belge_tur', 'belge_no'].forEach((k) => ($(`[data-alan="${k}"]`, m).hidden = !!(tahsilat && y.gonderen))); // belgesi virman yazısıdır
        const b = y.tutar && bozdurulan({ ...y, yon: 'giris' }), e = y.doviz === 'EUR' ? y.tutar : y.sozlesme_dovizinde;
        if (b) { kutu.textContent = `${tahsilat && e ? `Borçtan ${dv(e)} düşer. ` : ''}Bozdurulan kur ${kurYaz(b / y.tutar)}`; return; }
      }
      if (tahsilat && y.tutar && y.sozlesme_dovizinde && y.doviz === 'TRY') { kutu.textContent = `Borçtan ${dv(y.sozlesme_dovizinde)} düşer. Alınan kur ${kurYaz(y.tutar / y.sozlesme_dovizinde)}`; return; }
      if (!tahsilat && y.tutar && y.doviz !== 'EUR' && y.tarih) {
        const g = gunKur(y.tarih), e = gunEUR(y.tutar, y.doviz, y.tarih);
        if (!giris && y.kategori === 'Personel' && V.personel.length && y.karsi_taraf && !kisi) { kutu.textContent = 'Personel listesinde bu ad yok; kimsenin alacağından düşmez.'; return; }
        if (!giris && y.kanal === 'Kredi kartı') { kutu.textContent = `Kasadan düşmez, kart borcuna yazılır${e == null ? '' : ` (${dv(e)})`}. Ekstreyi ödeyince kasadan düşer.`; return; }
        kutu.textContent = e == null ? 'Bu günün kuru bulunamadı; euro karşılığını Ayrıntılar altına yaz.' : `${dv(e)} eder (${tTarih(g.gun)} satış kuru, 1 € = ${kurYaz(g.EUR)} TL)`;
        return;
      }
      kutu.textContent = '';
    },
  });
}
export const paraGirisi = (sonra, ek = {}) => hareketFormu({ tarih: bugun(), yon: 'giris', kategori: 'Sipariş tahsilatı', doviz: 'TRY', kanal: 'Banka', ...ek }, sonra);
export const odeme = (sonra, ek = {}) => hareketFormu({ tarih: bugun(), yon: 'cikis', kategori: 'Genel gider', doviz: 'TRY', ...ek }, sonra);
export const kartOdemesi = (sonra) => odeme(sonra, { kategori: KART_ODEME, karsi_taraf: 'Kredi kartı ekstresi', tutar: V.h.kartTL > 0 ? V.h.kartTL : null, kanal: 'Banka' });

// Geri gelen para: aynı ad, aynı yer, aynı tutarla giriş yazılır; tamamı geldiyse ödemenin etkisi sıfırlanır
function iadePenceresi(h, isaret, sonra) {
  formModal(`${h.karsi_taraf || katAdi(h.kategori)}, iade`, [{ k: 'tutar', l: `Geri gelen tutar (${SIMGE[h.doviz]})`, t: 'sayi', zorunlu: true, yan: true }, { k: 'tarih', l: 'Geldiği gün', t: 'tarih', zorunlu: true }], { tutar: h.tutar, tarih: bugun() }, async (y) => {
    if (!(y.tutar > 0) || y.tutar > Number(h.tutar) + 0.005) throw alanHatasi(`En çok ${dv(h.tutar, h.doviz)} olabilir`, 'tutar');
    const e = harEUR(h), oran = y.tutar / Number(h.tutar);
    hataVarsa((await sb.from('nakit_hareketleri').insert({ tarih: y.tarih, yon: 'giris', kategori: 'İade', karsi_taraf: h.karsi_taraf, kanal: h.kanal || '', doviz: h.doviz, tutar: y.tutar, sozlesme_dovizinde: h.doviz === 'EUR' || e == null ? null : Math.round(e * oran * 100) / 100, tl_karsiligi: h.doviz === 'TRY' ? y.tutar : h.tl_karsiligi != null ? Math.round(h.tl_karsiligi * oran * 100) / 100 : null, notlar: `${gunAy(h.tarih, true)} ödemesinin iadesi` })).error);
    const metin = [h.notlar, `İade edildi, ${gunAy(y.tarih, true)}${oran < 0.9999 ? `, ${dv(y.tutar, h.doviz)}` : ''}`].filter(Boolean).join(' · ');
    hataVarsa((await sb.from('nakit_hareketleri').update({ notlar: `${metin}${isaret ? ` [${isaret}]` : ''}` }).eq('id', h.id)).error);
    bildir('İade yazıldı'); sonra();
  }, null, { alt: `<p class="soluk" style="margin:3px 0 0">${tTarih(h.tarih)} günü ${dv(h.tutar, h.doviz)} ödenmişti. ${h.kanal === 'Kredi kartı' ? 'Kart borcundan düşer.' : 'Kasaya geri eklenir.'}</p>`, dugme: 'İadeyi yaz' });
}

const ELDEN_SINIR = 30000; // TL; üstündeki tahsilat ve ödeme bankadan geçmek zorunda (459 sıra no.lu VUK tebliği, 30.11.2024'ten beri bu tutar)
// Tahsilatı geri verme: kasadan para çıkar, müşterinin borcu o kadar yeniden açılır. asil: geri verilen tahsilat; r: düzenlenen iade kaydı
function iadeVer(asil, sonra, r = null) {
  asil ||= iadeAsli(r) || { yon: 'giris', siparis_id: r.siparis_id, kanal: r.kanal, ...iadeIsareti(r) };
  const d = asil.doviz, yuv = (n) => Math.round(n * 100) / 100, e0 = harEUR(asil), pay = r && e0 ? harEUR(r) / e0 : 0, enCok = yuv(Number(asil.tutar) * (e0 ? iadeKalan(asil) / e0 + pay : 1)), kime = virman(asil)?.ad || asil.karsi_taraf || V.siparisler.find((s) => s.id === asil.siparis_id)?.ad || '';
  formModal(`${kime}, iade`, [
    { k: 'tutar', l: `Geri verilen (${SIMGE[d]})`, t: 'sayi', zorunlu: true, yan: true }, { k: 'tarih', l: 'Verdiğin gün', t: 'tarih', zorunlu: true },
    ...(d === 'TRY' ? [] : [{ k: 'neyle', l: 'Neyle verdin', t: 'secim', s: [[d, `${SIMGE[d]} verdim`], ['TRY', 'TL verdim']], yan: true }, { k: 'tl', l: 'Kaç TL', t: 'sayi' }]),
    { k: 'kime', l: 'Kime', zorunlu: true, yan: true }, { k: 'kanal', l: 'Ödeme şekli', t: 'secim', s: yolSecenek(asil.kanal) },
    ...(r ? [{ k: 'yazi', l: 'İade yazısı alındı', t: 'onay' }] : []),
  ], r ? { tutar: e0 ? yuv(Number(asil.tutar) * pay) : r.tutar, tarih: r.tarih, neyle: r.doviz, tl: d === 'TRY' ? null : r.tl_karsiligi, kime: r.karsi_taraf, kanal: r.kanal, yazi: /alındı$/.test(r.belge || '') } : { tutar: enCok, tarih: bugun(), neyle: d, kime, kanal: asil.kanal }, async (y) => {
    if (!(y.tutar > 0) || y.tutar > enCok + 0.005) throw alanHatasi(`En çok ${dv(enCok, d)} olabilir`, 'tutar');
    const tl = d !== 'TRY' && y.neyle === 'TRY', e = e0 == null ? null : yuv(e0 * y.tutar / Number(asil.tutar));
    if (tl && !(y.tl > 0)) throw alanHatasi('Kaç TL verdiğini yaz', 'tl');
    const kayit = { tarih: y.tarih, yon: 'cikis', kategori: TAHSILAT_IADE, siparis_id: asil.siparis_id, karsi_taraf: y.kime, kanal: y.kanal, doviz: tl ? 'TRY' : d, tutar: tl ? y.tl : y.tutar, sozlesme_dovizinde: !tl && d === 'EUR' ? null : e,
      tl_karsiligi: d === 'TRY' ? y.tutar : y.tl ?? null, belge: `İade yazısı ${y.yazi ? 'alındı' : 'alınacak'}`, notlar: iadeNotu(asil) };
    hataVarsa((r ? await sb.from('nakit_hareketleri').update(kayit).eq('id', r.id) : await sb.from('nakit_hareketleri').insert(kayit)).error);
    bildir('İade yazıldı'); sonra();
  }, r ? async () => { hataVarsa((await sb.from('nakit_hareketleri').delete().eq('id', r.id)).error); bildir('Silindi'); sonra(); } : null, {
    alt: `<p class="soluk" style="margin:3px 0 0">${tTarih(asil.tarih)} günü ${dv(asil.tutar, d)} gelmişti. Geri verdiğin kadarı müşterinin borcuna yeniden eklenir.</p>`, dugme: r ? 'Kaydet' : 'İadeyi yaz', silSor: 'Bu iade silinsin mi? Para yeniden müşteriden alınmış sayılır.',
    hazir(m, oku) {
      const y = oku(), tl = d !== 'TRY' && y.neyle === 'TRY', e = e0 && y.tutar ? e0 * y.tutar / Number(asil.tutar) : 0;
      if (d !== 'TRY') $('[data-alan="tl"] label', m).textContent = tl ? 'Kaç TL verdin' : `${SIMGE[d]} aldıysan ödediğin TL`;
      const elden = y.kanal === 'Nakit' && (tl ? y.tl : tlDeger(y.tutar, d)) > ELDEN_SINIR;
      $('#f-canli', m).textContent = e ? `Müşterinin borcu ${dv(e)} artar.${y.tl && y.tutar && d !== 'TRY' ? ` Kur ${kurYaz(y.tl / y.tutar)}.` : ''}${elden ? ' 30.000 TL üstü elden verilemez, bankadan gönder.' : ''}` : '';
    } });
}

// ------------------------------------------------------------------ plan (taksit, ödeme)
export function planFormu(p, sonra) {
  const yeni = !p.id, giris = p.yon === 'giris';
  const tekneAlani = { k: 'siparis_id', l: 'Tekne', t: 'secim', s: tekneSecenek(), sayi: true };
  const tutar = [{ k: 'tutar', l: 'Tutar', t: 'sayi', yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) }];
  formModal(yeni ? (giris ? 'Beklenen tahsilat' : 'Planlı ödeme') : giris ? 'Tahsilatı düzenle' : 'Planlı ödemeyi düzenle', [
    ...(giris ? [tekneAlani] : []),
    { k: 'kalem', l: giris ? 'Adı' : 'Kime, ne için', zorunlu: true },
    ...tutar,
    { k: 'vade', l: giris ? 'Beklenen gün' : 'Son ödeme günü', t: 'tarih', yan: true }, { k: 'durum', l: 'Durum', t: 'secim', s: Object.entries(PLAN_DURUM) },
    { k: 'kategori', l: 'Tür', t: 'secim', ek: giris, s: secenek([...(giris ? GIRIS_KAT : CIKIS_KAT), ...(p.kategori ? [p.kategori] : [])]) },
    ...(giris ? [] : [{ ...tekneAlani, ek: true }]),
    { k: 'ozel_kur', l: 'Bu kaleme özel kur (TL)', t: 'sayi', ek: true, ipucu: 'Boşsa güncel satış kuru kullanılır.' },
    { k: 'notlar', l: 'Not', t: 'uzun', ek: true },
  ], p, async (y) => {
    const kayit = { ...y, yon: p.yon };
    const r = yeni ? await sb.from('nakit_plan').insert(kayit) : await sb.from('nakit_plan').update(kayit).eq('id', p.id);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('nakit_plan').delete().eq('id', p.id)).error); bildir('Silindi'); sonra(); },
  { alt: yeni || p.tutar != null ? '' : '<p class="soluk" style="margin:4px 0 0">Tutarı yazınca hesaplara girer.</p>' });
}

// Plandaki bir satıra dokununca: geldi/ödendi ya da düzenle
export function planPenceresi(p, sonra) {
  if (p.tutar == null && p.yon === 'cikis') { planFormu({ ...p }, sonra); return; }
  const giris = p.yon === 'giris';
  modal(`<h2>${esc(p.kalem || p.kategori)}</h2>
    <p class="soluk" style="margin:0">${esc([V.siparisler.find((s) => s.id === p.siparis_id)?.ad, p.vade ? tTarih(p.vade) : 'Günü yazılmadı', katAdi(p.kategori)].filter(Boolean).join(' · '))}</p>
    <p class="orta" style="margin:12px 0 0">${p.tutar == null ? 'Tutar yazılmadı' : dv(p._kalan, p.doviz)}</p>
    ${p.tutar != null && Math.abs(p._kalan - Number(p.tutar)) > 0.005 ? `<div class="soluk">${dv(p.tutar, p.doviz)} tutarın kalanı</div>` : ''}
    ${p.notlar && p.notlar !== String(p.tutar) ? `<p class="soluk">${esc(p.notlar)}</p>` : ''}
    <div class="dugmeler"><button class="btn" id="p-ger">${giris ? 'Para geldi' : 'Ödendi'}</button><button class="btn ikincil" id="p-duz">Düzenle</button><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('#p-duz', m).onclick = () => { kapat(); planFormu({ ...p }, sonra); };
    $('#p-ger', m).onclick = () => { kapat(); planOde(p, sonra); };
  });
}
// Plandaki satır gerçekleşti: ödeme ya da para girişi penceresi dolu açılır
export function planOde(p, sonra) {
  const giris = p.yon === 'giris', tekneli = giris && p.siparis_id;
  hareketFormu({ tarih: bugun(), yon: p.yon, kategori: p.kategori, siparis_id: p.siparis_id, karsi_taraf: p.kalem, doviz: p.doviz, tutar: p._kalan || p.tutar, kanal: giris ? 'Banka' : '',
    sozlesme_dovizinde: tekneli ? p._kalan : null, plan_id: giris ? null : p.id, _planiKapat: !giris, ...(ekOdemesi(p) ? { notlar: p.notlar } : {}) }, sonra);
}
export const planBul = (id) => V.plan.find((x) => String(x.id) === String(id));

// Birden çok satır aynı günde: önce listeyi göster
export function planListesi(baslikMetni, satirlar, sonra) {
  modal(`<h2>${esc(baslikMetni)}</h2><div class="liste" style="margin-top:12px">${satirlar.map(planSatir).join('')}</div>
    <div class="dugmeler"><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $$('[data-plan]', m).forEach((el) => (el.onclick = () => { kapat(); planPenceresi(planBul(el.dataset.plan), sonra); }));
  });
}
// Dokununca ne açılır: satın alma fişi, maliyet kalemi, personel, düzenli ödeme, kart ekstresi ya da plan satırı
export const planHedef = (p) => (p._alim ? `data-git="#/satinalma/${p._alim}"` : p._maliyet ? `data-mal="${p._maliyet}"` : p._personel ? 'data-git="#/personel"' : p._duzenli ? `data-duzenli="${esc(p._duzenli)}"` : p._kart ? 'data-kart' : `data-plan="${p.id}"`);
export function planSatir(p) {
  const tekne = V.siparisler.find((s) => s.id === p.siparis_id)?.ad;
  const gec = p.vade && p.vade < V.h.today && p._kalan > 0;
  return `<div class="kalem" ${planHedef(p)} role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(p.kalem || p.kategori)}</div>
    <div class="soluk">${[p.vade ? tTarih(p.vade) : 'Günü yazılmadı', katAdi(p.kategori), tekne, p._alt, !['bekliyor', 'kesin'].includes(p.durum) ? PLAN_DURUM[p.durum] : ''].filter(Boolean).map(esc).join(' · ')}${gec ? ` · <span class="gec">${p._alt === 'karttan' ? 'çekildi mi?' : 'gecikti'}</span>` : ''}</div></div>
    <div class="sag fiyat">${p.tutar == null ? '<span class="rozet uyari">Tutar yaz</span>' : `<b class="${p.yon === 'giris' ? 'arti' : ''}">${p.yon === 'giris' ? '+' : '−'}${dv(p._kalan, p.doviz)}</b>`}
    ${p.tutar != null && Math.abs(p._kalan - Number(p.tutar)) > 0.005 ? `<div class="soluk">${dv(p.tutar, p.doviz)} üzerinden</div>` : ''}${p.doviz !== 'EUR' && p._eur ? `<div class="soluk">${dv(p._eur)}</div>` : ''}</div></div>`;
}

// Eski kayıtlardaki "Sipariş S261229-1" notu da satın alma diye görünür
export const notYaz = (n) => notMetni(n).replace(/^Sipariş (S\d{6}-\d+)/, 'Satın alma $1');
export function hareketSatir(h, { teknesiz = false, tl = false } = {}) {
  const e = harEUR(h), giris = h.yon === 'giris', tahsilat = giris && h.siparis_id, vr = virman(h), geri = tahsilatIadesi(h), bitti = tahsilat && tamIade(h), yaziVar = geri ? /alındı$/.test(h.belge || '') : vr?.alindi, yazi = geri ? 'İade yazısı' : 'Virman yazısı';
  const kurdan = h.doviz === 'TRY' && !tahsilat && e != null && gunKur(h.tarih) && Math.abs(e - gunEUR(h.tutar, h.doviz, h.tarih)) < 0.02;
  const tekne = teknesiz ? '' : V.siparisler.find((s) => s.id === h.siparis_id)?.ad;
  return `<div class="kalem" data-har="${h.id}" role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(h.yon === 'cikis' && tedAnahtar(h.karsi_taraf) === 'piyasa' && h.karsi_taraf ? PIYASA : h.karsi_taraf || katAdi(h.kategori))}</div>
    <div class="soluk">${[tTarih(h.tarih), tl || (teknesiz && tahsilat) ? '' : katAdi(h.kategori), tekne, h.kanal, teknesiz && tahsilat ? '' : notYaz(h.notlar)].filter(Boolean).map(esc).join(' · ')}</div>${vr ? `<div class="soluk">Gönderen: <b>${esc(vr.ad)}</b></div>` : ''}${vr || geri || bitti ? `<div class="yazi-satir">${bitti ? '<span class="rozet">iade edildi</span>' : vr?.sahis ? `<span class="rozet uyari">iade edilecek</span><button type="button" class="metin-btn ic" data-geri="${h.id}">İade et</button>` : yaziVar ? `<span class="rozet tamam">${yazi} alındı</span>` : `<button type="button" class="metin-btn ic" data-yazi="${h.id}">${yazi}</button>${ikiTus(`h:${h.id}`, yazi)}<span class="rozet uyari">alınacak</span>`}</div>` : ''}</div>
    <div class="sag fiyat"><b class="${giris ? 'arti' : ''}">${tl ? dv(h.tutar, h.doviz) : `${giris ? '+' : '−'}${e != null ? dv(e) : dv(h.tutar, h.doviz)}`}</b>
    ${tl ? (h.doviz !== 'EUR' && e != null ? `<div class="soluk">${dv(e)}</div>` : '') : h.doviz !== 'EUR' ? `<div class="soluk">${dv(h.tutar, h.doviz)}</div>` : ''}
    ${!tl && bozdurulan(h) ? `<div class="soluk">${dv(bozdurulan(h), 'TRY')}</div><div class="soluk">${giris ? 'Bozdurulan kur' : 'Alış kuru'} ${kurYaz(bozdurulan(h) / h.tutar)}</div>` : ''}
    ${tl ? '' : tahsilat && h.doviz === 'TRY' && e ? `<div class="soluk">Alınan kur ${kurYaz(h.tutar / e)}</div>` : kurdan ? `<div class="soluk">Kur ${kurYaz(gunKur(h.tarih).EUR)}</div>` : ''}</div></div>`;
}

// Cari hareketlerinin başındaki döküm: hangi yoldan ne kadar geldi (veri.js, yolOzeti)
export const yolSatiri = (yazi) => (yazi ? `<p class="soluk" style="margin:-3px 0 7px">${esc(yazi)}</p>` : '');

// ------------------------------------------------------------------ tekne siparişi
export function tekneFormu(s, sonra, silinince) {
  formModal('Siparişi düzenle', [
    { k: 'ad', l: 'Tekne ve müşteri', zorunlu: true },
    { k: 'model', l: 'Model', yan: true }, { k: 'teslim_hedefi', l: 'Teslim tarihi', t: 'tarih' },
    { k: 'motor', l: 'Motor' },
    { k: 'sozlesme_bedeli', l: 'Sözleşme bedeli', t: 'sayi', yan: true }, { k: 'para_birimi', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) },
    { k: 'notlar', l: 'Not', t: 'uzun' },
    { k: 'onceden_alinan', l: `${tTarih(V.h.kesim)} öncesinde alınan`, t: 'sayi', ek: true, yan: true }, { k: 'acilis_alacagi', l: 'O gün kalan alacak', t: 'sayi', ek: true },
    { k: 'acilis_notu', l: 'Bu tutarların notu', ek: true },
    { k: 'motor_maliyeti', l: 'Motor alış fiyatı (€)', t: 'sayi', ek: true, yan: true },
    { k: 'sayfa_id', l: 'Malzeme listesi', t: 'secim', ek: true, sayi: true, s: [['', 'Yok'], ...D.sayfalar.filter((x) => x.tur === 'tekne' || x.id === s.sayfa_id).map((x) => [x.id, x.ad])] },
  ], s, async (y) => {
    // Sözleşme = önceden alınan + kalan alacak: biri değişince öteki kendiliğinden düzelir
    const eski = (k) => (s[k] == null || s[k] === '' ? null : Number(s[k])), degisti = (k) => y[k] !== eski(k);
    const uc = ['sozlesme_bedeli', 'onceden_alinan', 'acilis_alacagi'];
    if (y.sozlesme_bedeli != null && uc.some(degisti) && !(degisti('onceden_alinan') && degisti('acilis_alacagi'))) {
      if (y.acilis_alacagi != null && (degisti('acilis_alacagi') || y.onceden_alinan == null)) y.onceden_alinan = Math.round((y.sozlesme_bedeli - y.acilis_alacagi) * 100) / 100;
      else y.acilis_alacagi = Math.round((y.sozlesme_bedeli - (y.onceden_alinan || 0)) * 100) / 100;
      if (y.onceden_alinan < 0 || y.acilis_alacagi < 0) throw alanHatasi(`Sözleşme bedeli, ${y.acilis_alacagi < 0 ? 'önceden alınandan' : 'kalan alacaktan'} küçük olamaz`, 'sozlesme_bedeli');
    }
    hataVarsa((await sb.from('siparisler').update(y).eq('id', s.id)).error);
    bildir('Kaydedildi'); sonra();
  }, async () => {
    if (denemeMi(s)) { await belgeleriSil(s.id); await denemeSil(s.id); bildir('Deneme silindi'); silinince(); return; }
    if (V.hareket.some((h) => h.siparis_id === s.id)) { bildir('Bu siparişe işlenmiş para hareketleri var; önce onları sil ya da başka tekneye taşı.', true); throw new Error('hareketi var'); }
    if (V.maliyet.some((m) => m.siparis_id === s.id && m.kapsam === 'satinalma') && !confirm('Bu teknenin satın alma fişleri de silinecek. Devam edilsin mi?')) throw new Error('vazgeçildi');
    hataVarsa((await sb.from('nakit_plan').delete().eq('siparis_id', s.id)).error); // yoksa taksitler sahipsiz kalıp nakit planında beklemeye devam ederdi
    hataVarsa((await sb.from('siparisler').delete().eq('id', s.id)).error); bildir('Silindi'); silinince();
  }, denemeMi(s) ? { silYazi: 'Denemeyi sil', silSor: 'Deneme siparişi; taksitleri, satın almaları, seçimleri ve belgeleriyle birlikte silinsin mi? Gerçek kayıtlara dokunulmaz.' } : { silSor: 'Sipariş, taksitleri ve üretim satırlarıyla birlikte silinsin mi?' });
}

// ------------------------------------------------------------------ maliyet kalemi
export function maliyetFormu(m, sonra) {
  const yeni = !m.id, iscilik = m.bolum === 'İşçilik', uretim = m.kapsam === 'uretim', kabuk = m.kapsam === 'kabuk';
  if (kabuk) m = { ...m, adim: Number(m.kod?.match(/^adim:([\d.]+)$/)?.[1]) || null };
  const alanlar = iscilik ? [
    { k: 'plan_toplam', l: 'Planlanan', t: 'sayi', yan: true }, { k: 'gerceklesen', l: 'Gerçekleşen', t: 'sayi' }, { k: 'notlar', l: 'Nasıl hesaplandı', t: 'uzun' },
  ] : [
    { k: 'urun', l: uretim ? 'Parça ya da aşama' : 'Ürün, hizmet ya da iş', zorunlu: true },
    ...(uretim ? [{ k: 'birim', l: 'Başladığı gün', t: 'tarih', yan: true }, { k: 'marka', l: Number(m.hazir) >= 1 ? 'Bittiği gün' : 'Tahmini bitiş', t: 'tarih' }, { k: 'tedarikci', l: 'Kim yapıyor', t: 'ted', bos: 'Atölye' }]
      : [{ k: 'marka', l: 'Marka ve model', yan: true }, { k: 'tedarikci', l: 'Tedarikçi', t: 'ted' }, { k: 'miktar', l: kabuk ? 'Gereken miktar' : 'Miktar', t: 'sayi', yan: true }, { k: 'birim', l: 'Birim' }, { k: 'plan_birim', l: 'Birim fiyat', t: 'sayi', yan: true }]),
    ...(uretim ? [{ k: 'plan_toplam', l: 'Planlanan maliyet', t: 'sayi', yan: true }] : []),
    { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) },
    ...(uretim ? [{ k: 'gerceklesen', l: 'Gerçekleşen maliyet', t: 'sayi', yan: true }, { k: 'kalan_odeme', l: 'Kalan ödeme', t: 'sayi' }]
      : [{ k: 'plan_toplam', l: 'Planlanan toplam', t: 'sayi', yan: true }, { k: 'gerceklesen', l: 'Gerçekleşen', t: 'sayi' }]),
    ...(kabuk ? [{ k: 'hazir', l: 'Eldeki stok', t: 'sayi', yan: true }, { k: 'hedef', l: 'Bir tekne için alınacak', t: 'sayi' }, { k: 'adim', l: 'Alım adımı', t: 'sayi', ipucu: 'En az ne kadar alınabiliyor: 1 varil, 5 kg, 50 kg gibi.' }] : []),
    ...(uretim ? [] : [{ k: 'odenen', l: 'Ödenen', t: 'sayi', yan: true, ek: m.kapsam !== 'kalip' }, { k: 'kalan_odeme', l: 'Kalan ödeme', t: 'sayi', ek: m.kapsam !== 'kalip' }]),
    { k: 'odeme_gunu', l: 'Kalan ödemenin günü', t: 'tarih', ek: !['kalip', 'uretim'].includes(m.kapsam), ipucu: 'Kalıp ve üretimde kalan ödeme bu günle nakit planına girer.' },
    ...(uretim ? [{ k: 'notlar', l: 'Not', t: 'uzun' }, { k: 'hedef', l: 'Hedef adet', t: 'sayi', ek: true, yan: true }, { k: 'hazir', l: 'Hazır adet', t: 'sayi', ek: true }] : []),
    { k: 'bolum', l: 'Bölüm', ek: true, yan: true }, { k: 'sistem', l: m.kapsam === 'kalip' ? 'Kalıp ya da parça' : kabuk ? 'Aşama' : 'Sistem', ek: true },
    ...(uretim ? [] : [{ k: 'notlar', l: 'Not', t: 'uzun', ek: !m.notlar }]),
  ];
  formModal(yeni ? (iscilik ? 'İşçilik payı' : 'Yeni maliyet kalemi') : m.urun, alanlar, m, async (y) => {
    const { adim, ...alan } = y;
    const kayit = { ...alan, kapsam: m.kapsam, siparis_id: m.siparis_id ?? null, model: m.model ?? '' };
    if (kabuk) kayit.kod = adim ? `adim:${adim}` : '';
    if (uretim) Object.assign(kayit, { marka: y.marka || '', birim: y.birim || '' });
    if (iscilik) Object.assign(kayit, { bolum: 'İşçilik', urun: 'İşçilik payı', doviz: 'EUR' });
    if (kayit.plan_toplam == null && kayit.plan_birim != null && kayit.miktar != null) kayit.plan_toplam = kayit.plan_birim * kayit.miktar;
    const r = yeni ? await sb.from('maliyet_kalemleri').insert({ ...kayit, sira: 999 }) : await sb.from('maliyet_kalemleri').update(kayit).eq('id', m.id);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('id', m.id)).error); bildir('Silindi'); sonra(); },
  { alt: iscilik ? '<p class="soluk" style="margin:4px 0 0">Bu teknenin payına düşen işçilik, euro olarak.</p>' : m.siparis_id || m.model ? `<p class="soluk" style="margin:0">${esc(V.siparisler.find((s) => s.id === m.siparis_id)?.ad || m.model)}</p>` : '' });
}

// ------------------------------------------------------------------ tutarı yazılmamış ödemeler topluca
// "Ocak / Net ücretler…", "Şubat / Net ücretler…" tek satırda toplanır; yazılan tutar hepsine gider
export function eksikTutarlar(sonra) {
  const g = new Map();
  for (const p of V.h.uyari.tutarEksik) {
    if (p.yon !== 'cikis') continue;
    const k = /\(kalan\)\s*\//.test(p.kalem) ? p.kalem : kalemKisa(p.kalem);
    if (!g.has(k)) g.set(k, []);
    g.get(k).push(p);
  }
  const l = [...g].sort((a, b) => b[1].length - a[1].length);
  modal(`<h2>Eksik tutarlar</h2><p class="soluk" style="margin:4px 0 0">Bildiklerini yaz, gerisini boş bırak. Aylık olanlar her aya aynı yazılır; bir ay farklıysa sonra Plan'dan o ayı düzeltirsin.</p>
    ${l.map(([k, ps], i) => `<div class="eksik-tutar"><label for="et${i}">${esc(k)}<span class="soluk">${ps.length > 1 ? `${ps.length} ay, her birine aynı` : ps[0].vade ? tTarih(ps[0].vade) : 'Günü yazılmadı'}</span></label>
      <input id="et${i}" data-i="${i}" inputmode="decimal" autocomplete="off"><select data-d="${i}" aria-label="${esc(k)}, para birimi">${DOVIZLER.map((d) => `<option value="${d}">${SIMGE[d]}</option>`).join('')}</select></div>`).join('')}
    <div class="dugmeler"><button class="btn" id="et-kaydet">Kaydet</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $('#et-kaydet', m).onclick = async (e) => {
      const is = [];
      for (const el of $$('[data-i]', m)) {
        if (!el.value.trim()) continue;
        const t = sayiOku(el.value);
        if (t == null || t < 0) { bildir('Sayı olarak yaz: ' + el.value, true); el.focus(); return; }
        const doviz = $(`[data-d="${el.dataset.i}"]`, m).value, ps = l[el.dataset.i][1], plan = ps.filter((p) => !p._duzenli).map((p) => p.id);
        if (plan.length) is.push(() => sb.from('nakit_plan').update({ tutar: t, doviz }).in('id', plan));
        for (const k of new Set(ps.filter((p) => p._duzenli).map((p) => p._duzenli.split('|')[0]))) is.push(async () => { await kayitYaz('duzenli:', { ...V.duzenli.find((d) => d.key === k).kayit, tutar: t, doviz }); return {}; });
      }
      if (!is.length) return bildir('En az bir tutar yaz', true);
      e.target.disabled = true;
      try { (await Promise.all(is.map((f) => f()))).forEach((r) => hataVarsa(r.error)); kapat(); bildir('Tutarlar kaydedildi'); sonra(); } catch { e.target.disabled = false; }
    };
  });
}

// ------------------------------------------------------------------ satırlara dokunma (bütün ekranlarda ortak)
export function baglaSatirlar(kok, yenile) {
  const bagla = (sec, f) => $$(sec, kok).forEach((el) => {
    el.onclick = (e) => { if (!e.target.closest('a, input, select, button') || e.target.closest('button') === el) f(el); };
    if (el.getAttribute('role') === 'button') el.onkeydown = (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); f(el); } };
  });
  bagla('[data-har]', (el) => hareketFormu({ ...V.hareket.find((h) => h.id === Number(el.dataset.har)) }, yenile));
  const har = (n) => V.hareket.find((h) => h.id === Number(n)), yazi = $('[data-yazi]', kok) && import('./yazi.js'); // dokununca beklemesin diye baştan iner
  bagla('[data-yazi]', async (el) => (await yazi).yaziPenceresi(har(el.dataset.yazi)));
  ikiTusBagla(kok, async (k) => (await yazi).yaziBelgesi(har(k.slice(2))), 'h:');
  bagla('[data-geri]', (el) => iadeVer(har(el.dataset.geri), yenile));
  bagla('[data-plan]', (el) => planPenceresi(planBul(el.dataset.plan), yenile));
  bagla('[data-planlar]', (el) => planListesi(el.dataset.baslik || 'Plan', el.dataset.planlar.split(',').map(planBul), yenile));
  bagla('[data-mal]', (el) => maliyetFormu({ ...V.maliyet.find((m) => m.id === Number(el.dataset.mal)) }, yenile));
  bagla('[data-git]', (el) => (location.hash = el.dataset.git));
  bagla('[data-topluca]', () => eksikTutarlar(yenile));
  bagla('[data-duzenli]', (el) => duzenliPenceresi(el.dataset.duzenli, yenile));
  bagla('[data-kart]', () => kartOdemesi(yenile));
}
