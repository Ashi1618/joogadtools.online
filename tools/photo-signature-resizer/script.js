/* JoogadTools 1.0.0 */
/* [label, width, height, unit, smallest KB, biggest KB] */
const PRE = {
  p: {ibps: ['Bank exam (IBPS)', 200, 230, 'px', 20, 50], form: ['Common form, 3.5 × 4.5 cm', 3.5, 4.5, 'cm', 20, 50], big: ['Common form, up to 100 KB', 3.5, 4.5, 'cm', 50, 100], square: ['Square, 600 × 600 px', 600, 600, 'px', 50, 200]},
  s: {ibps: ['Bank exam (IBPS)', 140, 60, 'px', 10, 20], wide: ['Wide, 6 × 2 cm', 6, 2, 'cm', 10, 20], form: ['Common form, 4 × 2 cm', 4, 2, 'cm', 10, 20], big: ['Common form, up to 50 KB', 4, 2, 'cm', 20, 50]}
};
const A = {p: {name: 'sample-photo', turn: 0, ver: 0}, s: {name: 'sample-signature', turn: 0, ver: 0}}, WORD = {p: 'photo', s: 'signature'};
let drag = null, shownMode;

const sizeTools = m => {
  const [, w, h, u, lo, hi] = PRE[m].ibps, n = (id, label, val, more) => TXT(m + id, label, val, 'number', more);
  return [SEL(m + 'pre', 'Ready sizes', [...Object.entries(PRE[m]).map(([k, p]) => [k, p[0]]), ['custom', 'My own size']], 'ibps'),
    SEG(m + 'unit', [['px', 'Pixels'], ['cm', 'Centimetres']], u),
    `<div class="pair">${n('w', 'Width', w, 'min="0.1" step="any"')}${n('h', 'Height', h, 'min="0.1" step="any"')}</div>`,
    `<div id="${m}dpibox">${SEL(m + 'dpi', 'Print quality', [['100', '100 DPI'], ['200', '200 DPI'], ['300', '300 DPI']], '200')}</div>`,
    `<div class="pair">${n('lo', 'Smallest, KB', lo, 'min="0"')}${n('hi', 'Biggest, KB', hi, 'min="1"')}</div>`,
    HINT('Exam rules change. Match these numbers with your form before you upload.')];
};

/* Samples */
function samplePerson() {
  const c = newCanvas(900, 1150), g = c.getContext('2d'), p = (d, f) => { g.fillStyle = f; g.fill(new Path2D(d)); };
  const b = g.createLinearGradient(0, 0, 900, 1150); b.addColorStop(0, '#f4f7fa'); b.addColorStop(1, '#cfdbe6'); g.fillStyle = b; g.fillRect(0, 0, 900, 1150);
  p('M110 1150c10-230 120-300 340-320 220 20 330 90 340 320z', '#27476e'); p('M340 850l110 130 110-130-40-30H380z', '#fff'); p('M370 690h160v150c-40 60-120 60-160 0z', '#b9794f');
  p('M270 450c0-180 80-250 180-250s180 70 180 250c0 190-90 310-180 310S270 640 270 450z', '#d1915f'); p('M255 480c-40-240 60-350 200-350s235 110 190 350c-20-90-40-160-90-190-70 40-180 40-230 10-45 40-60 100-70 180z', '#231a18');
  g.fillStyle = '#231a18'; for (const x of [380, 520]) { g.beginPath(); g.ellipse(x, 470, 17, 11, 0, 0, TAU); g.fill(); g.fillRect(x - 38, 428, 76, 9); }
  g.lineCap = 'round'; g.lineWidth = 8; g.strokeStyle = '#8f5836'; g.stroke(new Path2D('M452 490l-14 82q14 12 32 4')); g.strokeStyle = '#8d3f3a'; g.stroke(new Path2D('M392 640q58 40 116 0')); return c;
}
function sampleSign() {
  const c = newCanvas(1400, 900), g = c.getContext('2d'), b = g.createLinearGradient(0, 0, 1400, 900); b.addColorStop(0, '#e9e3d6'); b.addColorStop(1, '#9d968a'); g.fillStyle = b; g.fillRect(0, 0, 1400, 900);
  g.strokeStyle = '#20356f'; g.lineWidth = 11; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D('M300 560C380 400 440 250 480 270s-20 220-50 320M330 480c90-30 170-30 230-60-60 60-50 130 0 100s60-110 50-100c-20 60-10 120 30 90s50-110 50-90-20 90 10 90 50-150 70-260c-20 110-50 230-30 250s60-90 100-100 10 100 50 90 50-60 70-90 0 100 60 80 90-60 160-90M360 660c240-50 480-60 760-30')); return c;
}

