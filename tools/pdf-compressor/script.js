/* JoogadTools 1.0.0 */
const PL = 'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js', PJ = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
/* [dots per inch, JPG quality], lightest change first. A size limit walks down this list. */
const LEVEL = [[200, .82], [170, .75], [150, .68], [130, .6], [110, .52], [95, .45], [80, .38], [65, .3], [50, .24]];
let items = [], sample = false, at = 0, page = 1, turnNo = 0;

async function libsReady() {
  await Promise.all([lib(PL), lib(PJ + 'pdf.min.js')]);
  if (!pdfjsLib.GlobalWorkerOptions.workerSrc) { const r = await fetch(PJ + 'pdf.worker.min.js'); if (!r.ok) throw new Error('This tool loads a helper file from the internet. Check your connection and try again.'); pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(await r.blob()); }
}
/* toBlob waits for idle time, which can take a second per picture in a hidden tab. This does not. */
function jpgBytes(c, q) { const t = c.toDataURL('image/jpeg', q); if (!t.startsWith('data:image/jpeg')) throw new Error('Could not create the image. Try a stronger setting.'); return unb64(t.slice(t.indexOf(',') + 1)); }
/* Pages are drawn with intent 'print': it does not wait for screen frames, so work goes on in a hidden tab */
const view = u => pdfjsLib.getDocument({data: u.slice()}).promise;

