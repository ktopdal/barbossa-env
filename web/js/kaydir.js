// Barbossa ERP - listede kartı parmakla sola kaydırma: biraz çekince sağında düğme açılır, iyice itince düğmenin işi hemen yapılır
// Kart: <div class="kaydir"><button class="kaydir-dugme" tabindex="-1" aria-hidden="true"><span>Sil</span></button><button class="kalem">…</button></div>
// Yukarı aşağı kaydırma telefonun kendisinde kalır (style.css, touch-action: pan-y); farede karta tıklayınca açılan pencere kullanılır.
const DUGME = 84, KIPIR = 8; // açılan düğmenin genişliği; parmak bu kadar yana kayınca kaydırma başlar
let suren = null, acik = null, bekleyen = null, yut = false; // parmağın altındaki kart, düğmesi açık kart, ertelenen çizim, sıradaki tıklama yok sayılsın

const koy = (k, x) => k.style.setProperty('--x', `${x}px`);
const durumYaz = (k, a) => { k.classList.remove('tam'); k.classList.toggle('acik', a); koy(k, a ? -DUGME : 0); const d = k.querySelector('.kaydir-dugme'); d.tabIndex = a ? 0 : -1; d.setAttribute('aria-hidden', String(!a)); };
const bosal = () => { if (suren?.isConnected || acik?.isConnected || !bekleyen) return; const is = bekleyen; bekleyen = null; is(); };
// Parmak bir kartı sürüklerken ya da bir düğme açıkken liste yeniden çizilmez; çizim kart yerine dönünce yapılır
export function kaydirmaBitince(is) { bekleyen = is; bosal(); }

function ac(k) { if (acik && acik !== k) durumYaz(acik, false); acik = k; durumYaz(k, true); }
export function kaydirKapat(k) { if (acik === k) acik = null; durumYaz(k, false); bosal(); }
// Kart soldan çıkar, altındakiler yukarı kayar
export function kaydirCikar(k) {
  if (acik === k) acik = null;
  k.classList.remove('acik');
  k.style.height = `${k.offsetHeight}px`;
  k.classList.add('gider');
  void k.offsetHeight; // geçiş bu yükseklikten başlasın
  koy(k, -k.offsetWidth);
  k.style.height = '0px';
  return new Promise((r) => { setTimeout(r, 300); });
}

// yap: düğmeye basılınca ya da kart iyice itilince. Kartı çıkarmak ya da kapatmak onun işidir
export function kaydirBagla(k, yap) {
  let b = null; // bu dokunuş
  const tamMi = () => k.classList.contains('tam');
  k.querySelector('.kaydir-dugme').onclick = () => yap();
  k.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' || !e.isPrimary || k.classList.contains('gider')) return;
    b = { no: e.pointerId, x: e.clientX, y: e.clientY, ilk: acik === k ? -DUGME : 0, yer: 0, yan: false, son: e.clientX, an: e.timeStamp, hiz: 0 };
  });
  k.addEventListener('pointermove', (e) => {
    if (!b || b.no !== e.pointerId) return;
    const dx = e.clientX - b.x;
    if (!b.yan) {
      if (Math.abs(dx) < KIPIR || Math.abs(dx) <= Math.abs(e.clientY - b.y)) return;
      b.yan = true; b.x += Math.sign(dx) * KIPIR; suren = k;
      k.classList.add('oynar');
      k.setPointerCapture(e.pointerId);
    }
    b.hiz = (e.clientX - b.son) / Math.max(1, e.timeStamp - b.an); b.son = e.clientX; b.an = e.timeStamp;
    b.yer = Math.min(0, b.ilk + e.clientX - b.x);
    koy(k, b.yer);
    const tam = -b.yer >= Math.min(300, k.offsetWidth * 0.55);
    if (tam !== tamMi()) { k.classList.toggle('tam', tam); if (tam) navigator.vibrate?.(12); } // bırakınca silineceği elde de duyulsun (Android)
  });
  // Yana çekerken tarayıcı bu hareketi kendi kaydırması sanmasın: sonraki ilk dokunuş (Geri al) yutulurdu
  k.addEventListener('touchmove', (e) => { if (b?.yan && e.cancelable) e.preventDefault(); }, { passive: false });
  const bitir = (e, yarim) => {
    if (!b || b.no !== e.pointerId) return;
    const { yan, yer, hiz } = b, tam = !yarim && tamMi();
    b = null;
    if (!yan) { if (!yarim && acik === k && !e.target.closest('.kaydir-dugme')) { yut = true; kaydirKapat(k); } return; } // açık karta dokunmak yalnız kapatır
    yut = true; suren = null;
    k.classList.remove('oynar');
    if (tam) { yap(); return; }
    if (!yarim && (hiz < -0.4 || (yer < -DUGME / 2 && hiz < 0.4))) ac(k); else kaydirKapat(k);
  };
  k.addEventListener('pointerup', (e) => bitir(e, false));
  k.addEventListener('pointercancel', (e) => bitir(e, true));
}

// Başka yere dokununca açık düğme kapanır; o dokunuş başka bir kartın üstündeyse onu açmaz
document.addEventListener('pointerdown', (e) => {
  yut = false;
  if (!acik || acik.contains(e.target)) return;
  if (acik.isConnected && e.target.closest?.('.kaydir')) yut = true;
  kaydirKapat(acik);
}, true);
document.addEventListener('click', (e) => { if (!yut) return; yut = false; e.stopPropagation(); e.preventDefault(); }, true);
