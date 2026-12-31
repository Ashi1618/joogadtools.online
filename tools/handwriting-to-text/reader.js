/* JoogadTools 1.0.0 */
/* Handwriting to Text: cleans and straightens a photo, removes notebook lines and reads the words.
   Needs js/tool-kit.js first. Everything lives in window.JTRead. */
(() => {
'use strict';
const {clamp, lib, newCanvas} = JTKit;

/* An unsure word sits between two private marks while the text is put together */
const OPEN = '\ue010', SHUT = '\ue011';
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

/* ---- Printed lines: {axis, a0, a1, at(a)}. Axis h runs from left to right, axis v from top to bottom. ---- */
const mid = l => { const b = [...l].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
function masks(c) { // marks every place that is darker than the places close by
  const w = c.width, h = c.height, d = c.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, g = new Float32Array(w * h), S = new Float64Array((w + 1) * (h + 1)), thin = new Uint8Array(w * h), r = clamp(Math.round(w / 200), 4, 12);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { const k = y * w + x, v = g[k] = .299 * d[k * 4] + .587 * d[k * 4 + 1] + .114 * d[k * 4 + 2]; s += v; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s; } }
  const mean = (x, y, r) => { const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), e = Math.max(0, y - r), f = Math.min(h, y + r + 1); return (S[f * (w + 1) + b] - S[e * (w + 1) + b] - S[f * (w + 1) + a] + S[e * (w + 1) + a]) / ((b - a) * (f - e)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; thin[k] = mean(x, y, r) - g[k] > 14 ? 1 : 0; }
  return {w, h, thin};
}
/* Smooth height of a row of points: a short straight fit around every place */
function smooth(p, wide) { return a => { let lo = 0, hi = p.length; const from = a - wide * 3; while (lo < hi) { const m = lo + hi >> 1; p[m].a < from ? lo = m + 1 : hi = m; } let n = 0, x = 0, y = 0, xx = 0, xy = 0; for (let i = lo; i < p.length && p[i].a <= a + wide * 3; i++) { const t = p[i].a - a, k = Math.exp(-t * t / (2 * wide * wide)); n += k; x += k * t; y += k * p[i].b; xx += k * t * t; xy += k * t * p[i].b; } if (n < 1e-9) return p.reduce((m, q) => Math.abs(q.a - a) < Math.abs(m.a - a) ? q : m).b; const D = n * xx - x * x; return D > n * n * wide * .05 ? (y * xx - x * xy) / D : y / n; }; }
/* Leaves out short jumps, where a stamp, a dot or a letter touches the line */
function calm(p) { const l = p.filter((_, i) => i % 5 === 0 || i === p.length - 1), n = 8; return l.map((q, i) => { const r = Math.min(n, i, l.length - 1 - i), m = l.slice(i - r, i + r + 1).map(s => s.b); return {a: q.a, b: mid(m)}; }).slice(4, -4); } // the ends are left out, because they often touch something else
/* Follows every thin line from left to right, also where it goes up and down. get(a, b) reads the mask. */
function rules(get, W, H, axis) {
  const thick = Math.max(6, Math.round(Math.max(W, H) * .007)), done = []; let live = [];
  for (let a = 0; a < W; a++) {
    const runs = []; for (let b = 0; b < H; b++) if (get(a, b)) { const s = b; while (b < H && get(a, b)) b++; if (b - s <= thick) runs.push({b: (s + b - 1) / 2, used: false}); }
    live.sort((p, q) => q.p.length - p.p.length); const next = []; for (const t of live) { const gap = a - t.a, want = t.b + t.k * gap; let best = null, far = 1.6 + .3 * gap; for (const r of runs) if (!r.used && Math.abs(r.b - want) < far) { far = Math.abs(r.b - want); best = r; } if (best) { best.used = true; t.k = clamp(t.k + .12 * ((best.b - t.b) / gap - t.k), -1.1, 1.1); t.b = best.b; t.a = a; t.p.push({a, b: best.b}); next.push(t); } else if (gap < 14) next.push(t); else if (t.p.length > 24) done.push(t); }
    for (const r of runs) if (!r.used) next.push({a, b: r.b, k: 0, p: [{a, b: r.b}]}); live = next;
  }
  let l = [...done, ...live].map(t => t.p).filter(p => p.length > 24 && p.length > .78 * (p.at(-1).a - p[0].a)).sort((p, q) => p[0].a - q[0].a);
  for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) { if (i === j || !l[i] || !l[j]) continue; const p = l[i].at(-1), q = l[j][0], gap = q.a - p.a; if (gap > 0 && gap < W * .05 && Math.abs(q.b - p.b) < 4 + .5 * gap) { l[i] = [...l[i], ...l[j]]; l[j] = null; j = -1; } }
  return l.filter(p => p && p.at(-1).a - p[0].a > W * .1).map(calm).map(p => ({axis, kind: 'rule', a0: p[0].a, a1: p.at(-1).a, at: smooth(p, 9)}));
}
function printed(c) { const {w, h, thin} = masks(c); return [...rules((a, b) => thin[b * w + a], w, h, 'h'), ...rules((a, b) => thin[a * w + b], h, w, 'v')]; }
/* Notebook lines: a thin line is wiped only where no letter touches it, so letters that stand on the line stay whole.
   Letters hide parts of a line, so each line is followed in both directions from a part that is clear. */
function unline(c) {
  const k = Math.min(1, 1400 / Math.max(c.width, c.height)), s = newCanvas(c.width * k, c.height * k), q = s.getContext('2d', {willReadFrequently: true}); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, s.width, s.height);
  const parts = printed(s); if (!parts.length) return c;
  const g = c.getContext('2d', {willReadFrequently: true}), {width: w, height: h} = c, im = g.getImageData(0, 0, w, h), d = im.data, f = c.width / s.width, most = Math.max(7, Math.max(w, h) * .006);
  for (const axis of ['h', 'v']) {
    const H = axis === 'h', A = H ? w : h, B = H ? h : w, i = (a, b) => (H ? b * w + a : a * w + b) * 4, done = [];
    for (const l of parts.filter(p => p.axis === axis).sort((p, q) => q.a1 - q.a0 - p.a1 + p.a0)) {
      const mid = Math.round((l.a0 + l.a1) / 2 * f), slope = (l.at(l.a1) - l.at(l.a0)) / (l.a1 - l.a0); if (Math.abs(slope) > .06 || done.some(m => m[mid] !== undefined && Math.abs(m[mid] - l.at(mid / f) * f) < 8)) continue;
      const path = {}, runs = []; let seen = 0, first = mid, last = mid; for (const step of [1, -1]) {
        let y = l.at(mid / f) * f, miss = 0, k = slope; for (let a = step > 0 ? mid : mid - 1; a >= 0 && a < A && miss < 45 * f; a += step) {
          y += k * step; const b = Math.round(y); let paper = 0; for (const o of [-9, -7, -5, 5, 7, 9]) { const z = Math.round(b + o * f); if (z >= 0 && z < B) paper = Math.max(paper, d[i(a, z) + 1]); } const dark = z => z >= 0 && z < B && d[i(a, z) + 1] < paper - 10, o = [0, -1, 1, -2, 2, -3, 3].find(o => dark(b + o));
          if (o === undefined) { miss++; continue; } miss = 0; seen++; if (step > 0) last = a; else first = a; let e = b + o, n = e; while (dark(e - 1) && b - e < 60) e--; while (dark(n + 1) && n - b < 60) n++; const size = n - e + 1; path[a] = y; runs.push([a, e, size]);
          if (size <= most) { const off = clamp((e + n) / 2 - y, -2, 2); y += off * .12; k = clamp(k + off * step * .0004, -.07, .07); }
        }
      }
      const thick = runs.map(r => r[2]).sort((x, y) => x - y)[runs.length * .3 | 0]; done.push(path);
      /* The top line of Hindi words also looks like a ruled line, but it has gaps between the words */
      if (last - first < A * .45 || seen < (last - first) * .94 || thick > most) continue;
      for (const [a, e, n] of runs) if (n <= thick + 2) { const from = [i(a, Math.max(0, e - 2)), i(a, Math.min(B - 1, e + n + 1))].sort((x, y) => d[y + 1] - d[x + 1])[0]; for (let y = Math.max(0, e - 1); y <= Math.min(B - 1, e + n); y++) for (let m = 0; m < 3; m++) d[i(a, y) + m] = d[from + m]; }
    }
  }
  g.putImageData(im, 0, 0); return c;
}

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

window.JTRead = {tidyScan, unline, ocr, unmark};
})();
