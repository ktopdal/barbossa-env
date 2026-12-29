// Barbossa ERP - malzeme listeleri (tekne, Genel ve şablon sayfaları)
import { sb, D, $, $$, icerik, esc, para, adetFmt, rozet, yetkili, yonetici, trKucuk, sayiOku, sayiYaz, bildir, hataVarsa, baslik, bekci, modal, sayfalarYukle, hepsiniGetir } from './ortak.js';
import { V, yukle, dv, kalemAnahtar, sonFiyatlar } from './veri.js';

// ------------------------------------------------------------------
// Envanter: bütün malzeme listeleri
// ------------------------------------------------------------------
export async function gorEnvanter() {
  const gecerli = bekci();
  baslik('Envanter', { geri: false, alt: 'Her teknenin malzeme listesi ayrı.', eylem: '<button type="button" class="btn ikincil" id="yeni-liste">Yeni liste</button>' });
  const [, k] = await Promise.all([sayfalarYukle(), hepsiniGetir('kalemler', 'id,kod,sayfa_id'), yonetici() ? yukle() : null]);
  hataVarsa(k.error);
  if (!gecerli()) return;
  const say = new Map();
  k.data.forEach((x) => say.set(x.sayfa_id, (say.get(x.sayfa_id) || 0) + 1));
  const satir = (s) => {
    const tekne = V.siparisler.find((x) => x.sayfa_id === s.id);
    const satirlar = tekne ? V.alim.filter((a) => !a.taslak && a.tekne === tekne.id).flatMap((a) => a.kalemler) : [];
    const gelen = satirlar.filter((m) => m.hazir != null).length, n = say.get(s.id) || 0;
    return `<a class="kalem" href="#/sayfa/${s.id}" style="color:inherit;text-decoration:none"><span class="esnek"><span class="ad">${esc(s.ad)}</span>
      <span class="soluk" style="display:block">${[n ? `${n} kalem` : 'Liste henüz boş', satirlar.length ? `${satirlar.length} kalem sipariş verildi, ${gelen} tanesi geldi` : ''].filter(Boolean).join(' · ')}</span></span></a>`;
  };
  const bolum = (ad, l) => (l.length ? `<section class="bolum"><h2>${ad}</h2><div class="liste">${l.map(satir).join('')}</div></section>` : '');
  const aktif = D.sayfalar.filter((s) => s.aktif), arsiv = D.sayfalar.filter((s) => !s.aktif);
  icerik.innerHTML = bolum('Tekneler', aktif.filter((s) => s.tur === 'tekne')) + bolum('Ortak listeler', aktif.filter((s) => s.tur !== 'tekne'))
    + (arsiv.length ? `<details class="grup" style="margin-top:24px"><summary><span>Arşiv: eski listeler</span><span class="soluk">${arsiv.length}</span></summary><div class="liste">${arsiv.map(satir).join('')}</div></details>` : '');
  $('#yeni-liste').onclick = yeniListe;
}

export function yeniListe() {
  const kaynaklar = D.sayfalar.filter((s) => s.tur !== 'genel');
  modal(`<h2>Yeni malzeme listesi</h2>
    <label for="yt-ad">Listenin adı</label><input id="yt-ad">
    <label>Kopyalanacak liste</label>
    <select id="yt-kaynak">${kaynaklar.map((s) => `<option value="${s.id}" ${s.tur === 'sablon' ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>
    <p class="soluk">Kalemler, adetler, tedarikçiler, fiyatlar ve paketler kopyalanır; durumlar boş başlar.</p>
    <div class="dugmeler"><button class="btn" id="yt-tamam">Oluştur</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`,
  (m, kapat) => {
    $('#yt-tamam', m).onclick = async () => {
      const ad = $('#yt-ad', m).value.trim();
      if (!ad) return bildir('Listenin adını yaz', true);
      const { data, error } = await sb.rpc('tekne_olustur', { p_ad: ad, p_kaynak: Number($('#yt-kaynak', m).value) });
      hataVarsa(error);
      kapat();
      await sayfalarYukle();
      bildir('Liste oluşturuldu');
      location.hash = `#/sayfa/${data}`;
    };
  });
}

