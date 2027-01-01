// Barbossa ERP - imzalı belgeler: sözleşme, motor sözleşmesi, opsiyon sözleşmesi, teslim tutanağı. Program bunları okumaz, yalnız saklar ve isteyince verir.
// Teslim tutanağının imzalanacak hâli yazi.js'ten çıkar; imzalananın fotoğrafı buraya yüklenir.
// Kayıt: nakit_ayarlar 'belge:<sipariş>:<tür>' { sayfalar: [{ yol, en, boy }], gun }. Sayfalar JPEG olarak usta taleplerinin kapalı deposunda durur.
import { sb, D, $, $$, esc, ikon, bildir, hataVarsa, modal, dosyaMetni } from './ortak.js';
import { ikiTus, ikiTusBagla, yazdir, paylas, pdfIndir } from './cikti.js';
import { V, yukle as veriOku, kayitYaz, kayitSil, bugun, gunAy } from './veri.js';

export const BELGE = { sozlesme: 'Sözleşme', motor: 'Motor sözleşmesi', opsiyon: 'Opsiyon sözleşmesi', teslim: 'Tekne teslim tutanağı' };
const DEPO = 'talep-fotolari', ALT = { sozlesme: '', motor: '', opsiyon: 'İmzalanan opsiyon teklifi', teslim: 'Teslim günü müşteri imzalar' };
const telefon = () => matchMedia('(pointer: coarse)').matches;
export const belgeKaydi = (id, tur) => { try { return JSON.parse(V.ayar[`belge:${id}:${tur}`]?.deger || 'null') || { sayfalar: [] }; } catch { return { sayfalar: [] }; } };
export const belgeler = (id) => Object.entries(BELGE).map(([tur, ad]) => ({ tur, ad, n: belgeKaydi(id, tur).sayfalar?.length || 0, gun: belgeKaydi(id, tur).gun })).filter((x) => x.n);

// ------------------------------------------------------------------ sayfanın depodaki dosyası
// true: duruyor, false: yok, null: bakılamadı
async function dosyaVar(yol) { const [klasor, ad] = yol.split('/'), r = await sb.storage.from(DEPO).list(klasor, { search: ad }); return r.error ? null : r.data.length > 0; }
// Depo, silme izni olmayan dosyayı hata vermeden atlar (izin: 0006_belge_silme.sql). Silindi demediği dosya gerçekten yok mu diye bakılır
async function dosyaSil(yollar) {
  if (!yollar.length) return;
  const r = await sb.storage.from(DEPO).remove(yollar);
  hataVarsa(r.error);
  const silinen = new Set(r.data.map((x) => x.name));
  for (const y of yollar) if (!silinen.has(y) && (await dosyaVar(y)) !== false) hataVarsa(new Error('Sayfanın dosyası silinemedi. Tekrar dene.'));
}
// Deneme siparişi silinirken: yalnız onun kendi sayfaları, başka siparişin dosyasına dokunulmaz
export const belgeleriSil = (id) => dosyaSil(Object.keys(BELGE).flatMap((tur) => belgeKaydi(id, tur).sayfalar || []).map((x) => x.yol).filter((y) => y.includes(`/belge-${id}-`)));

export const belgeKarti = (s) => `<section class="kart"><h2>İmzalı belgeler</h2><div class="belge-liste">${Object.entries(BELGE).map(([tur, ad]) => { const r = belgeKaydi(s.id, tur), n = r.sayfalar?.length || 0; return `<div class="belge-satir"><span class="${n ? 'var' : ''}">${ikon('dosya', 20)}</span><span class="esnek"><span class="belge-adi"><b>${ad}</b>${n ? ikiTus(`b:${tur}`, ad) : ''}</span><span class="soluk">${n ? `${n} sayfa, ${gunAy(r.gun)}` : ALT[tur] || 'Yüklenmedi'}</span></span>${tur === 'teslim' && !n ? '<button type="button" class="btn kucuk" data-teslim>Hazırla</button>' : ''}<button type="button" class="btn kucuk ${n || tur === 'teslim' ? 'ikincil' : ''}" data-belge="${tur}">${n ? 'Aç' : 'Yükle'}</button></div>`; }).join('')}</div></section>`;
export const belgeBagla = (s, yenile, kok = document) => {
  $$('[data-belge]', kok).forEach((b) => (b.onclick = () => pencere(s, b.dataset.belge, yenile)));
  $$('[data-teslim]', kok).forEach((b) => (b.onclick = async () => (await import('./yazi.js')).teslimPenceresi(s)));
  ikiTusBagla(kok, (k) => yukluBelge(s, k.slice(2)), 'b:');
};

