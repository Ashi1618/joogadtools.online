/* JoogadTools 1.0.0 */
/* All sizes on paper are in mm. Every photo keeps its outline, so a page can be drawn again at any size straight from the photo. */
const MM = {a4: [210, 297], a5: [148, 210], letter: [215.9, 279.4], legal: [215.9, 355.6]}, CARD = [85.6, 54], SMALL = 1600;
/* [share of the chosen print quality, JPG quality], biggest file first. A size limit walks down this list. */
const LEVEL = [[1, .92], [1, .84], [.85, .8], [.72, .75], [.6, .68], [.5, .58], [.42, .5], [.35, .42], [.28, .35]];
let items = [], sample = false, cur = 0, view = 'edge', hold = null, pickId = 0, pts = [], shown = null, drag = null, box = null, nextId = 1, moving = null, made = null, frame = 0, busy = false, hiding = false, wipe = .5;
const it = () => items[cur], g2 = c => c.getContext('2d', {willReadFrequently: true}), mm2px = (m, d) => m / 25.4 * d;

/* ---- Photos ---- */
function spin(c, q) { q = (q % 4 + 4) % 4; if (!q) return c; const o = newCanvas(q % 2 ? c.height : c.width, q % 2 ? c.width : c.height), g = o.getContext('2d'); g.translate(o.width / 2, o.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(c, -c.width / 2, -c.height / 2); return o; }
function shrink(c, most) { while (Math.max(c.width, c.height) > most) { const k = Math.max(.5, most / Math.max(c.width, c.height)), o = newCanvas(c.width * k, c.height * k), g = g2(o); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, o.width, o.height); c = o; } return c; }
async function add(file) { const c = await readImage(file), small = shrink(c, SMALL); items.push({id: nextId++, name: file.name, file, w: c.width, h: c.height, turn: 0, small, o: Flat.whole(), sure: '', mode: '', net: null, touched: false, hide: [], rev: 0, past: [], next: [], enc: {}}); thumb(small); if (small !== c) c.width = c.height = 1; }
/* Black boxes are painted on the photo itself, before anything is made from it. So what is under them is in no file, and they stay in place when the page is turned or straightened. */
function blot(c, list) { const g = c.getContext('2d'), w = c.width, h = c.height; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = g.strokeStyle = '#000'; g.lineWidth = Math.max(1.5, Math.max(w, h) / 700); g.lineJoin = 'round'; for (const l of list) { g.beginPath(); l.forEach(p => g.lineTo(p.x * w, p.y * h)); g.closePath(); g.fill(); g.stroke(); } return c; }
function pic(x) { if (!x.hide.length) return x.small; if (x.inked?.s !== x.small || x.inked.h !== x.hide) { const c = newCanvas(x.small.width, x.small.height); g2(c).drawImage(x.small, 0, 0); x.inked = {s: x.small, h: x.hide, c: blot(c, x.hide)}; } return x.inked.c; }
async function full(x) { return blot(spin(await readImage(x.file), x.turn), x.hide); }
const inside = (l, p) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > p.y !== l[j].y > p.y && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) on = !on; return on; };
const sizeNow = x => Flat.sizeOf(x.o, ...(x.turn % 2 ? [x.h, x.w] : [x.w, x.h]));
function find(x, mode) { const r = Flat.detect(x.small, mode === 'card'); Object.assign(x, {o: r.o, sure: r.sure, mode, net: null, touched: false}); x.rev++; }

/* ---- Changes by hand, with undo ---- */
const snap = x => ({turn: x.turn, o: structuredClone(x.o), net: x.net, hide: x.hide, sure: x.sure, touched: x.touched});
function back(x, s) { if (s.turn !== x.turn) x.small = spin(x.small, s.turn - x.turn); Object.assign(x, s); x.rev++; pickId = 0; pts = []; }
function keep(x, s) { x.past.push(s); if (x.past.length > 60) x.past.shift(); x.next = []; x.rev++; jt.changed(); }
function edit(fn) { const x = it(); if (!x) return; const s = snap(x); try { fn(x); if (!Flat.good(x.o)) throw new Error('The edges would cross each other there. The last good position is back.'); } catch (e) { back(x, s); say(e.message); paint(); return; } keep(x, s); }
function step(from, to) { const x = it(); if (!x?.[from].length) return; x[to].push(snap(x)); back(x, x[from].pop()); jt.changed(); }
function turn(x) {
  const r = p => ({x: 1 - p.y, y: p.x}), [a, b, c, d] = x.o.c, [T, R, B, L] = x.o.s, flip = s => ({fine: s.fine && [...s.fine].reverse(), pts: s.pts.map(p => ({t: 1 - p.t, o: p.o})).reverse()}), neg = s => ({fine: s.fine && s.fine.map(v => -v), pts: s.pts.map(p => ({t: p.t, o: -p.o}))});
  x.o = {c: [d, a, b, c].map(r), s: [flip(L), neg(T), flip(R), neg(B)]}; x.small = spin(x.small, 1); x.turn = (x.turn + 1) % 4; x.hide = x.hide.map(l => l.map(r));
  if (x.net) { const f = x.net, n = {n: f.m, m: f.n, a: new Float32Array(f.a.length)}; for (let j = 0; j < n.m; j++) for (let i = 0; i < n.n; i++) { const k = (j * n.n + i) * 2, q = ((n.n - 1 - i) * f.n + j) * 2; n.a[k] = -f.a[q + 1]; n.a[k + 1] = f.a[q]; } x.net = n; }
}