/* ---- Reading: find the pictures that can safely be made smaller ---- */
const nm = s => PDFLib.PDFName.of(s);
function spaceOf(d) { // 1 = grey, 3 = colour, 0 = leave it alone
  const c = d.lookup(nm('ColorSpace')), {PDFName, PDFArray} = PDFLib; if (c instanceof PDFName) return {'/DeviceRGB': 3, '/DeviceGray': 1}[c.toString()] || 0;
  if (!(c instanceof PDFArray)) return 0; const t = c.lookup(0).toString(); if (t === '/CalRGB') return 3; if (t !== '/ICCBased') return 0;
  const n = c.lookup(1)?.dict?.lookup(nm('N'))?.asNumber?.(); return n === 3 || n === 1 ? n : 0;
}
function findPictures(doc) {
  const masks = new Set(), list = [], {PDFRawStream, PDFRef, PDFArray, PDFDict} = PDFLib; let signed = false;
  const all = doc.context.enumerateIndirectObjects();
  for (const [, o] of all) {
    const d = o instanceof PDFRawStream ? o.dict : o instanceof PDFDict ? o : null; if (!d) continue;
    for (const k of ['SMask', 'Mask']) { const r = d.get(nm(k)); if (r instanceof PDFRef) masks.add(r.tag); } if (d.has(nm('ByteRange'))) signed = true;
  }
  for (const [ref, o] of all) {
    if (!(o instanceof PDFRawStream) || o.dict.lookup(nm('Subtype'))?.toString() !== '/Image' || masks.has(ref.tag)) continue;
    const d = o.dict, n = spaceOf(d), w = d.lookup(nm('Width'))?.asNumber?.(), h = d.lookup(nm('Height'))?.asNumber?.(), s = d.lookup(nm('SMask'));
    if (!n || !w || !h || w * h > 1e8 || d.has(nm('Decode')) || d.lookup(nm('Mask')) instanceof PDFArray || s?.dict?.has(nm('Matte')) || d.lookup(nm('BitsPerComponent'))?.asNumber?.() !== 8) continue;
    let f = d.lookup(nm('Filter')); if (f instanceof PDFArray) f = f.size() === 1 ? f.lookup(0) : null;
    const kind = {'/DCTDecode': 'jpg', '/FlateDecode': 'raw'}[f?.toString()]; if (kind && o.contents.length > 3000) list.push({ref, o, n, w, h, kind, enc: {}});
  }
  return {list, signed};
}
/* Drops the turn flag and colour profile, which PDF readers ignore but browsers apply */
function plainJpg(u) {
  const out = [u.subarray(0, 2)]; let p = 2;
  while (p < u.length - 4 && u[p] === 255) { const m = u[p + 1], n = 2 + (u[p + 2] << 8 | u[p + 3]); if (m === 0xDA) break; if (m !== 0xE1 && m !== 0xE2) out.push(u.subarray(p, p + n)); p += n; }
  out.push(u.subarray(p)); return new Blob(out, {type: 'image/jpeg'});
}
function rawPixels(x) { // PNG-style row filters are undone here
  const src = PDFLib.decodePDFRawStream(x.o).decode(), {w, h, n} = x, row = w * n; let q = x.o.dict.lookup(nm('DecodeParms')); if (q instanceof PDFLib.PDFArray) q = q.lookup(0);
  const get = (k, d) => q?.lookup?.(nm(k))?.asNumber?.() ?? d, pred = get('Predictor', 1); let a = src;
  if (pred >= 10) {
    if (get('Colors', 1) !== n || get('Columns', 1) !== w || src.length < (row + 1) * h) return null; a = new Uint8Array(row * h);
    for (let y = 0; y < h; y++) { const t = src[y * (row + 1)], s = y * (row + 1) + 1, o = y * row; for (let i = 0; i < row; i++) {
      const l = i >= n ? a[o + i - n] : 0, u = y ? a[o + i - row] : 0, c = i >= n && y ? a[o + i - row - n] : 0; let g = 0;
      if (t === 1) g = l; else if (t === 2) g = u; else if (t === 3) g = l + u >> 1; else if (t === 4) { const e = l + u - c, A = Math.abs(e - l), B = Math.abs(e - u), C = Math.abs(e - c); g = A <= B && A <= C ? l : B <= C ? u : c; }
      a[o + i] = src[s + i] + g; } }
  } else if (pred !== 1) return null;
  if (a.length < row * h) return null; const im = new ImageData(w, h), d = im.data; for (let i = 0, j = 0; j < d.length; j += 4, i += n) { d[j] = a[i]; d[j + 1] = a[n === 3 ? i + 1 : i]; d[j + 2] = a[n === 3 ? i + 2 : i]; d[j + 3] = 255; } return im;
}
async function shrinkPicture(x, n, longest) {
  if (x.enc[n] !== undefined) return x.enc[n]; let b;
  try { b = await createImageBitmap(x.kind === 'jpg' ? plainJpg(x.o.contents) : rawPixels(x), {colorSpaceConversion: 'none'}); } catch { return x.enc[n] = null; } // unreadable pictures stay as they are
  const k = Math.min(1, LEVEL[n][0] / 72 * longest / Math.max(b.width, b.height), Math.sqrt(16e6 / (b.width * b.height))), c = newCanvas(b.width * k, b.height * k); half(c, b, b.width, b.height); b.close();
  const u = jpgBytes(c, LEVEL[n][1]), w = c.width, h = c.height; c.width = 1;
  return x.enc[n] = u.length < x.o.contents.length * .95 ? {u, w, h} : null;
}
function half(c, s, w, h) { // halving first keeps small text clean
  while (w > c.width * 2 && h > c.height * 2) { const t = newCanvas(w / 2, h / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); if (s.getContext) s.width = 1; s = t; w = t.width; h = t.height; }
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, c.width, c.height);
}

