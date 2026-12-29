// Barbossa ERP - bütün kayıtları tek Excel dosyasına indirir (kütüphanesiz .xlsx yazıcı)
import { hepsiniGetir, hataVarsa, sayfalarYukle, D } from './ortak.js';
import { V, yukle, tekneOzeti, bugun, sipAd, harEUR, ayarYaz } from './veri.js';

const xml = (v) => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kolon = (i) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const gunNo = (iso) => (Date.parse(iso.slice(0, 10) + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5;

function sayfaXml(satirlar) {
  const gen = [];
  const govde = satirlar.map((r, y) => `<row r="${y + 1}">${r.map((v, x) => {
    if (v == null || v === '') return '';
    gen[x] = Math.min(60, Math.max(gen[x] || 9, String(v).length + 2));
    const yer = kolon(x) + (y + 1);
    if (y === 0) return `<c r="${yer}" s="1" t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${yer}"${Number.isInteger(v) ? '' : ' s="3"'}><v>${v}</v></c>`;
    if (typeof v === 'boolean') return `<c r="${yer}" t="b"><v>${v ? 1 : 0}</v></c>`;
    if (/^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${yer}" s="2"><v>${gunNo(v)}</v></c>`;
    return `<c r="${yer}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  const en = kolon(Math.max(0, (satirlar[0] || ['']).length - 1));
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${(satirlar[0] || ['']).map((_, i) => `<col min="${i + 1}" max="${i + 1}" width="${gen[i] || 9}" customWidth="1"/>`).join('')}</cols><sheetData>${govde}</sheetData>${satirlar.length > 1 ? `<autoFilter ref="A1:${en}${satirlar.length}"/>` : ''}</worksheet>`;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(dosyalar) {
  const enc = new TextEncoder(), parca = [], merkez = [], t = new Date();
  const saat = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), gun = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  let yer = 0;
  const baslik = (imza, ek) => { const v = new DataView(new ArrayBuffer(ek)); v.setUint32(0, imza, true); return v; };
  for (const [ad, metin] of dosyalar) {
    const a = enc.encode(ad), b = enc.encode(metin), c = crc(b);
    const l = baslik(0x04034B50, 30);
    l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(10, saat, true); l.setUint16(12, gun, true); l.setUint32(14, c, true); l.setUint32(18, b.length, true); l.setUint32(22, b.length, true); l.setUint16(26, a.length, true);
    parca.push(new Uint8Array(l.buffer), a, b);
    const m = baslik(0x02014B50, 46);
    m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true); m.setUint16(12, saat, true); m.setUint16(14, gun, true); m.setUint32(16, c, true); m.setUint32(20, b.length, true); m.setUint32(24, b.length, true); m.setUint16(28, a.length, true); m.setUint32(42, yer, true);
    merkez.push(new Uint8Array(m.buffer), a);
    yer += 30 + a.length + b.length;
  }
  const mb = merkez.reduce((x, y) => x + y.length, 0), s = baslik(0x06054B50, 22);
  s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true); s.setUint32(12, mb, true); s.setUint32(16, yer, true);
  return new Blob([...parca, ...merkez, new Uint8Array(s.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}
export function xlsx(sayfalar) {
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', S = 'application/vnd.openxmlformats-officedocument.spreadsheetml', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${S}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${S}.styles+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${S}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sayfalar.map(([ad], i) => `<sheet name="${xml(ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00##"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E2A3C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="165" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sayfalar.map(([, satirlar], i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(satirlar)]),
  ]);
}

// Tablo -> satırlar; önde okunur ek kolonlar, ardından veritabanındaki bütün alanlar
const tablo = (l, ek = {}) => {
  if (!l.length) return [['Kayıt yok']];
  const alan = [...new Set(l.flatMap((r) => Object.keys(r).filter((k) => k[0] !== '_')))];
  return [[...Object.keys(ek), ...alan], ...l.map((r) => [...Object.values(ek).map((f) => f(r)), ...alan.map((k) => (r[k] !== null && typeof r[k] === 'object' ? JSON.stringify(r[k]) : r[k]))])];
};

export async function yedekIndir() {
  const [, , ...t] = await Promise.all([yukle(), sayfalarYukle(), ...['kalemler', 'sayfa_notlari', 'paketler', 'talepler', 'talep_hareketleri', 'profiller', 'usta_gruplari:kullanici_id', 'kalem_fiyatlari:kalem_id', 'talep_fiyatlari:talep_id'].map((x) => { const [ad, sira] = x.split(':'); return hepsiniGetir(ad, '*', sira || 'id'); })]);
  t.forEach((r) => hataVarsa(r.error));
  const [kalem, not, paket, talep, talepHar, kisi, ustaGrup, kalemFiyat, talepFiyat] = t.map((r) => r.data);
  const sayfaAd = (id) => D.sayfalar.find((s) => s.id === id)?.ad || '', grupAd = (id) => D.gruplar.find((g) => g.id === id)?.ad || '';
  const tekne = { tekne: (r) => sipAd(r.siparis_id) }, liste = { liste: (r) => sayfaAd(r.sayfa_id) };
  const simdi = new Date(), saat = `${String(simdi.getHours()).padStart(2, '0')}${String(simdi.getMinutes()).padStart(2, '0')}`;
  const blob = xlsx([
    ['Özet', [['Bilgi', 'Değer', 'Para'], ['Yedek tarihi', bugun(), `saat ${saat.slice(0, 2)}.${saat.slice(2)}`], ['Elimizde kalan', V.h.kasaEUR, '€'], ['Kasadaki TL', V.h.kasa.TRY || 0, 'TL'], ['Müşterilerden alacak', V.siparisler.reduce((a, s) => a + (tekneOzeti(s).kalan || 0), 0), '€'],
      ...V.siparisler.map((s) => [`${s.ad}, kalan alacak`, tekneOzeti(s).kalan, '€'])]],
    ['Tekneler', tablo(V.siparisler, { 'tahsil edilen': (s) => tekneOzeti(s).tahsil, 'kalan alacak': (s) => tekneOzeti(s).kalan })],
    ['Para hareketleri', tablo(V.hareket, { ...tekne, 'euro karşılığı': harEUR })],
    ['Plan', tablo(V.plan, { ...tekne, kalan: (p) => p._kalan })],
    ['Siparişler', tablo(V.maliyet.filter((m) => m.kapsam === 'satinalma'), tekne)],
    ['Maliyet ve üretim', tablo(V.maliyet.filter((m) => m.kapsam !== 'satinalma'), tekne)],
    ['Malzeme listeleri', tablo(kalem, { ...liste, grup: (k) => grupAd(k.grup_id) })],
    ['Malzeme fiyatları', tablo(kalemFiyat)], ['Liste notları', tablo(not, liste)], ['Paketler', tablo(paket, liste)],
    ['Usta talepleri', tablo(talep, liste)], ['Talep geçmişi', tablo(talepHar)], ['Talep fiyatları', tablo(talepFiyat)],
    ['Listeler', tablo(D.sayfalar)], ['Ürün grupları', tablo(D.gruplar)], ['Kullanıcılar', tablo(kisi)], ['Usta grupları', tablo(ustaGrup)], ['Ayarlar', tablo(Object.values(V.ayar))],
  ]);
  const dosya = new File([blob], `Barbossa_ERP_Yedek_${bugun()}_${saat}.xlsx`, { type: blob.type });
  // Telefonda paylaş menüsü (Dosyalar, WhatsApp, e-posta), bilgisayarda doğrudan indirme
  let bitti = false;
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [dosya] })) {
    try { await navigator.share({ files: [dosya] }); bitti = true; } catch (e) { if (e.name === 'AbortError') return null; }
  }
  if (!bitti) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(dosya); a.download = dosya.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 6e4);
  }
  await ayarYaz('son_yedek', `${bugun()} ${saat.slice(0, 2)}:${saat.slice(2)}`);
  return dosya.name;
}