/* ---- From a place on the finished page back to the photo ---- */
function path(x, v, plain) {
  const map = Flat.pageMap(x.o), t = x.o.c.every(p => Math.min(p.x, 1 - p.x) < .002 && Math.min(p.y, 1 - p.y) < .002) ? 0 : v.mode === 'card' ? .004 : .0015, flat = (a, b) => map(t + (1 - 2 * t) * a, t + (1 - 2 * t) * b);
  if (plain) return flat; const w = v.auto && v.mode !== 'card' ? x.warp : null, f = x.net;
  return (a, b) => {
    if (f) [a, b] = Flat.moved(f, a, b);
    if (w) { if (w.net) [a, b] = Flat.moved(w.net, a, b); const X = a * (w.w - 1), Y = b * (w.h - 1); for (const {r, map: m} of w.list) if (X >= r.x0 && X <= r.x1 && Y >= r.y0 && Y <= r.y1) { const p = m(X, Y); if (Math.abs(p.x - X) + Math.abs(p.y - Y) >= .015) { a = p.x / (w.w - 1); b = p.y / (w.h - 1); break; } } }
    return flat(a, b);
  };
}
async function readLines(x, v) { // looks for tables, boxes and rows of text that are still crooked
  const key = JSON.stringify(x.o); if (!v.auto || v.mode === 'card' || x.warp?.key === key) return; const [sw, sh] = Flat.sizeOf(x.o, x.small.width, x.small.height), k = Math.min(1.2, 1500 / Math.max(sw, sh)), c = await Flat.render(x.small, path(x, v, true), Math.max(40, Math.round(sw * k)), Math.max(40, Math.round(sh * k)));
  let r = {list: [], tables: 0, lines: 0, boxes: 0, codes: 0}; try { r = Flat.contentWarps(c); } catch (e) { console.error(e); } x.warp = {...r, key, w: c.width, h: c.height};
  try { const s = await Level.all(drawer({...x, net: null}, v), Flat.net(sw, sh), 4, 3); if (s) Object.assign(x.warp, {net: s.net, bent: s.count}); } catch (e) { console.error(e); }
}
/* Gives a function that draws the page with one more net in front, big enough to read its lines */
function drawer(x, v) { const [a, b] = Flat.sizeOf(x.o, x.small.width, x.small.height), k = Math.min(1.2, 1400 / Math.max(a, b)), p = path({...x, net: null}, v), w = Math.max(40, Math.round(a * k)), h = Math.max(40, Math.round(b * k)); return net => Flat.render(x.small, (u, t) => p(...Flat.moved(net, u, t)), w, h); }
const netOf = x => x.net || Flat.net(...sizeNow(x));
async function level(q) { // q: the place that was clicked, or nothing for the whole page
  const x = it(), v = jt.values(); if (!x || busy) return; busy = true; $('level').disabled = true; const s = snap(x), rev = x.rev; let done = false;
  try { const r = q ? await Level.one(drawer(x, v), netOf(x), q.x, q.y) : await Level.all(drawer(x, v), netOf(x), 6); if (x !== it() || x.rev !== rev) return true; if (q && !r) return false; done = true; if (!r || r.changed === false) say(q ? 'This line is already straight.' : 'All lines that were found are straight.'); else { x.net = r.net; keep(x, s); } } catch (e) { done = true; say(e.message); } finally { busy = false; $('level').disabled = false; } return done;
}

/* ---- Reading the text ---- */
const textKey = (x, v) => [x.rev, v.mode, v.auto, v.lang].join(), textOf = (x, v) => x?.text?.key === textKey(x, v) ? x.text : null;
async function readText(list, v) {
  for (const [i, x] of list.entries()) { if (textOf(x, v)) continue; const key = textKey(x, v); await readLines(x, v); const c = sheets(v).flatMap(s => s.cells).find(c => c.it === x), dpi = Math.min(300, 3300 / Math.max(c.w, c.h) * 25.4), photo = await full(x), o = await cell(c, {...v, look: 'grey', even: true}, dpi, photo); photo.width = 1; Level.wipe(o); const r = await ocr(o, list.length > 1 ? `Reading page ${i + 1} of ${list.length}` : 'Reading', {lang: v.lang}); o.width = 1; x.text = {key, text: noMarks(r.text), words: r.words, sure: r.sure}; }
}
async function readAll(v) { if (busy) throw new Error('Please wait until the last step is ready.'); if (!items.length) throw new Error('Add a photo to begin.'); busy = true; $('read').disabled = true; try { await readText(items, v); } finally { busy = false; $('read').disabled = false; } }
const allText = v => items.map((x, i) => (items.length > 1 ? `Page ${i + 1}\n\n` : '') + (textOf(x, v)?.text || '')).join('\n\n\n');

/* ---- Where every photo goes on paper ---- */
function sheets(v) {
  const m = v.margin, out = [];
  if (v.mode === 'card') { const [W, H] = MM[v.paper] || MM.a4, k = +v.big; for (let i = 0; i < items.length; i += 2) { const two = items.slice(i, i + 2).map(x => { const [a, b] = sizeNow(x), [w, h] = a >= b ? CARD : [CARD[1], CARD[0]]; return {x, w: w * k, h: h * k}; }), gap = 12, all = two.reduce((s, c) => s + c.h, 0) + gap * (two.length - 1); let y = v.where === 'top' ? 20 : (H - all) / 2; out.push({W, H, cells: two.map(c => { const r = {it: c.x, w: c.w, h: c.h, x: (W - c.w) / 2, y}; y += c.h + gap; return r; })}); } return out; }
  for (const x of items) {
    const [a, b] = sizeNow(x); if (v.paper === 'same') { const k = 297 / Math.max(a, b); out.push({W: a * k, H: b * k, cells: [{it: x, x: 0, y: 0, w: a * k, h: b * k}]}); continue; }
    let [W, H] = MM[v.paper]; if (a > b) [W, H] = [H, W]; const bw = W - m * 2, bh = H - m * 2, fill = v.fit === 'fill' || v.fit === 'auto' && Math.abs(Math.log(a / b / (bw / bh))) < .15, k = Math.min(bw / a, bh / b), w = fill ? bw : a * k, h = fill ? bh : b * k; out.push({W, H, cells: [{it: x, x: (W - w) / 2, y: (H - h) / 2, w, h}]});
  }
  return out;
}
const tone = v => ({look: v.look, shadow: v.even && v.mode !== 'card' ? .7 : 0, dark: v.dark / 100});
const keyOf = (x, v) => [x.rev, v.mode, v.auto, v.look, v.even, v.dark].join();
const bare = x => { const H = Flat.homography(x.o.c); return (a, b) => Flat.project(H, a, b); }; // the page as the camera saw it, only pulled into a rectangle
async function cell(c, v, dpi, photo, raw) { // one photo, flat and clean, at this many dots per inch
  const w = Math.max(8, Math.round(mm2px(c.w, dpi))), h = Math.max(8, Math.round(mm2px(c.h, dpi))), o = raw ? await Flat.render(photo, bare(c.it), w, h) : Flat.tidy(await Flat.render(photo, path(c.it, v), w, h), tone(v));
  if (v.mode === 'card') { const g = o.getContext('2d'), r = Math.min(w, h) * .059; g.fillStyle = '#fff'; g.beginPath(); g.rect(0, 0, w, h); g.roundRect(0, 0, w, h, r); g.fill('evenodd'); }
  return o;
}
async function draft(s, v, long, raw) { const d = long / Math.max(s.W, s.H) * 25.4, o = newCanvas(mm2px(s.W, d), mm2px(s.H, d)), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); for (const c of s.cells) g.drawImage(await cell(c, v, d, pic(c.it), raw), mm2px(c.x, d), mm2px(c.y, d), mm2px(c.w, d), mm2px(c.h, d)); return o; }

