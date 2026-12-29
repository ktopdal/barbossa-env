// Barbossa ERP - ana panel
import { $, icerik, esc, baslik, bekci, ekIn, ekDe, trBaslik, veBagla } from './ortak.js';
import { V, yukle, kalemKisa, tekneOzeti, govde, gunAy, tamGun, gunEkle, ayAdi, dv, eu, tl, tutarYaz, kur, kurYaz, gunKur, ayar, musteri, motorKisa, topla, bugun } from './veri.js';
import { paraGirisi, odeme, planListesi, baglaSatirlar } from './formlar.js';

const ok = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

export async function gorPanel() {
  const gecerli = bekci();
  const g = bugun();
  baslik(tamGun(g), { geri: false, alt: null, eylem: `<button type="button" class="btn ikincil" data-giris>Para girişi</button><button type="button" class="btn ikincil" data-odeme>Ödeme</button><a class="btn yalniz-genis" href="#/satinalma">Sipariş yaz</a>` });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorPanel();
  $('#altbaslik').innerHTML = kurSatiri();
  $('[data-giris]').onclick = () => paraGirisi(yenile);
  $('[data-odeme]').onclick = () => odeme(yenile);

  const tekneler = V.siparisler.map(tekneOzeti);
  const alacak = topla(tekneler, (t) => t.kalan);
  icerik.innerHTML = `
    <section class="ozet">
      <div><div class="etiket">Elimizde kalan</div><div class="buyuk">${dv(V.h.kasaEUR)}</div><div class="n">${kasaAlt()}</div></div>
      <div><div class="etiket">Müşterilerden alacak</div><div class="buyuk">${dv(alacak)}</div><div>${tekneler.filter((t) => t.kalan > 0).length} tekne</div></div>
      ${durumKutusu()}
    </section>
    <section class="bolum"><h2>Tekneler</h2>${tekneTablosu(tekneler)}</section>
    <div class="iki bolum">
      <section class="genisce"><h2 class="bb">Yaklaşan para</h2>${yaklasanHtml()}</section>
      <section><h2 class="bb">Eksik bilgiler</h2>${eksikHtml(tekneler)}</section>
    </div>
    <section class="bolum"><h2>Ay ay para</h2>${aylikHtml()}</section>`;
  baglaSatirlar(icerik, yenile);
  $('#geciken-ac')?.addEventListener('click', () => planListesi('Geciken tahsilatlar', V.h.uyari.gecikmis.filter((p) => p.yon === 'giris'), yenile));
}

export function kurSatiri() {
  const k = gunKur(V.h.today), e = kur('EUR');
  if (!e) return 'Euro kuru alınamadı';
  return ayar('kur_eur') ? `1 € = ${kurYaz(e)} TL, Ayarlar'da yazılı kur` : `1 € = ${kurYaz(e)} TL, Merkez Bankası satış${k && k.gun !== V.h.today ? ', ' + gunAy(k.gun) : ''}`;
}
const kasaAlt = () => ['TRY', 'EUR', 'USD'].filter((d) => Math.abs(V.h.kasa[d] || 0) >= 0.01 || (d === 'TRY' && !V.h.kasa.EUR && !V.h.kasa.USD))
  .map((d, i) => { const n = V.h.kasa[d] || 0; return `${i ? (n < 0 ? ' − ' : ' + ') : n < 0 ? '−' : ''}${dv(Math.abs(n), d)}`; }).join('');

