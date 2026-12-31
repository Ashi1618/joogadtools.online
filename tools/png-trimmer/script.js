/* JoogadTools 1.0.0 */
/* PNG Trimmer. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, size, base, R, SEG, HINT, dl, newCanvas, toBlob, mangoPhoto, album, JT} = JTKit;
{
const A = album(); let out;
/* Finds the box that still has something in it, then adds the chosen space */
function trim(c, v) {
  const w = c.width, h = c.height, p = c.getContext('2d').getImageData(0, 0, w, h).data, t = v.tol * 2.55, bg = [p[0], p[1], p[2], p[3]], clear = bg[3] < 128;
  const full = i => clear ? p[i + 3] > t : Math.max(Math.abs(p[i] - bg[0]), Math.abs(p[i + 1] - bg[1]), Math.abs(p[i + 2] - bg[2]), Math.abs(p[i + 3] - bg[3])) > t;
  let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (full((y * w + x) * 4)) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  if (x1 < 0) return null; const box = [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
  const o = newCanvas(box[2] + v.left + v.right, box[3] + v.top + v.bottom), g = o.getContext('2d'); if (!clear) { g.fillStyle = `rgb(${bg.slice(0, 3)})`; g.fillRect(0, 0, o.width, o.height); } g.drawImage(c, x0, y0, box[2], box[3], v.left, v.top, box[2], box[3]); return {c: o, box};
}
JT({
  family: 'photo', go: 'Trim',
  file: {accept: 'image/*', many: true, link: true, title: 'Upload pictures', hint: 'Sample shown. Add one or many.', take: l => A.load(l)},
  start: () => A.sample(mangoPhoto(), 'sample-mango.png', 'image/png'),
  stage: '<canvas class="fit check" id="out" role="img" aria-label="Trim preview"></canvas><span class="tag" id="tag"></span>',
  tools: [
    ['Trim', R('tol', 'Tolerance', 0, 100, 5, '%'), HINT('Raise it when the edge is slightly dirty or the background is not one flat colour.'), SEG('show', [['after', 'Trimmed'], ['before', 'Cut area']])],
    ['Add space back', R('all', 'All sides', 0, 500, 0, ' px'), R('top', 'Top', 0, 500, 0, ' px'), R('right', 'Right', 0, 500, 0, ' px'), R('bottom', 'Bottom', 0, 500, 0, ' px'), R('left', 'Left', 0, 500, 0, ' px')],
    ['Files', '<ul class="list" id="files" style="margin:0"></ul>']],
  wait: 80, ready: A.ready, input(e, v) { if (e.name === 'all') for (const k of ['top', 'right', 'bottom', 'left']) $(k).value = v.all; },
  async make(v) {
    const c = await A.open(); A.list(i => size(i.bytes)); out = trim(c, v); if (!out) throw new Error('Nothing is left at this tolerance. Lower it and try again.');
    const s = v.show === 'before' ? c : out.c, o = $('out'), g = o.getContext('2d'); o.width = s.width; o.height = s.height; g.drawImage(s, 0, 0);
    if (v.show === 'before') { const [x, y, w, h] = out.box; g.fillStyle = '#3b124899'; g.beginPath(); g.rect(0, 0, o.width, o.height); g.rect(x, y, w, h); g.fill('evenodd'); }
    $('tag').textContent = `${c.width} × ${c.height} to ${out.c.width} × ${out.c.height} px`; jt.state(`${Math.max(0, Math.round((1 - out.box[2] * out.box[3] / c.width / c.height) * 100))}% empty space cut`);
  },
  save: [['This picture', 'PNG', async () => dl(await toBlob(out.c), `${base(A.it.name)}-trimmed.png`)], ['All pictures', 'ZIP', v => A.zip('trimmed.zip', async (it, c) => { const r = trim(c, v); if (!r) throw new Error(`Nothing is left of ${it.name} at this tolerance.`); return {name: `${base(it.name)}-trimmed.png`, data: await toBlob(r.c)}; })]]
});
}
})();
