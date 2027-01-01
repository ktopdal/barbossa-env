// Barbossa ERP - Belgelerim: imzalatılan yazıların örnek ve boş hâlleri. Müşterinin adıyla dolu hâlleri ödemenin ya da siparişin yanından çıkar (yazi.js)
import { $, $$, icerik, baslik, bekci, esc } from './ortak.js';
import { YAZI, hazirBelge } from './yazi.js';
import { belgeKur, tuvaleCiz, ikiTus, ikiTusBagla, belgePenceresi } from './cikti.js';

const HAL = [['ornek', 'Örnek'], ['bos', 'Boş']];
const bul = (k) => { const [tur, hal] = k.split(':'); return hazirBelge(tur, hal === 'bos'); };

export async function gorBelgelerim() {
  const gecerli = bekci();
  baslik('Belgelerim', { geri: false, alt: 'İmzalatacağın yazıların örnek ve boş hâlleri. Dolu hâlleri siparişin kendi sayfasından çıkar.' });
  icerik.innerHTML = `<div class="belgelerim">${Object.entries(YAZI).map(([tur, y]) => `<section class="kart"><button type="button" class="belge-kucuk" data-ac="${tur}:ornek" aria-label="${esc(y.ad)}, örneği aç"></button>
    <div class="esnek"><h2>${esc(y.ad)}</h2><p class="soluk">${esc(y.alt)}</p>${HAL.map(([h, a]) => `<div class="belge-hal"><button type="button" class="metin-btn" data-ac="${tur}:${h}">${a}</button>${ikiTus(`${tur}:${h}`, `${y.ad}, ${a.toLocaleLowerCase('tr-TR')}`)}</div>`).join('')}</div></section>`).join('')}</div>`;
  ikiTusBagla(icerik, bul);
  $$('[data-ac]', icerik).forEach((b) => (b.onclick = () => { const [tur, h] = b.dataset.ac.split(':'); belgePenceresi(`${YAZI[tur].ad}, ${h === 'bos' ? 'boş' : 'örnek'}`, () => bul(b.dataset.ac)); }));
  await belgeKur();
  if (!gecerli()) return;
  for (const b of $$('.belge-kucuk', icerik)) tuvaleCiz(bul(b.dataset.ac), b, 420);
}