/* ---- Files ---- */
/* Dots per inch that are worth saving: a small photo does not get sharper by more dots */
function dots(c, v, n) { const [a, b] = sizeNow(c.it), most = Math.max(a / c.w, b / c.h) * 25.4 * 1.4; return Math.max(50, Math.min(+v.dpi * LEVEL[n][0], most)); }
async function packBits(o) { const {width: w, height: h} = o, d = g2(o).getImageData(0, 0, w, h).data, row = (w + 7) >> 3, u = new Uint8Array((row + 1) * h); let last = new Uint8Array(row); for (let y = 0, k = 0; y < h; y++) { const now = new Uint8Array(row); for (let x = 0; x < w; x++, k += 4) if (d[k] > 127) now[x >> 3] |= 128 >> (x & 7); const p = y * (row + 1); u[p] = 2; for (let i = 0; i < row; i++) u[p + 1 + i] = now[i] - last[i]; last = now; } return {w, h, bits: 1, data: new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())}; }
async function encode(c, v, n) {
  const x = c.it, key = [keyOf(x, v), c.w.toFixed(1), c.h.toFixed(1), v.dpi].join(); if (x.encKey !== key) { x.enc = {}; x.encKey = key; } if (x.enc[n]) return x.enc[n];
  const dpi = dots(c, v, n), [sw] = Flat.sizeOf(x.o, x.small.width, x.small.height), little = sw >= mm2px(c.w, dpi), photo = little ? pic(x) : await full(x), o = await cell(c, v, dpi, photo); if (!little) photo.width = 1;
  const e = v.look === 'bw' && window.CompressionStream ? await packBits(o) : {w: o.width, h: o.height, data: new Uint8Array(await (await toBlob(o, 'image/jpeg', LEVEL[n][1])).arrayBuffer())}; o.width = 1; if (x.encKey === key) x.enc[n] = e; return e;
}
async function pdfAt(list, v, n) { let i = 0; const k = 72 / 25.4, pages = []; for (const s of list) { const cells = []; for (const c of s.cells) { if (items.length > 1) jt.state(`Page ${++i} of ${items.length}`); cells.push({x: c.x * k, y: c.y * k, w: c.w * k, h: c.h * k, pic: await encode(c, v, n)}); } pages.push({W: s.W * k, H: s.H * k, cells, words: v.search ? s.cells.flatMap(c => (textOf(c.it, v)?.words || []).map(w => ({t: w.t, x: (c.x + w.x0 * c.w) * k, y: (c.y + w.y0 * c.h) * k, w: (w.x1 - w.x0) * c.w * k, h: (w.y1 - w.y0) * c.h * k}))) : []}); } return writePdf(pages, name(v), false); }
async function sheetAt(s, v, n, type) { // a picture of one sheet, with its real size written in the file
  const c0 = s.cells[0], dpi = Math.max(...s.cells.map(c => dots(c, v, n))), o = newCanvas(mm2px(s.W, dpi), mm2px(s.H, dpi)), g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height);
  for (const c of s.cells) { const photo = await full(c.it); g.drawImage(await cell(c, v, dpi, photo), Math.round(mm2px(c.x, dpi)), Math.round(mm2px(c.y, dpi)), c0.w === s.W ? o.width : Math.round(mm2px(c.w, dpi)), c0.h === s.H ? o.height : Math.round(mm2px(c.h, dpi))); photo.width = 1; }
  return density(await toBlob(o, type, LEVEL[n][1]), o.width / (s.W / 25.4), type);
}
async function density(blob, dpi, type) {
  const a = new Uint8Array(await blob.arrayBuffer()), v = new DataView(a.buffer); if (type === 'image/jpeg') { if (a[6] === 74 && a[7] === 70) { a[13] = 1; v.setUint16(14, Math.round(dpi)); v.setUint16(16, Math.round(dpi)); } return new Blob([a], {type}); }
  const b = new Uint8Array(21), w = new DataView(b.buffer); w.setUint32(0, 9); b.set([112, 72, 89, 115], 4); w.setUint32(8, Math.round(dpi / .0254)); w.setUint32(12, Math.round(dpi / .0254)); b[16] = 1; let c = ~0; for (let i = 4; i < 17; i++) c = CRC[(c ^ b[i]) & 255] ^ c >>> 8; w.setUint32(17, ~c >>> 0); return new Blob([a.subarray(0, 33), b, a.subarray(33)], {type}); // straight after the first block
}
/* The best result that stays under the limit */
async function under(v, make) {
  const limit = v.limit * 1000; let blob = await make(0), n = 0; if (!(limit > 0) || blob.size <= limit) return {blob, n};
  let a = 1, b = LEVEL.length - 1, best = null; while (a <= b) { const m = a + b >> 1, t = await make(m); if (t.size <= limit) { best = {blob: t, n: m}; b = m - 1; } else { a = m + 1; blob = t; } }
  if (!best) throw new Error(`The smallest this file can be is ${size(blob.size)}. Raise the limit, try Black and white, or use fewer pages.`); return best;
}
const name = v => v.called.trim().replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\.pdf$/i, '') || 'scan';
async function pdf(v) { if (v.search) await readAll(v); const key = JSON.stringify([items.map(x => [x.id, x.rev]), v]); if (made?.key !== key) made = {key, ...await under(v, n => pdfAt(sheets(v), v, n))}; told(v, made); return made.blob; }
function told(v, r) { jt.state(`${sheets(v).length} ${sheets(v).length > 1 ? 'pages' : 'page'}, ${size(r.blob.size)}`); $('cut').hidden = !r.n; $('cut').textContent = r.n > 5 ? 'Quality was lowered a lot to fit the limit. Check that the text is readable.' : 'Quality was lowered a little to fit the limit.'; }
const sheetNow = v => sheets(v)[v.mode === 'card' ? cur >> 1 : cur];