/* Turn by quarter and keep a working copy of sensible size */
function turned(src, q) {
  const k = Math.min(1, 3000 / Math.max(src.width, src.height)), w = src.width * k, h = src.height * k, c = newCanvas(q % 2 ? h : w, q % 2 ? w : h), g = c.getContext('2d');
  g.imageSmoothingQuality = 'high'; g.translate(c.width / 2, c.height / 2); g.rotate(q * Math.PI / 2); g.drawImage(src, -w / 2, -h / 2, w, h); return c;
}
function shrink(s, w, h) {
  while (s.width > w * 2 && s.height > h * 2) { const t = newCanvas(s.width / 2, s.height / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); s = t; }
  return s;
}

/* Lifts the pen marks off the paper. Each pixel is compared with the paper around it, so shadows go too. */
function inkOnly(src, v) {
  const k = Math.min(1, 1400 / Math.max(src.width, src.height)), c = newCanvas(src.width * k, src.height * k), g = c.getContext('2d', {willReadFrequently: true}), W = c.width, H = c.height;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(shrink(src, W, H), 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H), p = d.data, lum = i => p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11;
  const step = Math.max(8, Math.ceil(Math.max(W, H) / 28)), cw = Math.ceil(W / step), ch = Math.ceil(H / step), cell = new Float32Array(cw * ch);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y / step | 0) * cw + (x / step | 0); cell[i] = Math.max(cell[i], lum((y * W + x) * 4)); }
  const paper = cell.map((_, i) => { const x = i % cw, y = i / cw | 0; let m = 1; for (let b = Math.max(0, y - 1); b <= Math.min(ch - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(cw - 1, x + 1); a++) m = Math.max(m, cell[b * cw + a]); return m; });
  const at = (x, y) => paper[clamp(y, 0, ch - 1) * cw + clamp(x, 0, cw - 1)], edge = .45 + v.clean * .0045, tint = {black: [17, 17, 17], blue: [20, 48, 156]}[v.ink], cols = new Uint32Array(W), rows = new Uint32Array(H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const fx = x / step - .5, fy = y / step - .5, x0 = Math.floor(fx), y0 = Math.floor(fy), a = fx - x0, b = fy - y0, i = (y * W + x) * 4;
    const bg = (at(x0, y0) * (1 - a) + at(x0 + 1, y0) * a) * (1 - b) + (at(x0, y0 + 1) * (1 - a) + at(x0 + 1, y0 + 1) * a) * b, o = clamp((edge - lum(i) / bg) / .22, 0, 1);
    if (tint) { p[i] = tint[0]; p[i + 1] = tint[1]; p[i + 2] = tint[2]; } p[i + 3] = o * 255; if (o > .5) { cols[x]++; rows[y]++; }
  }
  g.putImageData(d, 0, 0);
  const ends = l => { let a = l.findIndex(n => n > 1), b = l.length - 1; while (b > a && l[b] < 2) b--; return [a, b]; }, [x0, x1] = ends(cols), [y0, y1] = ends(rows);
  if (x0 < 0 || y0 < 0) throw new Error('No signature found. Use a dark pen on plain paper, or raise Pick up faint ink.');
  const t = newCanvas(x1 - x0 + 1, y1 - y0 + 1); t.getContext('2d').drawImage(c, -x0, -y0); return t;
}