/* ---- Two ways to write a smaller PDF ---- */
async function keepText(it, n) {
  const x = it.doc.context; let done = 0;
  for (const p of it.pics) {
    const e = await shrinkPicture(p, n, it.longest); if (it.pics.length > 3) jt.state(`Picture ${++done} of ${it.pics.length}`); if (!e) { x.assign(p.ref, p.o); continue; }
    const d = p.o.dict.clone(x); d.set(nm('Width'), PDFLib.PDFNumber.of(e.w)); d.set(nm('Height'), PDFLib.PDFNumber.of(e.h)); d.set(nm('Filter'), nm('DCTDecode')); d.delete(nm('DecodeParms')); if (p.n === 1) d.set(nm('ColorSpace'), nm('DeviceRGB'));
    x.assign(p.ref, PDFLib.PDFRawStream.of(d, e.u));
  }
  return it.doc.save({useObjectStreams: true, updateFieldAppearances: false});
}
async function asPictures(it, n, grey) {
  const d = await PDFLib.PDFDocument.create(), [dpi, q] = LEVEL[n];
  for (let i = 1; i <= it.before.numPages; i++) {
    jt.state(`Page ${i} of ${it.before.numPages}`); const p = await it.before.getPage(i), s = p.getViewport({scale: 1}), vp = p.getViewport({scale: Math.min(dpi / 72, Math.sqrt(16e6 / (s.width * s.height)))}), c = newCanvas(vp.width, vp.height), g = c.getContext('2d', {willReadFrequently: grey});
    await p.render({canvasContext: g, viewport: vp, intent: 'print'}).promise;
    if (grey) { const m = g.getImageData(0, 0, c.width, c.height), a = m.data; for (let j = 0; j < a.length; j += 4) a[j] = a[j + 1] = a[j + 2] = a[j] * .3 + a[j + 1] * .59 + a[j + 2] * .11; g.putImageData(m, 0, 0); }
    const im = await d.embedJpg(jpgBytes(c, q)); c.width = 1; d.addPage([s.width, s.height]).drawImage(im, {x: 0, y: 0, width: s.width, height: s.height}); p.cleanup();
  }
  const t = it.doc.getTitle(); if (t) d.setTitle(t); return d.save();
}
async function squeeze(it, v) {
  const make = n => v.how === 'text' ? keepText(it, n) : asPictures(it, n, v.grey), from = +v.level, limit = v.limit * 1000; let n = from, u = await make(n), fits = !(limit > 0) || u.length <= limit;
  if (it.bytes.length <= limit && u.length >= it.bytes.length) fits = true;
  if (!fits) { let a = from + 1, b = LEVEL.length - 1, best = null; while (a <= b) { const m = a + b >> 1, t = await make(m); if (t.length <= limit) { best = [m, t]; b = m - 1; } else { a = m + 1; if (t.length < u.length) u = t; } } if (best) { [n, u] = best; fits = true; } }
  it.same = u.length >= it.bytes.length * .98; it.out = it.same ? it.bytes : u; it.n = n; it.low = fits ? 0 : it.out.length;
  it.after?.destroy(); it.after = null; it.after = it.same ? null : await view(it.out);
}

async function add(name, u, to = items) {
  let doc, before; const copy = u.slice();
  try { doc = await PDFLib.PDFDocument.load(copy, {updateMetadata: false}); } catch (e) { throw new Error(/encrypt/i.test(e.message) ? `${name} is locked. Open it with the PDF Password Tool first.` : `${name} is not a readable PDF.`); }
  try { before = await view(u); } catch { throw new Error(`${name} is not a readable PDF.`); }
  const {list, signed} = findPictures(doc), longest = Math.max(...doc.getPages().map(p => { const s = p.getSize(); return Math.max(s.width, s.height); }), 100);
  to.push({name, bytes: u, doc, before, pics: list, signed, longest, key: ''});
}
async function samplePdf() {
  const d = await PDFLib.PDFDocument.create(), f = await d.embedFont('Helvetica'), b = await d.embedFont('Helvetica-Bold'), photo = scenePhoto(2600), g = photo.getContext('2d'), m = g.getImageData(0, 0, photo.width, photo.height); let r = 7;
  for (let i = 0; i < m.data.length; i++) if (i % 4 !== 3) { r = r * 16807 % 2147483647; m.data[i] += r % 17 - 8; } g.putImageData(m, 0, 0);
  const im = await d.embedJpg(await (await toBlob(photo, 'image/jpeg', .95)).arrayBuffer());
  for (const [t, l] of [['Trip report', ['We left at five in the morning and reached the valley by noon.', 'The balloon ride took forty minutes. Wind was light.', 'Cost for two people was Rs 18,400 with breakfast.']], ['Second day', ['Rain until ten, then a clear sky for the rest of the day.', 'The lake road is closed for repairs until March.']]]) {
    const p = d.addPage([595, 842]); p.drawText(t, {x: 50, y: 760, size: 34, font: b}); p.drawImage(im, {x: 50, y: 350, width: 495, height: 371}); l.forEach((s, i) => p.drawText(s, {x: 50, y: 310 - i * 24, size: 14, font: f}));
  }
  return d.save();
}