// ------------------------------------------------------------------
// Sayfa (tekne / Genel / Şablon)
// ------------------------------------------------------------------
export async function gorSayfa(id) {
  id = Number(id);
  const sayfa = D.sayfalar.find((s) => s.id === id) || (await sb.from('sayfalar').select('*').eq('id', id).single()).data;
  if (!sayfa) { icerik.innerHTML = '<div class="bos">Sayfa bulunamadı.</div>'; return; }
  const gecerli = bekci();
  baslik(sayfa.ad, { alt: sayfa.aktif ? '' : 'Arşivdeki liste' });
  const sorgular = [
    sb.from('kalemler').select('*').eq('sayfa_id', id).order('sira').order('id'),
    sb.from('kalem_son_talep').select('kalem_id,durum'),
  ];
  if (yetkili()) {
    sorgular.push(sb.from('kalem_fiyatlari').select('kalem_id,birim_fiyat,fiyat,para_birimi'));
    sorgular.push(sb.from('sayfa_notlari').select('*').eq('sayfa_id', id).order('sira'));
    sorgular.push(sb.from('paketler').select('*').eq('sayfa_id', id).order('sira'));
  }
  const [[k, st, f, n, p]] = await Promise.all([Promise.all(sorgular), yonetici() ? yukle() : null]);
  hataVarsa(k.error);
  if (!gecerli()) return;
  // Bu listenin teknesi için verilen siparişler ve bilinen son € fiyatlar
  const tekne = yonetici() ? V.siparisler.find((x) => x.sayfa_id === id) : null;
  const sonFiyat = yonetici() ? sonFiyatlar() : new Map(), alinan = new Map();
  if (tekne) {
    for (const a of V.alim) if (!a.taslak && a.tekne === tekne.id) for (const m of a.kalemler) if (m.sistem && alinan.get(m.sistem) !== 'geldi') alinan.set(m.sistem, m.hazir != null ? 'geldi' : 'verildi');
    baslik(sayfa.ad, { alt: 'Malzeme listesi', eylem: `<a class="btn ikincil" href="#/tekne/${tekne.id}">Tekne sayfası</a><a class="btn" href="#/satinalma?tekne=${tekne.id}">Sipariş yaz</a>` });
  }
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
      ${[['liste', 'Malzeme listesi'], ['notlar', `Notlar (${notlar.length})`], ['paketler', `Paketler (${paketler.length})`], ['ayar', 'Ayarlar']]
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
        <summary><span>${esc(g.ad)} <span class="soluk">(${ks.length})</span></span>${yetkili() && toplam ? `<span class="fiyat">${para(toplam)}</span>` : ''}</summary>
        <div class="liste">${ks.map((x) => `
          <div class="kalem" data-kalem="${x.id}">
            <div class="esnek">
              <div class="ad">${esc(x.urun)}</div>
              <div class="soluk">${esc([x.aciklama, x.tedarikci, x.tedarikci_kodu].filter(Boolean).join(' · '))}</div>
              ${x.durum ? `<div class="soluk">Not: ${esc(x.durum)}</div>` : ''}
            </div>
            <div class="sag">
              <div>${adetFmt(x.adet)} ${esc(x.birim)}</div>
              ${yetkili() && fiyat.get(x.id)?.fiyat != null ? `<div class="fiyat soluk">${fiyat.get(x.id)?.birim_fiyat != null ? `${para(fiyat.get(x.id).birim_fiyat)} × ${adetFmt(x.adet)} = ` : ''}${para(fiyat.get(x.id)?.fiyat)}</div>`
    : sonFiyat.has(kalemAnahtar(x)) ? `<div class="fiyat soluk">Son fiyat ${dv(sonFiyat.get(kalemAnahtar(x)))}</div>` : ''}
              ${alinan.has(kalemAnahtar(x)) ? `<span class="rozet ${alinan.get(kalemAnahtar(x)) === 'geldi' ? 'tamam">Geldi' : 'bilgi">Verildi'}</span>` : sonDurum.get(x.id) ? rozet(sonDurum.get(x.id)) : ''}
            </div>
          </div>`).join('')}</div></details>`;
    }).join('');
    return `<input class="arama" id="arama" type="search" placeholder="Kalem ya da tedarikçi ara" aria-label="Kalem ya da tedarikçi ara" value="${esc(arama)}">
      ${yetkili() ? `<p class="satir" style="margin:0 0 12px"><span class="esnek">${filtre.length} kalem</span>${genelToplam ? `<b class="n">${para(genelToplam)}</b>` : ''}</p>` : ''}
      ${html || `<div class="bos">${q ? 'Bulunamadı.' : 'Bu listede kalem yok.'}</div>`}
      ${yetkili() ? '<button class="btn ikincil tam" id="kalem-ekle">+ Kalem ekle</button>' : ''}`;
  };

  const notlarHtml = () => `<div class="kart"><table>
      <tr><th>Kalem</th><th>Detay</th><th>Durum notu</th></tr>
      ${notlar.map((x) => `<tr data-not="${x.id}"><td>${esc(x.kalem)}</td><td>${esc(x.detay)}</td><td>${esc(x.durum_notu)}</td></tr>`).join('')}
    </table></div><button class="btn ikincil tam" id="not-ekle">+ Not ekle</button>`;

  const ayarHtml = () => `<div class="kart">
      <label>Listenin adı</label><input id="s-ad" value="${esc(sayfa.ad)}">
      <label class="satir"><input type="checkbox" id="s-aktif" ${sayfa.aktif ? 'checked' : ''}> Kullanımda (işaretsizse arşive gider)</label>
      <label>Sıra</label><input id="s-sira" type="number" value="${sayfa.sira}">
      <div class="dugmeler"><button class="btn" id="s-kaydet">Kaydet</button>
      ${sayfa.tur === 'tekne' && yonetici() ? '<button class="btn tehlike" id="s-sil">Listeyi sil</button>' : ''}</div></div>`;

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
      if (error) return bildir('Silinemedi: bu listede usta talepleri var. Bunun yerine arşive gönder.', true);
      await sayfalarYukle();
      location.hash = '#/envanter';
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
    <div class="satir"><div class="esnek"><label>Adet</label><input id="k-adet" inputmode="decimal" value="${esc(sayiYaz(x.adet))}"></div>
      <div class="esnek"><label>Birim</label><input id="k-birim" value="${esc(x.birim)}"></div></div>
    <div class="satir"><div class="esnek"><label>Tedarikçi</label><input id="k-ted" value="${esc(x.tedarikci)}"></div>
      <div class="esnek"><label>Tedarikçi kodu</label><input id="k-kod" value="${esc(x.tedarikci_kodu)}"></div></div>
    <div class="satir"><div class="esnek"><label>Birim fiyat</label><input id="k-bfiyat" inputmode="decimal" value="${esc(sayiYaz(f?.birim_fiyat))}"></div>
      <div class="esnek"><label>Toplam (adet × birim)</label><input id="k-toplam" disabled value="${para(f?.fiyat)}"></div></div>
    <label>Not / durum</label><input id="k-durum" value="${esc(x.durum)}">
    <div class="dugmeler">
      <button class="btn" id="k-kaydet">Kaydet</button>
      ${!yeni && sayfa.tur !== 'sablon' && !yonetici() ? '<button class="btn ikincil" id="k-talep">Talep aç</button>' : ''}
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
export function paketHtml(paketler) {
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
export function paketBagla(paketler, sayfaId, sonra) {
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
