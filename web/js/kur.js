// Barbossa ERP - döviz kurları: ING'nin alış kuru (sabah ve gün ortası), Merkez Bankası'nın günlük satış kuru (yalnızca yönetici)
// İkisini de sunucudaki küçük program yazar (supabase/functions/gunluk).
// V.ing = { gün: { s: sabah, o: gün ortası } }; bir kur: [euro alış, euro satış, euro nakit alış, dolar alış, dolar satış, dolar nakit alış, saat]
import { sb, $, esc, ikon, bildir, sayiOku } from './ortak.js';
import { V, bugun, gunEkle, gunAy, gunKur, kur, kurYaz, ayar, tl, ayAdi } from './veri.js';

const EA = 0, EN = 2, DA = 3, DN = 5; // euro alış, euro nakit alış, dolar alış, dolar nakit alış
const GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
const haftaGunu = (g) => new Date(g + 'T00:00:00Z').getUTCDay(), haftaSonu = (g) => [0, 6].includes(haftaGunu(g));
const iki = (n) => Number(n).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const saat = (r) => String(r[6] || '').replace(':', '.');
// Eldeki en yeni ING kuru
export function ingSon() {
  const g = Object.keys(V.ing || {}).filter((x) => V.ing[x].s || V.ing[x].o).sort().pop();
  if (!g) return null;
  const d = V.ing[g].o ? 'o' : 's';
  return { gun: g, d, r: V.ing[g][d] };
}
// Banka gece, hafta sonu ve tatilde alış ile satışın arasını açar (gündüz yüzde 2-3, kapalıyken 4-5): o kurlar karşılaştırmaya girmez
const gunduz = (r) => !!r && (r[1] - r[0]) / r[0] < 0.033;
// Karşılaştırma: gün ortası aynı günün sabahıyla, sabah bir önceki iş gününün sabahıyla
function onceki({ gun, d, r }) {
  if (!gunduz(r)) return null;
  if (d === 'o' && gunduz(V.ing[gun].s)) return ['sabaha göre', V.ing[gun].s];
  const g = Object.keys(V.ing).filter((x) => x < gun && gunduz(V.ing[x].s)).sort().pop();
  return g ? [g === gunEkle(gun, -1) ? 'düne göre' : `${gunAy(g)} gününe göre`, V.ing[g].s] : null;
}
const farkYaz = (n) => (Math.abs(n) < 0.005 ? 'değişmedi' : `<span class="${n > 0 ? 'arti' : 'gec'}">${n > 0 ? '+' : '−'}${iki(Math.abs(n))}</span>`);
const zaman = (x) => (x.gun === V.h.today ? `bugün ${saat(x.r)}` : `${gunAy(x.gun)} ${saat(x.r)}`);

// Ana panel ve Finans başlığının altındaki satır
export function kurSatiri() {
  const k = gunKur(V.h.today), e = kur('EUR'), x = ingSon();
  const mb = !e ? 'Merkez Bankası kuru alınamadı' : ayar('kur_eur') ? `1 € = ${kurYaz(e)} TL, Ayarlar'da yazılı kur` : `Merkez Bankası satış € ${kurYaz(e)}${k && k.gun !== V.h.today ? ` (${gunAy(k.gun)})` : ''}`;
  return `${x ? `<a href="#/nakit/kur">ING alış € ${iki(x.r[EA])}, $ ${iki(x.r[DA])}</a> (${zaman(x)}) · ` : ''}${mb}`;
}

