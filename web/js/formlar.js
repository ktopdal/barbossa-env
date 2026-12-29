// Barbossa ERP - kayıt pencereleri: para girişi, ödeme, plan, tekne, maliyet
import { sb, D, $, $$, esc, bildir, hataVarsa, modal, sayiOku, sayiYaz } from './ortak.js';
import { V, kalemKisa, bugun, gunEUR, gunKur, harEUR, kur, kurYaz, dv, tTarih, tl, GIRIS_KAT, CIKIS_KAT, PLAN_DURUM, DOVIZLER, SIMGE, sipKodlari } from './veri.js';

// Alan: { k, l, t: 'sayi'|'tarih'|'secim'|'uzun'|'onay', s: seçenekler, sayi: seçilen değer sayıdır, zorunlu, ipucu, yan: sonraki alanla yan yana, ek: "Ayrıntılar" altında }
export function formModal(baslikMetni, alanlar, kayit, kaydet, sil, { alt = '', hazir, dugme = 'Kaydet' } = {}) {
  const girdi = (a) => {
    const v = kayit[a.k] ?? '', id = `id="f-${a.k}"`;
    if (a.t === 'secim') return `<select ${id}>${a.s.map(([d, l]) => `<option value="${esc(d)}" ${String(v) === String(d) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
    if (a.t === 'uzun') return `<textarea ${id}>${esc(v)}</textarea>`;
    if (a.t === 'tarih') return `<input ${id} type="date" value="${esc(v)}">`;
    if (a.t === 'sayi') return `<input ${id} inputmode="decimal" autocomplete="off" value="${esc(sayiYaz(v))}">`;
    return `<input ${id} value="${esc(v)}" autocomplete="off">`;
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
    ${sil ? '<button class="btn tehlike" id="f-sil">Sil</button>' : ''}</div>`, (m, kapat) => {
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
      try { await kaydet(y); kapat(); } catch (x) { if (x?.alan) eksikAc(x.alan); } finally { e.target.disabled = false; }
    };
    if (sil) $('#f-sil', m).onclick = async () => { if (confirm('Silinsin mi? Geri alınamaz.')) { try { await sil(); kapat(); } catch { /* hata gösterildi */ } } };
    if (hazir) { hazir(m, oku); m.addEventListener('input', () => hazir(m, oku)); }
    if (matchMedia('(pointer: fine)').matches) $('input:not([type=checkbox]):not([type=date]), select', m)?.focus();
  });
}
const alanHatasi = (metin, alan) => { bildir(metin, true); return Object.assign(new Error(metin), { alan }); };

export const tekneSecenek = (bos = 'Tekneye bağlı değil') => [['', bos], ...V.siparisler.map((s) => [s.id, s.ad])];
const secenek = (l, bos) => [...new Set(l)].map((x) => [x, x || bos]);

// ------------------------------------------------------------------ para girişi / ödeme
export function hareketFormu(h, sonra) {
  const yeni = !h.id, giris = h.yon === 'giris';
  const plan = h.plan_id ? V.plan.find((p) => p.id === h.plan_id) : null;
  const [, bt, bn] = (h.belge || '').match(/^(Fatura|Resmî makbuz|Diğer)?(?: · )?(.*)$/) || [];
  h = { ...h, belge_tur: bt || (bn ? 'Diğer' : ''), belge_no: bn || '', plani_kapat: !!h._planiKapat };
  const tutar = [{ k: 'tutar', l: giris ? 'Gelen tutar' : 'Ödenen tutar', t: 'sayi', zorunlu: true, yan: true },
    { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) }];
  const gun = [{ k: 'tarih', l: 'Tarih', t: 'tarih', zorunlu: true, yan: true },
    { k: 'kanal', l: giris ? 'Nereye geldi' : 'Nereden ödendi', t: 'secim', s: secenek(['', 'Banka', 'Nakit', 'Kredi kartı', 'Çek', h.kanal || ''], 'Seçilmedi') }];
  const tur = { k: 'kategori', l: 'Tür', t: 'secim', s: secenek([...(giris ? GIRIS_KAT : CIKIS_KAT), ...(h.kategori ? [h.kategori] : []), ...(giris ? CIKIS_KAT : GIRIS_KAT)]) };
  const belge = [{ k: 'belge_tur', l: 'Belge', t: 'secim', ek: true, yan: true, s: [['', 'Girilmedi'], ['Fatura', 'Fatura'], ['Resmî makbuz', 'Resmî makbuz (vergi, SGK)'], ['Diğer', 'Diğer']] },
    { k: 'belge_no', l: 'Belge no', ek: true }];
  const son = [{ k: 'notlar', l: 'Not', t: 'uzun', ek: true }];
  if (!yeni) son.unshift({ k: 'yon', l: 'Yön', t: 'secim', s: [['giris', 'Para girişi (+)'], ['cikis', 'Ödeme (−)']], ek: true });
  const alanlar = giris ? [
    { k: 'siparis_id', l: 'Hangi tekne için', t: 'secim', s: tekneSecenek('Tekne değil, başka bir giriş'), sayi: true },
    ...tutar,
    { k: 'sozlesme_dovizinde', l: 'Kaç euro sayıldı', t: 'sayi', ipucu: 'Müşterinin borcundan yalnız bu düşer.' },
    ...gun,
    { k: 'karsi_taraf', l: 'Kimden, ne için', ek: true }, { ...tur, ek: true }, ...belge,
    { k: 'tl_karsiligi', l: 'Bozdurulan TL (yalnız € ve $ girişinde)', t: 'sayi', ek: true }, ...son,
  ] : [
    { k: 'karsi_taraf', l: 'Kime, ne için', zorunlu: true },
    ...tutar,
    { ...tur, yan: true }, { k: 'siparis_id', l: 'Tekne', t: 'secim', s: tekneSecenek(), sayi: true },
    ...gun,
    ...(plan ? [{ k: 'plani_kapat', l: `Plandaki "${plan.kalem || plan.kategori}" satırı bununla kapansın`, t: 'onay' }] : []),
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
    else if (y.sozlesme_dovizinde == null || (eski != null && Math.abs(y.sozlesme_dovizinde - eski) < 0.005)) y.sozlesme_dovizinde = gunEUR(y.tutar, y.doviz, y.tarih);
    const { belge_tur, belge_no, plani_kapat, ...alan } = y;
    const kayit = { ...alan, yon, belge: [belge_tur, belge_no].filter(Boolean).join(' · '), plan_id: h.plan_id ?? null };
    const r = yeni ? await sb.from('nakit_hareketleri').insert(kayit) : await sb.from('nakit_hareketleri').update(kayit).eq('id', h.id);
    hataVarsa(r.error);
    if (plan && plani_kapat) hataVarsa((await sb.from('nakit_plan').update({ durum: 'odendi' }).eq('id', plan.id)).error);
    bildir('Kaydedildi');
    sonra(kayit);
  }, yeni ? null : async () => { hataVarsa((await sb.from('nakit_hareketleri').delete().eq('id', h.id)).error); bildir('Silindi'); sonra(); }, {
    hazir(m, oku) {
      const y = oku(), kutu = $('#f-canli', m);
      const tahsilat = giris && y.siparis_id;
      // Plandaki tutarın azı ödendiyse satır açık kalsın (elle değiştirilmediyse)
      const kutucuk = $('#f-plani_kapat', m);
      if (kutucuk) {
        kutucuk.onchange = () => { kutucuk.dataset.elle = '1'; };
        if (!kutucuk.dataset.elle && plan._kalan && y.doviz === plan.doviz) kutucuk.checked = !(y.tutar < plan._kalan - 0.005);
      }
      const el = $('[data-alan="sozlesme_dovizinde"]', m);
      el.hidden = y.doviz === 'EUR' || (giris && !tahsilat);
      if (tahsilat && y.tutar && y.sozlesme_dovizinde && y.doviz === 'TRY') { kutu.textContent = `Borçtan ${dv(y.sozlesme_dovizinde)} düşer. Alınan kur ${kurYaz(y.tutar / y.sozlesme_dovizinde)}`; return; }
      if (!tahsilat && y.tutar && y.doviz !== 'EUR' && y.tarih) {
        const g = gunKur(y.tarih), e = gunEUR(y.tutar, y.doviz, y.tarih);
        kutu.textContent = e == null ? 'Bu günün kuru bulunamadı; euro karşılığını Ayrıntılar altına yaz.' : `${dv(e)} eder (${tTarih(g.gun)} satış kuru, 1 € = ${kurYaz(g.EUR)} TL)`;
        return;
      }
      kutu.textContent = '';
    },
  });
}
// Tek seferde birden çok para birimiyle ödeme: her satır kasaya ayrı çıkış olarak işlenir
export function parcaliOdeme({ kime = '', parcalar = [], gun, alt = '', borc = 0, sabit = {} }, sonra) {
  const satirHtml = (x = {}) => `<div class="odeme-satir"><input data-pt inputmode="decimal" autocomplete="off" placeholder="Tutar" aria-label="Tutar" value="${esc(sayiYaz(x.tutar))}"><select data-pd aria-label="Para birimi">${DOVIZLER.map((d) => `<option value="${d}" ${d === (x.doviz || 'TRY') ? 'selected' : ''}>${SIMGE[d]}</option>`).join('')}</select>
    <select data-pk aria-label="Nereden ödendi">${[['', 'Nereden?'], ['Banka', 'Banka'], ['Nakit', 'Nakit'], ['Kredi kartı', 'Kredi kartı'], ['Çek', 'Çek']].map(([d, l]) => `<option value="${d}">${l}</option>`).join('')}</select><button type="button" class="kaldir" data-px aria-label="Bu satırı çıkar">×</button></div>`;
  modal(`<h2>Ödeme</h2><p class="soluk" style="margin:0">${esc(alt)}</p>
    <div id="po-liste" style="margin-top:14px">${(parcalar.length ? parcalar : [{}]).map(satirHtml).join('')}</div>
    <button type="button" class="metin-btn" id="po-ekle">Başka para birimiyle de ödendi, satır ekle</button>
    <div class="ikili-alan"><div><label for="po-kime" style="margin-top:6px">Kime</label><input id="po-kime" autocomplete="off" value="${esc(kime)}"></div><div><label for="po-gun" style="margin-top:6px">Tarih</label><input id="po-gun" type="date" value="${esc(gun || bugun())}"></div></div>
    <div class="canli" id="po-canli"></div>
    <div class="dugmeler"><button class="btn" id="po-kaydet">Kaydet</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const g = () => $('#po-gun', m).value || bugun();
    const oku = () => $$('.odeme-satir', m).map((r) => ({ el: $('[data-pt]', r), yazi: $('[data-pt]', r).value.trim(), tutar: sayiOku($('[data-pt]', r).value), doviz: $('[data-pd]', r).value, kanal: $('[data-pk]', r).value })).filter((x) => x.yazi);
    const canli = () => {
      const l = oku().filter((x) => x.tutar > 0), e = l.map((x) => gunEUR(x.tutar, x.doviz, g())), ku = gunKur(g());
      $$('[data-px]', m).forEach((b) => (b.hidden = $$('.odeme-satir', m).length < 2));
      if (!l.length) { $('#po-canli', m).textContent = ''; return; }
      if (e.some((x) => x == null)) { $('#po-canli', m).textContent = 'Bu günün kuru bulunamadı.'; return; }
      const top = e.reduce((x, y) => x + y, 0), kalan = Math.round((borc - top) * 100) / 100;
      $('#po-canli', m).textContent = `${l.map((x) => dv(x.tutar, x.doviz)).join(' + ')}${l.length > 1 || l[0].doviz !== 'EUR' ? ` = ${dv(top)} (${tTarih(ku.gun)} satış kuru)` : ''}${borc ? (kalan > Math.max(1, borc * 0.02) ? `. ${dv(kalan)} borç kalır.` : '. Kalan borç sıfırlanır.') : ''}`;
    };
    m.addEventListener('input', canli);
    $('#po-liste', m).onclick = (e) => { const b = e.target.closest('[data-px]'); if (b) { b.closest('.odeme-satir').remove(); canli(); } };
    $('#po-ekle', m).onclick = () => {
      const var_ = new Set($$('[data-pd]', m).map((x) => x.value));
      $('#po-liste', m).insertAdjacentHTML('beforeend', satirHtml({ doviz: DOVIZLER.find((d) => !var_.has(d)) || 'TRY' }));
      $('.odeme-satir:last-child [data-pt]', m).focus(); canli();
    };
    $('#po-kaydet', m).onclick = async (e) => {
      const l = oku();
      if (!l.length) return bildir('Ödenen tutarı yaz', true);
      const hatali = l.find((x) => !(x.tutar > 0));
      if (hatali) { bildir('Tutarı sayı olarak yaz', true); hatali.el.focus(); return; }
      e.target.disabled = true;
      try {
        hataVarsa((await sb.from('nakit_hareketleri').insert(l.map((x) => ({ ...sabit, tarih: g(), yon: 'cikis', karsi_taraf: $('#po-kime', m).value.trim(), tutar: x.tutar, doviz: x.doviz, kanal: x.kanal,
          sozlesme_dovizinde: x.doviz === 'EUR' ? null : gunEUR(x.tutar, x.doviz, g()), tl_karsiligi: x.doviz === 'TRY' ? x.tutar : null })))).error);
        kapat(); bildir(l.length > 1 ? `${l.length} ödeme kaydedildi` : 'Ödeme kaydedildi'); sonra();
      } catch { e.target.disabled = false; }
    };
    canli();
  });
}
export const paraGirisi = (sonra, ek = {}) => hareketFormu({ tarih: bugun(), yon: 'giris', kategori: 'Sipariş tahsilatı', doviz: 'TRY', kanal: 'Banka', ...ek }, sonra);
export const odeme = (sonra, ek = {}) => hareketFormu({ tarih: bugun(), yon: 'cikis', kategori: 'Genel gider', doviz: 'TRY', ...ek }, sonra);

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
    <p class="soluk" style="margin:0">${esc([V.siparisler.find((s) => s.id === p.siparis_id)?.ad, p.vade ? tTarih(p.vade) : 'Günü yazılmadı', p.kategori].filter(Boolean).join(' · '))}</p>
    <p class="orta" style="margin:12px 0 0">${p.tutar == null ? 'Tutar yazılmadı' : dv(p._kalan, p.doviz)}</p>
    ${p.tutar != null && Math.abs(p._kalan - Number(p.tutar)) > 0.005 ? `<div class="soluk">${dv(p.tutar, p.doviz)} tutarın kalanı</div>` : ''}
    ${p.notlar && p.notlar !== String(p.tutar) ? `<p class="soluk">${esc(p.notlar)}</p>` : ''}
    <div class="dugmeler"><button class="btn" id="p-ger">${giris ? 'Para geldi' : 'Ödendi'}</button><button class="btn ikincil" id="p-duz">Düzenle</button><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $('#p-duz', m).onclick = () => { kapat(); planFormu({ ...p }, sonra); };
    $('#p-ger', m).onclick = () => {
      kapat();
      const tekneli = giris && p.siparis_id;
      hareketFormu({ tarih: bugun(), yon: p.yon, kategori: p.kategori, siparis_id: p.siparis_id, karsi_taraf: p.kalem, doviz: p.doviz, tutar: p._kalan || p.tutar, kanal: giris ? 'Banka' : '',
        sozlesme_dovizinde: tekneli ? p._kalan : null, plan_id: giris ? null : p.id, _planiKapat: !giris }, sonra);
    };
  });
}
export const planBul = (id) => V.plan.find((x) => String(x.id) === String(id));