// ------------------------------------------------------------------ para yetiyor mu
function durumKutusu() {
  const { acik, dip } = V.h.gidis;
  const gec = V.h.uyari.gecikmis.filter((p) => p.yon === 'giris' && p._eur != null), gecTop = topla(gec, (p) => p._eur);
  const yazilmayan = V.h.uyari.tutarEksik.filter((p) => p.yon === 'cikis').length;
  const kim = veBagla([...new Set(gec.map((p) => musteri(V.siparisler.find((s) => s.id === p.siparis_id)) || p.kalem))]);
  const not = yazilmayan ? `<p>${yazilmayan} ödemenin tutarı yazılmadı, bu hesapta yok. <button type="button" class="metin-btn ic" data-topluca>Tutarları yaz</button></p>` : '';
  const gecikenDugme = gec.length ? '<button type="button" class="metin-btn" id="geciken-ac">Geciken tahsilatları aç</button>' : '';
  if (V.h.kasaEUR < -0.5) return `<div class="durum acik"><div class="ana">Kasa ${dv(-V.h.kasaEUR)} ekside</div><p>Yazılan ödemeler gelen paradan fazla. Eksik bir para girişi olabilir.</p>${not}</div>`;
  if (!acik) return `<div class="durum"><div class="ana">Tutarı yazılı ödemelere para yetiyor</div><p>${dip.gun > V.h.today ? `En dar gün ${gunAy(dip.gun)}, elde ${eu(dip.kalan)} kalıyor.` : 'Yakında tutarı yazılı bir ödeme yok.'}</p>${not}${gecikenDugme}</div>`;
  const p = acik.p, on = (p.kalem || '').match(/^([A-ZÇĞİÖŞÜ]{3,}):\s*/);
  const ad = on ? `${trBaslik(on[1])} ödemesine` : `${esc(p.kalem || p.kategori)}:`;
  const gecSoz = !gec.length ? '' : gecTop >= acik.eksik ? ` ${ekIn(kim)} geciken ${tutarYaz(gecTop)} €'su gelirse yetiyor.` : ` ${ekIn(kim)} geciken ${tutarYaz(gecTop)} €'su gelse de ${eu(acik.eksik - gecTop)} eksik kalıyor.`;
  return `<div class="durum acik"><div class="ana">${ad} ${eu(acik.eksik)} eksik</div><p>${ekDe(gunAy(acik.gun))} ${dv(p._kalan, p.doviz)} ödenecek.${esc(gecSoz)}</p>${not}${gecikenDugme}</div>`;
}

// ------------------------------------------------------------------ tekneler
export function tekneTablosu(liste, genis = false) {
  if (!liste.length) return '<div class="kutu dolgu soluk">Henüz tekne yok.</div>';
  const teslim = (t) => (t.s.teslim_hedefi ? gunAy(t.s.teslim_hedefi, true) : 'Tarihi seçilmedi');
  return `<div class="kutu yalniz-genis"><table class="t" style="min-width:760px"><thead><tr><th scope="col">Tekne</th><th scope="col">Kabuk parçaları</th><th scope="col">Teslim</th>${genis ? '<th scope="col" class="n">Sözleşme</th>' : ''}<th scope="col" class="n">Tahsil edilen</th><th scope="col" class="n">Kalan alacak</th></tr></thead><tbody>
    ${liste.map((t) => `<tr><th scope="row"><a href="#/tekne/${t.s.id}" style="font-weight:600">${esc(t.s.ad)}</a><div class="soluk">${esc([genis ? t.s.model : '', motorKisa(t.s)].filter(Boolean).join(', '))}</div></th>
      <td>${t.girildi ? govde(t.oran, esc(t.durum)) : ''}<div>${esc(t.durum)}</div></td><td>${teslim(t)}</td>
      ${genis ? `<td class="n">${t.bedel != null ? dv(t.bedel, t.s.para_birimi) : 'Girilmedi'}</td>` : ''}
      <td class="n">${t.tahsil != null ? eu(t.tahsil) : 'Girilmedi'}</td><td class="n" style="font-weight:600">${dv(t.kalan, t.s.para_birimi)}${t.geciken ? `<div class="gec">${eu(t.geciken)} gecikti</div>` : ''}</td></tr>`).join('')}</tbody></table></div>
    <div class="kutu tek-satir-kutu">${liste.map((t) => `<a class="tek-satir" href="#/tekne/${t.s.id}"><span><b>${esc(t.s.ad)}</b><span class="soluk ${t.geciken ? 'gec' : ''}">${t.geciken ? `${eu(t.geciken)} gecikti` : esc(t.durum)}</span></span><b class="n">${dv(t.kalan, t.s.para_birimi)}</b></a>`).join('')}</div>`;
}