// ------------------------------------------------------------------ Finans > Kurlar
export function kurHtml() {
  const x = ingSon(), o = x && onceki(x), mb = gunKur(V.h.today);
  const kutu = (ad, b, a, cls = '') => `<div class="sayi-kutu ${cls}"><div class="e">${ad}</div><b>${b}</b><div class="a">${a}</div></div>`;
  const ingAlt = (i) => (x ? `${zaman(x)[0].toLocaleUpperCase('tr-TR')}${zaman(x).slice(1)}${o ? `, ${o[0]} ${farkYaz(x.r[i] - o[1][i])}` : ''}` : 'İlk kur sabah 9\'da gelir');
  return `<div class="sayilar">${kutu('ING euro alış', x ? kurYaz(x.r[EA]) : '–', ingAlt(EA), 'vurgu')}${kutu('ING dolar alış', x ? kurYaz(x.r[DA]) : '–', ingAlt(DA), 'vurgu')}
      ${kutu('Merkez Bankası euro satış', mb ? kurYaz(mb.EUR) : '–', mb ? `${gunAy(mb.gun)}, hesaplarda bu kullanılır` : '')}${kutu('Merkez Bankası dolar satış', mb ? kurYaz(mb.USD) : '–', mb ? gunAy(mb.gun) : '')}</div>
    <div class="iki"><section class="kart" style="margin:0"><h2>Bozdurursan kaç TL eder</h2>
        <div class="ikili-alan"><div><label for="kr-tutar" style="margin-top:4px">Tutar</label><input id="kr-tutar" inputmode="decimal" value="1.000"></div><div><label for="kr-para" style="margin-top:4px">Para</label><select id="kr-para"><option value="E">€</option><option value="D">$</option></select></div></div>
        <div id="kr-sonuc" style="margin-top:8px"></div></section>
      <section class="kart" style="margin:0"><h2>Şu anki kur</h2><p class="soluk" style="margin:0 0 8px">ING'nin kuru her gün sabah ve gün ortasında kendiliğinden kaydedilir. Bankaya gitmeden önce buradan yeniden sorabilirsin.</p>
        <button type="button" class="btn ikincil" id="kr-sor">${ikon('yenile', 16)}Şimdi sor</button><div id="kr-simdi" style="margin-top:8px"></div></section></div>
    <section class="bolum"><h2>Gün gün</h2>${tablo()}
      <p class="soluk" style="margin:8px 0 0">ING hafta içi gündüz daha yüksekten alıyor; akşam 6'dan sonra ve hafta sonu alış kuru yaklaşık yüzde 1 düşüyor.</p></section>`;
}
const gunler = () => { const s = new Set([...Object.keys(V.ing || {}), ...Object.keys(V.kurlar || {})]), l = []; for (let g = V.h.today, i = 0; i < 45 && l.length < 31; i++, g = gunEkle(g, -1)) if (s.has(g)) l.push(g); return l; };
function tablo() {
  const l = gunler(), h = (n, k = 'n') => `<td class="${k}">${n == null ? '<span class="soluk">–</span>' : iki(n)}</td>`;
  if (!l.length) return '<div class="kutu dolgu soluk">Henüz kur yok.</div>';
  return `<div class="kutu"><table class="t kur-tablo"><thead><tr><th rowspan="2">Gün</th><th colspan="2" class="orta-yazi">ING € alış</th><th colspan="2" class="orta-yazi">ING $ alış</th><th colspan="2" class="orta-yazi">M. Bankası satış</th></tr><tr><th class="n">Sabah</th><th class="n">Öğlen</th><th class="n">Sabah</th><th class="n">Öğlen</th><th class="n">€</th><th class="n">$</th></tr></thead>
    <tbody>${l.map((g) => { const i = V.ing[g] || {}, m = V.kurlar[g], hs = haftaSonu(g); return `<tr class="${hs ? 'soluk' : ''}"><th scope="row" ${hs ? 'style="font-weight:400"' : ''}>${Number(g.slice(8))} ${ayAdi(g).slice(0, 3)} <span class="soluk">${GUN[haftaGunu(g)]}</span></th>${h(i.s?.[EA])}${h(i.o?.[EA])}${h(i.s?.[DA])}${h(i.o?.[DA])}${h(m?.EUR)}${h(m?.USD)}</tr>`; }).join('')}</tbody></table></div>`;
}
export const KUR_BASLIK = ['Gün', 'ING € alış, sabah', 'ING € alış, gün ortası', 'ING $ alış, sabah', 'ING $ alış, gün ortası', 'ING € nakit alış, sabah', 'ING $ nakit alış, sabah', 'Merkez Bankası € satış', 'Merkez Bankası $ satış'];
export const kurListesi = () => gunler().map((g) => { const { s = [], o = [] } = V.ing[g] || {}, m = V.kurlar[g] || {}; return [g, s[EA], o[EA], s[DA], o[DA], s[EN], s[DN], m.EUR, m.USD].map((x) => x ?? null); });

export function kurBagla() {
  const hesapla = () => {
    const n = sayiOku($('#kr-tutar').value), e = $('#kr-para').value === 'E', x = ingSon(), mb = gunKur(V.h.today), satir = (ad, k, b) => `<div class="satir" style="padding:4px 0"><span class="esnek">${ad}<span class="soluk" style="display:block;font-size:12px">${k ? `Kur ${kurYaz(k)}` : ''}</span></span><b class="n" style="font-size:${b ? 17 : 14}px">${k ? tl(n * k) : '–'}</b></div>`;
    $('#kr-sonuc').innerHTML = n > 0 ? `${satir('Bankadaki hesabından', simdi?.[e ? EA : DA] ?? x?.r[e ? EA : DA], 1)}${satir('Nakit verirsen', simdi?.[e ? EN : DN] ?? x?.r[e ? EN : DN])}${satir('Merkez Bankası satış kuruyla', mb?.[e ? 'EUR' : 'USD'])}` : '<span class="soluk">Tutarı yaz.</span>';
  };
  let simdi = null; // sorulan anlık kur, bu ekranda hesaba da girer
  $('#kr-tutar').oninput = hesapla; $('#kr-para').onchange = hesapla;
  $('#kr-tutar').onfocus = (e) => e.target.select();
  $('#kr-sor').onclick = async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const { data, error } = await sb.functions.invoke('gunluk', { body: { is: 'kur' } });
      if (error || !data?.ing) { bildir(error && /fetch|network|load failed/i.test(error.message) ? 'Bağlantı yok' : 'ING kuru şu an alınamadı, birazdan yeniden dene', true); return; }
      simdi = data.ing;
      $('#kr-simdi').innerHTML = `<b>€ ${kurYaz(simdi[EA])}, $ ${kurYaz(simdi[DA])}</b><span class="soluk"> ${esc(saat(simdi))}</span><div class="soluk">Nakit verirsen € ${kurYaz(simdi[EN])}, $ ${kurYaz(simdi[DN])}</div>${gunduz(simdi) ? '' : '<div class="gec" style="margin-top:3px">Banka şu an gece ya da tatil kurunda, iş günü gündüz daha yüksek olur.</div>'}`;
      hesapla();
    } finally { b.disabled = false; }
  };
  hesapla();
}
