/* JoogadTools 1.0.0 */
/* Reads and writes files for the Shree-Lipi converter. Needs kit.js, lipi.js and lipi-scan.js first. */
const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', PJ = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';

/* ---- ZIP reading ---- */
async function unzip(bytes) {
  const d = new DataView(bytes.buffer, bytes.byteOffset, bytes.length), bad = () => new Error('This Office file does not open. Open it in Office, save it again as .docx, .xlsx or .pptx and try again.'); let e = bytes.length - 22; while (e >= 0 && d.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw bad();
  const out = []; let p = d.getUint32(e + 16, true), total = 0;
  for (let i = d.getUint16(e + 10, true); i > 0; i--) {
    if (d.getUint32(p, true) !== 0x02014b50) throw bad(); const method = d.getUint16(p + 10, true), packed = d.getUint32(p + 20, true), full = d.getUint32(p + 24, true), nl = d.getUint16(p + 28, true), name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nl)), at = d.getUint32(p + 42, true), from = at + 30 + d.getUint16(at + 26, true) + d.getUint16(at + 28, true);
    if ((total += full) > 3e8) throw new Error('This file is too large to open in the browser.'); let data = bytes.slice(from, from + packed);
    if (method === 8) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()); else if (method) throw bad();
    if (!name.endsWith('/')) out.push({name, data}); p += 46 + nl + d.getUint16(p + 30, true) + d.getUint16(p + 32, true);
  } return out;
}

