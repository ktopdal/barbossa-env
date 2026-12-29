// Barbossa ERP - ana panel
import { $, icerik, esc, ikon, baslik, bekci, ekIn, ekDe, trBaslik, veBagla } from './ortak.js';
import { V, yukle, kalemKisa, tekneOzeti, tedarikciBorclari, paraKumesi, gunAy, tamGun, gunEkle, ayAdi, dv, eu, tutarYaz, kur, kurYaz, gunKur, ayar, musteri, katAdi, topla, bugun, kucukAbonelik } from './veri.js';
import { paraGirisi, odeme, planListesi, planHedef, baglaSatirlar } from './formlar.js';
import { siparisTablosu } from './tekne.js';
import { alimSatir } from './satinalma.js';
import { musteriler } from './musteri.js';

export async function gorPanel() {
  const gecerli = bekci(), g = bugun();
  baslik('Ana panel', { geri: false, alt: null, eylem: `<button type="button" class="btn ikincil" data-giris>Para girişi</button><button type="button" class="btn ikincil" data-odeme>Ödeme</button><a class="btn" href="#/satinalma">${ikon('satinalma', 17)}Satın alma</a>` });
  await yukle();
  if (!gecerli()) return;
  const yenile = () => gorPanel();
  $('#altbaslik').innerHTML = `<b style="color:var(--yazi)">${tamGun(g)}</b> · ${kurSatiri()}`;
  $('[data-giris]').onclick = () => paraGirisi(yenile);
  $('[data-odeme]').onclick = () => odeme(yenile);

  const l = V.siparisler.map(tekneOzeti), gec = topla(l, (t) => t.geciken), borc = tedarikciBorclari().filter((b) => b.borcE > 0), acik = V.alim.filter((a) => !a.taslak && !a.bitti), bekleyen = acik.filter((a) => a.gelen < a.kalemler.length);
  const borcTop = borc.reduce((o, b) => { for (const [d, n] of Object.entries(b.borc)) o[d] = (o[d] || 0) + n; return o; }, {});
  icerik.innerHTML = `<div class="sayilar">
      <a class="sayi-kutu vurgu" href="#/nakit/hareket"><div class="e">Elimizde kalan</div><b>${dv(V.h.kasaEUR)}</b><div class="a">${kasaAlt()}</div></a>
      <a class="sayi-kutu" href="#/siparisler"><div class="e">Müşterilerden alacak</div><b>${eu(topla(l, (t) => t.kalan))}</b><div class="a">${gec ? `<span class="gec">${eu(gec)} gecikti</span>` : `${l.filter((t) => t.kalan > 0).length} siparişten`}</div></a>
      <a class="sayi-kutu" href="#/satinalma/odenecek"><div class="e">Tedarikçilere borç</div><b>${paraKumesi(borcTop) || 'Yok'}</b><div class="a">${borc.length ? esc(borc.slice(0, 2).map((b) => b.ad).join(', ')) + (borc.length > 2 ? ` ve ${borc.length - 2} yer daha` : '') : 'Gelen mal ödendi'}</div></a>
      ${personelKutu()}</div>
    ${durumKutusu()}
    <div class="iki">
      <section class="genisce"><div class="bb-satir"><h2>Yaklaşan para</h2><a class="metin-btn ic" href="#/nakit/plan">Plan</a></div>${yaklasanHtml()}
        ${acik.length ? `<div class="bb-satir" style="margin-top:16px"><h2>Açık satın almalar${bekleyen.length ? `<span class="soluk" style="font-weight:400;margin-left:8px">${topla(bekleyen, (a) => a.urunSayi - a.gelenUrun)} ürün bekleniyor</span>` : ''}</h2><a class="metin-btn ic" href="#/satinalma/talepler">Hepsi</a></div><div class="liste">${acik.slice(0, 5).map((a) => alimSatir(a)).join('')}</div>` : ''}</section>
      <section><div class="bb-satir"><h2>Eksik bilgiler</h2></div>${eksikHtml(l)}</section>
    </div>
    <section class="bolum"><div class="bb-satir"><h2>Siparişler</h2><a class="metin-btn ic" href="#/siparisler">Teslim takvimi</a></div>${siparisTablosu(l)}</section>
    <section class="bolum"><h2>Ay ay para</h2>${aylikHtml()}</section>`;
  baglaSatirlar(icerik, yenile);
  $('#geciken-ac')?.addEventListener('click', () => planListesi('Geciken tahsilatlar', V.h.uyari.gecikmis.filter((p) => p.yon === 'giris'), yenile));
}

