/* JoogadTools 1.0.0 */
/* Handwriting to Text: opens PDF pages as photos, writes Word and PDF, and keeps the work in this browser.
   Needs js/tool-kit.js first. Everything lives in window.JTFiles. */
(() => {
'use strict';
const {base, esc, lib, newCanvas, toBlob, zipFiles} = JTKit;

const PJ = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/', isPdf = f => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);

/* Each page of a PDF becomes a photo. Returns the photos and how many pages did not fit. */
async function pdfPhotos(file, most) {
  await lib(PJ + 'pdf.min.js'); if (!pdfjsLib.GlobalWorkerOptions.workerSrc) { let r; try { r = await fetch(PJ + 'pdf.worker.min.js'); } catch { /* answered below */ } if (!r?.ok) throw new Error('This tool loads a helper file from the internet. Check your connection and try again.'); pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(await r.blob()); }
  let pdf; try { pdf = await pdfjsLib.getDocument({data: new Uint8Array(await file.arrayBuffer()), cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true}).promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? `${file.name} has a password. Save a copy without it first.` : `${file.name} cannot be opened. It may be damaged.`); }
  const out = [], n = Math.min(most, pdf.numPages); try {
    for (let i = 1; i <= n; i++) { jt.state(`Opening page ${i} of ${n}`); const page = await pdf.getPage(i), v = page.getViewport({scale: 1}), k = Math.min(300 / 72, 2600 / Math.max(v.width, v.height)), c = newCanvas(v.width * k, v.height * k); await page.render({canvasContext: c.getContext('2d'), viewport: page.getViewport({scale: k}), intent: 'print'}).promise; out.push(new File([await toBlob(c, 'image/jpeg', .92)], `${base(file.name)}-${i}.jpg`, {type: 'image/jpeg'})); c.width = 1; }
    return {photos: out, left: pdf.numPages - n};
  } finally { await pdf.destroy(); }
}

/* Word file: one paragraph for each line, and a new page for each photo */
async function wordFile(texts) {
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', P = 'http://schemas.openxmlformats.org/package/2006', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', M = 'application/vnd.openxmlformats-officedocument.wordprocessingml';
  const clean = t => esc(t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '')), line = (t, fresh) => `<w:p>${fresh ? '<w:pPr><w:pageBreakBefore/></w:pPr>' : ''}${t ? `<w:r>${t.split('\t').map(s => `<w:t xml:space="preserve">${clean(s)}</w:t>`).join('<w:tab/>')}</w:r>` : ''}</w:p>`;
  return new Blob([await zipFiles([
    {name: '[Content_Types].xml', data: `${X}<Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="${M}.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="${M}.styles+xml"/></Types>`},
    {name: '_rels/.rels', data: `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="r1" Type="${R}/officeDocument" Target="word/document.xml"/></Relationships>`},
    {name: 'word/_rels/document.xml.rels', data: `${X}<Relationships xmlns="${P}/relationships"><Relationship Id="r1" Type="${R}/styles" Target="styles.xml"/></Relationships>`},
    {name: 'word/styles.xml', data: `${X}<w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Calibri" w:cs="Nirmala UI"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="en-IN" w:bidi="hi-IN"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`},
    {name: 'word/document.xml', data: `${X}<w:document xmlns:w="${W}"><w:body>${texts.map((t, i) => t.split('\n').map((l, n) => line(l, i && !n)).join('')).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`}])], {type: `${M}.document`});
}