// ------------------------------------------------------------------ dosyadan sayfa: fotoğraf küçülür, konum bilgisi silinir; PDF'in sayfaları resme çevrilir
const jpeg = (c) => new Promise((ok) => c.toBlob((b) => ok({ blob: b, en: c.width, boy: c.height }), 'image/jpeg', 0.8));
async function fotograf(dosya) {
  const u = URL.createObjectURL(dosya);
  try {
    const i = new Image(); i.src = u; await i.decode();
    const o = Math.min(1, 2000 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas'), x = c.getContext('2d');
    c.width = Math.round(i.naturalWidth * o); c.height = Math.round(i.naturalHeight * o);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height);
    return [await jpeg(c)];
  } finally { URL.revokeObjectURL(u); }
}
async function pdfSayfalari(dosya) {
  const P = await import('./vendor/pdfjs/pdf.min.js'); // yalnız PDF seçilince iner
  P.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.js', import.meta.url).href;
  const is = P.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()), isEvalSupported: false }), d = await is.promise, l = [];
  try {
    for (let n = 1; n <= Math.min(40, d.numPages); n++) {
      const s = await d.getPage(n), t = s.getViewport({ scale: 1 }), v = s.getViewport({ scale: 1900 / Math.max(t.width, t.height) }), c = document.createElement('canvas');
      c.width = Math.round(v.width); c.height = Math.round(v.height);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
      await s.render({ canvasContext: x, viewport: v }).promise;
      l.push(await jpeg(c)); c.width = c.height = 0;
    }
  } finally { is.destroy(); }
  return l;
}
const pdfMi = (d) => d.type === 'application/pdf' || /\.pdf$/i.test(d.name || '');

// Saklanan sayfa: { u, en, boy, veri, oge }; veri PDF'e, oge kâğıda ve ekrana gider
async function sayfaAc(x, blob) { const oge = new Image(); oge.src = URL.createObjectURL(blob); const [veri] = await Promise.all([blob.arrayBuffer(), oge.decode()]); return { u: oge.src, en: x.en, boy: x.boy, veri: new Uint8Array(veri), oge }; }
// Sayfalar tek belge olur: her biri bir A4'e sığar
const sayfaBelgesi = (s, tur, l) => ({ ad: BELGE[tur], baslik: `${BELGE[tur]}, ${s.ad}`, dosya: `${dosyaMetni(BELGE[tur])}_${dosyaMetni(s.ad)}`, resimler: Object.fromEntries(l.map((x, i) => [`s${i}`, x])),
  ciz: (p) => l.forEach((x, i) => { const o = Math.min(595.28 / x.en, 841.89 / x.boy); p.sayfa(); p.resimCiz(`s${i}`, (595.28 - x.en * o) / 2, (841.89 - x.boy * o) / 2, x.en * o, x.boy * o); }) });
// Adının yanındaki tuşa basılınca: sayfalar depodan iner
async function yukluBelge(s, tur) {
  const l = await Promise.all(belgeKaydi(s.id, tur).sayfalar.map(async (x) => { const y = await sb.storage.from(DEPO).download(x.yol); if (y.error) throw y.error; return sayfaAc(x, y.data); }));
  return sayfaBelgesi(s, tur, l);
}

