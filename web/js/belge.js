// Barbossa ERP - imzalı belgeler: sözleşme, motor sözleşmesi, opsiyon sözleşmesi. Program bunları okumaz, yalnız saklar ve isteyince verir.
// Kayıt: nakit_ayarlar 'belge:<sipariş>:<tür>' { sayfalar: [{ yol, en, boy }], gun }. Sayfalar JPEG olarak usta taleplerinin kapalı deposunda durur.
import { sb, D, $, $$, esc, ikon, bildir, hataVarsa, modal, indir, dosyaMetni } from './ortak.js';
import { V, yukle as veriOku, kayitYaz, kayitSil, bugun, gunAy } from './veri.js';

export const BELGE = { sozlesme: 'Sözleşme', motor: 'Motor sözleşmesi', opsiyon: 'Opsiyon sözleşmesi' };
const DEPO = 'talep-fotolari', ALT = { sozlesme: '', motor: '', opsiyon: 'İmzalanan opsiyon teklifi' };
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

export const belgeKarti = (s) => `<section class="kart"><h2>İmzalı belgeler</h2><div class="belge-liste">${Object.entries(BELGE).map(([tur, ad]) => { const r = belgeKaydi(s.id, tur), n = r.sayfalar?.length || 0; return `<button type="button" class="belge-satir" data-belge="${tur}"><span class="${n ? 'var' : ''}">${ikon('dosya', 20)}</span><span class="esnek"><b>${ad}</b><span class="soluk">${n ? `${n} sayfa, ${gunAy(r.gun)}` : ALT[tur] || 'Yüklenmedi'}</span></span><span class="btn kucuk ${n ? 'ikincil' : ''}">${n ? 'Aç' : 'Yükle'}</span></button>`; }).join('')}</div></section>`;
export const belgeBagla = (s, yenile, kok = document) => $$('[data-belge]', kok).forEach((b) => (b.onclick = () => pencere(s, b.dataset.belge, yenile)));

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

// Sayfalar tek PDF olur: her biri bir A4'e sığar
async function pdfYap(s, tur, sayfalar) {
  const { Pdf, A4 } = await import('./pdf.js'), p = new Pdf({ baslik: `${BELGE[tur]}, ${s.ad}` }), t = new Date(), iki = (n) => String(n).padStart(2, '0');
  sayfalar.forEach((x, i) => { const o = Math.min(A4.en / x.en, A4.boy / x.boy); p.sayfa(); p.resimEkle(`s${i}`, x); p.resimCiz(`s${i}`, (A4.en - x.en * o) / 2, (A4.boy - x.boy * o) / 2, x.en * o, x.boy * o); });
  return new File([p.blob()], `${dosyaMetni(BELGE[tur])}_${dosyaMetni(s.ad)}_${bugun()}_${iki(t.getHours())}${iki(t.getMinutes())}.pdf`, { type: 'application/pdf' });
}

