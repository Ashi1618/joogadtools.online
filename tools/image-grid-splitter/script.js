/* JoogadTools 1.0.0 */
/* Insta Grid Splitter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {TAU, $, clamp, num, size, base, R, SEG, HINT, say, dl, copy, readImage, thumb, zipFiles, JT} = JTKit;
{
/* Sample photo: a balloon over hills, drawn here so the page needs no image file */
function sample() {
  const c = document.createElement('canvas'); c.width = 3700; c.height = 4320;
  const g = c.getContext('2d'); g.scale(4, 4); g.translate(-77.5, 0);
  const lin = (y0, y1, ...k) => { const q = g.createLinearGradient(0, y0, 0, y1); k.forEach((v, i) => q.addColorStop(i / (k.length - 1), v)); return q; };
  g.fillStyle = lin(0, 900, '#2f7fb5', '#8cc7d8', '#ffd9b0', '#ffb08a'); g.fillRect(0, 0, 1080, 1080);
  g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(800, 690, 62, 0, TAU); g.fill();
  const cloud = (x, y, s) => { g.fillStyle = 'rgba(255,255,255,.88)'; for (const [a, b, r] of [[-70,10,34],[-30,-12,48],[25,-22,56],[75,2,40]]) { g.beginPath(); g.arc(x + a*s, y + b*s, r*s, 0, TAU); g.fill(); } g.fillRect(x - 70*s, y + 4*s, 145*s, 38*s); };
  cloud(215, 225, 1); cloud(900, 330, .95); cloud(150, 560, .6);
  const hill = (y, amp, f, ph, st) => { g.fillStyle = st; g.beginPath(); g.moveTo(0, 1080); for (let x = 0; x <= 1080; x += 6) g.lineTo(x, y + amp*Math.sin(x/f + ph) + amp*.4*Math.sin(x/f*2.7 + ph)); g.lineTo(1080, 1080); g.fill(); };
  hill(765, 42, 150, .4, lin(700, 900, '#9a7fa8', '#c79aa6'));
  hill(835, 38, 190, 2.2, lin(780, 960, '#4f8a86', '#79ab8d'));
  hill(915, 30, 230, 4.1, lin(860, 1080, '#2c6e55', '#174a3e'));
  for (let i = 0; i < 46; i++) { const x = i*24 + (i*37 % 15), y = 972 + (i*29 % 60), s = 22 + (i*17 % 16); g.fillStyle = i % 2 ? '#123c33' : '#1d5646'; g.beginPath(); g.moveTo(x, y - s*2); g.lineTo(x + s*.7, y + 14); g.lineTo(x - s*.7, y + 14); g.fill(); }
  const balloon = (x, y, s, cols) => {
    g.save(); g.translate(x, y); g.scale(s, s);
    const env = w => { g.beginPath(); g.moveTo(0, -270); g.bezierCurveTo(w*1.28, -270, w*1.25, 40, w*.2, 215); g.lineTo(-w*.2, 215); g.bezierCurveTo(-w*1.25, 40, -w*1.28, -270, 0, -270); g.closePath(); };
    [235, 178, 112, 42].forEach((w, i) => { env(w); g.fillStyle = cols[i % cols.length]; g.fill(); });
    env(235); g.save(); g.clip();
    const sh = g.createRadialGradient(-80, -130, 30, 0, -40, 290); sh.addColorStop(0, 'rgba(255,255,255,.38)'); sh.addColorStop(.45, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(60,0,50,.42)'); g.fillStyle = sh; g.fillRect(-300, -300, 600, 600);
    g.restore();
    g.strokeStyle = '#4a2b22'; g.lineWidth = 4; for (const k of [-1, -.35, .35, 1]) { g.beginPath(); g.moveTo(k*44, 215); g.lineTo(k*32, 278); g.stroke(); }
    g.fillStyle = '#8b5232'; g.beginPath(); g.roundRect(-38, 276, 76, 54, 9); g.fill(); g.fillStyle = '#5f3522'; g.fillRect(-42, 272, 84, 11);
    g.restore();
  };
  balloon(540, 400, 1.22, ['#e5325f', '#ffd12e', '#e5325f', '#fff4dc']);
  balloon(905, 560, .24, ['#0f6b74', '#f7f0d8']); balloon(205, 715, .17, ['#f08a24', '#ffe9b8']);
  return c;
}
let view, src, fileName = 'sample-balloon', cx = .5, cy = .5, split = 0, anim = 0, peeking = false, tiles = [], photoEdit = false;
const read = () => { const d = jt.values(); return {rows: +d.rows, tile: +d.tile, zoom: d.zoom / 100, type: d.type, px: +d.px, ext: d.type === 'jpeg' ? 'jpg' : d.type}; };
/* Part of the photo that fills the grid, in photo pixels. Keeps the centre inside the photo. */
function crop(o = read()) {
  const a = 3 * o.tile / o.rows, w = Math.min(src.width, src.height * a) / o.zoom, h = w / a;
  cx = clamp(cx, w/2/src.width, 1 - w/2/src.width); cy = clamp(cy, h/2/src.height, 1 - h/2/src.height);
  return {x: cx*src.width - w/2, y: cy*src.height - h/2, w, h, a};
}

/* Preview. t = 0: one photo with cut lines. t = 1: separate tiles. */
function show(t = split) {
  const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(view.clientWidth * dpr), h = Math.round(view.clientHeight * dpr);
  if (!w || !h || !src) return;
  if (view.width !== w || view.height !== h) { view.width = w; view.height = h; }
  const g = view.getContext('2d'); g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high';
  if (peeking) { const s = Math.min(w / src.width, h / src.height); g.drawImage(src, (w - src.width*s)/2, (h - src.height*s)/2, src.width*s, src.height*s); return; }
  const o = read(), c = crop(o), m = 22 * dpr, gap = 9 * dpr * t;
  const bw = Math.min(w - 2*m, (h - 2*m) * c.a), tw = (bw - 2*gap) / 3, th = tw / o.tile, bh = th*o.rows + gap*(o.rows - 1);
  const ox = (w - bw) / 2, oy = (h - bh) / 2, s = bw / c.w;
  if (t < 1) { g.globalAlpha = .28 * (1 - t); g.drawImage(src, ox - c.x*s, oy - c.y*s, src.width*s, src.height*s); g.globalAlpha = 1; }
  tiles = [];
  for (let r = 0; r < o.rows; r++) for (let k = 0; k < 3; k++) {
    const x = ox + k*(tw + gap), y = oy + r*(th + gap), n = o.rows*3 - (r*3 + k);
    tiles.push({x: x/dpr, y: y/dpr, w: tw/dpr, h: th/dpr, r, k, n});
    g.drawImage(src, c.x + k*c.w/3, c.y + r*c.h/o.rows, c.w/3, c.h/o.rows, x, y, tw + (t ? 0 : .6), th + (t ? 0 : .6));
  }
  if (t < 1) {
    g.globalAlpha = 1 - t; g.beginPath(); g.rect(ox, oy, bw, bh);
    for (let k = 1; k < 3; k++) { g.moveTo(ox + k*(tw + gap) - gap/2, oy); g.lineTo(ox + k*(tw + gap) - gap/2, oy + bh); }
    for (let r = 1; r < o.rows; r++) { g.moveTo(ox, oy + r*(th + gap) - gap/2); g.lineTo(ox + bw, oy + r*(th + gap) - gap/2); }
    g.strokeStyle = '#0f4740'; g.lineWidth = 4*dpr; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2*dpr; g.stroke(); g.globalAlpha = 1;
  }
  if ($('nums').checked) {
    const rad = clamp(tw * .13, 11*dpr, 18*dpr);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${rad*1.15}px "Familjen Grotesk","Segoe UI",sans-serif`;
    for (const q of tiles) {
      const x = q.x*dpr + rad + 7*dpr, y = q.y*dpr + rad + 7*dpr;
      g.fillStyle = q.n === 1 ? '#ffd12e' : '#fff'; g.beginPath(); g.arc(x, y, rad, 0, TAU); g.fill();
      g.fillStyle = '#0f4740'; g.fillText(q.n, x, y + rad*.06);
    }
  }
}
function generate(move) {
  cancelAnimationFrame(anim); if (!move || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) { split = 1; return show(); } const t0 = performance.now(), from = split === 1 ? 0 : split;
  const step = now => { const p = clamp((now - t0) / 550, 0, 1); split = p < 1 ? from + (1 - from) * (1 - (1 - p) ** 3) : 1; show(); if (p < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step);
}
/* Any crop or grid change joins the tiles again until Generate is pressed */
function edit() { cancelAnimationFrame(anim); split = 0; photoEdit = true; show(); note(); jt.due(true); }
function note() { if (!src) return; const px = Math.round(crop().w / 3), low = px < 1080; $('note').textContent = low ? `Each tile gets only ${px} px of photo detail. Use a bigger photo or less zoom for sharp posts.` : `Each tile has ${num(px)} px of photo detail. Sharp enough for Instagram.`; $('note').classList.toggle('low', low); }
/* Files */
function render(o, x, y, w, h, outW, outH) {
  const c = document.createElement('canvas'); c.width = outW; c.height = outH;
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (o.type === 'jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, outW, outH); }
  g.drawImage(src, x, y, w, h, 0, 0, outW, outH);
  return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('encode')), 'image/' + o.type, .95));
}
function tileBlob(o, c, r, k) {
  const w = o.px || Math.max(1, Math.round(c.w / 3));
  return render(o, c.x + k*c.w/3, c.y + r*c.h/o.rows, c.w/3, c.h/o.rows, w, Math.max(1, Math.round(w / o.tile)));
}
const tileName = (q, o) => `post-${String(q.n).padStart(2, '0')}_row-${q.r + 1}_col-${q.k + 1}.${o.ext}`;
async function saveTile(q) { const o = read(); try { download(await tileBlob(o, crop(o), q.r, q.k), tileName(q, o)); } catch { say('Could not create that tile. Choose the 1080 px tile size and try again.'); } }
const download = dl, order = () => tiles.map(q => ({...q})).sort((a, b) => a.n - b.n);
JT({
  family: 'grid',
  file: {accept: 'image/*', link: true, title: 'Upload photo', hint: 'Sample shown. Click, drop or paste.', take: async ([f]) => { src = await readImage(f); fileName = base(f.name); cx = cy = .5; $('zoom').value = 100; thumb(src); edit(); }},
  start: () => { src = sample(); thumb(src); note(); },
  stage: '<canvas id="view" tabindex="0" role="img" aria-label="Grid preview. Drag or use arrow keys to move the photo."></canvas><span class="tag" id="tag" hidden></span>',
  bar: ['nums', 'Post order'], peek: on => { if (peeking === on || !src) return; peeking = on; $('tag').textContent = 'Original photo'; $('tag').hidden = !on; show(); },
  tools: [
    ['Grid', `<div class="shapes">${[1, 2, 3, 4, 5, 6].map(n => `<label title="3 × ${n}"><input type="radio" name="rows" value="${n}" aria-label="3 across, ${n} down, ${3 * n} posts" ${n === 3 ? 'checked' : ''}><b>3 × ${n}</b></label>`).join('')}</div>`],
    ['Tile shape', SEG('tile', [['0.75', 'Tall 3:4'], ['1', 'Square 1:1']])], ['Crop', R('zoom', 'Zoom', 100, 400, 100, '%'), HINT('Drag the preview to move the photo.')], ['File type', SEG('type', [['jpeg', 'JPG'], ['png', 'PNG'], ['webp', 'WebP']])], ['Tile size', SEG('px', [['1080', '1080 px wide'], ['0', 'As in photo']]), HINT('', 'note')],
    ['How to post', '<ol class="steps"><li>Post tile 1 first. It is the bottom right one.</li><li>Follow the numbers up to the top left.</li><li>Click any tile in the preview to save only that one.</li></ol>']],
  wait: 0, sync: () => note(), resize: () => { if (view) show(); }, input(e) { if (!/^(type|px)$/.test(e.name)) edit(); }, reset() { cx = cy = .5; edit(); },
  ready() {
    view = $('view'); $('nums').onchange = () => show(); document.fonts?.ready.then(() => show()); let grab = null; const at = e => { const b = view.getBoundingClientRect(); return tiles.find(q => e.clientX - b.left >= q.x && e.clientX - b.left < q.x + q.w && e.clientY - b.top >= q.y && e.clientY - b.top < q.y + q.h); };
    view.onpointerdown = e => { if (e.button) return; grab = {x: e.clientX, y: e.clientY, cx, cy, moved: false}; view.setPointerCapture(e.pointerId); };
    view.onpointermove = e => { if (!grab) { view.style.cursor = split === 1 && at(e) ? 'pointer' : ''; return; } const dx = e.clientX - grab.x, dy = e.clientY - grab.y; if (!grab.moved && Math.hypot(dx, dy) < 5) return; grab.moved = true; view.style.cursor = ''; view.classList.add('drag'); const s = (tiles[2].x + tiles[2].w - tiles[0].x) / crop().w; cx = grab.cx - dx / s / src.width; cy = grab.cy - dy / s / src.height; edit(); };
    view.onpointerup = e => { const was = grab; grab = null; view.classList.remove('drag'); if (was && !was.moved && split === 1) { const q = at(e); if (q) saveTile(q); } }; view.onpointercancel = () => { grab = null; view.classList.remove('drag'); };
    view.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); $('zoom').value = +$('zoom').value - Math.sign(e.deltaY) * 8; edit(); jt.changed(); }, {passive: false}); view.onkeydown = e => { const d = {ArrowLeft: [1, 0], ArrowRight: [-1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1]}[e.key]; if (!d) return; e.preventDefault(); cx -= d[0] * .01; cy -= d[1] * .01; edit(); };
  },
  make(v, {manual}) { if (photoEdit && !manual) { photoEdit = false; jt.due(true); return; } photoEdit = false; generate(manual); },
  save: [['All tiles', 'ZIP', async () => { const o = read(), c = crop(o), files = []; for (const q of order()) files.push({name: tileName(q, o), data: await tileBlob(o, c, q.r, q.k)}); dl(await zipFiles(files), `${fileName}-grid.zip`); }], ['Cropped photo', 'one file', async () => { const o = read(), c = crop(o), w = Math.round(Math.min(3 * (o.px || c.w / 3), Math.sqrt(16e6 * c.a))); dl(await render(o, c.x, c.y, c.w, c.h, w, Math.round(w / c.a)), `${fileName}-crop.${o.ext}`); }], ['Copy posting steps', '', () => { const o = read(); return copy(`Post these tiles to Instagram in this order:\n${order().map(q => `${q.n}. ${tileName(q, o)}`).join('\n')}`); }]]
});
}
})();