/* ---- Before and after ---- */
async function show() {
  const it = items[at], mine = ++turnNo; if (!it) { $('sum').textContent = 'Add a PDF to begin'; for (const c of ['was', 'now']) $(c).width = $(c).height = 1; $('prev').disabled = $('next').disabled = true; return; }
  const total = it.before.numPages; page = clamp(page, 1, total); $('prev').disabled = page < 2; $('next').disabled = page >= total; $('pn').textContent = `Page ${page} of ${total}`;
  if (it.out) { const d = Math.round((1 - it.out.length / it.bytes.length) * 100); $('sum').textContent = it.same ? `${size(it.bytes.length)}, already as small as this setting can make it` : `${size(it.bytes.length)} to ${size(it.out.length)}, ${d}% smaller`; }
  const w = Math.min(2200, $('was').parentElement.clientWidth * jt.values().zoom / 100 * Math.min(2, devicePixelRatio || 1));
  for (const [id, doc] of [['was', it.before], ['now', it.after || it.before]]) {
    const p = await doc.getPage(page).catch(e => { if (mine === turnNo) throw e; }); if (mine !== turnNo) return; const s = p.getViewport({scale: 1}), vp = p.getViewport({scale: Math.max(50, w) / s.width}), c = newCanvas(vp.width, vp.height); try { await p.render({canvasContext: c.getContext('2d'), viewport: vp, intent: 'print'}).promise; } catch (e) { if (mine === turnNo) throw e; } if (mine !== turnNo) return;
    const o = $(id); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); o.style.width = jt.values().zoom + '%'; c.width = 1;
  }
}
const small = it => base(it.name) + '-small.pdf', pdf = u => new Blob([u], {type: 'application/pdf'});