function personelKutu() {
  const l = V.personel.filter((p) => p.alacak), n = topla(l, (p) => p.alacak), g = topla(l, (p) => p.gecmis);
  return `<a class="sayi-kutu" href="#/personel"><div class="e">Personele borç</div><b>${n ? dv(n, 'TRY') : 'Yok'}</b><div class="a">${g ? `<span class="gec">${dv(g, 'TRY')} geçmişten</span>` : l.length ? `${ayAdi(V.h.today)} sonuna kadar, ${l.length} kişi` : V.personel.length ? 'Maaşlar ödendi' : 'Personel yazılmadı'}</div></a>`;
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
  const en = acik.enCok, buyuyor = en.eksik > acik.eksik * 1.05, kapanir = acik.biter ? `${gunAy(acik.biter)} tahsilatıyla kapanıyor` : '';
  const gidis = buyuyor ? ` Sonraki ödemelerle açık ${ekDe(gunAy(en.gun))} ${eu(en.eksik)} oluyor${kapanir ? `, ${kapanir}` : ''}.` : kapanir ? ` Açık ${kapanir}.` : '';
  const gecSoz = !gec.length ? '' : gecTop >= en.eksik ? ` ${ekIn(kim)} geciken ${tutarYaz(gecTop)} €'su gelirse yetiyor.` : ` ${ekIn(kim)} geciken ${tutarYaz(gecTop)} €'su gelse de ${eu(en.eksik - gecTop)} eksik kalıyor.`;
  return `<div class="durum acik"><div class="ana">${ad} ${eu(acik.eksik)} eksik</div><p>${ekDe(gunAy(acik.gun))} ${dv(p._kalan, p.doviz)} ödenecek.${gidis}${esc(gecSoz)}</p>${not}${gecikenDugme}</div>`;
}

// ------------------------------------------------------------------ yaklaşan para
function yaklasanHtml() {
  const son = gunEkle(V.h.today, 35);
  const hepsi = [...V.h.aktifPlan, ...V.h.uyari.tutarEksik].filter((p) => p.vade && p.vade <= son);
  // Küçük abonelikler tek satırda; geciken her zaman ayrı görünür
  const ufak = hepsi.filter(kucukAbonelik), l = ufak.length > 1 ? hepsi.filter((p) => !kucukAbonelik(p)) : hepsi;
  if (!l.length) return '<div class="kutu dolgu soluk">Önümüzdeki 35 gün için yazılı para yok.</div>';
  const grup = new Map();
  for (const p of l) {
    const tahsilat = p.yon === 'giris' && p.siparis_id;
    const k = `${p.vade}|${p.tutar == null && !p._duzenli ? 'yok' : tahsilat ? 'tahsilat' : p.id}`;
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
      ad = `${(kalemKisa(p.kalem) || katAdi(p.kategori)).replace(/^[A-ZÇĞİÖŞÜ]{3,}:\s*/, '')}${p.doviz !== 'EUR' ? `, ${dv(p._kalan, p.doviz)}` : ''}`;
      tutar = p._eur == null ? dv(p._kalan, p.doviz) : `<b class="${p.yon === 'giris' ? 'arti' : ''}">${p.yon === 'giris' ? '+' : '−'}${dv(p._eur)}</b>`;
    }
    const hedef = ps.length > 1 ? `data-planlar="${ps.map((x) => x.id).join(',')}" data-baslik="${gunAy(p.vade)}"` : planHedef(p);
    return `<tr data-ac ${hedef}><td class="${gec ? 'gec' : ''}" style="white-space:nowrap">${gunAy(p.vade)}${gec ? `<div style="font-size:12px">${p._alt === 'karttan' ? 'çekildi mi?' : 'gecikti'}</div>` : ''}</td><th scope="row"><button type="button" class="satir-ac">${esc(ad)}</button></th><td class="n">${tutar}</td></tr>`;
  }).join('');
  const kucuk = ufak.length > 1 ? `<tr data-ac data-git="#/nakit/duzenli"><td class="soluk" style="white-space:nowrap">35 günde</td><th scope="row" style="font-weight:400"><button type="button" class="satir-ac soluk">Küçük abonelikler: ${esc([...new Set(ufak.map((p) => p.kalem))].join(', '))}</button></th><td class="n soluk">−${dv(topla(ufak, (p) => p._eur))}</td></tr>` : '';
  return `<div class="kutu"><table class="t"><tbody>${satir}${kucuk}</tbody></table></div>`;
}

