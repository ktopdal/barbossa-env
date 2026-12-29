// Barbossa ERP - düzenli ödemeler: kira, aylık hizmetler, abonelikler (yalnızca yönetici)
import { sb, $, $$, esc, ikon, bildir, hataVarsa, modal, sade } from './ortak.js';
import { V, SIKLIK, SIMGE, DOVIZLER, CIKIS_KAT, KART_ODEME, bugun, ayAdi, gunAy, gunEUR, dv, eu, topla, eurDeger, katAdi, kayitYaz, kayitSil, tTarih } from './veri.js';
import { formModal, hareketFormu } from './formlar.js';

const gunYaz = (d) => { const v = d.kayit.ilk, g = Number(v.slice(8)); return d.siklik === 'ay' ? (g >= 31 ? 'ay sonu' : `ayın ${g}'${g % 10 === 0 ? { 10: 'u', 20: 'si', 30: 'u' }[g] : { 1: 'i', 2: 'si', 3: 'ü', 4: 'ü', 5: 'i', 6: 'sı', 7: 'si', 8: 'i', 9: 'u' }[g % 10]}`) : d.siklik === 'yil' ? `${Number(v.slice(8))} ${ayAdi(v)}` : 'her hafta'; };
const tutarYaz = (d, n = d.tutar) => (n == null ? '<span class="rozet uyari">Tutar yaz</span>' : dv(n, d.doviz));
const toplamYaz = (l) => DOVIZLER.map((x) => [topla(l.filter((d) => d.doviz === x), (d) => d.tutar * (d.siklik === 'hafta' ? 52 / 12 : 1)), x]).filter(([n]) => n).map(([n, x]) => dv(n, x)).join(' + ') || '0 TL';
// Kutuda ana sayı TL, varsa döviz altında: dar ekranda taşmasın
const kutu = (ad, l, alt, cls = '') => { const [ana = '0 TL', ...ek] = toplamYaz(l).split(' + '); return `<div class="sayi-kutu ${cls}"><div class="e">${ad}</div><b>${ana}</b><div class="a">${[...ek.map((x) => `+ ${x}`), alt].join(', ')}</div></div>`; };
const adYaz = (d, v) => `${d.siklik === 'yil' ? v.slice(0, 4) : ayAdi(v)}`;
// Karttan kendiliğinden çekilen ve günü gelmiş olanlar
const cekilen = () => V.duzenli.flatMap((d) => (d.kanal === 'Kredi kartı' ? d.vadeler.filter((x) => x.kalan > 0 && x.gun <= V.h.today).map((x) => ({ d, x })) : []));
const hareketi = (d, x, tarih) => ({ tarih, yon: 'cikis', kategori: d.kategori, karsi_taraf: d.ad, kanal: d.kanal, doviz: d.doviz, tutar: x.kalan, sozlesme_dovizinde: d.doviz === 'EUR' ? null : gunEUR(x.kalan, d.doviz, tarih), tl_karsiligi: d.doviz === 'TRY' ? x.kalan : null, notlar: `${adYaz(d, x.v)} ödemesi [duzenli:${d.key}:${x.v}]` });