function drawPhoto(v, w, h) {
  const a = A.p, c = newCanvas(w, h), g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  const lines = v.strip ? [v.who.trim(), v.day ? v.day.split('-').reverse().join('-') : ''].filter(Boolean) : [], band = lines.length ? Math.round(h * (lines.length > 1 ? .18 : .11)) : 0, H = h - band;
  const k = Math.max(w / a.work.width, H / a.work.height) * v.zoom / 100, W = a.work.width * k, T = a.work.height * k;
  a.room = [W - w, T - H]; a.soft = k > 1.05;
  g.save(); g.beginPath(); g.rect(0, 0, w, H); g.clip(); g.drawImage(shrink(a.work, W, T), -(W - w) * (v.x + 100) / 200, -(T - H) * (v.y + 100) / 200, W, T); g.restore();
  if (v.light) { const d = g.getImageData(0, 0, w, H), p = d.data, f = 2 ** (-v.light / 60), l = Uint8ClampedArray.from({length: 256}, (_, i) => 255 * (i / 255) ** f); for (let i = 0; i < p.length; i++) if (i % 4 !== 3) p[i] = l[p[i]]; g.putImageData(d, 0, 0); }
  g.fillStyle = '#000'; g.textAlign = 'center'; g.textBaseline = 'middle';
  lines.forEach((t, i) => { const row = band / lines.length; let px = row * .74; g.font = `600 ${px}px Arial,"Nirmala UI",sans-serif`; px *= Math.min(1, w * .94 / g.measureText(t).width); g.font = `600 ${px}px Arial,"Nirmala UI",sans-serif`; g.fillText(t, w / 2, H + row * (i + .53)); });
  return c;
}
function drawSign(v, w, h) {
  const ink = inkOnly(A.s.work, v), c = newCanvas(w, h), g = c.getContext('2d'), pad = Math.min(w, h) * .06, r = Math.min(w, h) * v.thick * .004;
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; A.s.soft = false;
  const k = Math.min((w - pad * 2) / ink.width, (h - pad * 2) / ink.height), W = ink.width * k, H = ink.height * k, s = shrink(ink, W, H);
  for (const [x, y] of r ? [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]] : [[0, 0]]) g.drawImage(s, (w - W) / 2 + x, (h - H) / 2 + y, W, H);
  return c;
}

/* Best quality that fits. Limits hold for both meanings of KB, 1000 and 1024 bytes, when there is room. */
async function fitKB(c, lo, hi, dpi) {
  const min = lo * 1024, max = hi * 1000 >= min ? hi * 1000 : hi * 1024; let a = 1, b = 100, best = null, q = 0;
  while (a <= b) { const m = a + b >> 1, t = await toBlob(c, 'image/jpeg', m / 100); if (t.size <= max) { best = t; q = m; a = m + 1; } else b = m - 1; }
  if (!best) throw new Error(`${c.width} × ${c.height} px does not fit in ${hi} KB. Choose a smaller size or a bigger KB limit.`);
  let u = new Uint8Array(await best.arrayBuffer()); const jfif = u[2] === 255 && u[3] === 224 && u[6] === 74;
  if (jfif) { u[13] = 1; u[14] = u[16] = dpi >> 8; u[15] = u[17] = dpi & 255; }
  let fill = 0;
  if (u.length < min) { // Blank comment blocks: part of the JPG standard, they do not touch the picture
    const at = jfif ? 4 + (u[4] << 8 | u[5]) : 2, parts = [u.slice(0, at)]; fill = Math.max(4, Math.ceil(Math.min(min + (max - min) * .1, max) - u.length));
    for (let left = fill; left;) { let n = Math.min(left, 65537); if (left - n && left - n < 4) n -= 4; const s = new Uint8Array(n).fill(32); s.set([255, 254, n - 2 >> 8, n - 2 & 255]); parts.push(s); left -= n; }
    parts.push(u.slice(at)); best = new Blob(parts, {type: 'image/jpeg'});
  } else best = new Blob([u], {type: 'image/jpeg'});
  return {blob: best, q, fill};
}

