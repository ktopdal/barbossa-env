// Barbossa ERP - ayarlar, yedek, kullanıcılar ve ürün grupları
import { sb, D, $, $$, icerik, ROL_ADI, esc, ikon, bildir, hataVarsa, baslik, bekci, modal, sifreTamamla, sayiOku, sayiYaz } from './ortak.js';
import { yukle, ayar, ayarYaz, gunAy, bugun, gunEkle } from './veri.js';
import { yedekIndir, yedekYukle } from './yedek.js';
import { formModal } from './formlar.js';

// ------------------------------------------------------------------
// Ayarlar ve yedek
// ------------------------------------------------------------------
export async function gorAyarlar() {
  const gecerli = bekci();
  baslik('Ayarlar ve yedek', { geri: false });
  await yukle();
  if (!gecerli()) return;
  const yedek = ayar('son_yedek'), eski = !yedek || yedek.slice(0, 10) < gunEkle(bugun(), -7);
  const git = (h, ad, not) => `<a class="kalem" href="${h}"><span class="esnek"><span class="ad">${ad}</span><span class="soluk" style="display:block">${not}</span></span>${ikon('ileri', 16)}</a>`;
  const alan = ([k, l, t, not]) => `<div><label for="ay-${k}">${esc(l)}</label><input id="ay-${k}" data-ayar="${k}" ${t === 'tarih' ? 'type="date"' : t === 'sayi' ? 'inputmode="decimal"' : ''} value="${esc(t === 'sayi' ? sayiYaz(ayar(k)) : ayar(k) ?? '')}">${not ? `<div class="soluk">${esc(not)}</div>` : ''}</div>`;
  icerik.innerHTML = `
    <section class="kart"><h2>Yedek</h2><p style="margin:0 0 3px">Bütün kayıtlar tek Excel dosyasına iner; aynı dosyayla program o günkü hâline döner.</p>
      <div class="${eski ? 'gec' : 'soluk'}">${yedek ? `Son yedek ${gunAy(yedek.slice(0, 10), true)}, ${yedek.slice(11)}` : 'Henüz yedek alınmadı.'}</div>
      <div class="dugmeler"><button type="button" class="btn" id="yedek">${ikon('indir', 17)}Yedek indir</button><button type="button" class="btn ikincil" id="yukle-ac">${ikon('yukle', 17)}Yedek yükle</button><input type="file" id="yukle" accept=".xlsx" hidden></div></section>
    <section class="kart"><h2>Satın almacı</h2><div class="ikili-alan"><div><label for="tel" style="margin-top:4px">WhatsApp numarası</label><input id="tel" type="tel" inputmode="tel" placeholder="05xx xxx xx xx" value="${esc(ayar('satinalmaci_tel') || '')}"></div>
        <div><label for="eposta" style="margin-top:4px">E-posta adresi</label><input id="eposta" type="email" inputmode="email" autocapitalize="none" autocorrect="off" value="${esc(ayar('satinalmaci_eposta') || '')}"></div></div>
      <div class="soluk" style="margin-top:5px">Yazılırsa talep mesajı doğrudan bu kişiye açılır. Boşsa kime göndereceğini sen seçersin.</div>
      <div class="dugmeler"><button type="button" class="btn ikincil" id="tel-kaydet">Kaydet</button></div></section>
    <section class="kart"><h2>Para hesabı</h2><div class="iki" style="gap:4px 24px"><div>${[['kasa_kesim', 'Kasanın sayıldığı gün', 'tarih', 'Bu günden önceki hareketler kasaya sayılmaz.'], ['acilis_try', 'O gün eldeki TL', 'sayi'], ['acilis_eur', 'O gün eldeki €', 'sayi'], ['acilis_usd', 'O gün eldeki $', 'sayi']].map(alan).join('')}</div>
      <div>${[['plan_sonu', 'Plan hangi güne kadar', 'tarih'], ['kur_eur', 'Plan için sabit euro kuru', 'sayi', 'Boş kalırsa Merkez Bankası satış kuru kendiliğinden gelir.'], ['kur_usd', 'Plan için sabit dolar kuru', 'sayi'], ['sky_gecikme_gun', 'Sky 11 tahsilatı kaç gün gecikirse diye hesaplansın', 'sayi'], ['kart_gun', 'Kredi kartı ekstresi ayın kaçında ödenir', 'sayi', 'Yazılırsa kart borcu o günle nakit planına girer.'], ['hatirlat_gun', 'Hatırlatma kaç gün önce başlasın', 'sayi', 'Boşsa 3 gün. Senetler en az 1 hafta önce hatırlatılır.'], ['bilgi_gun', 'Müşteriye özet kaç günde bir gider', 'sayi', 'Boşsa 15 gün.']].map(alan).join('')}</div></div>
      <div class="dugmeler"><button type="button" class="btn ikincil" id="ayar-kaydet">Kaydet</button></div>
      ${ayar('notlar') ? `<details class="ek"><summary>Excel'den gelen notlar</summary><div class="soluk" style="white-space:pre-line;font-size:13px">${esc(ayar('notlar'))}</div></details>` : ''}</section>
    <div class="liste"><button type="button" class="kalem" id="sifrem"><span class="esnek"><span class="ad">Şifremi değiştir</span><span class="soluk" style="display:block">Bütün cihazlarda yeni şifren geçerli olur</span></span>${ikon('ileri', 16)}</button>${git('#/kurulum', 'Telefon ve bildirimler', 'Bildirim saatleri, bu telefonda açma, ana ekrana kurma')}
      ${git('#/yonetim', 'Kullanıcılar ve ürün grupları', 'Hesap açma, şifre, yetki, grup adları')}${git('#/talepler', 'Usta talepleri', 'Ustalara hesap açılırsa istekleri burada toplanır')}</div>`;
  $('#yedek').onclick = async (e) => {
    e.currentTarget.disabled = true; bildir('Yedek hazırlanıyor…');
    try { const ad = await yedekIndir(); if (ad) bildir('Yedek indi: bütün kayıtlar tek Excel dosyasında'); } finally { gorAyarlar(); }
  };
  $('#yukle-ac').onclick = () => $('#yukle').click();
  $('#yukle').onchange = (e) => { const d = e.target.files[0]; e.target.value = ''; if (d) yedekYukle(d, gorAyarlar); };
  $('#sifrem').onclick = () => formModal('Şifremi değiştir', [{ k: 'sifre', l: 'Yeni şifre', zorunlu: true, ipucu: 'İstediğin uzunlukta olabilir; uzun olan daha güvenlidir. Bu cihazda oturumun açık kalır.' }], {}, async (y) => {
    await adminCagir({ islem: 'sifre', id: D.ben.id, sifre: sifreTamamla(y.sifre) });
    bildir('Şifren değişti');
  });
  $('#tel-kaydet').onclick = async () => {
    const t = $('#tel').value.trim(), p = $('#eposta').value.trim();
    if (t && t.replace(/\D/g, '').length < 10) return bildir('Numara eksik görünüyor', true);
    if (p && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(p)) return bildir('E-posta adresi eksik görünüyor', true);
    await ayarYaz('satinalmaci_tel', t); await ayarYaz('satinalmaci_eposta', p); bildir('Kaydedildi');
  };
  $('#ayar-kaydet').onclick = async () => {
    for (const el of $$('[data-ayar]')) {
      let v = el.value.trim();
      if (el.inputMode === 'decimal' && v) { const n = sayiOku(v); if (n == null) return bildir('Sayı olarak yaz: ' + v, true); v = String(n); }
      if (el.dataset.ayar === 'kart_gun' && v && !(Number(v) >= 1 && Number(v) <= 31)) return bildir('Kart ekstresinin günü 1 ile 31 arasında olmalı', true);
      if ((v || null) !== (ayar(el.dataset.ayar) || null)) await ayarYaz(el.dataset.ayar, v);
    }
    bildir('Kaydedildi'); gorAyarlar();
  };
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

export async function gorYonetim(sekme = 'kullanicilar') {
  baslik('Kullanıcılar ve ürün grupları');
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
    icerik.innerHTML = ust + `<button class="btn tam" id="ky-ekle">Kullanıcı ekle</button><div class="ara"></div>
      ${p.data.map((k) => `<div class="kart kalem" data-ky="${k.id}">
        <div class="esnek"><b>${esc(k.ad_soyad || k.kullanici_adi)}</b>
          <div class="soluk">@${esc(k.kullanici_adi)} · ${ROL_ADI[k.rol]}${k.rol === 'usta' ? ` · ${grupSay(k.id)} grup` : ''}</div></div>
        ${k.kilitli ? '<span class="rozet uyari">Kilitli</span>' : ''}</div>`).join('')}`;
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
      const s = $('#u-yeni-sifre', m).value.trim(); // başka kullanıcılarda en az 6 karakter kuralı sürer
      await adminCagir({ islem: 'sifre', id: k.id, sifre: k.id === D.ben.id ? sifreTamamla(s) : s });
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
