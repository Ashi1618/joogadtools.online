/* JoogadTools 1.0.0 */
const PAPER = {a4: [595.28, 841.89], a5: [419.53, 595.28], letter: [612, 792], legal: [612, 1008]}, GRID = {1: [1, 1], 2: [1, 2], 4: [2, 2], 6: [2, 3]};
/* [dots per inch, JPG quality], biggest file first. A size limit walks down this list. */
const LEVEL = [[240, .92], [200, .88], [170, .82], [150, .76], [130, .68], [110, .6], [95, .5], [80, .42], [65, .35], [50, .3]];
let items = [], sample = false, sel = null, sheets = [], out = null, nextId = 1, dragged = null;

async function add(file) {
  const c = await readImage(file); items.push({id: nextId++, name: file.name, file, w: c.width, h: c.height, turn: 0, key: '', enc: {}}); thumb(c); c.width = c.height = 1; // frees the memory of big photos
}
function noteSheet() {
  const c = newCanvas(1000, 1400), g = c.getContext('2d'), b = g.createLinearGradient(0, 0, 1000, 1400); b.addColorStop(0, '#efe8d8'); b.addColorStop(1, '#a89f90'); g.fillStyle = b; g.fillRect(0, 0, 1000, 1400);
  g.fillStyle = '#26243a'; g.font = '700 74px Georgia,serif'; g.fillText('Hotel bill', 110, 210); g.font = '38px Georgia,serif';
  [['Room, 2 nights', '4,800'], ['Breakfast', '640'], ['Taxi to station', '350'], ['GST', '695']].forEach(([a, n], i) => { g.fillText(a, 110, 380 + i * 110); g.fillText(n, 760, 380 + i * 110); g.fillRect(110, 410 + i * 110, 780, 3); });
  g.font = '700 50px Georgia,serif'; g.fillText('Total', 110, 880); g.fillText('₹6,485', 720, 880); g.strokeStyle = '#2a4aa0'; g.lineWidth = 8; g.lineCap = 'round'; g.stroke(new Path2D('M620 1150c50-110 90-130 70-40s-30 70 20 0 60-40 50 10 60-10 120-30')); return c;
}

/* Where every photo goes, in points from the top left of its page */
function layout(v) {
  const same = v.paper === 'same', per = same ? 1 : +v.per, pages = [], m = v.margin * 72 / 25.4, foot = v.num ? 22 : 0;
  for (let i = 0; i < items.length; i += per) {
    const list = items.slice(i, i + per), dims = it => it.turn % 2 ? [it.h, it.w] : [it.w, it.h]; let W, H;
    if (same) { const [w, h] = dims(list[0]), k = 841.89 / Math.max(w, h); W = w * k + m * 2; H = h * k + m * 2 + foot; }
    else { [W, H] = PAPER[v.paper]; const [w, h] = dims(list[0]); if (v.way === 'l' || v.way === 'auto' && per === 1 && w > h) [W, H] = [H, W]; }
    const [c, r] = W > H && !same ? [...GRID[per]].reverse() : GRID[per], gap = per > 1 ? 12 : 0, cw = (W - m * 2 - gap * (c - 1)) / c, ch = (H - m * 2 - foot - gap * (r - 1)) / r;
    pages.push({W, H, cells: list.map((it, n) => {
      const [w, h] = dims(it), k = Math.min(cw / w, ch / h), fill = v.fit === 'cover', dw = fill ? cw : w * k, dh = fill ? ch : h * k;
      return {it, w: dw, h: dh, x: m + n % c * (cw + gap) + (cw - dw) / 2, y: m + (n / c | 0) * (ch + gap) + (ch - dh) / 2};
    })});
  }
  return pages;
}

