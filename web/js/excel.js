// Barbossa ERP - kütüphanesiz .xlsx yazıcı ve okuyucu (yedek, liste ve talep dosyaları)
const xml = (v) => String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const kolon = (i) => { let s = ''; for (i++; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
const gunNo = (iso) => (Date.parse(iso.slice(0, 10) + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5;
// Biçimler (styles.xml içindeki sıra)
export const BICIM = { duz: 0, baslik: 1, gun: 2, kusurat: 3, buyuk: 4, kalin: 5, hucre: 6, hucreSayi: 7, hucreBaslik: 8, gunSol: 9, sar: 10 };

// satirlar: [[değer, …], …]; değer yerine { v, s: BICIM.… } da verilebilir; metin: tarihe benzese de yazı olarak kalır
// baslik: başlık satırının sırası (üstündekiler serbest); cerceve: hücreler çizgili; birlesim: ['B4:F4']; yukseklik: { satır: punto }; kagit: tek sayfa enine sığdır
function sayfaXml(satirlar, { baslik = 0, genislik, cerceve = false, birlesim = [], yukseklik = {}, kagit = false } = {}) {
  const gen = [], en = Math.max(1, ...satirlar.map((r) => r.length));
  const govde = satirlar.map((r, y) => `<row r="${y + 1}"${yukseklik[y] ? ` ht="${yukseklik[y]}" customHeight="1"` : ''}>${Array.from({ length: y >= baslik && cerceve ? en : r.length }, (_, x) => {
    let v = r[x], s, metin;
    if (v !== null && typeof v === 'object') ({ v, s, metin } = v);
    const yer = kolon(x) + (y + 1), tablo = y > baslik && cerceve;
    if (v == null || v === '') return tablo || (y === baslik && cerceve) ? `<c r="${yer}" s="${y === baslik ? BICIM.hucreBaslik : BICIM.hucre}"/>` : '';
    if (y >= baslik) gen[x] = Math.min(60, Math.max(gen[x] || 9, String(v).length + 2));
    if (y === baslik) return `<c r="${yer}" s="${cerceve ? BICIM.hucreBaslik : BICIM.baslik}" t="inlineStr"><is><t>${xml(v)}</t></is></c>`;
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${yer}" s="${s ?? (tablo ? BICIM.hucreSayi : Number.isInteger(v) ? BICIM.duz : BICIM.kusurat)}"><v>${v}</v></c>`;
    if (typeof v === 'boolean') return `<c r="${yer}" t="b"><v>${v ? 1 : 0}</v></c>`;
    if (!metin && /^\d{4}-\d\d-\d\d$/.test(v)) return `<c r="${yer}" s="${s ?? BICIM.gun}"><v>${gunNo(v)}</v></c>`;
    return `<c r="${yer}" s="${s ?? (tablo ? BICIM.hucre : BICIM.duz)}" t="inlineStr"><is><t xml:space="preserve">${xml(v)}</t></is></c>`;
  }).join('')}</row>`).join('');
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${kagit ? '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>' : ''}<sheetViews><sheetView workbookViewId="0"><pane ySplit="${baslik + 1}" topLeftCell="A${baslik + 2}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>
<cols>${Array.from({ length: en }, (_, i) => `<col min="${i + 1}" max="${i + 1}" width="${genislik?.[i] || gen[i] || 9}" customWidth="1"/>`).join('')}</cols><sheetData>${govde}</sheetData>${satirlar.length > baslik + 1 ? `<autoFilter ref="A${baslik + 1}:${kolon(en - 1)}${satirlar.length}"/>` : ''}${birlesim.length ? `<mergeCells count="${birlesim.length}">${birlesim.map((b) => `<mergeCell ref="${b}"/>`).join('')}</mergeCells>` : ''}${kagit ? '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="portrait" fitToWidth="1" fitToHeight="0"/>' : ''}</worksheet>`;
}

const CRC = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
const crc = (b) => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function zip(dosyalar) {
  const enc = new TextEncoder(), parca = [], merkez = [], t = new Date();
  const saat = (t.getHours() << 11) | (t.getMinutes() << 5) | (t.getSeconds() >> 1), gun = ((t.getFullYear() - 1980) << 9) | ((t.getMonth() + 1) << 5) | t.getDate();
  let yer = 0;
  const bas = (imza, ek) => { const v = new DataView(new ArrayBuffer(ek)); v.setUint32(0, imza, true); return v; };
  for (const [ad, metin] of dosyalar) {
    const a = enc.encode(ad), b = enc.encode(metin), c = crc(b);
    const l = bas(0x04034B50, 30);
    l.setUint16(4, 20, true); l.setUint16(6, 0x0800, true); l.setUint16(10, saat, true); l.setUint16(12, gun, true); l.setUint32(14, c, true); l.setUint32(18, b.length, true); l.setUint32(22, b.length, true); l.setUint16(26, a.length, true);
    parca.push(new Uint8Array(l.buffer), a, b);
    const m = bas(0x02014B50, 46);
    m.setUint16(4, 20, true); m.setUint16(6, 20, true); m.setUint16(8, 0x0800, true); m.setUint16(12, saat, true); m.setUint16(14, gun, true); m.setUint32(16, c, true); m.setUint32(20, b.length, true); m.setUint32(24, b.length, true); m.setUint16(28, a.length, true); m.setUint32(42, yer, true);
    merkez.push(new Uint8Array(m.buffer), a);
    yer += 30 + a.length + b.length;
  }
  const mb = merkez.reduce((x, y) => x + y.length, 0), s = bas(0x06054B50, 22);
  s.setUint16(8, dosyalar.length, true); s.setUint16(10, dosyalar.length, true); s.setUint32(12, mb, true); s.setUint32(16, yer, true);
  return new Blob([...parca, ...merkez, new Uint8Array(s.buffer)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
}

const cizgi = ['left', 'right', 'top', 'bottom'].map((k) => `<${k} style="thin"><color rgb="FFB9C6D0"/></${k}>`).join('');
const xf = (num, font, fill, border, hiza = '') => `<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0"${num ? ' applyNumberFormat="1"' : ''}${font ? ' applyFont="1"' : ''}${fill ? ' applyFill="1"' : ''}${border ? ' applyBorder="1"' : ''}${hiza ? ` applyAlignment="1"><alignment ${hiza}/></xf>` : '/>'}`;
const BICIMLER = [xf(0, 0, 0, 0), xf(0, 1, 2, 0), xf(164, 0, 0, 0), xf(165, 0, 0, 0), xf(0, 2, 0, 0), xf(0, 3, 0, 0, 'vertical="top"'), xf(0, 0, 0, 1, 'vertical="top" wrapText="1"'),
  xf(0, 0, 0, 1, 'horizontal="right" vertical="top"'), xf(0, 1, 2, 1, 'vertical="center" wrapText="1"'), xf(164, 0, 0, 0, 'horizontal="left"'), xf(0, 0, 0, 0, 'vertical="top" wrapText="1"')];

// sayfalar: [[sayfa adı, satırlar, seçenekler], …]
export function xlsx(sayfalar) {
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', S = 'application/vnd.openxmlformats-officedocument.spreadsheetml', H = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  // Yazdırınca başlık satırı her sayfada tekrar etsin
  const tekrar = sayfalar.map(([ad, , o], i) => (o?.kagit ? `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${xml(ad)}'!$${(o.baslik || 0) + 1}:$${(o.baslik || 0) + 1}</definedName>` : '')).join('');
  return zip([
    ['[Content_Types].xml', `${H}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${S}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${S}.styles+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${S}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `${H}<Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${H}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${sayfalar.map(([ad], i) => `<sheet name="${xml(ad)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${tekrar ? `<definedNames>${tekrar}</definedNames>` : ''}</workbook>`],
    ['xl/_rels/workbook.xml.rels', `${H}<Relationships xmlns="${P}/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', `${H}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="2"><numFmt numFmtId="164" formatCode="dd\\.mm\\.yyyy"/><numFmt numFmtId="165" formatCode="#,##0.00##"/></numFmts>
<fonts count="4"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font><font><b/><sz val="16"/><color rgb="FF0E2A3C"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>
<fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF0E2A3C"/><bgColor indexed="64"/></patternFill></fill></fills>
<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${cizgi}<diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${BICIMLER.length}">${BICIMLER.join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`],
    ...sayfalar.map(([, satirlar, o], i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfaXml(satirlar, o)]),
  ]);
}

// ------------------------------------------------------------------ okuyucu: { 'Sayfa adı': [[değer, …], …] }
async function ac(buf) {
  const v = new DataView(buf), b = new Uint8Array(buf), dec = new TextDecoder(), d = {};
  let son = b.length - 22;
  while (son >= 0 && v.getUint32(son, true) !== 0x06054B50) son--;
  if (son < 0) throw new Error('Bu dosya bir Excel dosyası değil');
  let yer = v.getUint32(son + 16, true);
  for (let n = v.getUint16(son + 10, true); n > 0; n--) {
    const usul = v.getUint16(yer + 10, true), boy = v.getUint32(yer + 20, true), ad = v.getUint16(yer + 28, true), ek = v.getUint16(yer + 30, true), not = v.getUint16(yer + 32, true), bas = v.getUint32(yer + 42, true);
    const isim = dec.decode(b.subarray(yer + 46, yer + 46 + ad)), veri = bas + 30 + v.getUint16(bas + 26, true) + v.getUint16(bas + 28, true), parca = b.subarray(veri, veri + boy);
    if (/\.(xml|rels)$/.test(isim)) d[isim] = usul === 0 ? dec.decode(parca) : await new Response(new Blob([parca]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text();
    yer += 46 + ad + ek + not;
  }
  return d;
}
export async function xlsxOku(dosya) {
  const d = await ac(await dosya.arrayBuffer()), x = (y) => new DOMParser().parseFromString(d[y] || '<x/>', 'application/xml'), t = (e, ad) => [...e.getElementsByTagName(ad)];
  if (!d['xl/workbook.xml']) throw new Error('Bu dosya bir Excel dosyası değil');
  const metin = (e) => t(e, 't').map((y) => y.textContent).join(''), ortak = t(x('xl/sharedStrings.xml'), 'si').map(metin);
  const bag = Object.fromEntries(t(x('xl/_rels/workbook.xml.rels'), 'Relationship').map((r) => [r.getAttribute('Id'), r.getAttribute('Target').replace(/^\/?(xl\/)?/, 'xl/')]));
  return Object.fromEntries(t(x('xl/workbook.xml'), 'sheet').map((s) => {
    const satirlar = [];
    for (const r of t(x(bag[s.getAttribute('r:id')]), 'row')) {
      const l = [];
      for (const c of t(r, 'c')) {
        const k = c.getAttribute('r').replace(/\d+/, ''), i = [...k].reduce((n, h) => n * 26 + h.charCodeAt(0) - 64, 0) - 1, tur = c.getAttribute('t'), ham = t(c, 'v')[0]?.textContent;
        l[i] = tur === 'inlineStr' ? metin(c) : tur === 's' ? ortak[Number(ham)] : tur === 'b' ? ham === '1' : tur === 'str' ? ham : ham == null || ham === '' ? null : Number(ham);
      }
      satirlar[Number(r.getAttribute('r')) - 1] = Array.from(l, (y) => y ?? null);
    }
    return [s.getAttribute('name'), Array.from(satirlar, (y) => y || [])];
  }));
}
export const gunOku = (n) => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10);
