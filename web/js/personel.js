// Barbossa ERP - personel: aylık maaş, geçmişten kalan, aldığı para, kalan alacak (yalnızca yönetici)
import { sb, $, $$, icerik, esc, ikon, baslik, bekci, bildir, hataVarsa, modal, sayiOku, sade, ekDe, excelDugme } from './ortak.js';
import { V, yukle, bugun, ayAdi, ayEkle, ayYaz, ufukAy, gunAy, dv, eu, topla, eurDeger, gunEURKayit, kayitYaz, kayitSil, personelOdemesi } from './veri.js';
import { formModal, odeme, hareketSatir, baglaSatirlar } from './formlar.js';
import { listeIndir } from './yedek.js';

const TL = (n) => dv(n, 'TRY');
const calisan = () => V.personel.filter((p) => !p.ayrildi || p.alacak);
const buAy = () => bugun().slice(0, 7);

export async function gorPersonel(key) {
  const gecerli = bekci();
  if (key) { await yukle(); return gecerli() ? gorKisi(decodeURIComponent(key)) : undefined; }
  baslik('Personel', { geri: false, alt: null, eylem: `${excelDugme('p-excel')}<button type="button" class="btn ikincil" id="p-yeni">${ikon('arti', 17)}Kişi ekle</button><button type="button" class="btn" id="p-dagit">${ikon('finans', 17)}Para dağıt</button>` });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorPersonel(), l = calisan(), bu = buAy(), aktif = l.filter((p) => !p.ayrildi), maas = topla(aktif, (p) => p.maas);
  const ay6 = Array.from({ length: 7 }, (_, i) => ayEkle(bu, i)).filter((a) => a <= ufukAy()), yazilmayan = l.filter((p) => p.devreden == null);
  const odemeler = V.hareket.filter(personelOdemesi), buAyki = odemeler.filter((h) => h.tarih.slice(0, 7) === bu), adlar = new Set(V.personel.map((p) => sade(p.ad))), bagsiz = odemeler.filter((h) => !adlar.has(sade(h.karsi_taraf)));
  $('#altbaslik').textContent = `${aktif.length} kişi. Maaş her ay kendiliğinden alacağa yazılır, verdiğin para en eski alacaktan düşer.`;
  $('#altbaslik').className = 'yalniz-genis';
  $('#p-yeni').onclick = () => personelFormu(null, yenile);
  $('#p-dagit').onclick = () => paraDagit(yenile);
  $('#p-excel').onclick = () => listeIndir('Personel', ['Kişi', 'Görevi', 'Aylık maaş', 'Geçmişten kalan', `${ayYaz(bu)} sonuna kadar hakkı`, 'Aldığı', 'Alacağı', ...ay6.slice(1).map((a) => `${ayYaz(a)} maaşı`)], l.map((p) => [p.ad, p.gorev, p.maas, p.devreden, p.hak, p.alinan, p.alacak, ...ay6.slice(1).map((a) => p.aylar.find((x) => x.ay === a)?.kalan ?? null)]));
  if (!l.length) { icerik.innerHTML = '<div class="bos">Henüz kimse yazılmadı. "Kişi ekle" ile adını ve aylık maaşını yaz; her ay kendiliğinden işler.</div>'; return; }
  const son = (p) => p.odemeler[0], git = (p) => `#/personel/${encodeURIComponent(p.key)}`, alacakTop = topla(l, (p) => p.alacak), gecmisTop = topla(l, (p) => p.gecmis);
  const gecmisHtml = (p) => (p.devreden == null ? `<button type="button" class="metin-btn ic" data-gecmis="${esc(p.key)}">Yaz</button>` : p.devreden ? TL(p.devreden) : 'Yok');
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu vurgu"><div class="e">${ayAdi(bu)} sonu alacakları</div><b>${TL(alacakTop)}</b><div class="a">${gecmisTop ? `<span class="gec">${TL(gecmisTop)} geçmişten</span>` : eu(eurDeger(alacakTop, 'TRY'))}</div></div>
      <div class="sayi-kutu"><div class="e">Bir ayın maaşı</div><b>${TL(maas)}</b><div class="a">${eu(eurDeger(maas, 'TRY'))}, ${aktif.length} kişi</div></div>
      <div class="sayi-kutu"><div class="e">${ekDe(ayAdi(bu))} verilen</div><b>${TL(topla(buAyki, (h) => h.tl_karsiligi ?? h.tutar))}</b><div class="a">${buAyki[0] ? `son ödeme ${gunAy(buAyki[0].tarih)}` : 'ödeme yok'}</div></div>
      <div class="sayi-kutu"><div class="e">Geçmişten kalan</div><b>${yazilmayan.length === l.length ? 'Yazılmadı' : TL(topla(l, (p) => p.devreden || 0))}</b><div class="a">${yazilmayan.length ? `<button type="button" class="metin-btn ic" style="font-size:12px" id="p-gecmis">${yazilmayan.length === l.length ? 'Hepsini yaz' : `${yazilmayan.length} kişi eksik, yaz`}</button>` : 'hepsi yazıldı'}</div></div></div>
    <div class="kutu yalniz-genis"><table class="t"><thead><tr><th scope="col">Kişi</th><th scope="col" class="n">Aylık maaş</th><th scope="col" class="n">Geçmişten kalan</th><th scope="col" class="n">${ayAdi(bu)} sonuna kadar hakkı</th><th scope="col" class="n">Aldığı</th><th scope="col" class="n">Alacağı</th><th scope="col">Son ödeme</th><th scope="col"></th></tr></thead><tbody>
      ${l.map((p) => `<tr data-git="${git(p)}"><th scope="row"><a href="${git(p)}" style="color:inherit;text-decoration:none">${esc(p.ad)}</a><div class="soluk">${esc(p.gorev)}${p.ayrildi ? ' · ayrıldı' : ''}</div></th><td class="n">${TL(p.maas)}</td><td class="n">${gecmisHtml(p)}</td><td class="n">${TL(p.hak)}</td><td class="n">${p.alinan ? TL(p.alinan) : ''}</td><td class="n"><b class="${p.gecmis ? 'gec' : ''}">${p.avans ? `${TL(p.avans)} avans` : TL(p.alacak)}</b></td><td>${son(p) ? `${gunAy(son(p).tarih)}, ${dv(son(p).tutar, son(p).doviz)}` : ''}</td><td class="n"><button type="button" class="btn kucuk ikincil" data-ode="${esc(p.key)}">Ödeme yap</button></td></tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Toplam</th><td class="n">${TL(maas)}</td><td class="n">${topla(l, (p) => p.devreden || 0) ? TL(topla(l, (p) => p.devreden || 0)) : ''}</td><td class="n">${TL(topla(l, (p) => p.hak))}</td><td class="n">${TL(topla(l, (p) => p.alinan))}</td><td class="n">${TL(alacakTop)}</td><td></td><td></td></tr></tfoot></table></div>
    <div class="liste dar-liste">${l.map((p) => `<a class="kalem" href="${git(p)}"><span class="esnek"><span class="ad">${esc(p.ad)}</span><span class="soluk" style="display:block">${[p.gorev, `maaş ${TL(p.maas)}`, p.alinan ? `aldığı ${TL(p.alinan)}` : ''].filter(Boolean).map((x) => `<span style="white-space:nowrap">${esc(x)}</span>`).join(' · ')}</span></span><span class="sag"><b class="n ${p.gecmis ? 'gec' : ''}">${TL(p.avans || p.alacak)}</b><span class="soluk" style="display:block">${p.avans ? 'avans' : 'alacağı'}</span></span></a>`).join('')}</div>
    <section class="bolum"><h2>Ay ay ödenecek maaş</h2><div class="kutu"><table class="genis"><tr><th>Kişi</th>${ay6.map((a) => `<th class="sayi">${ayAdi(a)}</th>`).join('')}</tr>
      ${l.map((p) => `<tr><td>${esc(p.ad)}</td>${ay6.map((a) => { const x = p.aylar.find((y) => y.ay === a); return `<td class="sayi">${!x ? '' : x.kalan ? new Intl.NumberFormat('tr-TR').format(x.kalan) : '<span class="soluk">ödendi</span>'}</td>`; }).join('')}</tr>`).join('')}
      <tr class="toplam"><td>Toplam (TL)</td>${ay6.map((a) => `<td class="sayi">${new Intl.NumberFormat('tr-TR').format(topla(l, (p) => p.aylar.find((x) => x.ay === a)?.kalan || 0))}</td>`).join('')}</tr></table></div>
      <p class="soluk" style="margin:6px 0 0">Nakit planına ay sonu günüyle girer. Bir ay mesai ya da kesinti varsa kişinin sayfasında o aya dokun.</p></section>
    <section class="bolum"><h2>Verilen paralar</h2><div class="liste">${odemeler.slice(0, 12).map((h) => hareketSatir(h, { tl: true })).join('') || '<div class="kalem soluk" style="cursor:default">Henüz ödeme yok.</div>'}</div>${bagsiz.length ? `<p class="soluk gec" style="margin:6px 0 0">${bagsiz.length} ödeme listedeki bir kişiye bağlı değil; adını düzeltirsen o kişinin alacağından düşer.</p>` : ''}</section>`;
  baglaSatirlar(icerik, yenile);
  $$('[data-ode]').forEach((b) => (b.onclick = () => kisiyeOde(V.personel.find((p) => p.key === b.dataset.ode), yenile)));
  $$('[data-gecmis]').forEach((b) => (b.onclick = () => gecmisYaz(yenile)));
  $('#p-gecmis')?.addEventListener('click', () => gecmisYaz(yenile));
}

function gorKisi(key) {
  const p = V.personel.find((x) => x.key === key), yenile = () => gorPersonel(encodeURIComponent(key));
  if (!p) { baslik('Personel'); icerik.innerHTML = '<div class="bos">Kişi bulunamadı. <a href="#/personel">Listeye dön</a></div>'; return; }
  const bu = buAy(), r = p.kayit;
  baslik(p.ad, { alt: esc([p.gorev, p.ayrildi ? `${ayYaz(r.bitis)} sonunda ayrıldı` : '', r.tel].filter(Boolean).join(' · ')), eylem: `<button type="button" class="btn ikincil" id="k-duz">${ikon('kalem', 16)}Düzenle</button><button type="button" class="btn" id="k-ode">Ödeme yap</button>` });
  $('#k-duz').onclick = () => personelFormu(p, yenile);
  $('#k-ode').onclick = () => kisiyeOde(p, yenile);
  const aylar = p.aylar.filter((a) => a.ay <= ayEkle(bu, 6));
  icerik.innerHTML = `<div class="sayilar"><div class="sayi-kutu vurgu"><div class="e">${p.avans ? 'Avansı' : `${ayAdi(bu)} sonu alacağı`}</div><b>${TL(p.avans || p.alacak)}</b><div class="a">${p.avans ? 'sonraki maaşından düşer' : p.gecmis ? `<span class="gec">${TL(p.gecmis)} geçmişten</span>` : eu(eurDeger(p.alacak, 'TRY'))}</div></div>
      <div class="sayi-kutu"><div class="e">Aylık maaş</div><b>${TL(p.maas)}</b><div class="a">${eu(eurDeger(p.maas, 'TRY'))}</div></div>
      <div class="sayi-kutu"><div class="e">Geçmişten kalan</div><b>${p.devreden == null ? 'Yazılmadı' : TL(p.devreden)}</b><div class="a">${p.devreden == null ? '<button type="button" class="metin-btn ic" style="font-size:12px" id="k-gecmis">Yaz</button>' : `${ayYaz(r.basla)} öncesi${p.devreden ? `, kalan ${TL(p.devKalan)}` : ''}`}</div></div>
      <div class="sayi-kutu"><div class="e">Aldığı</div><b>${TL(p.alinan)}</b><div class="a">${p.odemeler.length ? `${p.odemeler.length} ödeme` : 'ödeme yok'}</div></div></div>
    <div class="iki"><section><h2 class="bb">Ay ay hakkı</h2><div class="liste">${p.devreden ? `<div class="kalem" style="cursor:default"><span class="esnek"><span class="ad">Geçmişten kalan</span><span class="soluk" style="display:block">${TL(p.devreden)}</span></span>${p.devKalan ? `<b class="n gec">${TL(p.devKalan)}</b>` : '<span class="rozet tamam">Ödendi</span>'}</div>` : ''}
        ${aylar.map((a) => `<button type="button" class="kalem" data-ay="${a.ay}"><span class="esnek"><span class="ad">${ayYaz(a.ay)}</span><span class="soluk" style="display:block">${esc([a.tutar === a.maas ? `maaş ${TL(a.tutar)}` : `${TL(a.tutar)}, maaşı ${TL(a.maas)}`, a.not, a.kalan < a.tutar && a.kalan ? `${TL(a.tutar - a.kalan)} ödendi` : ''].filter(Boolean).join(' · '))}</span></span>${a.kalan ? `<b class="n ${a.ay < bu ? 'gec' : ''}">${TL(a.kalan)}</b>` : '<span class="rozet tamam">Ödendi</span>'}</button>`).join('')}</div>
        <p class="soluk" style="margin:6px 0 0">Mesai ya da kesinti için aya dokun.</p></section>
      <section><h2 class="bb">Aldıkları</h2><div class="liste">${p.odemeler.map((h) => hareketSatir(h, { tl: true })).join('') || '<div class="kalem soluk" style="cursor:default">Henüz ödeme yok.</div>'}</div>${r.not ? `<h2 class="bb" style="margin-top:16px">Not</h2><div class="kart" style="white-space:pre-line">${esc(r.not)}</div>` : ''}</section></div>`;
  baglaSatirlar(icerik, yenile);
  $$('[data-ay]').forEach((b) => (b.onclick = () => ayFormu(p, p.aylar.find((a) => a.ay === b.dataset.ay), yenile)));
  $('#k-gecmis')?.addEventListener('click', () => gecmisYaz(yenile, p.key));
}

const kisiyeOde = (p, sonra) => odeme(sonra, { kategori: 'Personel', karsi_taraf: p.ad, tutar: p.alacak || null });

export function personelFormu(p, sonra) {
  const r = p?.kayit || {}, yeni = !p, bu = buAy(), aylar = Array.from({ length: 13 }, (_, i) => ayEkle(bu, i - 6)).map((a) => [a, `${ayAdi(a)} ${a.slice(0, 4)}`]);
  formModal(yeni ? 'Yeni kişi' : 'Kişiyi düzenle', [
    { k: 'ad', l: 'Adı', zorunlu: true, yan: true }, { k: 'gorev', l: 'Görevi' },
    { k: 'maas', l: 'Aylık maaş (TL)', t: 'sayi', zorunlu: true, yan: true },
    yeni ? { k: 'basla', l: 'Hangi aydan işlesin', t: 'secim', s: aylar } : { k: 'gecerli', l: 'Maaş değiştiyse hangi aydan', t: 'secim', s: aylar },
    { k: 'devreden', l: 'Geçmişten kalan alacağı (TL)', t: 'sayi', ipucu: `${yeni ? 'Seçilen aydan' : `${ayAdi(r.basla)} ${r.basla.slice(0, 4)} ayından`} önce birikmiş para. Yoksa 0 yaz, bilmiyorsan boş bırak.` },
    { k: 'tel', l: 'Telefon', ek: true }, ...(yeni ? [] : [{ k: 'bitis', l: 'İşten ayrıldığı ay', t: 'secim', ek: true, s: [['', 'Çalışıyor'], ...aylar] }]), { k: 'not', l: 'Not', t: 'uzun', ek: true },
  ], { basla: bu, gecerli: bu, ...r, maas: p?.maas ?? '' }, async (y) => {
    if (V.personel.some((x) => x.key !== p?.key && sade(x.ad) === sade(y.ad))) { bildir('Bu adla biri var; soyadını ya da görevini ekle', true); throw Object.assign(new Error('ad'), { alan: 'ad' }); }
    const { maas, gecerli, ...d } = y;
    let maaslar = r.maaslar || [];
    if (yeni) maaslar = [{ ay: d.basla, tutar: maas }];
    else if (maas !== p.maas) maaslar = [...maaslar.filter((x) => x.ay < gecerli), { ay: gecerli < r.basla ? r.basla : gecerli, tutar: maas }];
    // Ad değişince eski ödemeleri de yeni adla devam eder
    if (!yeni && y.ad !== p.ad) for (const ad of new Set(p.odemeler.map((h) => h.karsi_taraf))) hataVarsa((await sb.from('nakit_hareketleri').update({ karsi_taraf: y.ad }).eq('karsi_taraf', ad).eq('kategori', 'Personel')).error);
    await kayitYaz('personel:', { ...r, ...d, maaslar });
    bildir('Kaydedildi'); sonra();
  }, yeni || p.odemeler.length ? null : async () => { await kayitSil(r._k); bildir('Silindi'); location.hash = '#/personel'; });
}

function ayFormu(p, a, sonra) {
  formModal(`${p.ad}, ${ayYaz(a.ay)}`, [{ k: 'tutar', l: 'Bu ayın hakkı (TL)', t: 'sayi', zorunlu: true }, { k: 'not', l: 'Neden farklı (mesai, kesinti, prim)' }], { tutar: a.tutar, not: a.not }, async (y) => {
    const g = { ...(p.kayit.aylar || {}) };
    if (y.tutar === a.maas && !y.not) delete g[a.ay]; else g[a.ay] = { tutar: y.tutar, not: y.not };
    await kayitYaz('personel:', { ...p.kayit, aylar: g });
    bildir('Kaydedildi'); sonra();
  }, null, { alt: `<p class="soluk" style="margin:3px 0 0">Maaşı ${TL(a.maas)}. Yalnız bu ay değişir.</p>` });
}

// Geçmişten kalan alacaklar tek pencerede
function gecmisYaz(sonra, key) {
  const l = V.personel.filter((p) => (key ? p.key === key : true));
  modal(`<h2>Geçmişten kalan alacak</h2><p class="soluk" style="margin:4px 0 0">${ayYaz(l[0].kayit.basla)} ayından önce birikmiş, hâlâ ödenmemiş para. Yoksa 0 yaz.</p>
    ${l.map((p, i) => `<div class="eksik-tutar"><label for="gc${i}">${esc(p.ad)}<span class="soluk">${esc(p.gorev)}</span></label><input id="gc${i}" data-k="${esc(p.key)}" inputmode="decimal" autocomplete="off" value="${p.devreden ?? ''}"><span>TL</span></div>`).join('')}
    <div class="dugmeler"><button class="btn" id="gc-kaydet">Kaydet</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    $('#gc-kaydet', m).onclick = async (e) => {
      const is = [];
      for (const el of $$('[data-k]', m)) {
        const p = l.find((x) => x.key === el.dataset.k), n = el.value.trim() ? sayiOku(el.value) : null;
        if (el.value.trim() && (n == null || n < 0)) { bildir(`Sayı olarak yaz: ${el.value}`, true); el.focus(); return; }
        if (n !== p.devreden) is.push([p, n]);
      }
      if (!is.length) return kapat();
      e.target.disabled = true;
      try { for (const [p, n] of is) await kayitYaz('personel:', { ...p.kayit, devreden: n }); kapat(); bildir('Kaydedildi'); sonra(); } catch { e.target.disabled = false; }
    };
  });
}

// Eldeki parayı birkaç kişiye birden dağıtmak: her kişiye ayrı ödeme yazılır
export function paraDagit(sonra) {
  const l = V.personel.filter((p) => !p.ayrildi || p.alacak);
  if (!l.length) { personelFormu(null, sonra); return; }
  modal(`<h2>Para dağıt</h2><p class="soluk" style="margin:4px 0 0">Kime ne verdiysen yaz, gerisini boş bırak.</p>
    <div class="ikili-alan"><div><label for="pd-tarih">Tarih</label><input id="pd-tarih" type="date" value="${bugun()}"></div><div><label for="pd-kanal">Nereden</label><select id="pd-kanal">${[['Nakit', 'Nakit'], ['Banka', 'Banka'], ['', 'Seçilmedi']].map(([k, a]) => `<option value="${k}">${a}</option>`).join('')}</select></div></div>
    <div style="margin-top:8px">${l.map((p, i) => `<div class="eksik-tutar"><label for="pd${i}">${esc(p.ad)}<span class="soluk">${p.alacak ? `alacağı <button type="button" class="metin-btn ic" style="font-size:12px" data-doldur="${i}">${TL(p.alacak)}</button>` : p.avans ? `${TL(p.avans)} avansı var` : 'alacağı yok'}</span></label><input id="pd${i}" data-i="${i}" inputmode="decimal" autocomplete="off"><span>TL</span></div>`).join('')}</div>
    <div class="canli" id="pd-top"></div>
    <div class="dugmeler"><button class="btn" id="pd-kaydet">Kaydet</button><button class="btn ikincil" data-kapat>Vazgeç</button></div>`, (m, kapat) => {
    const oku = () => $$('[data-i]', m).map((el) => ({ el, p: l[Number(el.dataset.i)], n: el.value.trim() ? sayiOku(el.value) : 0 }));
    const ciz = () => { const t = topla(oku(), (x) => x.n); $('#pd-top', m).textContent = t ? `Toplam ${TL(t)}. Kasada TL olarak ${TL((V.h.kasa.TRY || 0) - t)} kalır.` : ''; };
    m.addEventListener('input', ciz);
    $$('[data-doldur]', m).forEach((b) => (b.onclick = () => { $(`#pd${b.dataset.doldur}`, m).value = String(l[Number(b.dataset.doldur)].alacak).replace('.', ','); ciz(); }));
    $('#pd-kaydet', m).onclick = async (e) => {
      const g = oku(), bozuk = g.find((x) => x.n == null || x.n < 0), tarih = $('#pd-tarih', m).value || bugun();
      if (bozuk) { bildir(`Sayı olarak yaz: ${bozuk.el.value}`, true); bozuk.el.focus(); return; }
      const v = g.filter((x) => x.n > 0);
      if (!v.length) return bildir('En az bir kişiye tutar yaz', true);
      e.target.disabled = true;
      try {
        hataVarsa((await sb.from('nakit_hareketleri').insert(v.map(({ p, n }) => ({ tarih, yon: 'cikis', kategori: 'Personel', karsi_taraf: p.ad, kanal: $('#pd-kanal', m).value, doviz: 'TRY', tutar: n, tl_karsiligi: n, sozlesme_dovizinde: gunEURKayit(n, 'TRY', tarih), notlar: '' })))).error);
        kapat(); bildir(`${v.length} kişiye ${TL(topla(v, (x) => x.n))} yazıldı`); sonra();
      } catch { e.target.disabled = false; }
    };
  });
}