// ------------------------------------------------------------------ belge penceresi
function pencere(s, tur, yenile) {
  const VER = ['#b-yazdir', '#b-paylas', '#b-indir'];
  let r = belgeKaydi(s.id, tur), belge = null, degisti = false, acik = true, hazir = false, yazma = Promise.resolve();
  const icerik_ = new Map(), yok = new Set(); // yol -> sayfaAc sonucu; yok: kaydı duran ama dosyası depoda olmayan sayfalar
  const kapat = modal(`<h2>${BELGE[tur]}</h2><p class="soluk" style="margin:0">${esc(s.ad)}. Sayfalar burada yalnız saklanır.</p><div class="belge-sayfalar" id="b-sayfa"></div><p class="soluk" id="b-durum" role="status" style="margin:8px 0 0"></p>
    <div class="dugmeler" style="margin-top:8px">${telefon() ? `<button type="button" class="btn" id="b-cek" disabled>${ikon('foto', 18)}<span>Fotoğraf çek</span></button>` : ''}<button type="button" class="btn ${telefon() ? 'ikincil' : ''}" id="b-sec" disabled>${ikon('resim', 18)}Fotoğraf ya da PDF seç</button></div>
    <input type="file" id="b-kamera" accept="image/*" capture="environment" hidden><input type="file" id="b-dosya" accept="image/*,application/pdf" multiple hidden>
    <div class="dugmeler"><button type="button" class="btn ikincil" id="b-yazdir" disabled>${ikon('yazici', 17)}Yazdır</button><button type="button" class="btn ikincil" id="b-paylas" disabled>${ikon('paylas', 17)}Paylaş</button><button type="button" class="btn ikincil simge" id="b-indir" aria-label="PDF indir" title="PDF indir" disabled>${ikon('indir', 17)}</button><button type="button" class="btn ikincil" id="b-kapat" data-kapat>Kapat</button></div>`, (m) => {
    const yaz = (t) => { $('#b-durum', m).textContent = t; };
    // Kayıtlar sırayla gider: hızlı dokunuşlarda eski liste yeninin üstüne yazılmasın
    const kaydet = () => { degisti = true; return (yazma = yazma.catch(() => {}).then(() => (r.sayfalar.length ? kayitYaz('belge:', { ...r, _k: `belge:${s.id}:${tur}` }) : kayitSil(`belge:${s.id}:${tur}`)))); };
    const ciz = () => {
      const l = r.sayfalar;
      $('#b-sayfa', m).innerHTML = l.map((x, i) => { const y = icerik_.get(x.yol); return `<figure><button type="button" class="resim" data-buyut aria-label="${i + 1}. sayfayı büyüt">${y ? `<img src="${y.u}" alt="${BELGE[tur]}, ${i + 1}. sayfa">` : `<span class="soluk">${yok.has(x.yol) ? 'Dosyası yok' : 'Açılıyor…'}</span>`}</button><figcaption><b>${i + 1}</b><span class="esnek"></span>${i ? `<button type="button" class="kaldir" data-one="${i}" ${hazir ? '' : 'disabled'} aria-label="${i + 1}. sayfayı öne al">${ikon('geri', 15)}</button>` : ''}<button type="button" class="kaldir" data-sil="${i}" ${hazir ? '' : 'disabled'} aria-label="${i + 1}. sayfayı sil">${ikon('cop', 15)}</button></figcaption></figure>`; }).join('');
      $$('[data-buyut]', m).forEach((b) => (b.onclick = () => { const f = b.closest('figure'), a = f.classList.toggle('buyuk'); if (a) f.scrollIntoView({ block: 'nearest' }); }));
      $$('[data-one]', m).forEach((b) => (b.onclick = async () => { const i = Number(b.dataset.one); [l[i - 1], l[i]] = [l[i], l[i - 1]]; ciz(); await kaydet(); belgeHazirla(); }));
      $$('[data-sil]', m).forEach((b) => (b.onclick = async () => {
        const x = l[b.dataset.sil];
        if (!confirm(`${Number(b.dataset.sil) + 1}. sayfa silinsin mi? Dosyası da silinir, geri alınamaz.`)) return;
        b.disabled = true;
        try { await dosyaSil([x.yol]); } catch { b.disabled = false; return; } // dosya silinmediyse sayfa listede kalır; hata gösterildi
        l.splice(l.indexOf(x), 1); ciz(); await kaydet(); belgeHazirla();
      }));
      const cek = $('#b-cek span', m); if (cek) cek.textContent = l.length ? 'Sonraki sayfayı çek' : 'Fotoğraf çek';
    };
    // Bütün sayfalar inince verilebilir
    const belgeHazirla = () => { const l = r.sayfalar.map((x) => icerik_.get(x.yol)); belge = l.length && l.every(Boolean) ? sayfaBelgesi(s, tur, l) : null; VER.forEach((x) => ($(x, m).disabled = !belge)); };
    const al = async (x, blob) => icerik_.set(x.yol, await sayfaAc(x, blob));
    const yukle = async (dosyalar) => {
      const dugme = $$('#b-cek, #b-sec', m); dugme.forEach((b) => (b.disabled = true));
      let n = 0;
      try {
        for (const [i, d] of dosyalar.entries()) {
          yaz(`${pdfMi(d) ? 'PDF açılıyor' : 'Yükleniyor'}${dosyalar.length > 1 ? `, ${i + 1} / ${dosyalar.length}` : ''}…`);
          let l;
          try { l = await (pdfMi(d) ? pdfSayfalari(d) : fotograf(d)); } catch (e) { console.error(e); bildir(`${d.name || 'Dosya'} açılamadı. Fotoğraf ya da PDF seç.`, true); continue; }
          for (const y of l) {
            const x = { yol: `${D.ben.id}/belge-${s.id}-${tur}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}.jpg`, en: y.en, boy: y.boy };
            hataVarsa((await sb.storage.from(DEPO).upload(x.yol, y.blob, { contentType: 'image/jpeg' })).error);
            await al(x, y.blob); r.sayfalar.push(x); r.gun = bugun(); n++;
            if (l.length > 1) yaz(`Yükleniyor, ${n}. sayfa…`);
            await kaydet(); if (acik) ciz(); // her sayfa hemen saklanır: yarıda kesilirse öncekiler durur
          }
        }
        yaz(n ? `${n} sayfa saklandı.` : '');
      } catch (e) { console.error(e); yaz('Yarıda kaldı. İnterneti kontrol edip kalanları yeniden seç.'); } finally { dugme.forEach((b) => (b.disabled = false)); }
      belgeHazirla();
    };
    $('#b-cek', m)?.addEventListener('click', () => $('#b-kamera', m).click());
    $('#b-sec', m).onclick = () => $('#b-dosya', m).click();
    $('#b-kamera', m).onchange = $('#b-dosya', m).onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) yukle(l); };
    [yazdir, paylas, pdfIndir].forEach((is, i) => ($(VER[i], m).onclick = () => is(belge)));
    ciz();
    (async () => {
      // Kayıt yeniden okunur, düğmeler ondan sonra açılır: öbür cihazda eklenen ya da silinen sayfa eski listeyle ezilmesin
      try { await veriOku(); } catch { yaz('Açılamadı. İnterneti kontrol edip yeniden aç.'); return; }
      if (!acik) return;
      r = belgeKaydi(s.id, tur); hazir = true; $$('#b-cek, #b-sec', m).forEach((b) => (b.disabled = false)); ciz();
      await Promise.all(r.sayfalar.map(async (x) => { const y = await sb.storage.from(DEPO).download(x.yol); if (!y.error) await al(x, y.data); else if ((await dosyaVar(x.yol)) === false) yok.add(x.yol); }));
      if (!acik) return;
      const eksik = r.sayfalar.filter((x) => !icerik_.has(x.yol)), n = eksik.filter((x) => yok.has(x.yol)).length;
      ciz(); if (eksik.length) yaz(n ? `${n} sayfanın dosyası depoda yok. Silip yeniden yükle.` : 'Bazı sayfalar açılamadı. İnterneti kontrol et.');
      belgeHazirla();
    })();
  }, 'genis');
  // Pencere nasıl kapanırsa kapansın sayfa tazelensin
  const g = new MutationObserver(() => { if ($('#b-sayfa')) return; g.disconnect(); acik = false; icerik_.forEach((x) => URL.revokeObjectURL(x.u)); if (degisti) yenile(); });
  g.observe(document.body, { childList: true });
  return kapat;
}