function pixels(v, m) {
  const cm = v[m + 'unit'] === 'cm', k = cm ? v[m + 'dpi'] / 2.54 : 1, w = Math.round(v[m + 'w'] * k), h = Math.round(v[m + 'h'] * k), lo = v[m + 'lo'] || 0, hi = v[m + 'hi'];
  if (!(w >= 20 && h >= 20 && w <= 3000 && h <= 3000)) throw new Error(`Enter a ${WORD[m]} size that gives 20 to 3000 px on each side.`);
  if (!(hi >= 1 && hi <= 5000 && lo >= 0 && lo < hi)) throw new Error('Smallest KB must be below biggest KB, and biggest KB can be up to 5000.');
  return {w, h, lo, hi};
}
function place() {
  const c = $('out'), box = $('frame'); if (!c.dataset.w) return;
  const w = +c.dataset.w, h = +c.dataset.h, k = Math.min(3, (box.clientWidth - 40) / w, (box.clientHeight - 150) / h); c.style.width = w * k + 'px'; c.style.height = h * k + 'px';
}
function show(v) {
  const m = v.mode, a = A[m], s = a.size, kb = a.out.size / 1024, c = $('out'), top = s.hi * 1.25;
  c.width = a.canvas.width; c.height = a.canvas.height; c.dataset.w = c.width; c.dataset.h = c.height; c.getContext('2d').drawImage(a.bmp, 0, 0); c.classList.toggle('move', m === 'p'); c.setAttribute('aria-label', `Finished ${WORD[m]}`); place();
  $('band').style.cssText = `left:${s.lo / top * 100}%;width:${(s.hi - s.lo) / top * 100}%`; $('pin').style.left = kb / top * 100 + '%';
  $('told').textContent = `${size(a.out.size)}, inside ${s.lo} to ${s.hi} KB`; $('tag').textContent = `${s.w} × ${s.h} px JPG`;
  $('note').textContent = a.fill ? `The picture needs only ${size(a.out.size - a.fill)}. Blank data was added to reach ${s.lo} KB.` : a.q < 35 ? 'Quality is low at this limit. A smaller size in pixels will look cleaner.' : a.soft ? `Your ${WORD[m]} is smaller than this size, so it may look soft.` : '';
  $('note').hidden = !$('note').textContent; jt.state(`Ready: ${size(a.out.size)}`);
}

