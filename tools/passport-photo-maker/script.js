/* JoogadTools 1.0.0 */
/* Passport Photo Maker. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {TAU, $, clamp, size, base, R, OPT, CHK, SEL, TXT, BTN, HINT, say, dl, lib, newCanvas, readImage, thumb, picPdf, JT} = JTKit;
{
const INK = '#5c1026', mix = (a, b, t) => a + (b - a) * t, FACE = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/';
/* Sizes in mm. top and chin: where the head guide sits, as a share of photo height. */
const SIZES = {
  eu: {w: 35, h: 45, top: .09, chin: .84, label: '35 × 45 mm', use: 'India, Europe'},
  us: {w: 50.8, h: 50.8, top: .12, chin: .73, label: '2 × 2 inch', use: 'USA, India visa'},
  std: {w: 30, h: 40, top: .1, chin: .83, label: '30 × 40 mm', use: 'Forms, ID cards'},
  own: {top: .1, chin: .83, label: 'Custom', use: 'Set your own'}
};
const PAPERS = {'4x6': [101.6, 152.4, '4 × 6 in'], '5x7': [127, 177.8, '5 × 7 in'], a4: [210, 297, 'A4'], letter: [215.9, 279.4, 'Letter'], legal: [215.9, 355.6, 'Legal'], one: [0, 0, 'One photo only'], own: [0, 0, 'My own paper']}, UNIT = {mm: 1, cm: 10, in: 25.4};
/* Sample photo: an invented person, drawn here so the page needs no image file */
function sample() {
  const c = document.createElement('canvas'); c.width = 2000; c.height = 2200;
  const g = c.getContext('2d');
  const rad = (x, y, r0, r1, ...k) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); k.forEach((v, i) => q.addColorStop(i / (k.length - 1), v)); return q; };
  const path = (d, f) => { const p = new Path2D(d); g.fillStyle = f; g.fill(p); return p; };
  const line = (d, s, w) => { g.strokeStyle = s; g.lineWidth = w; g.lineCap = 'round'; g.stroke(new Path2D(d)); };
  g.fillStyle = rad(1000, 900, 200, 1500, '#fbfdfe', '#e9f0f4', '#cdd9e0'); g.fillRect(0, 0, 2000, 2200);
  path('M590 900C540 560 700 400 1010 400s470 170 420 520c-10 130-30 250-60 330H640c-30-90-40-220-50-350z', '#1d1414');
  path('M120 2200c20-260 200-340 480-420l250-90h300l250 90c280 80 460 160 480 420z', '#24507f');
  path('M790 1480h420v250c-40 130-120 190-210 190s-170-60-210-190z', '#b97a55');
  g.save(); g.filter = 'blur(24px)'; g.clip(new Path2D('M790 1480h420v250c-40 130-120 190-210 190s-170-60-210-190z')); path('M700 1430h600v140c-90 110-200 150-300 150s-210-40-300-150z', '#8c5436'); g.restore();
  path('M760 1690c60 130 140 220 240 290l-190 190-170-400z', '#f4f7fa'); path('M1240 1690c-60 130-140 220-240 290l190 190 170-400z', '#e3eaf0');
  path('M1000 1980l-70 220h140z', '#f4f7fa');
  for (const s of [-1, 1]) { g.fillStyle = '#c08059'; g.beginPath(); g.ellipse(1000 + s*402, 1080, 62, 118, s*.12, 0, TAU); g.fill(); g.fillStyle = '#99603f'; g.beginPath(); g.ellipse(1000 + s*406, 1085, 30, 70, s*.12, 0, TAU); g.fill(); }
  const face = 'M1000 520c260 0 400 190 396 480-3 220-60 400-160 530-70 90-150 130-236 130s-166-40-236-130c-100-130-157-310-160-530-4-290 136-480 396-480z';
  path(face, rad(930, 980, 80, 760, '#e0a47c', '#d09069', '#a8694a'));
  g.save(); g.clip(new Path2D(face)); g.filter = 'blur(34px)';
  path('M600 560h800v210c-130-70-260-90-400-90s-280 20-400 90z', 'rgba(70,32,22,.55)');
  g.fillStyle = 'rgba(214,110,90,.3)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(1000 + s*225, 1240, 95, 70, 0, 0, TAU); g.fill(); }
  g.fillStyle = 'rgba(110,60,40,.4)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(1000 + s*180, 985, 120, 50, 0, 0, TAU); g.fill(); }
  g.restore();
  path('M596 960c-30-340 130-560 410-560s440 210 400 570c-20-60-40-130-60-190-150 10-330-40-470-150-60 90-130 140-220 160-30 60-50 110-60 170z', '#231818');
  line('M760 520c90-60 190-80 300-70M700 620c50-80 100-120 160-150M1130 490c90 40 160 110 200 200', '#3d2b29', 12);
  for (const s of [-1, 1]) {
    const x = 1000 + s*185;
    g.save(); g.beginPath(); g.moveTo(x - 92, 1030); g.quadraticCurveTo(x, 955, x + 92, 1030); g.quadraticCurveTo(x, 1078, x - 92, 1030); g.closePath();
    g.fillStyle = '#f8f3ef'; g.fill(); g.clip(); g.fillStyle = '#3f2415'; g.beginPath(); g.arc(x, 1020, 44, 0, TAU); g.fill(); g.fillStyle = '#0d0706'; g.beginPath(); g.arc(x, 1020, 21, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x - 14, 1004, 10, 0, TAU); g.fill(); g.restore();
    line(`M${x - 94} 1030Q${x} 950 ${x + 94} 1030`, '#24140f', 13); line(`M${x - 80} 1042Q${x} 1086 ${x + 80} 1042`, 'rgba(120,70,48,.6)', 5);
    line(`M${x - s*95} ${925}Q${x + s*20} 860 ${x + s*118} 925`, '#2a1a16', 28);
  }
  line('M965 1060c-10 90-35 140-50 180 10 34 45 34 85 40 40-6 75-6 85-40', 'rgba(125,68,44,.65)', 11);
  g.fillStyle = 'rgba(80,35,25,.75)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(1000 + s*42, 1268, 20, 9, 0, 0, TAU); g.fill(); }
  path('M868 1412c50-24 95-34 132-18 37-16 82-6 132 18-40 56-85 72-132 72s-92-16-132-72z', '#b4594f'); line('M868 1412c60 14 200 14 264 0', '#74312c', 8);
  line('M940 1535q60 22 120 0', 'rgba(125,68,44,.4)', 9);
  return c;
}
let view, src, fileName = 'sample', cx = .5, cy = .5, mode = 0, anim = 0, peeking = false, full = true, scale = 1, cached = null, photoEdit = false;
const read = () => {
  const d = jt.values(), z = SIZES[d.size], u = UNIT[d.unit], mm = (v, a, b, c) => clamp(v * u || c, a, b), w = z.w || mm(d.ow, 10, 120, 35), h = z.h || mm(d.oh, 10, 120, 45), one = d.paper === 'one', P = PAPERS[d.paper];
  return {w, h, top: z.top, chin: z.chin, zoom: d.zoom / 100, tilt: d.tilt * Math.PI / 180, bright: d.bright, one, paper: one ? [w, h, 'its own page'] : d.paper === 'own' ? [mm(d.pw, 30, 1000, 100), mm(d.ph, 30, 1000, 150), 'your paper'] : P, margin: one ? 0 : d.margin, gap: d.gap, copies: d.copies, cut: d.cut && !one};
};
/* Crop in photo pixels. A tilted crop shrinks so its corners never leave the photo. */
function crop(o) {
  const a = o.w / o.h, s = Math.abs(Math.sin(o.tilt)), c = Math.cos(o.tilt);
  const w = Math.min(src.width / (c + s/a), src.height / (s + c/a)) / o.zoom, h = w / a;
  const bx = (w*c + h*s) / 2 / src.width, by = (w*s + h*c) / 2 / src.height;
  cx = clamp(cx, bx, Math.max(bx, 1 - bx)); cy = clamp(cy, by, Math.max(by, 1 - by));
  return {w, h};
}
/* Draw the tilted photo so the crop centre lands on x, y */
function place(g, o, x, y, s) {
  g.save(); g.translate(x, y); g.rotate(o.tilt); g.scale(s, s); g.drawImage(src, -cx*src.width, -cy*src.height); g.restore();
}
function photo(o, pxW) {
  const c = document.createElement('canvas'); c.width = Math.round(pxW); c.height = Math.round(pxW * o.h / o.w);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  place(g, o, c.width/2, c.height/2, c.width / crop(o).w);
  if (o.bright) { g.globalCompositeOperation = o.bright > 0 ? 'screen' : 'multiply'; const v = Math.round(o.bright > 0 ? o.bright*2 : 255 + o.bright*3); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, c.width, c.height); }
  return c;
}
/* Best fit: try the paper both ways and keep the one that holds more photos */
function layout(o) {
  const [p, q] = o.paper, tryFit = (W, H) => {
    const fit = (len, size) => Math.max(0, Math.floor((len - 2*o.margin + o.gap) / (size + o.gap) + 1e-6));
    const cols = fit(W, o.w), rows = fit(H, o.h); return {W, H, cols, rows, max: cols * rows};
  };
  const land = tryFit(q, p), port = tryFit(p, q), L = port.max > land.max ? port : land;
  L.n = full ? L.max : Math.min(o.copies, L.max);
  const x0 = (L.W - L.cols*o.w - (L.cols - 1)*o.gap) / 2, y0 = (L.H - L.rows*o.h - (L.rows - 1)*o.gap) / 2;
  L.slots = Array.from({length: L.n}, (_, i) => [x0 + i % L.cols * (o.w + o.gap), y0 + Math.floor(i / L.cols) * (o.h + o.gap)]);
  return L;
}
function show(t = mode) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = Math.round(view.clientWidth * dpr), H = Math.round(view.clientHeight * dpr);
  if (!W || !H || !src) return;
  if (view.width !== W || view.height !== H) { view.width = W; view.height = H; cached = null; }
  const g = view.getContext('2d'); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  if (peeking) { const s = Math.min(W / src.width, H / src.height); g.drawImage(src, (W - src.width*s)/2, (H - src.height*s)/2, src.width*s, src.height*s); return; }
  const o = read(), c = crop(o), m = 26 * dpr, fh = Math.min(H - 2*m, (W - 2*m) * o.h / o.w), fw = fh * o.w / o.h, fx = (W - fw)/2, fy = (H - fh)/2;
  scale = fw / c.w / dpr;
  cached ||= photo(o, fw);
  if (t < 1) { g.globalAlpha = .3 * (1 - t); place(g, o, W/2, H/2, fw / c.w); g.globalAlpha = 1; }
  if (!t) g.drawImage(cached, fx, fy, fw, fh);
  else {
    const L = layout(o), s = Math.min((W - 2*m) / L.W, (H - 2*m) / L.H), px = (W - L.W*s)/2, py = (H - L.H*s)/2;
    g.globalAlpha = Math.min(1, t * 2.5); g.fillStyle = 'rgba(92,16,38,.18)'; g.fillRect(px + 6*dpr, py + 6*dpr, L.W*s, L.H*s);
    g.fillStyle = '#fff'; g.fillRect(px, py, L.W*s, L.H*s); g.strokeStyle = INK; g.lineWidth = dpr; g.strokeRect(px, py, L.W*s, L.H*s); g.globalAlpha = 1;
    for (let i = L.n - 1; i >= 0; i--) {
      const e = clamp(t * 1.6 - i / L.n * .6, 0, 1), [x, y] = L.slots[i];
      const a = mix(fx, px + x*s, e), b = mix(fy, py + y*s, e), w = mix(fw, o.w*s, e), h = mix(fh, o.h*s, e);
      g.drawImage(cached, a, b, w, h);
      if (o.cut) { g.strokeStyle = '#9a9a9a'; g.lineWidth = Math.max(1, .6*dpr); g.strokeRect(a, b, w, h); }
    }
  }
  if (t < 1) {
    g.globalAlpha = 1 - t; g.strokeStyle = INK; g.lineWidth = 2*dpr; g.strokeRect(fx, fy, fw, fh);
    if ($('guide').checked) {
      const y1 = fy + o.top*fh, y2 = fy + o.chin*fh, d = new Path2D(); d.ellipse(W/2, (y1 + y2)/2, (y2 - y1)*.36, (y2 - y1)/2, 0, 0, TAU);
      for (const y of [y1, y2]) { d.moveTo(fx, y); d.lineTo(fx + fw, y); }
      g.setLineDash([8*dpr, 6*dpr]); g.strokeStyle = '#fff'; g.lineWidth = 4*dpr; g.stroke(d); g.strokeStyle = '#0a6fd1'; g.lineWidth = 2*dpr; g.stroke(d); g.setLineDash([]);
      g.font = `600 ${14*dpr}px "Familjen Grotesk","Segoe UI",sans-serif`; g.textBaseline = 'middle';
      for (const [y, s] of [[y1, 'Top of head'], [y2, 'Chin']]) { const w = g.measureText(s).width + 14*dpr, x = Math.min(fx + fw + 8*dpr, W - w - 4*dpr); g.fillStyle = '#0a6fd1'; g.fillRect(x, y - 12*dpr, w, 24*dpr); g.fillStyle = '#fff'; g.fillText(s, x + 7*dpr, y + dpr); }
    }
    g.globalAlpha = 1;
  }
}
function caption() {
  const o = read(), L = layout(o);
  $('tag').textContent = peeking ? 'Original photo' : mode ? `${L.n} ${L.n === 1 ? 'photo' : 'photos'} on ${o.paper[2]}` : 'Drag to fit the face';
}
function generate(move) {
  cancelAnimationFrame(anim); if (!layout(read()).n) { mode = 0; show(); caption(); throw new Error('This photo size does not fit the paper. Reduce the page margin or choose bigger paper.'); } const from = mode ? 0 : mode; mode = 1; caption(); if (!move || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  const t0 = performance.now(), step = now => { const p = clamp((now - t0) / 700, 0, 1); show(mix(from, 1, 1 - (1 - p) ** 3)); if (p < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step);
}
/* Photo changes return to the placing view. Sheet changes update the sheet in place. */
function edit() { cancelAnimationFrame(anim); cached = null; mode = 0; photoEdit = true; show(); caption(); limits(); jt.due(true); }
function limits() {
  if (!src) return; const o = read(), L = layout(o), c = $('copies'), on = jt.values(); c.max = Math.max(1, L.max); if (full) c.value = c.max; $('copies-o').textContent = c.value; c.style.setProperty('--p', (c.max > 1 ? (c.value - 1) / (c.max - 1) * 100 : 100) + '%');
  $('own').hidden = on.size !== 'own'; $('sheet').hidden = on.paper !== 'own'; $('unit').parentNode.hidden = on.size !== 'own' && on.paper !== 'own'; for (const n of ['copies', 'margin', 'gap']) $(n).closest('.row').hidden = o.one;
  const dpi = Math.round(crop(o).w / o.w * 25.4), low = dpi < 300; $('note').textContent = low ? `Print detail is ${dpi} dpi. Use a bigger photo or less zoom to reach 300 dpi.` : `Print detail is ${dpi} dpi. Sharp enough to print.`; $('note').classList.toggle('low', low);
}
/* Finds the face, then sets tilt, zoom and position so the head fills the guide */
async function fitFace() {
  const b = $('fitface'); b.disabled = true; b.textContent = 'Looking for the face…';
  try {
    await lib(FACE + 'dist/face-api.min.js'); const N = faceapi.nets; if (!N.tinyFaceDetector.isLoaded) try { await N.tinyFaceDetector.loadFromUri(FACE + 'model/'); await N.faceLandmark68Net.loadFromUri(FACE + 'model/'); } catch { throw new Error('The face finder did not load. Check your connection and try again.'); }
    const k = Math.min(1, 1200 / Math.max(src.width, src.height)), t = newCanvas(src.width * k, src.height * k); t.getContext('2d').drawImage(src, 0, 0, t.width, t.height); const all = await faceapi.detectAllFaces(t, new faceapi.TinyFaceDetectorOptions({inputSize: 512, scoreThreshold: .4})).withFaceLandmarks();
    if (!all.length) throw new Error('No face found. Place it by hand with drag and zoom.'); const p = all.sort((a, c) => c.detection.box.area - a.detection.box.area)[0].landmarks.positions.map(q => [q.x / k, q.y / k]), mid = (a, c) => [0, 1].map(i => p.slice(a, c).reduce((s, q) => s + q[i], 0) / (c - a)), L = mid(36, 42), Rr = mid(42, 48), nose = p[30], chin = p[8];
    const tilt = clamp(Math.round(-Math.atan2(Rr[1] - L[1], Rr[0] - L[0]) * 180 / Math.PI), -15, 15); $('tilt').value = tilt; $('zoom').value = 100; const a = tilt * Math.PI / 180, turn = ([x, y], s = 1) => [x * Math.cos(a) - s * y * Math.sin(a), s * x * Math.sin(a) + y * Math.cos(a)], E = turn([(L[0] + Rr[0]) / 2, (L[1] + Rr[1]) / 2]), C = turn(chin), head = (C[1] - E[1]) * 2.1;
    const o = read(), h = head / (o.chin - o.top), full0 = crop({...o, zoom: 1}).h; $('zoom').value = clamp(Math.round(full0 / h * 100), 100, 400); const real = full0 / ($('zoom').value / 100), y = C[1] - o.chin * real + real / 2, q = turn([E[0], y], -1); cx = q[0] / src.width; cy = q[1] / src.height;
    jt.changed(); edit(); const r = Math.hypot(nose[0] - L[0], nose[1] - L[1]) / Math.hypot(nose[0] - Rr[0], nose[1] - Rr[1]); say(all.length > 1 ? 'More than one face found. The biggest one is used.' : r < .6 || r > 1.4 ? 'The face looks turned to one side. Offices usually want it straight.' : 'Face fitted. Check that the whole hair is inside the guide.');
  } catch (e) { say(e.message); } b.disabled = false; b.textContent = 'Fit the face for me';
}
const DPI = 300, dots = (mm, dpi = DPI) => Math.round(mm / 25.4 * dpi);
/* JPG bytes with the real dpi written in, so print software keeps the physical size */
async function jpg(c, dpi) {
  const b = await new Promise((ok, no) => c.toBlob(v => v ? ok(v) : no(new Error('encode')), 'image/jpeg', .95)), u = new Uint8Array(await b.arrayBuffer());
  if (u[6] === 0x4A && u[7] === 0x46) { u[13] = 1; u[14] = u[16] = dpi >> 8; u[15] = u[17] = dpi & 255; }
  return u;
}
const pdf = async (o, L) => { const img = photo(o, dots(o.w, 600)), k = 72 / 25.4; return picPdf(await jpg(img, 600), img.width, img.height, L.W * k, L.H * k, L.slots.map(([x, y]) => [x * k, y * k, o.w * k, o.h * k]), o.cut); };
function sheet(o, L) {
  const c = document.createElement('canvas'), g = c.getContext('2d'), p = photo(o, dots(o.w)); c.width = dots(L.W); c.height = dots(L.H);
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.strokeStyle = '#999'; g.lineWidth = 1;
  for (const [x, y] of L.slots) { g.drawImage(p, dots(x), dots(y)); if (o.cut) g.strokeRect(dots(x) - .5, dots(y) - .5, p.width + 1, p.height + 1); }
  return c;
}
const PHOTO = /^(size|ow|oh|unit|zoom|tilt|bright)$/;
JT({
  family: 'studio',
  file: {accept: 'image/*', link: true, title: 'Upload photo', hint: 'Sample shown. Click, drop or paste.', take: async ([f]) => { src = await readImage(f); fileName = base(f.name); cx = cy = .5; $('zoom').value = 100; $('tilt').value = $('bright').value = 0; thumb(src); edit(); }},
  start: () => { src = sample(); $('zoom').value = 130; thumb(src); $('zoom').style.setProperty('--p', '10%'); $('zoom-o').textContent = '130%'; limits(); },
  stage: '<canvas id="view" tabindex="0" role="img" aria-label="Photo preview. Drag or use arrow keys to move the photo."></canvas><span class="tag" id="tag"></span>',
  bar: ['guide', 'Head guide'], peek: on => { if (peeking === on || !src) return; cancelAnimationFrame(anim); peeking = on; caption(); show(); },
  tools: [
    ['Photo size', OPT('size', Object.entries(SIZES).map(([k, s]) => [k, s.label, s.use])), `<div class="pair" id="own">${TXT('ow', 'Width', 40, 'number', 'min="0.1" step="any"')}${TXT('oh', 'Height', 50, 'number', 'min="0.1" step="any"')}</div>`, SEL('unit', 'Unit', [['mm', 'Millimetres'], ['cm', 'Centimetres'], ['in', 'Inches']])],
    ['Adjust photo', BTN('fitface', 'Fit the face for me'), R('zoom', 'Zoom', 100, 400, 100, '%'), R('tilt', 'Tilt', -15, 15, 0, '°'), R('bright', 'Brightness', -40, 40, 0), HINT('', 'note')],
    ['Paper', SEL('paper', 'Print on', Object.entries(PAPERS).map(([k, [, , t]]) => [k, t])), `<div class="pair" id="sheet">${TXT('pw', 'Paper width', 100, 'number', 'min="0.1" step="any"')}${TXT('ph', 'Paper height', 150, 'number', 'min="0.1" step="any"')}</div>`, R('copies', 'Copies', 1, 8, 8), R('margin', 'Page margin', 0, 25, 3, ' mm'), R('gap', 'Gap between photos', 0, 15, 2, ' mm'), CHK('cut', 'Cut lines', true), HINT('Print at 100% scale. "Fit to page" changes the photo size.')]],
  wait: 0, sync: () => limits(), resize: () => { if (view) show(); },
  input(e) { if (e.name === 'copies') full = +e.value >= +e.max; if (e.name === 'unit') { const k = (UNIT[e.dataset.was || 'mm']) / UNIT[e.value]; for (const n of ['ow', 'oh', 'pw', 'ph']) $(n).value = +($(n).value * k).toFixed(2); e.dataset.was = e.value; } if (PHOTO.test(e.name)) edit(); },
  reset() { full = true; cx = cy = .5; $('unit').dataset.was = 'mm'; edit(); },
  ready() {
    view = $('view'); $('fitface').onclick = fitFace; $('guide').onchange = () => { if (mode && $('guide').checked) edit(); else show(); }; document.fonts?.ready.then(() => { if (!mode) show(); }); let grab = null;
    view.onpointerdown = e => { if (e.button) return; grab = {x: e.clientX, y: e.clientY}; view.setPointerCapture(e.pointerId); view.classList.add('drag'); if (mode) edit(); };
    view.onpointermove = e => { if (!grab) return; const dx = (e.clientX - grab.x) / scale, dy = (e.clientY - grab.y) / scale, a = read().tilt; grab = {x: e.clientX, y: e.clientY}; cx -= (dx * Math.cos(a) + dy * Math.sin(a)) / src.width; cy -= (dy * Math.cos(a) - dx * Math.sin(a)) / src.height; edit(); }; view.onpointerup = view.onpointercancel = () => { grab = null; view.classList.remove('drag'); };
    const zoomBy = n => { $('zoom').value = +$('zoom').value + n; edit(); jt.changed(); }; view.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoomBy(-Math.sign(e.deltaY) * 8); }, {passive: false});
    view.onkeydown = e => { const d = {ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (!d) return; e.preventDefault(); cx += d[0] * .005; cy += d[1] * .005; edit(); };
  },
  make(v, {manual}) { if (photoEdit && !manual) { photoEdit = false; jt.due(true); return; } photoEdit = false; generate(manual); },
  save: [['Print sheet', 'PDF', async () => { const o = read(); dl(await pdf(o, layout(o)), `${fileName}-passport-sheet.pdf`); }], ['Print sheet', 'JPG, 300 dpi', async () => { const o = read(); dl(new Blob([await jpg(sheet(o, layout(o)), DPI)], {type: 'image/jpeg'}), `${fileName}-passport-sheet.jpg`); }], ['One photo', 'JPG, 300 dpi', async () => { const o = read(); dl(new Blob([await jpg(photo(o, dots(o.w)), DPI)], {type: 'image/jpeg'}), `${fileName}-passport-photo.jpg`); }]]
});
}
})();