// ------------------------------------------------------------------ eksik bilgiler: bilgi girilince satır kendiliğinden kalkar
function eksikHtml(tekneler) {
  const l = [], ad = (ts) => esc(veBagla(ts.map((t) => t.s.ad)));
  const yazilmayan = V.h.uyari.tutarEksik.filter((p) => p.yon === 'cikis');
  const yazAd = [...new Set(yazilmayan.map((p) => kalemKisa(p.kalem).replace(/^.*\(kalan\)\s*\/\s*/, '')))];
  if (yazilmayan.length) l.push(['', `${yazilmayan.length} ödemenin tutarı`, esc(`${yazAd.slice(0, 3).join(', ')}${yazAd.length > 3 ? ` ve ${yazAd.length - 3} kalem daha` : ''}. Yazılmadan ay sonu gerçek çıkmaz.`)]);
  const gecmissiz = V.personel.filter((p) => p.devreden == null && !p.ayrildi);
  if (gecmissiz.length) l.push(['#/personel', 'Personelin geçmişten kalan alacağı', esc(veBagla(gecmissiz.map((p) => p.ad)))]);
  const bedelsiz = tekneler.filter((t) => t.bedel == null);
  if (bedelsiz.length) l.push([`#/tekne/${bedelsiz[0].s.id}`, 'Sözleşme bedeli', ad(bedelsiz)]);
  const tarihsiz = tekneler.filter((t) => !t.s.teslim_hedefi);
  if (tarihsiz.length) l.push([`#/tekne/${tarihsiz[0].s.id}`, 'Teslim tarihi', ad(tarihsiz)]);
  const durumsuz = tekneler.filter((t) => t.sayi && !t.girildi);
  if (durumsuz.length) l.push(['#/uretim', 'Üretim durumu', ad(durumsuz)]);
  const tutmayan = tekneler.filter((t) => Math.abs(t.fark) >= 1);
  if (tutmayan.length) l.push([`#/tekne/${tutmayan[0].s.id}`, 'Sözleşme ile alınan ve kalan birbirini tutmuyor', ad(tutmayan)]);
  const kartsiz = musteriler().filter((x) => x.siparisler.length && !x.kayit?.tel);
  if (kartsiz.length) l.push(['#/musteriler', 'Müşterinin telefonu', esc(veBagla(kartsiz.map((x) => x.ad)))]);
  const fiyatsiz = V.alim.filter((a) => !a.taslak && a.tutarsiz);
  if (fiyatsiz.length) l.push([`#/satinalma/${fiyatsiz[0].kod}`, 'Gelen malın tutarı', esc(fiyatsiz.map((a) => a.kod).join(', '))]);
  if (!ayar('satinalmaci_tel') && !ayar('satinalmaci_eposta')) l.push(['#/ayarlar', 'Satın almacının WhatsApp numarası ya da e-postası', 'Yazınca talep doğrudan ona açılır.']);
  const yedek = ayar('son_yedek');
  if (!yedek || yedek.slice(0, 10) < gunEkle(V.h.today, -7)) l.push(['#/ayarlar', yedek ? 'Yeni yedek' : 'İlk yedek', yedek ? `Son yedek ${gunAy(yedek.slice(0, 10))}.` : 'Bütün kayıtlar tek Excel dosyasına iner.']);
  if (!l.length) return '<div class="kutu dolgu">Eksik bilgi yok.</div>';
  return `<div class="kutu">${l.map(([h, b, a]) => `<${h ? `a href="${h}"` : 'button type="button" data-topluca'} class="eksik"><span><b>${b}</b><span class="soluk">${a}</span></span>${ikon('ileri', 17)}</${h ? 'a' : 'button'}>`).join('')}</div>`;
}

// ------------------------------------------------------------------ ay ay
function aylikHtml() {
  const l = V.h.ay.filter((d) => d.son >= V.h.today);
  const en = Math.max(1, ...l.map((d) => Math.max(d.toplamGiris, d.toplamCikis)));
  const cubuk = (v, c) => (v > 0 ? `<i class="${c}" style="width:${Math.max(1, (v / en) * 100).toFixed(1)}%"></i>` : '');
  return `<div class="kutu"><div class="aciklama"><span><i></i>Tahsilat</span><span><i class="cikis"></i>Tutarı yazılı ödeme</span></div>
    ${l.map((d) => `<div class="cubuk"><b>${ayAdi(d.son)}</b><div class="yol">${cubuk(d.toplamGiris, '')}${cubuk(d.toplamCikis, 'cikis')}</div>
      <div class="deger"><span class="arti">+${eu(d.toplamGiris)}</span>${d.toplamCikis ? `<br>−${eu(d.toplamCikis)}` : ''}${d.eksik ? `<br><span class="gec">${d.eksik} ödeme tutarı yok</span>` : ''}</div></div>`).join('')}
    <p class="soluk" style="margin:6px 0 9px">Bu ayın sayılarına gerçekleşen para da dahildir. <a href="#/nakit">Ayrıntılı tablo</a></p></div>`;
}