// ------------------------------------------------------------------ yaklaşan para
function yaklasanHtml() {
  const son = gunEkle(V.h.today, 45);
  const l = [...V.h.aktifPlan, ...V.h.uyari.tutarEksik].filter((p) => p.vade && p.vade <= son);
  if (!l.length) return '<div class="kutu dolgu soluk">Önümüzdeki 45 gün için yazılı para yok.</div>';
  const grup = new Map();
  for (const p of l) {
    const tahsilat = p.yon === 'giris' && p.siparis_id;
    const k = `${p.vade}|${p.tutar == null ? 'yok' : tahsilat ? 'tahsilat' : p.id}`;
    if (!grup.has(k)) grup.set(k, []);
    grup.get(k).push(p);
  }
  const satir = [...grup.values()].sort((a, b) => a[0].vade.localeCompare(b[0].vade) || (b[0].yon === 'giris') - (a[0].yon === 'giris')).map((ps) => {
    const p = ps[0], gec = p.vade < V.h.today;
    let ad, tutar;
    if (p.tutar == null) {
      ad = ps.map((x) => kalemKisa(x.kalem)).join(', ');
      tutar = '<span class="rozet uyari">Tutar yaz</span>';
    } else if (p.yon === 'giris' && p.siparis_id) {
      const kim = ps.map((x) => musteri(V.siparisler.find((s) => s.id === x.siparis_id)));
      const esit = ps.every((x) => x._kalan === p._kalan);
      ad = ps.length === 1 ? `${kim[0]}, ${p.kalem}` : `${veBagla(kim.map((x, i) => (esit ? x : `${x} ${dv(ps[i]._kalan, ps[i].doviz)}`)))}, ${ayAdi(p.vade)} taksitleri`;
      tutar = `<b class="arti">+${dv(topla(ps, (x) => x._eur))}</b>`;
    } else {
      ad = `${(kalemKisa(p.kalem) || p.kategori).replace(/^[A-ZÇĞİÖŞÜ]{3,}:\s*/, '')}${p.doviz !== 'EUR' ? `, ${dv(p._kalan, p.doviz)}` : ''}`;
      tutar = p._eur == null ? dv(p._kalan, p.doviz) : `<b class="${p.yon === 'giris' ? 'arti' : ''}">${p.yon === 'giris' ? '+' : '−'}${dv(p._eur)}</b>`;
    }
    const hedef = ps.length > 1 ? `data-planlar="${ps.map((x) => x.id).join(',')}" data-baslik="${gunAy(p.vade)}"` : p._alim ? `data-git="#/satinalma/${p._alim}"` : p._maliyet ? `data-mal="${p._maliyet}"` : `data-plan="${p.id}"`;
    return `<tr data-ac ${hedef}><td class="${gec ? 'gec' : ''}" style="white-space:nowrap">${gunAy(p.vade)}${gec ? ', gecikti' : ''}</td><th scope="row"><button type="button" class="satir-ac">${esc(ad)}</button></th><td class="n">${tutar}</td></tr>`;
  }).join('');
  return `<div class="kutu"><table class="t yaklasan"><tbody>${satir}</tbody></table></div>`;
}