JT({
  family: 'file', title: 'PDF Compressor', sub: ['Smaller PDFs', 'for forms', 'and email'], go: 'Compress',
  icon: '<path fill="#fff" d="M28 8h46l20 20v30H28z"/><path fill="var(--yellow)" d="M28 62h66v50H28z"/><path fill="none" stroke="var(--coral)" stroke-width="8" d="M61 16v28M48 33l13 13 13-13M61 106V78M48 89l13-13 13 13"/>',
  file: {accept: '.pdf,application/pdf', many: true, title: 'Add PDFs', hint: 'Sample shown. Add one or many.', take: async l => {
    await libsReady(); const old = items, bad = [], fresh = []; for (const f of l) try { await add(f.name, new Uint8Array(await f.arrayBuffer()), fresh); } catch (e) { bad.push(e.message); }
    if (!fresh.length) { $('fname').textContent = old.length === 1 && !sample ? old[0].name : 'Add one or many'; throw new Error(bad[0]); }
    turnNo++; items = fresh; old.forEach(i => { i.before.destroy(); i.after?.destroy(); }); sample = false; at = 0; page = 1; $('fname').textContent = items.length > 1 ? `${items.length} files` : items[0].name; if (bad.length) say(bad.length > 1 ? `${bad.length} files were left out. ${bad[0]}` : bad[0]);
  }},
  start: async () => { try { await libsReady(); await add('trip-report.pdf', await samplePdf()); sample = true; } catch (e) { say(e.message); } },
  stage: '<div class="bench"><div class="told"><b id="sum">Loading</b><div class="flip"><button type="button" class="btn" id="prev" disabled>Back</button><span id="pn"></span><button type="button" class="btn" id="next" disabled>Next</button></div></div><div class="side"><p>Before</p><div id="left" tabindex="0" aria-label="Page before"><canvas id="was" width="1" height="1"></canvas></div></div><div class="side"><p>After</p><div id="right" tabindex="0" aria-label="Page after"><canvas id="now" width="1" height="1"></canvas></div></div></div>',
  tools: [
    ['How to compress', OPT('how', [['text', 'Shrink pictures, keep text'], ['pics', 'Turn pages into pictures']]), HINT('', 'why'), `<div id="greybox">${CHK('grey', 'Grey pages', false)}</div>`],
    ['Strength', SEG('level', [['0', 'Light'], ['2', 'Medium'], ['4', 'Strong']], '2')],
    ['Size limit', TXT('limit', 'Biggest size in KB, if your form has a limit', '', 'number', 'min="1" placeholder="No limit"'), HINT('', 'note')],
    ['Look closer', R('zoom', 'Zoom', 100, 400, 100, '%')],
    ['Files', '<ul class="list" id="files"></ul>']],
  wait: 250,
  sync(v) {
    $('greybox').hidden = v.how !== 'pics'; $('why').textContent = v.how === 'pics' ? 'Best for scans. Text can no longer be selected or searched, and links stop working.' : 'Text stays sharp and selectable. Works when photos or scans make the file big.';
  },
  async make(v) {
    if (!items.length) { await show(); $('files').innerHTML = ''; jt.state('No PDF'); throw new Error('Add a PDF to begin.'); }
    const key = [v.how, v.level, v.limit, v.how === 'pics' && v.grey].join();
    for (const it of items) if (it.key !== key) { it.out = null; await squeeze(it, v); it.key = key; }
    at = Math.min(at, items.length - 1); if (items.some(i => !i.out)) return; const it = items[at], b = items.reduce((s, i) => s + i.out.length, 0);
    const notes = []; if (it.signed) notes.push('This PDF has a digital signature. The smaller copy will not keep it valid, so send the original where the signature matters.');
    if (it.low) notes.push(`The smallest this way is ${size(it.low)}, above your limit. ${v.how === 'text' ? 'Try Turn pages into pictures.' : v.grey ? 'Split the PDF or raise the limit.' : 'Try Grey pages, split the PDF or raise the limit.'}`);
    else if (it.same && v.how === 'text') notes.push(it.pics.length ? 'The pictures inside are already small.' : 'There are no big pictures to shrink in this PDF.'); else if (it.same) notes.push('Pictures of these pages would be bigger than the original, so the original is kept.');
    else if (it.n > 5) notes.push('Quality is low at this size. Check that small text is readable.');
    $('note').textContent = notes.join(' '); $('note').hidden = !notes.length; $('note').classList.toggle('low', !!(it.low || it.signed));
    jt.state(`Total ${size(b)}`); $('files').innerHTML = items.map((i, n) => `<li><span>${esc(i.name)}<br>${size(i.out.length)}${i.low ? ', above limit' : ''}</span><button type="button" class="btn" style="width:auto;margin:0" data-n="${n}" aria-pressed="${n === at}">View</button></li>`).join(''); await show();
  },
  ready() {
    $('prev').onclick = () => { page--; show(); }; $('next').onclick = () => { page++; show(); }; $('files').onclick = e => { const b = e.target.closest('button'); if (b) { at = +b.dataset.n; page = 1; jt.run(); } };
    const l = $('left'), r = $('right'), tie = (a, b) => a.onscroll = () => { if (Math.abs(a.scrollTop - b.scrollTop) > 1) b.scrollTop = a.scrollTop; if (Math.abs(a.scrollLeft - b.scrollLeft) > 1) b.scrollLeft = a.scrollLeft; }; tie(l, r); tie(r, l);
  },
  save: [['This PDF', '', () => { const it = items[at]; if (it.low) say(`This file is ${size(it.out.length)}, above your limit.`); dl(pdf(it.out), small(it)); }],
    ['All PDFs', 'ZIP', async () => dl(await zipFiles(items.map((i, n) => ({name: items.length > 1 ? `${n + 1}-${small(i)}` : small(i), data: i.out}))), 'smaller-pdfs.zip')]]
});