/* PDF with the photos. The text lies on them unseen, so it can be searched and copied. list: [{view, text, words}] */
async function photoPdf(list, title) {
  const pages = []; for (const {view, text, words} of list) {
    const k = 842 / Math.max(view.w, view.h), W = view.w * k, H = view.h * k, put = words.filter(w => w.box), l = []; put.forEach((w, i) => { const t = text.slice(i ? w.start : 0, put[i + 1]?.start ?? text.length).replace(/\s+/g, ' ').trim(), [x0, y0, x1, y1] = w.box; if (t) l.push({t, x: x0 * W, y: y0 * H, w: (x1 - x0) * W, h: (y1 - y0) * H}); }); // words typed in between go with the word before them
    if (!put.length) { const rows = text.split('\n').map(t => t.trim()).filter(Boolean), h = Math.min(14, H * .9 / Math.max(1, rows.length)); rows.forEach((t, i) => l.push({t, x: W * .05, y: H * .05 + i * h, w: Math.min(W * .9, t.length * h * .5), h: h * .9})); } // Google does not tell where the words are
    pages.push({W, H, cells: [{x: 0, y: 0, w: W, h: H, pic: {w: view.w, h: view.h, data: new Uint8Array(await view.blob.arrayBuffer())}}], words: l});
  } return writePdf(pages, title, false);
}

/* The last work, kept in this browser. Photos are stored once, everything else is written again after each change.
   Only one tab at a time keeps its work, so two tabs cannot overwrite each other. */
const Keep = (() => {
  const NAME = 'joogad_handwriting', OFF = 'joogad_handwriting_keep'; let db = null, mine = false, stored = new Set(), queue = Promise.resolve();
  const off = v => { try { if (v === undefined) return localStorage.getItem(OFF) === 'off'; v ? localStorage.setItem(OFF, 'off') : localStorage.removeItem(OFF); } catch { /* storage blocked */ } return false; };
  const opened = () => db ||= new Promise((ok, no) => { const r = indexedDB.open(NAME, 1); r.onupgradeneeded = () => { r.result.createObjectStore('photos'); r.result.createObjectStore('work'); }; r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; no(r.error); }; });
  const run = async (mode, f) => { const t = (await opened()).transaction(['photos', 'work'], mode), r = f(t.objectStore('photos'), t.objectStore('work')); return new Promise((ok, no) => { t.oncomplete = () => ok(r); t.onerror = t.onabort = () => no(t.error || new Error('')); }); };
  const claim = () => navigator.locks ? new Promise(ok => { navigator.locks.request(NAME, {ifAvailable: true}, l => { mine = !!l; ok(mine); return l ? new Promise(() => {}) : undefined; }).catch(() => ok(mine = false)); }) : Promise.resolve(mine = true);
  async function load() { const r = await run('readonly', (p, w) => ({work: w.get('last'), ids: p.getAllKeys(), files: p.getAll()})), files = new Map(r.ids.result.map((k, i) => [k, r.files.result[i]])), work = r.work.result; stored = new Set(files.keys()); if (!work) return null; work.pages = work.pages.filter(p => files.has(p.id)).map(p => ({...p, file: files.get(p.id)})); return work.pages.length ? work : null; }
  /* photos: Map of id and file. One write waits for the one before it. */
  const save = (work, photos) => queue = queue.catch(() => {}).then(async () => { const add = [...photos].filter(([k]) => !stored.has(k)), gone = [...stored].filter(k => !photos.has(k)); await run('readwrite', (p, w) => { add.forEach(([k, f]) => p.put(f, k)); gone.forEach(k => p.delete(k)); w.put(work, 'last'); }); stored = new Set(photos.keys()); });
  const clear = () => queue = queue.catch(() => {}).then(async () => { await run('readwrite', (p, w) => { p.clear(); w.clear(); }); stored = new Set(); });
  return {off, claim, load, save, clear, get mine() { return mine; }};
})();

/* Writes the PDF itself: JPG files go in as they are, so no library is needed.
   A page is {W, H, cells: [{x, y, w, h, pic}]} in points from the top left. A pic is {w, h, data}, and {bits: 1} for packed black and white.
   A page may also have words: [{t, x, y, w, h}]. They are not drawn, but people can search and copy them in every language. */
