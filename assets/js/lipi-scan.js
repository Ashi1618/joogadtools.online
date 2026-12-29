/* JoogadTools 1.0.0 */
/* Scans for the Shree-Lipi converter: cleaning, straightening, reading, and marks for unsure words.
   Needs kit.js first. While text is being put together, an unsure word sits between two private marks. */
const OPEN = '\ue010', SHUT = '\ue011', noMarks = t => t.replace(/[\ue010\ue011]/g, '');
/* Turns marked text into clean text and the place of each unsure word. list has one entry for each mark, in order. */
function unmark(text, list) {
  let out = '', at = 0, start = 0; const doubts = []; for (const c of text) { if (c === OPEN) start = out.length; else if (c === SHUT) { const d = list[at++]; if (out.length > start) doubts.push({...d, start, end: out.length}); } else out += c; } return {text: out, doubts};
}

/* Even paper, darker letters: every spot is compared with the paper colour around it */
function cleanPage(c) {
  const g = c.getContext('2d', {willReadFrequently: true}), {width: w, height: h} = c, im = g.getImageData(0, 0, w, h), d = im.data, n = Math.max(12, Math.round(Math.max(w, h) / 60)), cols = Math.ceil(w / n), rows = Math.ceil(h / n), grey = new Uint8Array(w * h); for (let i = 0, p = 0; i < grey.length; i++, p += 4) grey[i] = d[p] * .3 + d[p + 1] * .59 + d[p + 2] * .11;
  const small = newCanvas(cols, rows), sg = small.getContext('2d'), si = sg.createImageData(cols, rows);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const hist = new Uint16Array(256); let count = 0; for (let j = y * n; j < Math.min(h, (y + 1) * n); j += 2) for (let i = x * n; i < Math.min(w, (x + 1) * n); i += 2) { hist[grey[j * w + i]]++; count++; } let v = 255, s = 0; while (v > 0 && (s += hist[v]) < count * .15) v--; si.data.set([v, v, v, 255], (y * cols + x) * 4); }
  /* a block filled with print or a picture has no paper in it, so it borrows from its neighbours */
  const old = si.data.slice(); for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { let m = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (y + j >= 0 && y + j < rows && x + i >= 0 && x + i < cols) m = Math.max(m, old[((y + j) * cols + x + i) * 4]); const k = (y * cols + x) * 4, v = Math.max(old[k], m * .8); si.data[k] = si.data[k + 1] = si.data[k + 2] = v; }
  sg.putImageData(si, 0, 0); const b = newCanvas(w, h), bg = b.getContext('2d', {willReadFrequently: true}); bg.imageSmoothingQuality = 'high'; bg.drawImage(small, 0, 0, cols * n, rows * n); const back = bg.getImageData(0, 0, w, h).data;
  const ink = new Uint32Array(256), part = new Float32Array(w * h); for (let i = 0, p = 0; i < part.length; i++, p += 4) { part[i] = Math.min(1, grey[i] / Math.max(40, back[p])); ink[Math.round(part[i] * 255)]++; }
  let low = 0, s = 0; while (low < 140 && (s += ink[low]) < part.length * .01) low++; low /= 255; for (let i = 0, p = 0; i < part.length; i++, p += 4) d[p] = d[p + 1] = d[p + 2] = clamp((part[i] - low) / (.9 - low), 0, 1) * 255; g.putImageData(im, 0, 0); b.width = 1; return c;
}
/* The angle at which the lines of text stand out best, from -10 to 10 degrees */
function tilt(c) {
  const k = Math.min(1, 900 / Math.max(c.width, c.height)), s = newCanvas(c.width * k, c.height * k), g = s.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); const {width: w, height: h} = s, d = g.getImageData(0, 0, w, h).data, pts = []; let sum = 0; for (let p = 0; p < d.length; p += 4) sum += d[p + 1]; const cut = sum / (w * h) * .72;
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) if (d[(y * w + x) * 4 + 1] < cut) pts.push(x - w / 2, y - h / 2); if (pts.length < 400 || pts.length > w * h) return 0;
  const score = a => { const sn = Math.sin(a * Math.PI / 180), cs = Math.cos(a * Math.PI / 180), mid = Math.ceil(Math.hypot(w, h) / 2), bins = new Float64Array(mid * 2 + 2); for (let i = 0; i < pts.length; i += 2) bins[Math.round(pts[i + 1] * cs - pts[i] * sn) + mid]++; let v = 0; for (let i = 1; i < bins.length; i++) v += (bins[i] - bins[i - 1]) ** 2; return v; };
  let best = 0, top = score(0) * 1.02; for (let a = -10; a <= 10; a += .5) { const v = score(a); if (v > top) { top = v; best = a; } } for (let a = best - .4, e = best + .41; a < e; a += .1) { const v = score(a); if (v > top) { top = v; best = a; } } return Math.abs(best) < .25 ? 0 : best;
}
function rotate(c, deg) { const a = -deg * Math.PI / 180, sn = Math.abs(Math.sin(a)), cs = Math.abs(Math.cos(a)), o = newCanvas(c.width * cs + c.height * sn, c.width * sn + c.height * cs), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high'; g.translate(o.width / 2, o.height / 2); g.rotate(a); g.drawImage(c, -c.width / 2, -c.height / 2); return o; }
function tidyScan(c, o) { if (o.clean) c = cleanPage(c); if (o.straight) { const a = tilt(c); if (a) c = rotate(c, a); } return c; }

/* Table lines make the reader skip whole rows, so long thin lines are painted white first */
function dropLines(c) {
  const g = c.getContext('2d'), {width: w, height: h} = c, im = g.getImageData(0, 0, w, h), p = new Uint32Array(im.data.buffer), dark = new Uint8Array(w * h), kill = []; for (let i = 0; i < p.length; i++) dark[i] = (p[i] & 255) + (p[i] >> 8 & 255) + (p[i] >> 16 & 255) < 420 ? 1 : 0;
  const wide = w * .2, tall = Math.max(60, h * .03), off = 8; let run;
  for (let y = 0; y < h; y++) { run = 0; for (let x = 0; x <= w; x++) if (x < w && dark[y * w + x]) run++; else { if (run > wide) for (let k = x - run; k < x; k++) kill.push(y * w + k); run = 0; } }
  if (kill.length) for (let x = 0; x < w; x++) { run = 0; for (let y = 0; y <= h; y++) { // upright lines only matter in a table, and a lone 1 looks like one
    const i = y * w + x; if (y < h && dark[i] && !((x >= off && dark[i - off]) && (x + off < w && dark[i + off]))) run++; else { if (run > tall) { let near = 0; for (let k = y - run; k < y; k++) if (x >= off && dark[k * w + x - off] || x + off < w && dark[k * w + x + off]) near++; if (near < run * .25) for (let k = y - run; k < y; k++) kill.push(k * w + x); } run = 0; } } }
  for (const i of kill) p[i] = 0xffffffff; if (kill.length) g.putImageData(im, 0, 0);
}

/* English is always read too. For Hindi it must come first: with the Hindi reader in first place the digit 1 is left out of almost every number. */
let reader, readerLang = '';
/* A number has no dictionary to check it, so it must be read with more certainty than a word */
const unsure = w => w.confidence < (/[\d०-९]/.test(w.text) ? 92 : 72) && /[\p{L}\p{N}]/u.test(w.text);
async function ocr(canvas, note, {line = false, lang = 'hin', mode = '3'} = {}) {
  await lib('https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js'); const fail = () => { reader = null; throw new Error('The text reader did not load. Check your connection and try again.'); };
  const key = lang === 'eng' ? 'eng' : lang === 'hin' ? 'eng+hin' : `${lang}+eng`; if (reader && readerLang !== key) { const old = reader; reader = null; await (await old).terminate(); } readerLang = key;
  reader ||= Tesseract.createWorker(key.split('+'), 1, {logger: m => jt.state(m.status === 'recognizing text' ? `${ocr.note} ${Math.round(m.progress * 100)}%` : 'Loading reader')}).catch(fail);
  ocr.note = note; const job = await reader, c = newCanvas(canvas.width, canvas.height); c.getContext('2d').drawImage(canvas, 0, 0); if (!line) dropLines(c); await job.setParameters({tessedit_pageseg_mode: line ? '7' : mode}); const r = (await job.recognize(c)).data, list = [], words = (r.words || []).filter(w => w.text.trim()).map(w => { const b = w.bbox, l = w.line?.bbox || b; return {t: w.text, x0: b.x0 / c.width, x1: b.x1 / c.width, y0: Math.min(b.y0, l.y0) / c.height, y1: Math.max(b.y1, l.y1) / c.height}; }); let text = '', at = 0;
  for (const w of r.words || []) { const i = r.text.indexOf(w.text, at); if (i < 0 || !w.text) continue; const b = w.bbox, bad = unsure(w); text += r.text.slice(at, i) + (bad ? OPEN + w.text + SHUT : w.text); at = i + w.text.length; if (bad) list.push({sure: w.confidence, box: [b.x0 / c.width, b.y0 / c.height, b.x1 / c.width, b.y1 / c.height]}); }
  c.width = 1; return {text: (text + r.text.slice(at)).replace(/\n{3,}/g, '\n\n').trim(), sure: r.confidence, list, words};
}
/* Keeps a page as a picture for the side-by-side view */
async function keepPage(c, pages) { const k = Math.min(1, 1800 / Math.max(c.width, c.height)), s = newCanvas(c.width * k, c.height * k), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); pages.push({url: URL.createObjectURL(await toBlob(s, 'image/jpeg', .85)), w: s.width, h: s.height}); s.width = 1; return pages.length - 1; }