// Birden çok satır aynı günde: önce listeyi göster
export function planListesi(baslikMetni, satirlar, sonra) {
  modal(`<h2>${esc(baslikMetni)}</h2><div class="liste" style="margin-top:12px">${satirlar.map(planSatir).join('')}</div>
    <div class="dugmeler"><button class="btn ikincil" data-kapat>Kapat</button></div>`, (m, kapat) => {
    $$('[data-plan]', m).forEach((el) => (el.onclick = () => { kapat(); planPenceresi(planBul(el.dataset.plan), sonra); }));
  });
}
export function planSatir(p) {
  const tekne = V.siparisler.find((s) => s.id === p.siparis_id)?.ad;
  const gec = p.vade && p.vade < V.h.today && p._kalan > 0;
  const hedef = p._alim ? `data-git="#/satinalma/${p._alim}"` : p._maliyet ? `data-mal="${p._maliyet}"` : `data-plan="${p.id}"`;
  return `<div class="kalem" ${hedef} role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(p.kalem || p.kategori)}</div>
    <div class="soluk">${[p.vade ? tTarih(p.vade) : 'Günü yazılmadı', p.kategori, tekne, !['bekliyor', 'kesin'].includes(p.durum) ? PLAN_DURUM[p.durum] : ''].filter(Boolean).map(esc).join(' · ')}${gec ? ' · <span class="gec">gecikti</span>' : ''}</div></div>
    <div class="sag fiyat">${p.tutar == null ? '<span class="rozet uyari">Tutar yaz</span>' : `<b class="${p.yon === 'giris' ? 'arti' : ''}">${p.yon === 'giris' ? '+' : '−'}${dv(p._kalan, p.doviz)}</b>`}
    ${p.tutar != null && Math.abs(p._kalan - Number(p.tutar)) > 0.005 ? `<div class="soluk">${dv(p.tutar, p.doviz)} üzerinden</div>` : ''}${p.doviz !== 'EUR' && p._eur ? `<div class="soluk">${dv(p._eur)}</div>` : ''}</div></div>`;
}