export function duzenliHtml() {
  const l = V.duzenli.filter((d) => d.sonraki), biten = V.duzenli.filter((d) => !d.sonraki), ay = l.filter((d) => d.siklik !== 'yil'), yil = l.filter((d) => d.siklik === 'yil');
  const aylik = (d) => (d.tutar || 0) * (d.siklik === 'hafta' ? 52 / 12 : 1), aylikE = topla(ay, (d) => eurDeger(aylik(d), d.doviz) || 0), maas = topla(V.personel.filter((p) => !p.ayrildi), (p) => p.maas), hepE = aylikE + (eurDeger(maas, 'TRY') || 0);
  const cek = cekilen(), sira = l.find((d) => d.sonraki.gun >= V.h.today), yalnizTL = ay.every((d) => d.doviz === 'TRY');
  const satir = (d) => {
    const s = d.sonraki, gec = s && s.gun < V.h.today;
    return `<div class="kalem" data-duzenli="${esc(d.key)}|${s?.v || ''}" role="button" tabindex="0"><div class="esnek"><div class="ad">${esc(d.ad)}</div><div class="soluk">${esc([gunYaz(d), d.kategori === 'Abonelik' ? '' : katAdi(d.kategori), d.kanal === 'Kredi kartı' ? 'karttan' : d.kanal, d.tahmini ? 'ortalama' : ''].filter(Boolean).join(' · '))}</div></div>
      <div class="sag"><b class="n">${tutarYaz(d)}</b><div class="soluk ${gec ? 'gec' : ''}">${!s ? 'bitti' : gec ? `${gunAy(s.gun)}, ${d.kanal === 'Kredi kartı' ? 'çekildi mi?' : 'gecikti'}` : s.gun === V.h.today ? 'bugün' : `sıradaki ${gunAy(s.gun)}`}</div></div></div>`;
  };
  const bolum = (ad, x) => (x.length ? `<section class="bolum"><div class="bb-satir"><h2>${ad}</h2><b class="n">${toplamYaz(x)}</b></div><div class="liste">${x.map(satir).join('')}</div></section>` : '');
  return `<div class="sayilar">${kutu('Her ay giden', ay, `${eu(aylikE)}, ${ay.length} ödeme`, 'vurgu')}
      <div class="sayi-kutu"><div class="e">Maaşlarla birlikte her ay</div><b>${yalnizTL ? dv(topla(ay, aylik) + maas, 'TRY') : eu(hepE)}</b><div class="a">${maas ? (yalnizTL ? eu(hepE) : `maaşlar ${dv(maas, 'TRY')}`) : 'personel yazılmadı'}</div></div>
      ${kutu('Yılda bir giden', yil, `${yil.length} ödeme`)}
      <div class="sayi-kutu"><div class="e">Sıradaki</div><b style="white-space:normal;font-size:16px;line-height:1.35">${sira ? esc(sira.ad) : 'Yok'}</b><div class="a">${sira ? `${gunAy(sira.sonraki.gun)}${sira.sonraki.kalan ? `, ${dv(sira.sonraki.kalan, sira.doviz)}` : ''}` : ''}</div></div></div>
    ${cek.length ? `<div class="ipucu uyari satir" style="margin-bottom:10px;flex-wrap:wrap"><span class="esnek" style="min-width:200px"><b>Günü gelen kart ödemesi: ${cek.length}</b><br>${esc(cek.map(({ d, x }) => `${d.ad} ${dv(x.kalan, d.doviz)}`).join(', '))}. Karttan çekildiyse onayla.</span><button type="button" class="btn kucuk" id="d-cek">${cek.length > 1 ? 'Hepsi çekildi' : 'Çekildi'}</button></div>` : ''}
    <div class="satir" style="margin-bottom:10px"><span class="esnek soluk">Bir kez yaz, her ay plana kendiliğinden girer. Ödeyince satıra dokun.</span><button type="button" class="btn" id="d-yeni">${ikon('arti', 17)}Düzenli ödeme</button></div>
    ${l.length ? `<div class="iki"><div>${bolum('Her ay', ay.filter((d) => d.kategori !== 'Abonelik'))}${bolum('Yılda bir', yil)}</div><div>${bolum('Aylık abonelikler', ay.filter((d) => d.kategori === 'Abonelik'))}</div></div>` : '<div class="bos">Kira, elektrik, abonelik gibi tekrar eden ödemeleri bir kez yaz; her ay plana kendiliğinden girer.</div>'}
    ${biten.length ? `<details class="grup" style="margin-top:14px"><summary>Bitenler<span class="soluk">${biten.length}</span></summary><div class="liste">${biten.map(satir).join('')}</div></details>` : ''}`;
}
export function duzenliBagla(yenile) {
  $('#d-yeni')?.addEventListener('click', () => duzenliFormu(null, yenile));
  $('#d-cek')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    const l = cekilen();
    try { hataVarsa((await sb.from('nakit_hareketleri').insert(l.map(({ d, x }) => hareketi(d, x, x.gun)))).error); bildir(`${l.length} kart ödemesi yazıldı`); yenile(); } catch { e.target.disabled = false; }
  });
}

export function duzenliFormu(d, sonra) {
  const r = d?.kayit || {}, yeni = !d;
  formModal(yeni ? 'Düzenli ödeme' : 'Düzenli ödemeyi düzenle', [
    { k: 'ad', l: 'Kime, ne için', zorunlu: true },
    { k: 'tutar', l: 'Tutar', t: 'sayi', yan: true }, { k: 'doviz', l: 'Para birimi', t: 'secim', s: DOVIZLER.map((x) => [x, SIMGE[x]]) },
    { k: 'siklik', l: 'Ne sıklıkta', t: 'secim', s: Object.entries(SIKLIK), yan: true }, { k: 'ilk', l: yeni ? 'İlk ödeme günü' : 'Başladığı gün', t: 'tarih', zorunlu: true, ipucu: 'Sonrakiler aynı güne yazılır.' },
    { k: 'kategori', l: 'Tür', t: 'secim', s: [...new Set([...CIKIS_KAT, r.kategori || 'Genel gider'])].filter((x) => x !== KART_ODEME && x !== 'Personel').map((x) => [x, katAdi(x)]), yan: true },
    { k: 'kanal', l: 'Nereden ödenir', t: 'secim', s: ['', 'Banka', 'Nakit', 'Kredi kartı'].map((x) => [x, x || 'Seçilmedi']) },
    { k: 'tahmini', l: 'Tutar her ay değişir, bu ortalama', t: 'onay' },
    { k: 'bitis', l: 'Biterse son günü', t: 'tarih', ek: true }, { k: 'not', l: 'Not', t: 'uzun', ek: true },
  ], { siklik: 'ay', doviz: 'TRY', kategori: 'Genel gider', ilk: bugun(), ...r }, async (y) => {
    if (V.duzenli.some((x) => x.key !== d?.key && sade(x.ad) === sade(y.ad))) { bildir('Bu adla kayıt var', true); throw Object.assign(new Error('ad'), { alan: 'ad' }); }
    await kayitYaz('duzenli:', { ...r, ...y });
    bildir('Kaydedildi'); sonra();
  }, yeni ? null : async () => { await kayitSil(r._k); bildir('Silindi'); sonra(); }, { silYazi: 'Listeden çıkar', silSor: `${d?.ad} düzenli ödemelerden çıksın mı? Yazılmış ödemeler durur, sonraki aylar plandan kalkar.` });
}

