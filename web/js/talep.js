// Barbossa ERP - usta talepleri (usta ve satın alma rolleri için)
import { sb, D, $, $$, icerik, DURUMLAR, esc, para, adetFmt, tarih, rozet, yetkili, yonetici, trKucuk, sayiOku, bildir, hataVarsa, baslik, sayfalarYukle, hepsiniGetir } from './ortak.js';
import { paketHtml, paketBagla, yeniListe } from './malzeme.js';

// ------------------------------------------------------------------
// Ana sayfa
// ------------------------------------------------------------------
export async function gorUstaAna() {
  baslik('Barbossa', false);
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
      <a class="btn" href="#/talep-ac" style="flex:1">Talep aç</a>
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
      <div class="ara"></div><button class="btn ikincil tam" id="yeni-tekne">Şablondan yeni liste aç</button>` : ''}
    ${!window.matchMedia('(display-mode: standalone)').matches && !navigator.standalone
      ? '<p class="ipucu" style="margin-top:16px">Uygulamayı telefona kurmak ve bildirim almak için <a href="#/kurulum">kurulum rehberine</a> bakın.</p>' : ''}`;
  $('#yeni-tekne')?.addEventListener('click', yeniListe);
}

// ------------------------------------------------------------------
// Talep aç: 3 adım
// ------------------------------------------------------------------
export async function gorTalepAc(qs) {
  baslik('Usta talebi aç');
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
          <p class="soluk">Yeni kalem, satın alma onaylayınca listeye eklenir.</p></div>
        <button class="btn ikincil tam" id="ta-geri">Geri</button>`;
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
        <div class="ara"></div><button class="btn ikincil tam" id="ta-geri">Geri</button>`;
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
export async function gorTalepler(qs) {
  baslik('Usta talepleri');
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
    const sekmeler = [['acik', 'Açık'], ['talep', 'Talep'], ['siparis', 'Satın alınıyor'], ['alindi', 'Alındı'], ['takildi', 'Takıldı'], ['gerek_yok', 'Gerek yok'],
      ['benim', 'Benim'], ...(yetkili() ? [['yeni', 'Yeni kalem']] : []), ['hepsi', 'Hepsi']];
    icerik.innerHTML = `<div class="sekmeler">${sekmeler.map(([k, a]) => `<button data-d="${k}" class="${durum === k ? 'secili' : ''}">${a}</button>`).join('')}</div>
      <select id="tl-sayfa" style="margin-bottom:10px"><option value="">Tüm sayfalar</option>
        ${D.sayfalar.filter((s) => s.tur !== 'sablon').map((s) => `<option value="${s.id}" ${String(s.id) === sayfa ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>
      ${data.map(talepKart).join('') || '<div class="bos">Talep yok.</div>'}
      <a class="btn tam" href="#/talep-ac">Talep aç</a>`;
    $$('[data-d]').forEach((b) => (b.onclick = () => { durum = b.dataset.d; ciz(); }));
    $('#tl-sayfa').onchange = (e) => { sayfa = e.target.value; ciz(); };
  };
  await ciz();
}

const talepKart = (t) => `<a class="kart" href="#/talep/${t.id}">
  <div class="satir"><div class="esnek"><b>${esc(t.urun)}</b> ${t.kalem_id ? '' : '<span class="rozet d-yeni">Yeni kalem</span>'}</div>${rozet(t.durum)}</div>
  <div class="soluk">${adetFmt(t.adet)} ${esc(t.birim)} · ${esc(t.sayfa_ad)} · ${esc(t.grup_ad)}</div>
  <div class="soluk">${esc(t.olusturan_ad_soyad || t.olusturan_adi)} · ${tarih(t.olusturma)}${t.tedarikci_ad ? ' · ' + esc(t.tedarikci_ad) : ''}</div></a>`;

export async function gorTalep(id) {
  id = Number(id);
  baslik('Usta talebi');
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
    if (x.durum === 'talep') butonlar.push(['siparis', 'Satın alınıyor', '']);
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
    ${yetkili() ? `<div class="kart"><h3>Satın alma bilgisi</h3>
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
// Satın alma rolü: usta taleplerinden alınacaklar listesi
// ------------------------------------------------------------------
export async function gorTalepSatinalma(sekme = 'siparis') {
  baslik('Satın alma');
  const sekmeler = [['siparis', 'Alınacaklar'], ['maliyet', 'Maliyetler'], ['paketler', 'Paketler']];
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
    icerik.innerHTML = ust + (sirali.length ? '' : '<div class="bos">Alınacak talep yok.</div>') + sirali.map(([ted, ts], i) => `
      <div class="kart"><div class="satir"><h3 class="esnek">${esc(ted)}</h3><span class="soluk">${ts.length} kalem</span></div>
        <table>${ts.map((t) => `<tr><td><a href="#/talep/${t.id}">${esc(t.urun)}</a>${t.kalem_aciklama ? `<div class="soluk">${esc(t.kalem_aciklama)}</div>` : ''}
          <div class="soluk">${esc(t.sayfa_ad)}${t.tedarikci_kodu ? ' · Kod: ' + esc(t.tedarikci_kodu) : ''}</div></td>
          <td class="sayi">${adetFmt(t.adet)} ${esc(t.birim)}</td></tr>`).join('')}</table>
        <div class="dugmeler"><button class="btn yesil" data-wa="${i}">WhatsApp ile paylaş</button>
        <button class="btn ikincil" data-kopya="${i}">Kopyala</button>
        <button class="btn ikincil" data-hepsi="${i}">Hepsi satın alınıyor</button></div></div>`).join('');
    const metin = (i) => {
      const [ted, ts] = sirali[i];
      return `*Barbossa satın alma listesi*\nTedarikçi: ${ted}\nTarih: ${new Date().toLocaleDateString('tr-TR')}\n\n` +
        ts.map((t, j) => `${j + 1}. ${t.urun}${t.kalem_aciklama ? ' (' + t.kalem_aciklama + ')' : ''}${t.tedarikci_kodu ? ' [' + t.tedarikci_kodu + ']' : ''} - ${adetFmt(t.adet)} ${t.birim}${t.sayfa_tur === 'tekne' ? ' · ' + t.sayfa_ad : ''}`).join('\n');
    };
    $$('[data-wa]').forEach((b) => (b.onclick = () => window.open('https://wa.me/?text=' + encodeURIComponent(metin(Number(b.dataset.wa))), '_blank')));
    $$('[data-kopya]').forEach((b) => (b.onclick = async () => { await navigator.clipboard.writeText(metin(Number(b.dataset.kopya))); bildir('Kopyalandı'); }));
    $$('[data-hepsi]').forEach((b) => (b.onclick = async () => {
      const [ted, ts] = sirali[Number(b.dataset.hepsi)];
      if (!confirm(`${ted}: ${ts.length} talep "Satın alınıyor" yapılsın mı?`)) return;
      for (const t of ts) hataVarsa((await sb.rpc('talep_durum_degistir', { p_talep: t.id, p_durum: 'siparis', p_aciklama: '' })).error);
      bildir('Satın alınıyor olarak işaretlendi');
      gorTalepSatinalma('siparis');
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
        <p class="soluk">"Liste": sayfadaki kalemlerin fiyat toplamı. "Talep fiyatları": satın almanın taleplere girdiği fiyatlar (Gerek yok hariç).</p></div>`;
    } else {
      const sid = Number(sec);
      const satir = D.gruplar.map((g) => ({ g, v: tablo.get(`${sid}|${g.id}`) })).filter((x) => x.v && (x.v.liste || x.v.talep));
      govde = `<div class="kart"><table><tr><th>Ürün grubu</th><th class="sayi">Liste</th><th class="sayi">Talep fiyatları</th></tr>
        ${satir.map((x) => `<tr><td>${esc(x.g.ad)}</td><td class="sayi">${para(x.v.liste)}</td><td class="sayi">${para(x.v.talep)}</td></tr>`).join('')}
        <tr class="toplam"><td>Toplam</td><td class="sayi">${para(satir.reduce((a, x) => a + x.v.liste, 0))}</td><td class="sayi">${para(satir.reduce((a, x) => a + x.v.talep, 0))}</td></tr></table></div>`;
    }
    icerik.innerHTML = ust + `<select id="m-sayfa" style="margin-bottom:10px"><option value="ozet">Tekne ve Genel özeti</option>
      ${sayfalar.map((s) => `<option value="${s.id}" ${String(s.id) === sec ? 'selected' : ''}>${esc(s.ad)}: grup bazında</option>`).join('')}</select>` + govde;
    $('#m-sayfa').onchange = (e) => { sessionStorage.setItem('maliyet-sayfa', e.target.value); gorTalepSatinalma('maliyet'); };
  } else {
    await sayfalarYukle();
    const tekneler = D.sayfalar.filter((s) => s.tur !== 'genel');
    const sid = Number(sessionStorage.getItem('paket-sayfa')) || tekneler[0]?.id;
    const { data } = await sb.from('paketler').select('*').eq('sayfa_id', sid).order('sira');
    icerik.innerHTML = ust + `<select id="p-sayfa" style="margin-bottom:10px">${tekneler.map((s) => `<option value="${s.id}" ${s.id === sid ? 'selected' : ''}>${esc(s.ad)}</option>`).join('')}</select>` + paketHtml(data || []);
    $('#p-sayfa').onchange = (e) => { sessionStorage.setItem('paket-sayfa', e.target.value); gorTalepSatinalma('paketler'); };
    paketBagla(data || [], sid, () => gorTalepSatinalma('paketler'));
  }
  bagla();
}