export function hareketSatir(h, { teknesiz = false } = {}) {
  const e = harEUR(h), giris = h.yon === 'giris', tahsilat = giris && h.siparis_id;
  const kurdan = h.doviz === 'TRY' && !tahsilat && e != null && gunKur(h.tarih) && Math.abs(e - gunEUR(h.tutar, h.doviz, h.tarih)) < 0.02;
  const tekne = teknesiz ? '' : V.siparisler.find((s) => s.id === h.siparis_id)?.ad;
  return `<div class="kalem" data-har="${h.id}" role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(h.karsi_taraf || h.kategori)}</div>
    <div class="soluk">${[tTarih(h.tarih), teknesiz && tahsilat ? '' : h.kategori, tekne, h.kanal, teknesiz && tahsilat ? '' : h.notlar].filter(Boolean).map(esc).join(' · ')}</div></div>
    <div class="sag fiyat"><b class="${giris ? 'arti' : ''}">${giris ? '+' : '−'}${e != null ? dv(e) : dv(h.tutar, h.doviz)}</b>
    ${h.doviz !== 'EUR' ? `<div class="soluk">${dv(h.tutar, h.doviz)}</div>` : ''}
    ${tahsilat && h.doviz === 'TRY' && e ? `<div class="soluk">Alınan kur ${kurYaz(h.tutar / e)}</div>` : kurdan ? `<div class="soluk">Kur ${kurYaz(gunKur(h.tarih).EUR)}</div>` : ''}</div></div>`;
}