/* Turns grey, uneven paper white. Each spot is compared with the brightest paper near it. */
function cleanPaper(g, W, H) {
  const d = g.getImageData(0, 0, W, H), p = d.data, step = Math.max(6, Math.ceil(Math.max(W, H) / 36)), cw = Math.ceil(W / step), ch = Math.ceil(H / step), cell = new Float32Array(cw * ch * 3).fill(1), top = new Float32Array(cell.length).fill(1), lum = (l, i) => l[i] * .3 + l[i + 1] * .59 + l[i + 2] * .11;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) { const n = ((y / step | 0) * cw + (x / step | 0)) * 3; if (lum(p, i) > lum(cell, n)) for (let k = 0; k < 3; k++) cell[n + k] = p[i + k] || 1; }
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) for (let b = Math.max(0, y - 1); b <= Math.min(ch - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(cw - 1, x + 1); a++) { const n = (y * cw + x) * 3, m = (b * cw + a) * 3; if (lum(cell, m) > lum(top, n)) for (let k = 0; k < 3; k++) top[n + k] = cell[m + k]; }
  // One paper colour for the whole sheet, so coloured ink does not tint the paper near it
  const tint = [0, 1, 2].map(k => { const l = []; for (let n = 0; n < cell.length; n += 3) l.push(cell[n + k] / lum(cell, n)); return l.sort((x, y) => x - y)[l.length >> 1]; });
  for (let n = 0; n < top.length; n += 3) { const l = lum(top, n); for (let k = 0; k < 3; k++) top[n + k] = l * tint[k]; }
  for (let y = 0, i = 0; y < H; y++) {
    const fy = clamp(y / step - .5, 0, ch - 1), y0 = fy | 0, y1 = Math.min(ch - 1, y0 + 1), b = fy - y0;
    for (let x = 0; x < W; x++, i += 4) { const fx = clamp(x / step - .5, 0, cw - 1), x0 = fx | 0, x1 = Math.min(cw - 1, x0 + 1), a = fx - x0;
      for (let k = 0; k < 3; k++) { const bg = (top[(y0 * cw + x0) * 3 + k] * (1 - a) + top[(y0 * cw + x1) * 3 + k] * a) * (1 - b) + (top[(y1 * cw + x0) * 3 + k] * (1 - a) + top[(y1 * cw + x1) * 3 + k] * a) * b; p[i + k] = (p[i + k] / bg - .12) / .74 * 255; } }
  }
  g.putImageData(d, 0, 0);
}
/* One photo as JPG at one level. Results are kept until the photo or its place changes. */
async function encode(c, v, n) {
  const it = c.it, key = [it.turn, v.look, v.fit, c.w.toFixed(1), c.h.toFixed(1)].join(); if (it.key !== key) { Object.values(it.enc).forEach(e => URL.revokeObjectURL(e.url)); it.enc = {}; it.key = key; }
  if (it.enc[n]) return it.enc[n];
  let s = await readImage(it.file); const side = it.turn % 2, k = Math.max(c.w / (side ? s.height : s.width), c.h / (side ? s.width : s.height)), px = Math.min(LEVEL[n][0] / 72, 1 / k), o = newCanvas(c.w * px, c.h * px), g = o.getContext('2d', {willReadFrequently: v.look !== 'photo'});
  const w = s.width * k * px, h = s.height * k * px;
  while (s.width > w * 2 && s.height > h * 2) { const t = newCanvas(s.width / 2, s.height / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); s.width = 1; s = t; }
  g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); g.imageSmoothingQuality = 'high'; g.save(); g.translate(o.width / 2, o.height / 2); g.rotate(it.turn * Math.PI / 2); g.drawImage(s, -w / 2, -h / 2, w, h); g.restore();
  if (v.look === 'clean') cleanPaper(g, o.width, o.height);
  if (v.look === 'grey') { const d = g.getImageData(0, 0, o.width, o.height), p = d.data; for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; g.putImageData(d, 0, 0); }
  const b = await toBlob(o, 'image/jpeg', LEVEL[n][1]), e = {w: o.width, h: o.height, data: new Uint8Array(await b.arrayBuffer()), url: URL.createObjectURL(b)}; s.width = o.width = 1;
  if (it.key === key) it.enc[n] = e; return e;
}