/* ---- Word ---- */
const kids = (n, name) => n ? [...n.childNodes].filter(x => x.localName === name && x.namespaceURI === W) : [], kid = (n, name) => kids(n, name)[0], wa = (n, a) => n?.getAttributeNS(W, a) || '';
const RPR = ['rStyle', 'rFonts', 'b', 'bCs', 'i', 'iCs', 'caps', 'smallCaps', 'strike', 'dstrike', 'outline', 'shadow', 'emboss', 'imprint', 'noProof', 'snapToGrid', 'vanish', 'webHidden', 'color', 'spacing', 'w', 'kern', 'position', 'sz', 'szCs', 'highlight', 'u', 'effect', 'bdr', 'shd', 'fitText', 'vertAlign', 'rtl', 'cs', 'em', 'lang', 'eastAsianLayout', 'specVanish', 'oMath'];
function putProp(r, name, attrs) { // keeps the order Word expects
  kids(r, name).forEach(x => x.remove()); const e = r.ownerDocument.createElementNS(W, 'w:' + name); for (const [k, v] of Object.entries(attrs)) e.setAttributeNS(W, 'w:' + k, v);
  const at = RPR.indexOf(name); r.insertBefore(e, [...r.childNodes].find(x => { const i = RPR.indexOf(x.localName); return i > at || i < 0; }) || null);
}
/* Finds the font and size a run really uses, through its styles */
function styleBook(files) {
  const get = n => { const f = files.find(x => x.name === n); return f && new DOMParser().parseFromString(new TextDecoder().decode(f.data), 'application/xml'); }, doc = get('word/styles.xml'), theme = get('word/theme/theme1.xml'), by = {}, themeFont = {};
  if (theme) for (const k of ['major', 'minor']) themeFont[k] = theme.getElementsByTagNameNS('*', k + 'Font')[0]?.getElementsByTagNameNS('*', 'latin')[0]?.getAttribute('typeface') || '';
  const root = doc?.documentElement; for (const s of kids(root, 'style')) by[wa(s, 'styleId')] = s; const normal = Object.values(by).find(s => wa(s, 'type') === 'paragraph' && /^(1|true|on)$/.test(wa(s, 'default'))), defaults = kid(kid(kid(root, 'docDefaults'), 'rPrDefault'), 'rPr');
  return (run, name) => {
    const list = [kid(run, 'rPr')], follow = s => { for (let n = 0; s && n < 12; n++) { list.push(kid(s, 'rPr')); s = by[wa(kid(s, 'basedOn'), 'val')]; } }; follow(by[wa(kid(list[0], 'rStyle'), 'val')]);
    let p = run; while (p && p.localName !== 'p') p = p.parentNode; follow(by[wa(kid(kid(p, 'pPr'), 'pStyle'), 'val')] || normal); list.push(defaults);
    for (const r of list) { const e = kid(r, name); if (!e) continue; if (name !== 'rFonts') return wa(e, 'val') || '1'; const t = wa(e, 'asciiTheme'); if (t) return themeFont[t.startsWith('major') ? 'major' : 'minor']; const f = wa(e, 'ascii') || wa(e, 'hAnsi'); if (f) return f; } return '';
  };
}
/* Returns the changed file, its text in Unicode, and what was found. Layout, tables and pictures stay. */
async function convertDocx(bytes, o) {
  const files = await unzip(bytes), main = files.find(f => f.name === 'word/document.xml'); if (!main) throw new Error('This is not a Word .docx file.'); const look = styleBook(files), text = [], seen = {kruti: 0, shree: 0, hindi: 0, other: new Set()}, on = v => /^(1|true|on)$/.test(v);
  for (const f of files.filter(x => /^word\/(document|header\d*|footer\d*|footnotes|endnotes|comments)\.xml$/.test(x.name))) {
    const doc = new DOMParser().parseFromString(new TextDecoder().decode(f.data), 'application/xml'); if (doc.getElementsByTagName('parsererror').length) throw new Error('A part of this Word file is damaged. Open it in Word, save it again and retry.'); if (f === main && doc.documentElement.namespaceURI !== W) throw new Error('Save this file in Word as “Word Document (*.docx)”, not Strict, and try again.');
    doc.querySelectorAll('*').forEach(e => { if (e.namespaceURI === W && /^(proofErr|lastRenderedPageBreak)$/.test(e.localName)) e.remove(); });
    for (const p of doc.getElementsByTagNameNS(W, 'p')) {
      let line = ''; const holders = [p, ...p.querySelectorAll('*')].filter(h => kid(h, 'r') && near(h, p));
      for (const h of holders) {
        merge(h); const runs = kids(h, 'r'); carry(runs);
        for (const r of runs) {
          const font = look(r, 'rFonts');
          const fresh = [];
          for (const c of [...r.childNodes]) {
            if (c.localName === 'rPr') continue; if (c.localName === 'tab') line += '\t'; if (c.localName === 'br') line += ' ';
            if (c.localName !== 't') { fresh.push(shell(r, c)); continue; }
            const x = pieces(c.textContent, font, o, seen); line += x.raw; if (!x.parts) { fresh.push(shell(r, c)); continue; }
            for (const s of x.parts) {
              const n = doc.createElementNS(W, 'w:t'); n.textContent = s.text; n.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); const q = shell(r, n);
              if (s.shree) { seen.hindi++; if (o.to !== 'unicode') shree(q, r, x.kind, o); else if (x.kind !== 'u') modern(q, r, x.kind, o); } else if (x.kind !== 'u') plain(q, o.english); fresh.push(q);
            }
          }
          if (fresh.length) r.replaceWith(...fresh);
        }
      }
      text.push(line);
    }
    f.data = new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + new XMLSerializer().serializeToString(doc.documentElement));
  }
  return {blob: new Blob([await zipFiles(files)], {type: DOCX}), text: text.join('\n').replace(/\n{3,}/g, '\n\n').trim(), ...seen};

  function near(h, p) { let x = h; while (x && x.localName !== 'p') x = x.parentNode; return x === p; }
  function shell(r, child) { const q = r.cloneNode(false), pr = kid(r, 'rPr'); if (pr) q.append(pr.cloneNode(true)); q.append(child); return q; }
  function props(q) { let pr = kid(q, 'rPr'); if (!pr) { pr = q.ownerDocument.createElementNS(W, 'w:rPr'); q.prepend(pr); } return pr; }
  function modern(q, r, kind, o) { // Word uses the “complex script” size, bold and italic for Unicode Hindi
    const pr = props(q), z = String(Math.max(2, Math.round((+look(r, 'sz') || 22) * sizeRate(kind, o)))); for (const n of ['noProof', 'caps', 'smallCaps', 'rtl', 'lang']) kids(pr, n).forEach(x => x.remove());
    putProp(pr, 'rFonts', {ascii: o.font, hAnsi: o.font, cs: o.font, eastAsia: o.font}); putProp(pr, 'sz', {val: z}); putProp(pr, 'szCs', {val: z}); for (const k of ['b', 'i']) putProp(pr, k + 'Cs', {val: on(look(r, k)) ? '1' : '0'}); putProp(pr, 'lang', {bidi: 'hi-IN'});
  }
  function shree(q, r, kind, o) {
    const pr = props(q), cs = kind === 'u' ? 'Cs' : '', z = +look(r, 'sz' + cs) || +look(r, 'sz') || 22, size = String(Math.max(2, Math.round(z * sizeRate(kind, o)))); for (const n of ['caps', 'smallCaps', 'cs', 'rtl', 'lang']) kids(pr, n).forEach(x => x.remove());
    if (on(look(r, 'caps')) || on(look(r, 'smallCaps'))) { putProp(pr, 'caps', {val: '0'}); putProp(pr, 'smallCaps', {val: '0'}); } // capitals would change the letters
    putProp(pr, 'rFonts', {ascii: o.font, hAnsi: o.font, cs: o.font, eastAsia: o.font}); putProp(pr, 'noProof', {}); putProp(pr, 'sz', {val: size}); putProp(pr, 'szCs', {val: size});
    if (kind === 'u') for (const k of ['b', 'i']) { const want = on(look(r, k + 'Cs')); if (want !== on(look(r, k))) putProp(pr, k, {val: want ? '1' : '0'}); }
  }
  function plain(q, font) { const pr = props(q); putProp(pr, 'rFonts', {ascii: font, hAnsi: font, cs: font}); }
  /* Word often cuts one word into many runs. Join neighbours that look the same. */
  function merge(h) {
    const sig = r => { const p = kid(r, 'rPr')?.cloneNode(true); if (!p) return ''; kids(p, 'lang').concat(kids(p, 'noProof')).forEach(x => x.remove()); kids(p, 'rFonts').forEach(x => x.removeAttributeNS(W, 'hint')); return p.childNodes.length ? new XMLSerializer().serializeToString(p) : ''; }, only = r => [...r.childNodes].every(c => c.localName === 'rPr' || c.localName === 't');
    let a = null; for (const r of [...h.childNodes]) { if (r.localName !== 'r' || r.namespaceURI !== W || !only(r)) { if (r.nodeType === 1) a = null; continue; } const t = kids(r, 't'); if (!t.length) continue; if (a && sig(a) === sig(r)) { kid(a, 't').textContent += t.map(x => x.textContent).join(''); r.remove(); } else { t[0].textContent = t.map(x => x.textContent).join(''); t.slice(1).forEach(x => x.remove()); a = r; } }
  }
  /* A vowel sign may sit in the next run, in another colour or size. It must join its letter. */
  function carry(runs) {
    for (let i = runs.length - 1; i > 0; i--) { const a = kids(runs[i - 1], 't').at(-1), b = kids(runs[i], 't')[0]; if (!a || !b || runs[i - 1].nextElementSibling !== runs[i] || !/[\u0900-\u097f]$/.test(a.textContent)) continue; const m = b.textContent.match(/^(?:[\u0900-\u0903\u093a-\u093c\u093e-\u094f]+)/); const x = m ? m[0] : '', rest = b.textContent.slice(x.length), more = (a.textContent + x).endsWith('\u094d') ? rest.match(/^[\u0915-\u0939]\u093c?(?:\u094d[\u0915-\u0939]\u093c?)*[\u0900-\u0903\u093e-\u094c]*/)?.[0] || '' : ''; a.textContent += x + more; b.textContent = rest.slice(more.length); }
  }
}
const keyOf = (font, from) => from === 'kruti' ? 'k' : from === 'shree' ? 's' : from === 'unicode' ? 'u' : Lipi.isShree(font) ? 's' : Lipi.isKruti(font) ? 'k' : 'u', decode = (t, kind, font) => kind === 'k' ? Lipi.krutiToUnicode(t) : kind === 's' ? Lipi.shreeToUnicode(t, font) : t;
/* Old Hindi fonts draw smaller than Unicode fonts, so the same look needs about 20% more points */
const sizeRate = (kind, o) => o.scale / (kind === 'u' ? 100 : 120);
/* Converts one piece of text. raw is its Unicode text; parts is missing when nothing has to change. */
function pieces(t, font, o, seen) {
  if (Lipi.isOther(font)) { seen.other.add(font); if (o.from === 'auto') return {raw: t, kind: 'u'}; }
  const kind = keyOf(font, o.from), aim = {shree: 's', kruti: 'k', unicode: 'u'}[o.to], raw = t.trim() ? decode(t, kind, font) : t; if (kind !== 'u' && t.trim()) seen[kind === 'k' ? 'kruti' : 'shree']++;
  const u = digits(Lipi.hinglish(o.fix(raw), o.hing), o.digits); if (!t.trim() || u === raw && kind === aim) return {raw, kind}; const parts = Lipi.split(u, o.to); return u === raw && kind === 'u' && !parts.some(p => p.shree) ? {raw, kind} : {raw, kind, parts};
}
const digits = (t, hindi) => hindi ? t.split(/((?:https?:\/\/|www\.)\S+|\S+@\S+)/).map((p, i) => i % 2 ? p : p.replace(/\d/g, d => '०१२३४५६७८९'[d])).join('') : t;
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
async function makeDocx(lines, o) {
  const x = t => esc(t.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '')), run = s => `<w:r><w:rPr>${s.shree ? `<w:rFonts w:ascii="${x(o.font)}" w:hAnsi="${x(o.font)}" w:eastAsia="${x(o.font)}" w:cs="${x(o.font)}"/>${o.to !== 'unicode' ? '<w:noProof/>' : ''}` : ''}<w:sz w:val="${Math.round(o.points * 2 * (s.shree ? o.scale / 100 : 1))}"/><w:szCs w:val="${Math.round(o.points * 2 * (s.shree ? o.scale / 100 : 1))}"/></w:rPr>${s.text.split('\t').map(t => `<w:t xml:space="preserve">${x(t)}</w:t>`).join('<w:tab/>')}</w:r>`, f = x(o.english);
  return new Blob([await zipFiles([
    {name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>'},
    {name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'},
    {name: 'word/_rels/document.xml.rels', data: '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'},
    {name: 'word/styles.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles xmlns:w="${W}"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="${f}" w:hAnsi="${f}" w:cs="${f}"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>`},
    {name: 'word/document.xml', data: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="${W}"><w:body>${lines.map(l => `<w:p>${l.map(run).join('')}</w:p>`).join('')}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`}])], {type: DOCX});
}

/* ---- PDF and pictures ---- */
/* Hindi copied out of a PDF is often broken inside: signs doubled or standing alone. Such text must be read from the picture. */
const BROKEN = /[\u093e-\u094c]{2}|\u094d[\u093e-\u094c]|(?:^|\s)[\u093a-\u094d]|(?:^|\s)हह|[\ue000-\uf8ff\ufffd]/;
async function openPdf(bytes) {
  await lib(PJ + 'pdf.min.js'); if (!pdfjsLib.GlobalWorkerOptions.workerSrc) { const r = await fetch(PJ + 'pdf.worker.min.js'); if (!r.ok) throw new Error('This tool loads a helper file from the internet. Check your connection and try again.'); pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(await r.blob()); }
  try { return await pdfjsLib.getDocument({data: bytes.slice(), cMapUrl: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/cmaps/', cMapPacked: true}).promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? 'This PDF has a password. Save a copy without it first.' : 'This PDF cannot be opened. It may be damaged.'); }
}
/* Pages of a PDF as pictures, for the side-by-side view */
async function pdfPages(bytes, pages) { const pdf = await openPdf(bytes); for (let n = 1; n <= Math.min(40, pdf.numPages); n++) { jt.state(`Page ${n} of ${pdf.numPages}`); const page = await pdf.getPage(n), v = page.getViewport({scale: 1}), k = 1500 / Math.max(v.width, v.height), c = newCanvas(v.width * k, v.height * k); await page.render({canvasContext: c.getContext('2d'), viewport: page.getViewport({scale: k})}).promise; await keepPage(c, pages); c.width = 1; } await pdf.destroy(); }
async function readPdf(bytes, o) {
  const pdf = await openPdf(bytes), list = [], pages = [], out = [], info = {kruti: 0, scanned: 0, fixed: 0, sure: [], other: new Set(), shree: false};
  for (let n = 1; n <= pdf.numPages; n++) {
    jt.state(`Page ${n} of ${pdf.numPages}`); const page = await pdf.getPage(n), tc = await page.getTextContent(); await page.getOperatorList({intent: 'print'}); // loads the fonts, so their names are known
    const names = {}, fontName = id => names[id] ??= (() => { try { return page.commonObjs.get(id)?.name || ''; } catch { return ''; } })(), rows = []; let row = null;
    for (const it of tc.items) {
      if (!it.str) continue; const [a, b, , , x, y] = it.transform, h = Math.hypot(a, b) || it.height || 10, f = fontName(it.fontName), kind = keyOf(f, o.from); if (Lipi.isOther(f)) info.other.add(f.replace(/^[A-Z]{6}\+/, '')); if (Lipi.isShree(f)) info.shree = true;
      if (!row || Math.abs(row.y - y) > h * .45) rows.push(row = {y, h, x, end: x, parts: []}); const gap = x - row.end, last = row.parts.at(-1), t = (gap > h * .18 && last && !/\s$/.test(last.t) && it.str !== ' ' ? ' ' : '') + it.str; if (last && last.kind === kind && last.f === (kind === 's' ? f : '')) { last.t += t; last.x1 = x + it.width; } else row.parts.push({kind, f: kind === 's' ? f : '', t, x0: x, x1: x + it.width}); row.end = Math.max(row.end, x + it.width); row.h = Math.max(row.h, h);
    }
    const chars = rows.reduce((s, r) => s + r.parts.reduce((q, p) => q + p.t.trim().length, 0), 0);
    if (o.read === 'ocr' || chars < 12) {
      const v = page.getViewport({scale: 1}), k = Math.min(300 / 72, 3200 / Math.max(v.width, v.height)), c = newCanvas(v.width * k, v.height * k); await page.render({canvasContext: c.getContext('2d'), viewport: page.getViewport({scale: k}), intent: 'print'}).promise; const t = tidyScan(c, o), kept = await keepPage(t, pages), r = await ocr(t, `Page ${n} of ${pdf.numPages},`, {lang: o.lang}); list.push(...r.list.map(d => ({...d, page: n - 1}))); out.push(r.text); t.width = 1; if (r.text) info.sure.push(r.sure); info.scanned++; c.width = 1; continue;
    }
    const bad = rows.flatMap(r => r.parts.filter(p => p.kind === 'u' && /[\u0900-\u097f]/.test(p.t)).map(p => [r, p])); if (o.from !== 'unicode' && bad.some(([, p]) => BROKEN.test(p.t))) {
      const k = 300 / 72, vp = page.getViewport({scale: k}), c = newCanvas(vp.width, vp.height); await page.render({canvasContext: c.getContext('2d'), viewport: vp, intent: 'print'}).promise; dropLines(c);
      for (const [i, [r, p]] of bad.entries()) { const [x0, y0] = vp.convertToViewportPoint(p.x0, r.y), next = r.parts[r.parts.indexOf(p) + 1], [x1] = vp.convertToViewportPoint(next ? Math.max(p.x1, next.x0 - r.h * .1) : Math.max(p.x1, p.x0 + (page.view[2] - p.x0) * .97), r.y), hi = r.h * k, b = newCanvas(Math.abs(x1 - x0) + 40, hi * 1.75 + 20), g = b.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, b.width, b.height); g.drawImage(c, Math.min(x0, x1) - 3, y0 - hi * 1.2, Math.abs(x1 - x0) + 6, hi * 1.7, 17, 10, Math.abs(x1 - x0) + 6, hi * 1.7); const q = await ocr(b, `Page ${n}, line ${i + 1} of ${bad.length},`, {line: true, lang: o.lang}), fx = x => (x * b.width - 20 + Math.min(x0, x1)) / c.width, fy = y => (y * b.height - 10 + y0 - hi * 1.2) / c.height; if (q.text) { list.push(...q.list.map(d => ({sure: d.sure, page: n - 1, box: [fx(d.box[0]), fy(d.box[1]), fx(d.box[2]), fy(d.box[3])]}))); p.t = (/^\s/.test(p.t) ? ' ' : '') + q.text.replace(/\s*\n\s*/g, ' ') + (/\s$/.test(p.t) ? ' ' : ''); info.sure.push(q.sure); info.fixed++; } } c.width = 1;
    }
    const right = Math.max(...rows.map(r => r.end)), left = Math.min(...rows.map(r => r.x)); let t = '';
    rows.forEach((r, i) => { const s = r.parts.map(p => p.kind === 'k' ? (info.kruti++, decode(p.t, 'k')) : decode(p.t, p.kind, p.f.replace(/^[A-Z]{6}\+/, ''))).join('').replace(/[ \u00a0]+/g, ' ').trim(), q = rows[i - 1]; if (q) { const gap = q.y - r.y; t += gap > Math.max(q.h, r.h) * 2.1 || gap < 0 ? '\n\n' : q.end > left + (right - left) * .86 && r.x - left < r.h * 1.2 && Math.abs(q.h - r.h) < 1 && !/[।.:?!]$/.test(noMarks(t)) ? ' ' : '\n'; } t += s; }); out.push(t);
  }
  await pdf.destroy(); return {...unmark(out.join('\n\n').trim(), list), count: out.length, pages: info.scanned === out.length ? pages : [], ...info};
}

/* Shree-Lipi fonts have two old table mistakes that make browsers refuse them. Both are repaired in memory only. */
async function loadFont(file) {
  const b = await file.arrayBuffer(), d = new DataView(b); let name = ''; try {
    for (let i = 0, n = d.getUint16(4); i < n; i++) { const o = 12 + i * 16, t = d.getUint32(o), c = d.getUint32(o + 8);
      if (t === 0x636d6170) for (let j = 0, k = d.getUint16(c + 2); j < k; j++) { const s = c + d.getUint32(c + 8 + j * 8); if (d.getUint16(s) === 4) d.setUint16(s + 12, d.getUint16(s + 6) - d.getUint16(s + 8)); }
      if (t === 0x706f7374) { d.setUint32(c, 0x30000); d.setUint32(o + 12, 32); }
      if (t === 0x6e616d65) for (let j = 0, k = d.getUint16(c + 2), base = c + d.getUint16(c + 4); j < k; j++) { const r = c + 6 + j * 12; if (d.getUint16(r + 6) === 1) { const wide = d.getUint16(r) !== 1, s = new TextDecoder(wide ? 'utf-16be' : 'windows-1252').decode(new Uint8Array(b, base + d.getUint16(r + 10), d.getUint16(r + 8))); if (!name || wide) name = s; } } }
  } catch { throw new Error(`${file.name} is not a working .ttf font.`); }
  const family = Lipi.isKruti(name) ? 'KrutiPreview' : 'ShreePreview', f = new FontFace(family, b); try { await f.load(); } catch { throw new Error(`This browser cannot show ${file.name}. Conversion still works if the font is in Word.`); } [...document.fonts].filter(x => x.family === family).forEach(x => document.fonts.delete(x)); document.fonts.add(f); return {name: name.trim(), bytes: b};
}