JT({
  family: 'photo', title: 'Photo and Signature Resizer', sub: ['The exact size', 'and KB your', 'form asks for'],
  icon: '<path fill="#fff" d="M14 12h56v68H14z"/><circle cx="42" cy="38" r="13" fill="var(--yellow)"/><path fill="var(--yellow)" d="M20 80c0-17 9-24 22-24s22 7 22 24z"/><path fill="var(--coral)" d="M36 74h72v34H36z"/><path fill="none" stroke="var(--ink)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M46 98c8-22 14-18 10-2 8-14 12-12 12-2 6-8 10-6 12 0 6-4 10-4 18-4"/>',
  file: {accept: 'image/*', title: 'Upload photo', hint: 'Sample shown. Click, drop or paste.', take: async ([f]) => {
    const m = jt.values().mode, src = await readImage(f); Object.assign(A[m], {src, name: base(f.name), turn: 0, own: true, work: turned(src, 0)}); A[m].ver++; if (m === 'p') { $('zoom').value = 100; $('x').value = $('y').value = 0; } thumb(src);
  }},
  start: () => { for (const [m, s] of [['p', samplePerson()], ['s', sampleSign()]]) { A[m].src = s; A[m].work = turned(s, 0); } thumb(A.p.src); },
  stage: '<div class="proof"><canvas id="out" role="img"></canvas><div class="meter"><div aria-hidden="true"><i id="band"></i><u id="pin"></u></div><p id="told"></p></div></div><span class="tag" id="tag"></span>',
  tools: [
    ['What are you making?', SEG('mode', [['p', 'Photo'], ['s', 'Signature']]), `<p class="hint" id="note" hidden></p>`],
    ['Photo size', ...sizeTools('p')],
    ['Position', R('zoom', 'Zoom', 100, 300, 100, '%'), R('x', 'Left or right', -100, 100, 0), R('y', 'Up or down', -100, 100, 0), HINT('You can also drag the photo.')],
    ['Name and date on photo', CHK('strip', 'Add a white strip', false), `<div id="stripbox">${TXT('who', 'Name', '', 'text', 'maxlength="60" autocomplete="off"')}${TXT('day', 'Photo date', today(), 'date')}</div>`],
    ['Photo light', R('light', 'Brightness', -50, 50, 0)],
    ['Signature size', ...sizeTools('s')],
    ['Signature ink', SEG('ink', [['black', 'Black'], ['blue', 'Blue'], ['own', 'As it is']]), R('clean', 'Pick up faint ink', 0, 100, 75, '%'), R('thick', 'Make lines thicker', 0, 10, 2)],
    ['Turn', BTN('turn', 'Turn a quarter right')]],
  wait: 120,
  sync(v) {
    const s = v.mode === 's', fs = id => $(id).closest('fieldset');
    for (const id of ['ppre', 'zoom', 'strip', 'light']) fs(id).hidden = s; for (const id of ['spre', 'clean']) fs(id).hidden = !s;
    $('stripbox').hidden = !v.strip; for (const m of 'ps') $(m + 'dpibox').hidden = v[m + 'unit'] !== 'cm';
    document.querySelector('#upbox b').textContent = `Upload ${WORD[v.mode]}`;
    if (A[v.mode].shown !== A[v.mode].ver || shownMode !== v.mode) { const a = A[v.mode]; a.shown = a.ver; shownMode = v.mode; $('fname').textContent = a.own ? a.name : 'Sample shown. Click, drop or paste.'; if (a.src) thumb(a.src); }
  },
  input(e, v) {
    const m = e.name[0], part = e.name.slice(1), set = (k, x) => $(m + k).value = x, unit = u => document.querySelector(`[name=${m}unit][value=${u}]`).checked = true;
    if (!/^[ps](pre|unit|w|h|lo|hi)$/.test(e.name)) return;
    if (part === 'pre') { const p = PRE[m][e.value]; if (p) { set('w', p[1]); set('h', p[2]); unit(p[3]); set('lo', p[4]); set('hi', p[5]); set('dpi', '200'); } return; }
    if (part === 'unit') { const k = v[m + 'dpi'] / 2.54; for (const q of 'wh') set(q, e.value === 'cm' ? +(v[m + q] / k).toFixed(2) : Math.round(v[m + q] * k)); }
    $(m + 'pre').value = 'custom';
  },
  async make(v) {
    for (const m of 'ps') {
      const a = A[m], key = JSON.stringify([a.ver, Object.entries(v).filter(([k]) => m === 'p' ? /^p|^(zoom|x|y|strip|who|day|light)$/.test(k) : /^(spre|sunit|sw|sh|sdpi|slo|shi|ink|clean|thick)$/.test(k))]);
      if (a.key === key) continue;
      a.err = null; a.out = null;
      try {
        const s = a.size = pixels(v, m); a.canvas = (m === 'p' ? drawPhoto : drawSign)(v, s.w, s.h);
        const r = await fitKB(a.canvas, s.lo, s.hi, +v[m + 'dpi']); a.out = r.blob; a.q = r.q; a.fill = r.fill; a.bmp = await createImageBitmap(r.blob); a.key = key;
      } catch (e) { a.err = e; a.key = null; }
    }
    const a = A[v.mode]; if (a.err) { jt.state('Not ready'); $('told').textContent = a.err.message; throw a.err; }
    show(v);
  },
  resize: () => place(),
  ready() {
    $('turn').onclick = () => { const a = A[jt.values().mode]; a.turn = (a.turn + 1) % 4; a.work = turned(a.src, a.turn); a.ver++; jt.changed(); };
    const c = $('out');
    c.onpointerdown = e => { if (jt.values().mode !== 'p' || !A.p.room) return; drag = {x: e.clientX, y: e.clientY, a: +$('x').value, b: +$('y').value, k: c.width / c.clientWidth}; c.setPointerCapture(e.pointerId); };
    c.onpointermove = e => { if (!drag) return; const [w, h] = A.p.room; if (w > 1) $('x').value = drag.a - (e.clientX - drag.x) * drag.k / w * 200; if (h > 1) $('y').value = drag.b - (e.clientY - drag.y) * drag.k / h * 200; jt.changed(); };
    c.onpointerup = c.onpointercancel = () => drag = null;
  },
  reset() { for (const m of 'ps') if (A[m].turn) { A[m].turn = 0; A[m].work = turned(A[m].src, 0); A[m].ver++; } },
  save: [['This file', 'JPG', v => { const a = A[v.mode]; dl(a.out, `${a.name}-${WORD[v.mode]}.jpg`); }],
    ['Photo and signature', 'ZIP', async () => {
      for (const m of 'ps') { if (!A[m].own) throw new Error(`Add your own ${WORD[m]} first. It still shows the sample.`); if (A[m].err) throw A[m].err; }
      dl(await zipFiles([...'ps'].map(m => ({name: WORD[m] + '.jpg', data: A[m].out}))), 'photo-and-signature.zip');
    }]]
});