// ------------------------------------------------------------------ belge penceresi
function pencere(s, tur, yenile) {
  let r = belgeKaydi(s.id, tur), dosya = null, degisti = false, acik = true, hazir = false, yazma = Promise.resolve();
  const icerik_ = new Map(), yok = new Set(); // yol -> { u, en, boy, veri }; yok: kaydı duran ama dosyası depoda olmayan sayfalar
  const kapat = modal(`<h2>${BELGE[tur]}</h2><p class="soluk" style="margin:0">${esc(s.ad)}. Sayfalar burada yalnız saklanır.</p><div class="belge-sayfalar" id="b-sayfa"></div><p class="soluk" id="b-durum" role="status" style="margin:8px 0 0"></p>
    <div class="dugmeler" style="margin-top:8px">${telefon() ? `<button type="button" class="btn" id="b-cek" disabled>${ikon('foto', 18)}<span>Fotoğraf çek</span></button>` : ''}<button type="button" class="btn ${telefon() ? 'ikincil' : ''}" id="b-sec" disabled>${ikon('resim', 18)}Fotoğraf ya da PDF seç</button></div>
    <input type="file" id="b-kamera" accept="image/*" capture="environment" hidden><input type="file" id="b-dosya" accept="image/*,application/pdf" multiple hidden>
    <div class="dugmeler">${telefon() && navigator.share ? `<button type="button" class="btn ikincil" id="b-paylas" disabled>${ikon('gonder', 17)}Paylaş</button>` : ''}<button type="button" class="btn ikincil" id="b-indir" disabled>${ikon('indir', 17)}PDF indir</button><button type="button" class="btn ikincil" id="b-kapat" data-kapat>Kapat</button></div>`, (m) => {
    const yaz = (t) => { $('#b-durum', m).textContent = t; };
    // Kayıtlar sırayla gider: hızlı dokunuşlarda eski liste yeninin üstüne yazılmasın
    const kaydet = () => { degisti = true; return (yazma = yazma.catch(() => {}).then(() => (r.sayfalar.length ? kayitYaz('belge:', { ...r, _k: `belge:${s.id}:${tur}` }) : kayitSil(`belge:${s.id}:${tur}`)))); };
    const ciz = () => {
      const l = r.sayfalar;
      $('#b-sayfa', m).innerHTML = l.map((x, i) => { const y = icerik_.get(x.yol); return `<figure><button type="button" class="resim" data-buyut aria-label="${i + 1}. sayfayı büyüt">${y ? `<img src="${y.u}" alt="${BELGE[tur]}, ${i + 1}. sayfa">` : `<span class="soluk">${yok.has(x.yol) ? 'Dosyası yok' : 'Açılıyor…'}</span>`}</button><figcaption><b>${i + 1}</b><span class="esnek"></span>${i ? `<button type="button" class="kaldir" data-one="${i}" ${hazir ? '' : 'disabled'} aria-label="${i + 1}. sayfayı öne al">${ikon('geri', 15)}</button>` : ''}<button type="button" class="kaldir" data-sil="${i}" ${hazir ? '' : 'disabled'} aria-label="${i + 1}. sayfayı sil">${ikon('cop', 15)}</button></figcaption></figure>`; }).join('');
      $$('[data-buyut]', m).forEach((b) => (b.onclick = () => { const f = b.closest('figure'), a = f.classList.toggle('buyuk'); if (a) f.scrollIntoView({ block: 'nearest' }); }));
      $$('[data-one]', m).forEach((b) => (b.onclick = async () => { const i = Number(b.dataset.one); [l[i - 1], l[i]] = [l[i], l[i - 1]]; ciz(); await kaydet(); pdfHazirla(); }));
      $$('[data-sil]', m).forEach((b) => (b.onclick = async () => {
        const x = l[b.dataset.sil];
        if (!confirm(`${Number(b.dataset.sil) + 1}. sayfa silinsin mi? Dosyası da silinir, geri alınamaz.`)) return;
        b.disabled = true;
        try { await dosyaSil([x.yol]); } catch { b.disabled = false; return; } // dosya silinmediyse sayfa listede kalır; hata gösterildi
        l.splice(l.indexOf(x), 1); ciz(); await kaydet(); pdfHazirla();
      }));
      const cek = $('#b-cek span', m); if (cek) cek.textContent = l.length ? 'Sonraki sayfayı çek' : 'Fotoğraf çek';
    };
    // PDF önceden hazırlanır: paylaşma menüsü ancak dokunur dokunmaz açılabiliyor
    const pdfHazirla = async () => {
      dosya = null; ['#b-paylas', '#b-indir'].forEach((x) => { if ($(x, m)) $(x, m).disabled = true; });
      const l = r.sayfalar.map((x) => icerik_.get(x.yol));
      if (!l.length || l.some((x) => !x)) return;
      const d = await pdfYap(s, tur, l);
      if (!acik) return;
      dosya = d; ['#b-paylas', '#b-indir'].forEach((x) => { if ($(x, m)) $(x, m).disabled = false; });
    };
    const al = async (x, blob) => icerik_.set(x.yol, { u: URL.createObjectURL(blob), en: x.en, boy: x.boy, veri: new Uint8Array(await blob.arrayBuffer()) });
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
      pdfHazirla();
    };
    $('#b-cek', m)?.addEventListener('click', () => $('#b-kamera', m).click());
    $('#b-sec', m).onclick = () => $('#b-dosya', m).click();
    $('#b-kamera', m).onchange = $('#b-dosya', m).onchange = (e) => { const l = [...e.target.files]; e.target.value = ''; if (l.length) yukle(l); };
    $('#b-paylas', m)?.addEventListener('click', async () => { try { await navigator.share({ files: [dosya] }); } catch (e) { if (e.name !== 'AbortError') indir(dosya); } });
    $('#b-indir', m).onclick = () => { indir(dosya); bildir('PDF indi'); };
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
      pdfHazirla();
    })();
  }, 'genis');
  // Pencere nasıl kapanırsa kapansın sayfa tazelensin
  const g = new MutationObserver(() => { if ($('#b-sayfa')) return; g.disconnect(); acik = false; icerik_.forEach((x) => URL.revokeObjectURL(x.u)); if (degisti) yenile(); });
  g.observe(document.body, { childList: true });
  return kapat;
}