// ------------------------------------------------------------------ tekne
export function tekneFormu(s, sonra, silinince) {
  formModal('Tekneyi düzenle', [
    { k: 'ad', l: 'Tekne ve müşteri', zorunlu: true },
    { k: 'model', l: 'Model', yan: true }, { k: 'teslim_hedefi', l: 'Teslim tarihi', t: 'tarih' },
    { k: 'motor', l: 'Motor' },
    { k: 'sozlesme_bedeli', l: 'Sözleşme bedeli', t: 'sayi', yan: true }, { k: 'para_birimi', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) },
    { k: 'notlar', l: 'Not', t: 'uzun' },
    { k: 'onceden_alinan', l: `${tTarih(V.h.kesim)} öncesinde alınan`, t: 'sayi', ek: true, yan: true }, { k: 'acilis_alacagi', l: 'O gün kalan alacak', t: 'sayi', ek: true },
    { k: 'acilis_notu', l: 'Bu tutarların notu', ek: true },
    { k: 'motor_maliyeti', l: 'Motor alış fiyatı (€)', t: 'sayi', ek: true, yan: true },
    { k: 'sayfa_id', l: 'Malzeme listesi', t: 'secim', ek: true, sayi: true, s: [['', 'Yok'], ...D.sayfalar.filter((x) => x.tur === 'tekne').map((x) => [x.id, x.ad])] },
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
    if (V.hareket.some((h) => h.siparis_id === s.id)) { bildir('Bu tekneye işlenmiş para hareketleri var; önce onları sil ya da başka tekneye taşı.', true); throw new Error('hareketi var'); }
    hataVarsa((await sb.from('siparisler').delete().eq('id', s.id)).error); bildir('Silindi'); silinince();
  });
}