/* ---- The picture in the middle ---- */
const COLOUR = k => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim();
function place(w, h) { const r = $('view').getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), c = $('out'); c.width = Math.round(r.width * d); c.height = Math.round(r.height * d); const pad = 22, k = Math.min((r.width - pad * 2) / w, (r.height - pad * 2) / h); box = {k, x: (r.width - w * k) / 2, y: (r.height - h * k) / 2, w, h}; const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, r.width, r.height); g.imageSmoothingQuality = 'high'; return g; }
const handles = o => { const H = Flat.homography(o.c); return [...o.c.map((p, i) => ({p, c: i})), ...o.s.flatMap((s, i) => s.pts.map((q, n) => ({p: Flat.onSide(H, i, q.t, q.o), s: i, n})))]; };
function paint() {
  const x = it(); $('out').setAttribute('aria-label', view === 'cmp' ? 'Photo on the left, scan on the right. Use the left and right arrow keys to move the line.' : view === 'edge' ? 'Photo with the page edges. Use [ and ] to choose a point, arrow keys to move it and Delete to remove it.' : 'Finished page');
  $('text').hidden = view !== 'text'; if (view === 'text') { const t = textOf(x, jt.values()); $('text').value = t ? t.text || 'No text was found on this page.' : ''; return; }
  if (!x) { const g = place(1, 1); g.clearRect(0, 0, 9999, 9999); return; }
  if (view === 'edge') {
    const s = pic(x), g = place(s.width, s.height), b = box, at = p => [b.x + p.x * b.w * b.k, b.y + p.y * b.h * b.k]; g.drawImage(s, b.x, b.y, b.w * b.k, b.h * b.k);
    const line = Flat.outline(x.o, at);
    const shade = new Path2D(); shade.rect(b.x, b.y, b.w * b.k, b.h * b.k); shade.addPath(line); g.fillStyle = COLOUR('ink') + '80'; g.fill(shade, 'evenodd'); const bad = !Flat.good(x.o);
    g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(line); g.strokeStyle = bad ? '#d0021b' : COLOUR('ink'); g.lineWidth = 2.5; g.stroke(line);
    handles(x.o).forEach((q, i) => { const [a, c] = at(q.p); g.beginPath(); if (q.c !== undefined) g.arc(a, c, 10, 0, TAU); else g.rect(a - 7, c - 7, 14, 14); g.fillStyle = i === pickId && document.activeElement === $('out') || drag?.i === i ? COLOUR('coral') : q.c !== undefined ? COLOUR('yellow') : '#fff'; g.fill(); g.strokeStyle = COLOUR('ink'); g.lineWidth = 2.5; g.stroke(); });
  } else if (shown) {
    const g = place(shown.c.width, shown.c.height), b = box; g.fillStyle = '#0002'; g.fillRect(b.x + 5, b.y + 5, b.w * b.k, b.h * b.k); g.drawImage(shown.c, b.x, b.y, b.w * b.k, b.h * b.k);
    if (pts.length) { const q = pts.map(p => toView(p)); g.strokeStyle = COLOUR('ink'); g.lineWidth = 2.5; g.beginPath(); q.forEach(p => g.lineTo(...p)); g.stroke(); q.forEach(p => { g.beginPath(); g.arc(...p, 6, 0, TAU); g.fillStyle = COLOUR('coral'); g.fill(); g.stroke(); }); }
    if (view === 'cmp' && shown.raw) { const X = b.x + b.w * b.k * wipe, Y = b.y + b.h * b.k / 2; g.save(); g.beginPath(); g.rect(b.x, b.y, X - b.x, b.h * b.k); g.clip(); g.drawImage(shown.raw, b.x, b.y, b.w * b.k, b.h * b.k); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(X, b.y); g.lineTo(X, b.y + b.h * b.k); g.stroke(); g.strokeStyle = COLOUR('ink'); g.lineWidth = 3; g.stroke(); g.beginPath(); g.arc(X, Y, 17, 0, TAU); g.fillStyle = COLOUR('coral'); g.fill(); g.stroke(); g.beginPath(); g.moveTo(X - 4, Y - 6); g.lineTo(X - 10, Y); g.lineTo(X - 4, Y + 6); g.moveTo(X + 4, Y - 6); g.lineTo(X + 10, Y); g.lineTo(X + 4, Y + 6); g.stroke(); }
    if (drag?.t === 'hide' && drag.to) { const [a, c] = toView(drag.from), [d, e] = toView(drag.to); g.fillStyle = '#000c'; g.fillRect(Math.min(a, d), Math.min(c, e), Math.abs(a - d), Math.abs(c - e)); g.strokeStyle = COLOUR('coral'); g.lineWidth = 2; g.strokeRect(Math.min(a, d), Math.min(c, e), Math.abs(a - d), Math.abs(c - e)); }
    if (hold && /push|undo/.test(tool())) { g.beginPath(); g.arc(hold.x, hold.y, brush(), 0, TAU); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); g.strokeStyle = COLOUR('ink'); g.lineWidth = 2; g.stroke(); }
  }
}
const tool = () => view !== 'page' ? 'none' : hiding ? 'hide' : jt.values().mode === 'page' ? jt.values().hand : 'none', cellNow = () => shown.s.cells.find(c => c.it === it()) || shown.s.cells[0], brush = () => jt.values().rad / 100 * Math.min(cellNow().w, cellNow().h) / shown.s.W * box.w * box.k;
const here = e => { const r = $('out').getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };
const toPage = p => { const c = cellNow(), s = shown.s; return {x: ((p.x - box.x) / (box.w * box.k) * s.W - c.x) / c.w, y: ((p.y - box.y) / (box.h * box.k) * s.H - c.y) / c.h}; };
const toView = p => { const c = cellNow(), s = shown.s; return [box.x + (c.x + p.x * c.w) / s.W * box.w * box.k, box.y + (c.y + p.y * c.h) / s.H * box.h * box.k]; };
function lens(p) { const l = $('lens'), s = pic(it()), g = l.getContext('2d'), z = 260, n = z / (box.k * 2 * 3), X = p.x * s.width, Y = p.y * s.height; l.hidden = false; l.classList.toggle('right', p.x < .5); g.fillStyle = COLOUR('ink'); g.fillRect(0, 0, z, z); g.drawImage(s, X - n / 2, Y - n / 2, n, n, 0, 0, z, z); g.strokeStyle = '#fff'; g.lineWidth = 5; const cross = () => { g.beginPath(); g.moveTo(z / 2 - 34, z / 2); g.lineTo(z / 2 + 34, z / 2); g.moveTo(z / 2, z / 2 - 34); g.lineTo(z / 2, z / 2 + 34); g.stroke(); }; cross(); g.strokeStyle = COLOUR('ink'); g.lineWidth = 2; cross(); }
function moveHandle(x, i, p) { const q = handles(x.o)[i]; p = {x: clamp(p.x, 0, 1), y: clamp(p.y, 0, 1)}; if (q.c !== undefined) x.o.c[q.c] = p; else { const s = x.o.s[q.s], r = Flat.offSide(Flat.invert3(Flat.homography(x.o.c)), q.s, p), lo = q.n ? s.pts[q.n - 1].t : 0, hi = s.pts[q.n + 1]?.t ?? 1; s.fine = null; s.pts[q.n] = {t: clamp(r.t, lo + .03, hi - .03), o: clamp(r.o, -.4, .4)}; } x.touched = true; x.sure = 'hand'; }
function nearEdge(x, p) { const H = Flat.homography(x.o.c), b = box; let best = {d: Infinity}; for (let s = 0; s < 4; s++) { const f = Flat.bend(x.o.s[s]); for (let n = 1; n < 100; n++) { const q = Flat.onSide(H, s, n / 100, f(n / 100)), d = Math.hypot((q.x - p.x) * b.w * b.k, (q.y - p.y) * b.h * b.k); if (d < best.d) best = {d, s, t: n / 100}; } } return best; }
function addPoint(s, t) { edit(x => { const e = x.o.s[s], f = Flat.bend(e); if (e.pts.length > 7) throw new Error('This side already has 8 points.'); if (e.pts.some(p => Math.abs(p.t - t) < .05) || t < .04 || t > .96) throw new Error('There is already a point close to that place.'); const o = f(t); e.fine = null; e.pts.push({t, o}); e.pts.sort((a, b) => a.t - b.t); x.touched = true; x.sure = 'hand'; pickId = handles(x.o).findIndex(h => h.s === s && x.o.s[s].pts[h.n].t === t); }); }
function dropPoint() { const x = it(); if (!x) return; const h = handles(x.o)[pickId]; if (!h || h.c !== undefined) return say('Choose a square point first. Corners always stay.'); edit(x => { const s = x.o.s[h.s]; s.fine = null; s.pts.splice(h.n, 1); if (!s.pts.length) s.pts.push({t: .5, o: 0}); pickId = 0; x.touched = true; }); }
async function quick() { const v = jt.values(); if (!shown || drag?.busy) { if (drag) drag.more = true; return; } const d = drag; if (d) d.busy = true; const s = sheetNow(v), c = await draft(s, v, 620); if (d) d.busy = false; if (drag === d && d) { shown = {c, s}; paint(); if (d.more) { d.more = false; quick(); } } }