function writePdf(pages, title, numbers, first = 1) {
  const parts = [], at = []; let len = 0; const put = x => { const u = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; parts.push(u); len += u.length; }, f = n => +n.toFixed(2);
  const obj = (n, head, data) => { at[n] = len; put(`${n} 0 obj\n${head}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); let id = 5; const kids = [];
  const signs = [...new Set(pages.flatMap(p => (p.words || []).flatMap(w => [...w.t, ' '])))], code = new Map(signs.map((c, i) => [c, [i / 250 | 0, (i % 250 + 1).toString(16).padStart(2, '0')]])), fonts = []; // empty letters: each knows only which character it stands for
  for (let i = 0; i < signs.length; i += 250) { const l = signs.slice(i, i + 250), font = id++, cmap = id++, glyph = id++, rows = l.map((c, n) => `<${(n + 1).toString(16).padStart(2, '0')}> <${[...Array(c.length)].map((_, k) => c.charCodeAt(k).toString(16).padStart(4, '0')).join('')}>`), parts = []; for (let k = 0; k < rows.length; k += 100) { const r = rows.slice(k, k + 100); parts.push(`${r.length} beginbfchar\n${r.join('\n')}\nendbfchar`); }
    const m = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange\n${parts.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`; obj(cmap, `<< /Length ${m.length} >>`, m); obj(glyph, '<< /Length 8 >>', '500 0 d0');
    obj(font, `<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 500 800] /FontMatrix [.001 0 0 .001 0 0] /CharProcs << ${l.map((_, n) => `/g${n + 1} ${glyph} 0 R`).join(' ')} >> /Encoding << /Type /Encoding /Differences [1 ${l.map((_, n) => `/g${n + 1}`).join(' ')}] >> /FirstChar 1 /LastChar ${l.length} /Widths [${l.map(() => 500).join(' ')}] /Resources << >> /ToUnicode ${cmap} 0 R >>`); fonts.push(font); }
  pages.forEach((p, i) => {
    const page = id++, body = id++, pics = p.cells.map(() => id++); kids.push(`${page} 0 R`); let s = '';
    p.cells.forEach((c, n) => { s += `q ${f(c.w)} 0 0 ${f(c.h)} ${f(c.x)} ${f(p.H - c.y - c.h)} cm /I${n} Do Q\n`; obj(pics[n], `<< /Type /XObject /Subtype /Image /Width ${c.pic.w} /Height ${c.pic.h} ${c.pic.bits ? `/ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 1 /BitsPerComponent 1 /Columns ${c.pic.w} >>` : '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'} /Length ${c.pic.data.length} >>`, c.pic.data); });
    if (numbers) { const t = String(first + i); s += `BT /F1 10 Tf ${f(p.W / 2 - t.length * 2.78)} 14 Td (${t}) Tj ET\n`; }
    if (p.words?.length) { s += 'BT 3 Tr\n'; for (const w of p.words) { const l = [...w.t]; if (!l.length) continue; const z = Math.max(1, w.h); s += `${f(w.w / (l.length * .5 * z) * 100)} Tz 1 0 0 1 ${f(w.x)} ${f(p.H - w.y - w.h * .8)} Tm`; let now = -1, hex = ''; for (const c of [...l, ' ']) { const [n, h] = code.get(c); if (n !== now) { if (hex) s += ` <${hex}> Tj`; s += ` /T${n} ${f(z)} Tf`; now = n; hex = ''; } hex += h; } s += ` <${hex}> Tj\n`; } s += 'ET\n'; }
    obj(body, `<< /Length ${s.length} >>`, s);
    obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.W)} ${f(p.H)}] /Contents ${body} 0 R /Resources << /Font << /F1 4 0 R${fonts.map((x, n) => ` /T${n} ${x} 0 R`).join('')} >> /XObject << ${pics.map((x, n) => `/I${n} ${x} 0 R`).join(' ')} >> >> >>`);
  });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`);
  obj(3, `<< /Title <FEFF${[...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}> /Producer (JoogadTools) >>`); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const x = len; put(`xref\n0 ${id}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${id} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, {type: 'application/pdf'});
}

window.JTFiles = {isPdf, pdfPhotos, wordFile, photoPdf, Keep};
})();