// ------------------------------------------------------------------ maliyet kalemi
export function maliyetFormu(m, sonra) {
  const yeni = !m.id, iscilik = m.bolum === 'İşçilik';
  const alanlar = iscilik ? [
    { k: 'plan_toplam', l: 'Planlanan', t: 'sayi', yan: true }, { k: 'gerceklesen', l: 'Gerçekleşen', t: 'sayi' }, { k: 'notlar', l: 'Nasıl hesaplandı', t: 'uzun' },
  ] : [
    { k: 'urun', l: 'Ürün, hizmet ya da iş', zorunlu: true },
    { k: 'marka', l: 'Marka ve model', yan: true }, { k: 'tedarikci', l: 'Tedarikçi' },
    { k: 'miktar', l: 'Miktar', t: 'sayi', yan: true }, { k: 'birim', l: 'Birim' },
    { k: 'plan_birim', l: 'Birim fiyat', t: 'sayi', yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((d) => [d, SIMGE[d]]) },
    { k: 'plan_toplam', l: 'Planlanan toplam', t: 'sayi', yan: true }, { k: 'gerceklesen', l: 'Gerçekleşen', t: 'sayi' },
    ...(m.kapsam === 'uretim' ? [{ k: 'hedef', l: 'Hedef adet', t: 'sayi', yan: true }, { k: 'hazir', l: 'Hazır adet', t: 'sayi' }] : []),
    ...(m.kapsam === 'kabuk' ? [{ k: 'hazir', l: 'Eldeki stok', t: 'sayi' }] : []),
    { k: 'odenen', l: 'Ödenen', t: 'sayi', yan: true, ek: m.kapsam !== 'kalip' }, { k: 'kalan_odeme', l: 'Kalan ödeme', t: 'sayi', ek: m.kapsam !== 'kalip' },
    { k: 'odeme_gunu', l: 'Kalan ödemenin günü', t: 'tarih', ek: m.kapsam !== 'kalip', ipucu: 'Kalıp ve üretimde kalan ödeme bu günle plana girer.' },
    { k: 'bolum', l: 'Bölüm', ek: true, yan: true }, { k: 'sistem', l: m.kapsam === 'kalip' ? 'Kalıp ya da parça' : m.kapsam === 'kabuk' ? 'Aşama' : 'Sistem', ek: true },
    { k: 'notlar', l: 'Not', t: 'uzun', ek: true },
  ];
  formModal(yeni ? (iscilik ? 'İşçilik payı' : 'Yeni maliyet kalemi') : m.urun, alanlar, m, async (y) => {
    const kayit = { ...y, kapsam: m.kapsam, siparis_id: m.siparis_id ?? null, model: m.model ?? '' };
    if (iscilik) Object.assign(kayit, { bolum: 'İşçilik', urun: 'İşçilik payı', doviz: 'EUR' });
    if (kayit.plan_toplam == null && kayit.plan_birim != null && kayit.miktar != null) kayit.plan_toplam = kayit.plan_birim * kayit.miktar;
    const r = yeni ? await sb.from('maliyet_kalemleri').insert({ ...kayit, sira: 999 }) : await sb.from('maliyet_kalemleri').update(kayit).eq('id', m.id);
    hataVarsa(r.error); bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { hataVarsa((await sb.from('maliyet_kalemleri').delete().eq('id', m.id)).error); bildir('Silindi'); sonra(); },
  iscilik ? { alt: '<p class="soluk" style="margin:4px 0 0">Bu teknenin payına düşen işçilik, euro olarak.</p>' } : {});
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
        is.push(sb.from('nakit_plan').update({ tutar: t, doviz: $(`[data-d="${el.dataset.i}"]`, m).value }).in('id', l[el.dataset.i][1].map((p) => p.id)));
      }
      if (!is.length) return bildir('En az bir tutar yaz', true);
      e.target.disabled = true;
      try { (await Promise.all(is)).forEach((r) => hataVarsa(r.error)); kapat(); bildir('Tutarlar kaydedildi'); sonra(); } catch { e.target.disabled = false; }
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
  bagla('[data-plan]', (el) => planPenceresi(planBul(el.dataset.plan), yenile));
  bagla('[data-planlar]', (el) => planListesi(el.dataset.baslik || 'Plan', el.dataset.planlar.split(',').map(planBul), yenile));
  bagla('[data-mal]', (el) => maliyetFormu({ ...V.maliyet.find((m) => m.id === Number(el.dataset.mal)) }, yenile));
  bagla('[data-git]', (el) => (location.hash = el.dataset.git));
  bagla('[data-topluca]', () => eksikTutarlar(yenile));
}