async function build(pages, v, n) {
  let done = 0; for (const p of pages) for (const c of p.cells) { c.pic = await encode(c, v, n); if (items.length > 3) jt.state(`Photo ${++done} of ${items.length}`); }
  return writePdf(pages, fileName(v), v.num);
}
const fileName = v => v.called.trim().replace(/[\\/:*?"<>|\x00-\x1f]+/g, '-').replace(/\.pdf$/i, '') || 'photos';

function draw(v) {
  let n = 0; const keep = document.activeElement?.closest?.('.paper button')?.dataset.id;
  $('papers').innerHTML = sheets.map((p, i) => `<figure><div class="paper" style="aspect-ratio:${p.W}/${p.H}">${p.cells.map(c => `<button type="button" draggable="true" data-id="${c.it.id}" aria-label="Photo ${++n}, ${esc(c.it.name)}" style="left:${c.x / p.W * 100}%;top:${c.y / p.H * 100}%;width:${c.w / p.W * 100}%;height:${c.h / p.H * 100}%"><img src="${c.pic.url}" alt=""></button>`).join('')}${v.num ? `<small>${i + 1}</small>` : ''}</div>Page ${i + 1}</figure>`).join('') || '<p class="empty">Add photos to begin</p>';
  if (keep) document.querySelector(`.paper [data-id="${keep}"]`)?.focus(); pick(sel);
}
function pick(id) {
  let i = items.findIndex(x => x.id === id); if (i < 0) i = 0; sel = items[i]?.id ?? null;
  $('which').textContent = items.length ? `Photo ${i + 1} of ${items.length}: ${items[i].name}` : 'No photos'; $('back').disabled = i < 1 || !items.length; $('next').disabled = i >= items.length - 1; $('turn').disabled = $('drop').disabled = !items.length;
  document.querySelectorAll('.paper button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.id === sel));
}
const move = (id, to) => { const i = items.findIndex(x => x.id === id); if (i < 0 || to < 0 || to >= items.length) return; items.splice(to, 0, items.splice(i, 1)[0]); pick(id); jt.changed(); };

JT({
  family: 'file', title: 'Image to PDF', sub: ['Photos and scans', 'joined in', 'one PDF'], go: 'Build PDF',
  icon: '<path fill="#fff" d="M12 12h62v50H12z"/><circle cx="28" cy="27" r="7" fill="var(--coral)"/><path fill="var(--yellow)" d="M12 62l20-22 14 14 10-10 18 18z"/><path fill="var(--coral)" d="M52 52h38l16 16v42H52z"/><path fill="none" stroke="var(--ink)" stroke-width="6" d="M63 78h32M63 93h22"/>',
  file: {accept: 'image/*', many: true, title: 'Add photos', hint: 'Samples shown. Add one or many.', take: async l => {
    const old = items, bad = []; if (sample) items = []; const before = items.length;
    for (const f of l) try { await add(f); } catch (e) { bad.push(e.message); }
    if (items.length === before) { items = old; throw new Error(bad[0]); }
    sample = false; sel = items[before].id; $('fname').textContent = `${items.length} ${items.length > 1 ? 'photos' : 'photo'}`; if (bad.length) say(bad.length > 1 ? `${bad.length} files were left out. ${bad[0]}` : bad[0]);
  }},
  start: async () => { for (const [c, n] of [[scenePhoto(1600), 'balloon.jpg'], [noteSheet(), 'hotel-bill.jpg'], [mangoPhoto('#f3ead6'), 'mango.jpg']]) await add(new File([await toBlob(c, 'image/jpeg', .9)], n, {type: 'image/jpeg'})); sample = true; },
  stage: '<div class="desk"><div class="picked"><span id="which"></span><button type="button" class="btn" id="back">Earlier</button><button type="button" class="btn" id="next">Later</button><button type="button" class="btn" id="turn">Turn</button><button type="button" class="btn" id="drop">Remove</button></div><div class="papers" id="papers"></div></div>',
  tools: [
    ['Page', SEL('paper', 'Page size', [['a4', 'A4'], ['a5', 'A5'], ['letter', 'Letter'], ['legal', 'Legal'], ['same', 'Same as photo']]), `<div id="onpage">${SEG('way', [['auto', 'Auto'], ['p', 'Tall'], ['l', 'Wide']])}${SEL('per', 'Photos on a page', [['1', '1'], ['2', '2, for ID card sides'], ['4', '4'], ['6', '6']])}</div>`, R('margin', 'Margin', 0, 30, 10, ' mm')],
    ['Photos', SEG('fit', [['contain', 'Show all'], ['cover', 'Fill space']]), SEG('look', [['photo', 'Photo'], ['grey', 'Grey'], ['clean', 'Clean scan']]), HINT('Clean scan makes paper white and text darker.')],
    ['File size', SEG('level', [['0', 'Best'], ['2', 'Good'], ['5', 'Small']], '2'), TXT('limit', 'Biggest size in KB, if your form has a limit', '', 'number', 'min="1" placeholder="No limit"'), HINT('', 'cut')],
    ['Finish', TXT('called', 'File name', 'photos', 'text', 'maxlength="80"'), CHK('num', 'Page numbers', false)],
    ['Order', BTN('byname', 'Sort by name'), BTN('flip', 'Reverse order'), BTN('clear', 'Remove all photos'), HINT('You can also drag photos on the pages.')]],
  wait: 200,
  sync(v) { $('onpage').hidden = v.paper === 'same'; },
  async make(v) {
    out = null; sheets = layout(v); $('cut').hidden = true;
    if (!items.length) { draw(v); jt.state('No photos'); throw new Error('Add a photo to begin.'); }
    const from = +v.level, limit = v.limit * 1000; let n = from, pdf = await build(sheets, v, n), fits = true;
    if (limit > 0 && pdf.size > limit) { // Find the best level that stays under the limit
      let a = from + 1, b = LEVEL.length - 1, best = null; while (a <= b) { const m = a + b >> 1, t = await build(sheets, v, m); if (t.size <= limit) { best = [m, t]; b = m - 1; } else { a = m + 1; pdf = t; n = m; } }
      fits = !!best; if (best) [n, pdf] = best; await build(sheets, v, n); // puts the chosen pictures back on the pages
    }
    draw(v); jt.state(`${sheets.length} ${sheets.length > 1 ? 'pages' : 'page'}, ${size(pdf.size)}`);
    if (!fits) throw new Error(`The smallest this PDF can be is ${size(pdf.size)}. Raise the limit, remove photos or put more on a page.`);
    out = pdf; if (n !== from) { $('cut').hidden = false; $('cut').textContent = n > 5 ? 'Quality was lowered a lot to fit the limit. Check that the text is readable.' : 'Quality was lowered a little to fit the limit.'; }
  },
  ready() {
    $('back').onclick = () => move(sel, items.findIndex(x => x.id === sel) - 1); $('next').onclick = () => move(sel, items.findIndex(x => x.id === sel) + 1);
    $('turn').onclick = () => { const it = items.find(x => x.id === sel); if (it) { it.turn = (it.turn + 1) % 4; jt.changed(); } };
    $('drop').onclick = () => { const i = items.findIndex(x => x.id === sel); if (i < 0) return; items.splice(i, 1); sel = items[Math.min(i, items.length - 1)]?.id ?? null; pick(sel); jt.changed(); };
    $('byname').onclick = () => { items.sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true})); jt.changed(); }; $('flip').onclick = () => { items.reverse(); jt.changed(); }; $('clear').onclick = () => { items = []; sample = false; $('fname').textContent = 'Add one or many'; jt.changed(); };
    const p = $('papers'), hit = e => e.target.closest('.paper button'), off = () => p.querySelectorAll('.drop-here').forEach(b => b.classList.remove('drop-here'));
    p.onclick = e => { const b = hit(e); if (b) pick(+b.dataset.id); };
    p.ondragstart = e => { const b = hit(e); if (!b) return; dragged = +b.dataset.id; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); };
    p.ondragover = e => { if (dragged === null) return; e.preventDefault(); e.stopPropagation(); off(); hit(e)?.classList.add('drop-here'); };
    p.ondrop = e => { if (dragged === null) return; e.preventDefault(); e.stopPropagation(); const b = hit(e); if (b) move(dragged, items.findIndex(x => x.id === +b.dataset.id)); };
    p.ondragend = () => { dragged = null; off(); };
  },
  save: [['One PDF', 'PDF', v => dl(out, fileName(v) + '.pdf')],
    ['One PDF per page', 'ZIP', async v => dl(await zipFiles(sheets.map((p, i) => ({name: `${fileName(v)}-${String(i + 1).padStart(2, '0')}.pdf`, data: writePdf([p], fileName(v), v.num, i + 1)}))), fileName(v) + '-pages.zip')]]
});
