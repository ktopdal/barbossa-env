// Barbossa ERP - Mesajlar: WhatsApp bağlantısı penceresi. Meta'daki uygulamanın anahtarları buraya yapıştırılır, sunucudaki gizli kasaya gider; program onları geri okuyamaz.
// Numarayı bağlamak yalnız bizim uygulamayı dinlemeye ekler; aynı numarayı kullanan başka programa (Kommo) dokunmaz.
import { $, $$, bildir, esc, modal } from './ortak.js';
import { M, kaynakDegistir, sunucu } from './mesaj-veri.js';
import { im } from './mesaj-ortak.js';

const KUTU = [['uygulama', 'App ID', 'developers.facebook.com → uygulama → App settings → Basic'], ['gizli', 'App secret', 'Aynı sayfada, Show düğmesiyle açılır', true], ['anahtar', 'Access token', 'business.facebook.com → Settings → System users → Generate token', true]]; // true: yazılan noktalı görünür. Şifre kutusu değildir: tarayıcı programın kendi şifresini buraya doldurmasın
const KALITE = { GREEN: 'yüksek', YELLOW: 'orta', RED: 'düşük' };

export function baglantiAc() {
  modal(`<h2>WhatsApp bağlantısı</h2><div id="mj-bg"><p class="soluk">Bakılıyor…</p></div>`, (m) => {
    const kok = $('#mj-bg', m);
    let c = null, ac = false;
    const ciz = () => {
      const tam = c.uygulama && c.gizli && c.anahtar;
      kok.innerHTML = `${c.hata ? `<p class="mj-pk-uyari">${im('uyari', 16)}<span>${esc(c.hata)}</span></p>` : ''}
        <h3>1. Meta anahtarları</h3>
        ${tam && !ac ? `<div class="mj-bagl"><div>${im('tamam', 20)}<span><b>Anahtarlar kayıtlı</b><small>App ID ${esc(c.uygulama)}${c.hata ? '' : c.bitis ? `, erişim ${new Date(c.bitis * 1000).toLocaleDateString('tr-TR')} gününe kadar` : ', erişim süresiz'}</small></span><em><button type="button" class="metin-btn" data-b="ac">Değiştir</button></em></div></div>`
          : `<form class="mj-bgf">${KUTU.map(([k, ad, yer, ortulu]) => `<label>${ad}<input name="meta-${k}" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" data-bwignore ${ortulu ? 'class="mj-ortulu"' : 'inputmode="numeric"'} value="${k === 'uygulama' ? esc(c.uygulama) : ''}" placeholder="${k !== 'uygulama' && c[k] ? 'Kayıtlı. Değişmeyecekse boş bırak' : ''}"><small>${yer}</small></label>`).join('')}<button class="btn">Kaydet ve dene</button></form><p class="mj-sol-yazi">Anahtarlar Supabase’in gizli kasasında durur; sohbete ya da başka bir yere yazma.</p>`}
        ${tam ? `<h3>2. Numara</h3><div class="mj-bagl">${c.bulunan.map((n) => { const h = c.hatlar.find((x) => x.id === n.id); return `<div><i class="mj-k wa">WA</i><span><b>${esc(n.numara)}</b><small>${[n.deneme ? 'Meta’nın deneme numarası' : n.ad, n.kalite && !n.deneme ? `kalite ${KALITE[n.kalite] || n.kalite}` : '', n.hesapAdi && !n.deneme ? n.hesapAdi : ''].filter(Boolean).map(esc).join(', ')}</small></span><em>${h ? `${im('tamam', 16)} Bağlı${h.cevap ? '' : ', cevap Kommo’dan'}` : `<button type="button" class="btn kucuk" data-b="ekle" data-id="${esc(n.id)}">Bağla</button>`}</em></div>`; }).join('') || '<p class="mj-sol-yazi">Anahtar henüz bir numara görmüyor.</p>'}</div>` : ''}
        ${c.hatlar.some((h) => h.deneme) ? '<p class="mj-sol-yazi">Deneme numarası yalnız Meta’da izin verilen telefonlarla yazışır (en çok 5): uygulama → WhatsApp → API Setup → To → Manage phone number list.</p>' : ''}
        <div class="dugmeler"><button type="button" class="btn ${c.hatlar.length ? '' : 'ikincil'}" data-kapat>Tamam</button></div>`;
    };
    const iste = async (govde, dugme, ad) => {
      const yazi = dugme?.innerHTML;
      if (dugme) { dugme.disabled = true; dugme.textContent = ad; }
      try { c = await sunucu(govde); ac = false; ciz(); return true; } catch (e) { if (dugme?.isConnected) { dugme.disabled = false; dugme.innerHTML = yazi; } bildir(e.message, true); if (!c) kok.innerHTML = `<p class="mj-pk-uyari">${im('uyari', 16)}<span>${esc(e.message)}</span></p><div class="dugmeler"><button type="button" class="btn ikincil" data-kapat>Kapat</button></div>`; return false; }
    };
    kok.addEventListener('submit', (e) => { e.preventDefault(); const f = e.target, d = Object.fromEntries($$('input', f).map((i) => [i.name.slice(5), i.value.trim()])); iste({ is: 'kur', ...d }, $('.btn', f), 'Deneniyor…'); });
    kok.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-b]');
      if (!b) return;
      if (b.dataset.b === 'ac') { ac = true; ciz(); return; }
      if (await iste({ is: 'hat-ekle', id: b.dataset.id }, b, 'Bağlanıyor…')) { bildir('Numara bağlandı'); M.hazir = false; await kaynakDegistir('gercek'); }
    });
    iste({ is: 'baglanti' });
  });
}