function strip() {
  const focus = document.activeElement?.closest?.('#strip button')?.dataset.id; $('strip').innerHTML = items.map((x, i) => `<button type="button" draggable="true" data-id="${x.id}" aria-pressed="${i === cur}" aria-label="Page ${i + 1}, ${esc(x.name)}"><img src="${x.mini || ''}" alt=""><small>${i + 1}</small></button>`).join(''); if (focus) document.querySelector(`#strip [data-id="${focus}"]`)?.focus();
  const x = it(); $('which').textContent = x ? `${cur + 1} of ${items.length}: ${x.name}` : 'No photos'; $('earlier').disabled = !x || !cur; $('later').disabled = !x || cur >= items.length - 1; $('turn').disabled = $('drop').disabled = !x; $('undo').disabled = !x?.past.length; $('redo').disabled = !x?.next.length;
  document.querySelectorAll('#views button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === view));
}
function note(v) {
  const x = it(), n = $('note'); if (!x) { n.textContent = 'Add a photo to begin.'; n.className = ''; return; } const w = v.auto && v.mode === 'page' ? x.warp : null, did = w ? [[w.tables, 'table', 'tables'], [w.lines, 'line of text', 'lines of text'], [w.boxes, 'box', 'boxes'], [w.codes, 'QR code', 'QR codes'], [w.bent, 'bent line', 'bent lines']].filter(a => a[0]).map(a => `${a[0]} ${a[0] > 1 ? a[2] : a[1]}`).join(', ') : '';
  n.className = x.sure === 'no' ? 'low' : ''; n.textContent = (x.sure === 'no' ? `No clear ${v.mode === 'card' ? 'card' : 'page'} edge found. Open Edges and drag the corners onto it.` : x.sure === 'scan' ? 'This is already a cropped scan, so the whole picture is kept.' : x.sure === 'hand' ? 'Your own edges are used.' : `${v.mode === 'card' ? 'Card' : 'Page'} found. Drag any point to correct it.`) + (did ? ` Straightened: ${did}.` : '');
}
function show(w) { view = w; pts = []; strip(); paint(); hints(); if (w === 'cmp') rawNow(); }
async function rawNow() { const s = shown; if (!s || s.raw) return; const c = await draft(s.s, jt.values(), 1300, true); s.raw = c; if (shown === s && view === 'cmp') paint(); }
function setHide(on) { hiding = on; if (on) { document.querySelector('[name=hand][value=none]').checked = true; pts = []; if (view !== 'page') show('page'); } $('box').setAttribute('aria-pressed', on); $('out').style.cursor = on ? 'crosshair' : ''; hints(); paint(); }
/* The box is turned into a shape on the photo */
function addBox(a, b) { const x0 = clamp(Math.min(a.x, b.x), 0, 1), x1 = clamp(Math.max(a.x, b.x), 0, 1), y0 = clamp(Math.min(a.y, b.y), 0, 1), y1 = clamp(Math.max(a.y, b.y), 0, 1), v = jt.values(); edit(x => { const p = path(x, v), l = [], n = 16; for (let i = 0; i < n; i++) l.push(p(x0 + (x1 - x0) * i / n, y0)); for (let i = 0; i < n; i++) l.push(p(x1, y0 + (y1 - y0) * i / n)); for (let i = 0; i < n; i++) l.push(p(x1 - (x1 - x0) * i / n, y1)); for (let i = 0; i < n; i++) l.push(p(x0, y1 - (y1 - y0) * i / n)); x.hide = [...x.hide, l]; }); }
function hints() { const t = tool(); $('nobox').disabled = !it()?.hide.length; $('acts').hidden = t !== 'line' || !pts.length; $('how').textContent = {none: 'For lines or text that are still bent in one part.', line: pts.length ? 'No line was found there. Click more places along it, then press Straighten.' : 'Click once on a bent line or row of text.', push: 'Drag to move one part of the page. This also bends straight lines.', undo: 'Rub over a part to undo hand changes there.'}[jt.values().hand]; $('radbox').hidden = !/push|undo/.test(t) && jt.values().hand !== 'push' && jt.values().hand !== 'undo'; }
function go(i) { cur = clamp(i, 0, items.length - 1); pickId = 0; pts = []; shown = null; strip(); jt.changed(); if (!$('live').checked) jt.run(false); }
function move(to) { if (to < 0 || to >= items.length) return; items.splice(to, 0, items.splice(cur, 1)[0]); cur = to; shown = null; strip(); jt.changed(); }

/* ---- Sample: a bill and a letter, photographed on a table ---- */
function samplePage(kind) {
  const c = newCanvas(1240, 1754), g = c.getContext('2d'); g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, 1240, 1754); g.fillStyle = '#1d1c22'; g.strokeStyle = '#1d1c22';
  if (kind) { g.font = '700 62px Georgia,serif'; g.fillText('Sharma Electricals', 110, 180); g.font = '30px Georgia,serif'; g.fillText('14 Station Road, Indore', 110, 236); g.fillText('Bill no. 208', 900, 180); g.fillText('12 March 2026', 900, 236); const rows = [['Item', 'Qty', 'Rate', 'Amount'], ['Ceiling fan', '2', '1,850', '3,700'], ['LED bulb, 9 W', '10', '95', '950'], ['Copper wire, 90 m', '1', '1,420', '1,420'], ['Switch board', '3', '240', '720'], ['Fitting charge', '1', '600', '600'], ['Total', '', '', '7,390']]; g.lineWidth = 3; const X = [110, 620, 760, 930, 1130]; rows.forEach((r, i) => { g.font = `${i && i < 6 ? '' : '700 '}32px Georgia,serif`; r.forEach((t, k) => g.fillText(t, X[k] + 18, 390 + i * 92)); }); for (let i = 0; i <= 7; i++) { g.beginPath(); g.moveTo(110, 332 + i * 92); g.lineTo(1130, 332 + i * 92); g.stroke(); } for (const x of X) { g.beginPath(); g.moveTo(x, 332); g.lineTo(x, 976); g.stroke(); } g.font = '30px Georgia,serif'; ['Goods once sold can be changed within 7 days with this bill.', 'Keep this bill for the warranty on fans and lights.', 'Thank you for your visit. We are open from 10 am to 8 pm.'].forEach((t, i) => g.fillText(t, 110, 1090 + i * 58)); g.strokeStyle = '#2a4aa0'; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(new Path2D('M800 1480c50-110 90-130 70-40s-30 70 20 0 60-40 50 10 60-10 120-30')); g.font = '28px Georgia,serif'; g.fillText('Signature', 850, 1580); }
  else { g.font = '700 56px Georgia,serif'; g.fillText('Notice for all residents', 110, 200); g.font = '33px Georgia,serif'; 'The water tank will be cleaned on Sunday, 22 March.|There will be no water from 9 am to 2 pm. Please store|enough water the evening before.||The lift in block B will be repaired on the same day, so|please use the stairs or the lift in block A until 5 pm.||The yearly meeting is on 5 April at 6 pm in the hall.|Members can send their points to the office by 1 April.||Please park bicycles only in the stand near the gate.|Bicycles left on the stairs will be moved.||Thank you for your help.'.split('|').forEach((t, i) => g.fillText(t, 110, 330 + i * 66)); g.font = '700 33px Georgia,serif'; g.fillText('Secretary, Green Park Society', 110, 1340); }
  return c;
}
async function samplePhoto(kind) {
  const p = samplePage(kind), d = newCanvas(1900, 2500), g = d.getContext('2d'); g.fillStyle = kind ? '#7a4f33' : '#4d6470'; g.fillRect(0, 0, 1900, 2500); g.strokeStyle = '#0000001c'; for (let y = 0; y < 2500; y += 34) { g.lineWidth = 4 + y % 5; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(600, y + 24, 1300, y - 24, 1900, y + 8); g.stroke(); } g.shadowColor = '#0009'; g.shadowBlur = 40; g.shadowOffsetY = 14; g.drawImage(p, 330, 373); g.shadowColor = 'transparent';
  const inv = Flat.invert3(Flat.homography(kind ? [{x: .02, y: .05}, {x: .95, y: -.02}, {x: 1.04, y: 1.01}, {x: -.06, y: .96}] : [{x: .06, y: -.02}, {x: 1.03, y: .04}, {x: .94, y: 1.03}, {x: -.02, y: .97}])), o = await Flat.render(d, (u, v) => { const q = Flat.project(inv, u, v); return {x: clamp(q.x, 0, 1), y: clamp(q.y - (kind ? .032 : -.022) * Math.sin(Math.PI * clamp((q.x - .17) / .66, 0, 1)), 0, 1)}; }, 1500, 1980), h = o.getContext('2d'), f = h.createLinearGradient(0, 0, 1500, 700); f.addColorStop(0, '#0a06148c'); f.addColorStop(.6, '#0a061424'); f.addColorStop(1, '#0a061400'); h.fillStyle = f; h.fillRect(0, 0, 1500, 1980); return o;
}