// Bir düzenli ödemenin vadeleri: ödendi, bu ayın tutarı farklı, bu ay yok
export function duzenliPenceresi(hedef, sonra) {
  const [key, vade] = String(hedef).split('|'), d = V.duzenli.find((x) => x.key === key);
  if (!d) return;
  const acik = d.vadeler.filter((x) => x.kalan !== 0), gecen = d.vadeler.filter((x) => x.kalan === 0), s = d.vadeler.find((x) => x.v === vade && x.kalan !== 0) || d.sonraki;
  const satir = (x) => `<div class="kalem" style="cursor:default"><div class="esnek"><div class="ad">${gunAy(x.gun, d.siklik === 'yil')}</div>${x.atla || x.odemeler.length || (x.tutar !== d.tutar && x.tutar != null) ? `<div class="soluk">${esc(x.atla ? 'atlandı' : x.odemeler.length ? x.odemeler.map((h) => `${tTarih(h.tarih)} günü ${dv(h.tutar, h.doviz)} ödendi`).join(', ') : 'bu ayın tutarı farklı')}</div>` : ''}</div>
    <b class="n ${x.gun < V.h.today && x.kalan ? 'gec' : ''}">${x.kalan === 0 ? '<span class="rozet tamam">Kapandı</span>' : tutarYaz(d, x.kalan)}</b><button type="button" class="kaldir" data-vade="${x.v}" data-kapat aria-label="${gunAy(x.gun)}, düzelt">${ikon('kalem', 15)}</button></div>`;
  modal(`<h2>${esc(d.ad)}</h2><p class="soluk" style="margin:3px 0 0">${esc([SIKLIK[d.siklik], gunYaz(d), katAdi(d.kategori), d.kanal, d.tahmini ? 'ortalama tutar' : ''].filter(Boolean).join(' · '))}</p>
    ${s ? `<p class="orta" style="margin:10px 0 0">${s.kalan == null ? 'Tutar yazılmadı' : dv(s.kalan, d.doviz)}</p><div class="soluk ${s.gun < V.h.today ? 'gec' : ''}">${gunAy(s.gun, true)}${s.gun < V.h.today ? ', gecikti' : ''}</div>` : ''}
    ${d.kayit.not ? `<p class="soluk" style="margin:8px 0 0">${esc(d.kayit.not)}</p>` : ''}
    <div class="dugmeler">${s ? '<button class="btn" id="dz-ode" data-kapat>Ödendi</button>' : ''}<button class="btn ikincil" id="dz-duz" data-kapat>Düzenle</button><button class="btn ikincil" data-kapat>Kapat</button></div>
    <div class="liste" style="margin-top:12px">${acik.slice(0, 7).map(satir).join('')}</div>
    ${gecen.length ? `<details class="ek"><summary>Kapananlar, ${gecen.length}</summary><div class="liste">${gecen.slice(-12).reverse().map(satir).join('')}</div></details>` : ''}`, (m) => {
    $('#dz-duz', m).onclick = () => duzenliFormu(d, sonra);
    $('#dz-ode', m)?.addEventListener('click', () => hareketFormu({ ...hareketi(d, s, bugun()), tutar: s.kalan, sozlesme_dovizinde: null, tl_karsiligi: null, _planiKapat: true }, sonra));
    $$('[data-vade]', m).forEach((b) => (b.onclick = () => vadeFormu(d, d.vadeler.find((x) => x.v === b.dataset.vade), sonra)));
  });
}
function vadeFormu(d, x, sonra) {
  formModal(`${d.ad}, ${gunAy(x.v, true)}`, [
    { k: 'tutar', l: `Bu ayın tutarı (${SIMGE[d.doviz]})`, t: 'sayi', yan: true }, { k: 'gun', l: 'Son ödeme günü', t: 'tarih' },
    { k: 'atla', l: 'Bu ay ödeme yok, atla', t: 'onay' },
  ], { tutar: x.tutar, gun: x.gun, atla: x.atla }, async (y) => {
    const g = { ...(d.kayit.gunler || {}) }, z = { ...(y.tutar != null && y.tutar !== d.tutar ? { tutar: y.tutar } : {}), ...(y.gun && y.gun !== x.v ? { gun: y.gun } : {}), ...(y.atla ? { atla: true } : {}) };
    if (Object.keys(z).length) g[x.v] = z; else delete g[x.v];
    await kayitYaz('duzenli:', { ...d.kayit, gunler: g });
    bildir('Kaydedildi'); sonra();
  }, null, { alt: '<p class="soluk" style="margin:3px 0 0">Yalnız bu ay değişir. Hep değişecekse "Düzenle"den yaz.</p>' });
}