// ------------------------------------------------------------------ eksik bilgiler: bilgi girilince satır kendiliğinden kalkar
function eksikHtml(tekneler) {
  const l = [], ad = (ts) => esc(veBagla(ts.map((t) => t.s.ad)));
  const yazilmayan = V.h.uyari.tutarEksik.filter((p) => p.yon === 'cikis');
  if (yazilmayan.length) l.push(['', `${yazilmayan.length} ödemenin tutarı`, 'Ücret, SGK, kira, vergi ve borçlar yazılmadan ay sonu gerçek çıkmaz.']);
  const bedelsiz = tekneler.filter((t) => t.bedel == null);
  if (bedelsiz.length) l.push([`#/tekne/${bedelsiz[0].s.id}`, 'Sözleşme bedeli', ad(bedelsiz)]);
  const tarihsiz = tekneler.filter((t) => !t.s.teslim_hedefi);
  if (tarihsiz.length) l.push([`#/tekne/${tarihsiz[0].s.id}`, 'Teslim tarihi', ad(tarihsiz)]);
  const durumsuz = tekneler.filter((t) => t.sayi && !t.girildi);
  if (durumsuz.length) l.push(['#/uretim', 'Üretim durumu', ad(durumsuz)]);
  const tutmayan = tekneler.filter((t) => Math.abs(t.fark) >= 1);
  if (tutmayan.length) l.push([`#/tekne/${tutmayan[0].s.id}`, 'Sözleşme ile alınan ve kalan birbirini tutmuyor', ad(tutmayan)]);
  const fiyatsiz = V.alim.filter((a) => ['geldi', 'kismi'].includes(a.durum) && a.satirlar.some((m) => m.hazir != null && m.gerceklesen == null));
  if (fiyatsiz.length) l.push([`#/satinalma/${fiyatsiz[0].kod}`, 'Gelen malın tutarı', esc(fiyatsiz.map((a) => a.kod).join(', '))]);
  if (!ayar('satinalmaci_tel') && !ayar('satinalmaci_eposta')) l.push(['#/ayarlar', 'Satınalmacının WhatsApp numarası ya da e-postası', 'Yazınca sipariş doğrudan ona açılır.']);
  const yedek = ayar('son_yedek');
  if (!yedek || yedek.slice(0, 10) < gunEkle(V.h.today, -7)) l.push(['#/ayarlar', yedek ? 'Yeni yedek' : 'İlk yedek', yedek ? `Son yedek ${gunAy(yedek.slice(0, 10))}.` : 'Bütün kayıtlar tek Excel dosyasına iner.']);
  if (!l.length) return '<div class="kutu dolgu">Eksik bilgi yok.</div>';
  return `<div class="kutu">${l.map(([h, b, a]) => `<${h ? `a href="${h}"` : 'button type="button" data-topluca'} class="eksik"><span><b>${b}</b><span class="soluk">${a}</span></span>${ok}</${h ? 'a' : 'button'}>`).join('')}</div>`;
}

// ------------------------------------------------------------------ ay ay
function aylikHtml() {
  const l = V.h.ay.filter((d) => d.son >= V.h.today);
  const en = Math.max(1, ...l.map((d) => Math.max(d.toplamGiris, d.toplamCikis)));
  const cubuk = (v, c) => (v > 0 ? `<i class="${c}" style="width:${Math.max(1, (v / en) * 100).toFixed(1)}%"></i>` : '');
  return `<div class="kutu"><div class="aciklama"><span><i></i>Tahsilat</span><span><i class="cikis"></i>Tutarı yazılı ödeme</span></div>
    ${l.map((d) => `<div class="cubuk"><b>${ayAdi(d.son)}</b><div class="yol">${cubuk(d.toplamGiris, '')}${cubuk(d.toplamCikis, 'cikis')}</div>
      <div class="deger"><span class="arti">+${eu(d.toplamGiris)}</span>${d.toplamCikis ? `<br>−${eu(d.toplamCikis)}` : ''}${d.eksik ? `<br><span class="gec">${d.eksik} ödeme tutarı yok</span>` : ''}</div></div>`).join('')}
    <p class="soluk" style="margin:6px 0 12px">Bu ayın sayılarına gerçekleşen para da dahildir. <a href="#/nakit">Ayrıntılı tablo</a></p></div>`;
}