JT({
  family: 'file', title: 'Document Scanner', sub: ['Paper photos', 'made flat', 'and clean'], go: 'Make PDF',
  icon: '<path fill="#fff" d="M30 24l56 8 6 62-68-4z"/><path fill="none" stroke="var(--ink)" stroke-width="6" d="M42 44l34 4M40 58l38 3M39 72l26 1"/><path fill="none" stroke="var(--yellow)" stroke-width="7" d="M12 32V12h20M88 12h20v20M108 88v20H88M32 108H12V88"/><path fill="var(--coral)" d="M8 78h104v8H8z"/>',
  file: {accept: 'image/*', many: true, title: 'Add photos', hint: 'Samples shown. Add one or many.', take: async l => {
    const old = items, bad = []; if (sample) items = []; const before = items.length; for (const [i, f] of l.entries()) { if (l.length > 2) jt.state(`Opening ${i + 1} of ${l.length}`); try { await add(f); } catch (e) { bad.push(e.message); } }
    if (items.length === before) { items = old; throw new Error(bad[0]); } sample = false; cur = before; shown = null; pts = []; view = 'edge'; $('fname').textContent = `${items.length} ${items.length > 1 ? 'photos' : 'photo'}`; if (bad.length) say(bad.length > 1 ? `${bad.length} files were left out. ${bad[0]}` : bad[0]);
  }},
  start: async () => { for (const [k, n] of [[1, 'bill.jpg'], [0, 'notice.jpg']]) await add(new File([await toBlob(await samplePhoto(k), 'image/jpeg', .9)], n, {type: 'image/jpeg'})); sample = true; },
  stage: `<div class="desk" id="desk"><div class="picked"><span id="which"></span><div class="views" id="views" role="group" aria-label="Show"><button type="button" data-v="edge">Edges</button><button type="button" data-v="page">Result</button><button type="button" data-v="cmp">Compare</button><button type="button" data-v="text">Text</button></div><div class="acts"><button type="button" class="btn" id="undo">Undo</button><button type="button" class="btn" id="redo">Redo</button><button type="button" class="btn" id="turn">Turn</button><button type="button" class="btn" id="drop">Remove</button></div></div>
    <div class="view" id="view"><canvas id="out" tabindex="0"></canvas><canvas id="lens" width="260" height="260" hidden></canvas><textarea id="text" readonly hidden aria-label="Text on this page" placeholder="Press Read text to see the words of this page here."></textarea></div><p id="note" role="status"></p><div class="row2"><button type="button" class="btn" id="earlier">Earlier</button><div class="strip" id="strip"></div><button type="button" class="btn" id="later">Later</button></div></div>`,
  tools: [
    ['Camera', BTN('cam', 'Scan with camera'), HINT('The page is found while you hold the camera. The video stays on this device.')],
    ['What is it?', SEG('mode', [['page', 'Page'], ['card', 'ID card']]), `<div id="cardbox">${HINT('Add the front, then the back. Both go on one sheet.')}${SEL('big', 'Card size', [['1', 'Real size, 85.6 × 54 mm'], ['1.5', '1.5 times bigger'], ['1.9', 'As big as fits']])}${SEG('where', [['mid', 'Middle'], ['top', 'Top of sheet']])}</div>`],
    ['Look', OPT('look', [['colour', 'Colour'], ['clean', 'White paper'], ['grey', 'Grey'], ['bw', 'Black and white']], 'colour', true), `<div id="evenbox">${CHK('even', 'Remove shadows', true)}</div><div id="darkbox">${R('dark', 'Ink darkness', 0, 100, 50, '%')}</div>`],
    ['Edges', BTN('again', 'Find edges again'), BTN('all', 'Use the whole photo'), '<div class="pair">' + BTN('plus', 'Add point') + BTN('minus', 'Remove point') + '</div>', HINT('Double-click an edge to add a point there.')],
    ['Straighten', CHK('auto', 'Lines, tables and boxes', true), `<div id="handbox">${BTN('level', 'Straighten all lines')}${OPT('hand', [['none', 'Off'], ['line', 'Fix a line'], ['push', 'Push'], ['undo', 'Restore']], 'none', true)}${HINT('', 'how')}<div id="radbox">${R('rad', 'Brush size', 4, 40, 14, '%')}</div><div id="acts"><div class="pair">${BTN('flat', 'Straighten')}${BTN('nopts', 'Clear points')}</div></div></div>`],
    ['Hide details', '<button type="button" class="btn" id="box" aria-pressed="false">Draw black boxes</button>' + BTN('nobox', 'Remove all boxes'), HINT('Drag over a number or name. Click a box to remove it. What is under a box is in none of the saved files.')],
    ['Text', SEL('lang', 'Language', [['hin', 'Hindi and English'], ['eng', 'English only']]), BTN('read', 'Read text'), BTN('copytext', 'Copy text of all pages'), CHK('search', 'Text you can search in the PDF'), HINT('The first use downloads the reader. Check names and numbers, as some can be read wrong.')],
    ['Paper', SEL('paper', 'Page size', [['a4', 'A4'], ['a5', 'A5'], ['letter', 'Letter'], ['legal', 'Legal'], ['same', 'Same shape as the page']]), `<div id="fitbox">${SEL('fit', 'Page on paper', [['auto', 'Automatic'], ['fill', 'Fill the paper'], ['keep', 'Keep its shape']])}${R('margin', 'Margin', 0, 25, 0, ' mm')}</div>`],
    ['File', SEL('dpi', 'Print quality', [['150', '150 DPI, small file'], ['200', '200 DPI, good'], ['300', '300 DPI, best']], '200'), TXT('limit', 'Biggest size in KB, if your form has a limit', '', 'number', 'min="1" placeholder="No limit"'), HINT('', 'cut'), TXT('called', 'File name', 'scan', 'text', 'maxlength="80"')],
    ['All pages', BTN('flip', 'Reverse order'), BTN('clear', 'Remove all photos')]],
  wait: 120,
  sync(v) { const card = v.mode === 'card'; $('cardbox').hidden = !card; $('handbox').hidden = $('auto').closest('label').hidden = $('auto').closest('fieldset').hidden = card; $('fitbox').hidden = card || v.paper === 'same'; $('evenbox').hidden = card || !/colour|grey/.test(v.look); $('darkbox').hidden = !/clean|bw/.test(v.look); if (window.jt) hints(); },
  input(e) { if (e.name === 'hand') { pts = []; setHide(false); if (e.value !== 'none') { view = 'page'; strip(); } } if (e.name === 'mode') { shown = null; } },
  async make(v, {manual}) {
    $('cut').hidden = true; if (v.margin * 2 > 120) return; if (!items.length) { shown = null; strip(); note(v); paint(); jt.state('No photos'); throw new Error('Add a photo to begin.'); }
    const now = it(); for (const x of [now, ...items.filter(x => x !== now)]) {
      if (x.mode !== v.mode && !x.touched) { find(x, v.mode); if (x === now && x.sure === 'no') view = 'edge'; } x.mode = v.mode; await readLines(x, v);
      if (x === it()) { const s = sheetNow(v), c = await draft(s, v, 1300); if (x === it() && !drag) { shown = {c, s}; strip(); note(v); paint(); hints(); if (view === 'cmp') rawNow(); } }
      const key = keyOf(x, v); if (x.miniKey !== key) { const [a, b] = sizeNow(x), k = 150 / Math.max(a, b), c = Flat.tidy(await Flat.render(pic(x), path(x, v), Math.max(8, Math.round(a * k)), Math.max(8, Math.round(b * k))), tone(v)); x.mini = c.toDataURL('image/jpeg', .85); x.miniKey = key; }
    }
    strip(); if (manual && jt.began) { await pdf(v); show('page'); } else { const n = sheets(v).length; jt.state(`${n} ${n > 1 ? 'pages' : 'page'}`); } jt.began = true;
  },
  resize() { paint(); },
  ready() {
    const c = $('out'); $('cut').hidden = true; $('box').onclick = () => setHide(!hiding); $('nobox').onclick = () => edit(x => { x.hide = []; });
    $('read').onclick = async () => { const v = jt.values(); try { await jt.run(false); show('text'); await readAll(v); const l = items.map(x => textOf(x, v)).filter(t => t?.text); jt.state(l.length ? `About ${Math.round(l.reduce((s, t) => s + t.sure, 0) / l.length)}% sure` : 'No text found'); } catch (e) { say(e.message); } paint(); };
    $('copytext').onclick = () => { const v = jt.values(); items.length && items.every(x => textOf(x, v)) ? copy(allText(v)) : say('Press Read text first.'); };
    $('cam').onclick = () => { let first = null; Camera.open($('desk'), {shot: async f => { if (sample) { items = []; sample = false; cur = 0; shown = null; } await add(f); first ??= items.length - 1; }, done: n => { if (!n) return; view = 'page'; pts = []; $('fname').textContent = `${items.length} ${items.length > 1 ? 'photos' : 'photo'}`; go(first); }}).catch(e => say(e.message)); };
    $('views').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.v); };
    $('earlier').onclick = () => move(cur - 1); $('later').onclick = () => move(cur + 1); $('undo').onclick = () => step('past', 'next'); $('redo').onclick = () => step('next', 'past'); $('turn').onclick = () => edit(turn);
    $('drop').onclick = () => { items.splice(cur, 1); sample = sample && items.length > 0; go(Math.min(cur, items.length - 1)); }; $('flip').onclick = () => { items.reverse(); go(items.length - 1 - cur); }; $('clear').onclick = () => { items = []; sample = false; $('fname').textContent = 'Add one or many'; go(0); };
    $('again').onclick = () => { edit(x => find(x, jt.values().mode)); show('edge'); }; $('all').onclick = () => { edit(x => { x.o = Flat.whole(); x.net = null; x.sure = 'hand'; x.touched = true; }); show('edge'); };
    $('plus').onclick = () => { const x = it(); if (!x) return; if (view !== 'edge') show('edge'); const h = handles(x.o)[pickId], s = h?.s ?? h?.c ?? 0, t = [0, ...x.o.s[s].pts.map(p => p.t), 1]; let k = 0; t.forEach((q, i) => { if (i && q - t[i - 1] > t[k + 1] - t[k]) k = i - 1; }); addPoint(s, (t[k] + t[k + 1]) / 2); }; $('minus').onclick = () => { if (view !== 'edge') show('edge'); dropPoint(); };
    $('level').onclick = () => { show('page'); level(); }; $('nopts').onclick = () => { pts = []; paint(); hints(); }; $('flat').onclick = () => { if (pts.length < 2) return say('Click at least 2 places along the line first.'); const p = pts; pts = []; edit(x => { const [w, h] = sizeNow(x).map(a => a * 1400 / Math.max(...sizeNow(x))); x.net = Flat.straighten(x.net || Flat.net(w, h), p, w, h); }); };
    c.onpointerdown = e => {
      const x = it(); if (!x || drag || e.button) return; const p = here(e); c.focus({preventScroll: true});
      if (view === 'edge') { const q = {x: (p.x - box.x) / (box.w * box.k), y: (p.y - box.y) / (box.h * box.k)}; let best = e.pointerType === 'touch' ? 34 : 20, i = -1; handles(x.o).forEach((h, n) => { const d = Math.hypot((h.p.x - q.x) * box.w * box.k, (h.p.y - q.y) * box.h * box.k); if (d < best) { best = d; i = n; } }); if (i < 0) return; pickId = i; const h = handles(x.o)[i].p; drag = {i, id: e.pointerId, dx: h.x - q.x, dy: h.y - q.y, was: snap(x), moved: false}; c.setPointerCapture(e.pointerId); lens(h); paint(); return; }
      if (view === 'cmp' && shown) { drag = {id: e.pointerId, t: 'wipe'}; c.setPointerCapture(e.pointerId); slide(p); return; }
      const t = tool(); if (t === 'none' || !shown) return; if (t === 'hide') { const s = shown.s, X = (p.x - box.x) / (box.w * box.k) * s.W, Y = (p.y - box.y) / (box.h * box.k) * s.H, k = s.cells.find(k => X >= k.x && X <= k.x + k.w && Y >= k.y && Y <= k.y + k.h); if (!k) return; if (k.it !== it()) { cur = items.indexOf(k.it); strip(); } drag = {id: e.pointerId, t, from: toPage(p), at: p}; c.setPointerCapture(e.pointerId); return; } const q = toPage(p); if (q.x < 0 || q.y < 0 || q.x > 1 || q.y > 1) return; if (t === 'line') { const more = () => { if (pts.length < 16) pts.push(q); paint(); hints(); }; if (pts.length) more(); else level(q).then(ok => { if (ok === false && it() === x && tool() === 'line') more(); }); return; }
      drag = {id: e.pointerId, from: q, was: snap(x), t}; c.setPointerCapture(e.pointerId); if (t === 'undo') rub(q);
    };
    const slide = p => { wipe = clamp((p.x - box.x) / (box.w * box.k), 0, 1); cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); };
    const rub = q => { const x = it(), s = cellNow(), rad = brush() / (box.w * box.k) * shown.s.W; if (drag.t === 'push') { x.net = Flat.push(x.net || Flat.net(s.w, s.h), drag.from, q, rad, .8, s.w, s.h); } else if (x.net) x.net = Flat.restoreNet(x.net, q, rad, .25, s.w, s.h); drag.from = q; drag.moved = true; quick(); };
    c.onpointermove = e => {
      const p = here(e); hold = p; if (!drag) { if (view === 'page' && /push|undo/.test(tool())) { cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); } return; } if (e.pointerId !== drag.id) return; if (drag.t === 'wipe') return slide(p); if (drag.t === 'hide') { drag.to = toPage(p); drag.to.x = clamp(drag.to.x, 0, 1); drag.to.y = clamp(drag.to.y, 0, 1); cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); return; } const x = it();
      if (drag.i !== undefined) { const q = {x: (p.x - box.x) / (box.w * box.k) + drag.dx, y: (p.y - box.y) / (box.h * box.k) + drag.dy}; moveHandle(x, drag.i, q); drag.moved = true; lens(handles(x.o)[drag.i].p); cancelAnimationFrame(frame); frame = requestAnimationFrame(paint); } else rub(toPage(p));
    };
    const stop = e => { if (!drag || e.pointerId !== drag.id) return; const d = drag, x = it(); drag = null; $('lens').hidden = true; if (d.t === 'wipe') return paint();
      if (d.t === 'hide') { if (e.type !== 'pointerup') return paint(); const p = here(e), s = cellNow(); if (d.to && Math.abs(p.x - d.at.x) > 4 && Math.abs(p.y - d.at.y) > 4) addBox(d.from, d.to); else { const q = path(x, jt.values())(d.from.x, d.from.y), i = x.hide.findLastIndex(l => inside(l, q)); if (i >= 0) edit(x => { x.hide = x.hide.filter((_, n) => n !== i); }); } return paint(); } if (!d.moved) return paint(); if (e.type === 'pointercancel') { back(x, d.was); jt.changed(); return paint(); } if (d.i !== undefined && !Flat.good(x.o)) { back(x, d.was); say('The edges would cross each other there. The last good position is back.'); return paint(); } keep(x, d.was); paint(); };
    c.onpointerup = c.onpointercancel = c.onlostpointercapture = stop; c.onpointerleave = () => { hold = null; if (!drag && view === 'page') paint(); }; c.onfocus = c.onblur = () => paint();
    c.ondblclick = e => { const x = it(); if (!x || view !== 'edge') return; const p = here(e), n = nearEdge(x, {x: (p.x - box.x) / (box.w * box.k), y: (p.y - box.y) / (box.h * box.k)}); if (n.d < 22) addPoint(n.s, n.t); };
    c.onkeydown = e => {
      const x = it(); if (!x) return; if ((e.ctrlKey || e.metaKey) && /^[zy]$/i.test(e.key)) { e.preventDefault(); e.key.toLowerCase() === 'y' || e.shiftKey ? step('next', 'past') : step('past', 'next'); return; } if (view === 'cmp' && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); wipe = clamp(wipe + (e.key === 'ArrowLeft' ? -.04 : .04), 0, 1); return paint(); } if (view !== 'edge') return; const all = handles(x.o), d = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[e.key];
      if (e.key === ']' || e.key === '[') { e.preventDefault(); pickId = (pickId + (e.key === ']' ? 1 : all.length - 1)) % all.length; paint(); } else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); dropPoint(); } else if (d) { e.preventDefault(); const k = e.shiftKey ? 10 : 1, q = all[pickId].p; edit(x => moveHandle(x, pickId, {x: q.x + d[0] * k / box.w, y: q.y + d[1] * k / box.h})); paint(); }
    };
    const s = $('strip'), hit = e => e.target.closest('button'), off = () => s.querySelectorAll('.drop-here').forEach(b => b.classList.remove('drop-here')), at = b => items.findIndex(x => x.id === +b.dataset.id);
    s.onclick = e => { const b = hit(e); if (b) go(at(b)); }; s.ondragstart = e => { const b = hit(e); if (!b) return; moving = at(b); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); }; s.ondragover = e => { if (moving === null) return; e.preventDefault(); e.stopPropagation(); off(); hit(e)?.classList.add('drop-here'); };
    s.ondrop = e => { if (moving === null) return; e.preventDefault(); e.stopPropagation(); const b = hit(e); if (b) { const to = at(b); cur = moving; move(to); } }; s.ondragend = () => { moving = null; off(); };
  },
  save: [['All pages', 'PDF', async v => dl(await pdf(v), name(v) + '.pdf')],
    ['This page', 'JPG', async v => { const r = await under(v, n => sheetAt(sheetNow(v), v, n, 'image/jpeg')); dl(r.blob, `${name(v)}-${cur + 1}.jpg`); jt.state(size(r.blob.size)); }],
    ['This page', 'PNG', async v => dl(await sheetAt(sheetNow(v), v, 0, 'image/png'), `${name(v)}-${cur + 1}.png`)],
    ['Every page as JPG', 'ZIP', async v => { const l = []; for (const [i, s] of sheets(v).entries()) { jt.state(`Page ${i + 1}`); l.push({name: `${name(v)}-${String(i + 1).padStart(2, '0')}.jpg`, data: (await under(v, n => sheetAt(s, v, n, 'image/jpeg'))).blob}); } dl(await zipFiles(l), name(v) + '-pages.zip'); }],
    ['Text of all pages', 'TXT', async v => { await readAll(v); if (!items.some(x => textOf(x, v)?.text)) throw new Error('No text was found on these pages.'); dl('\ufeff' + allText(v), name(v) + '.txt'); if (view === 'text') paint(); }]]
});
