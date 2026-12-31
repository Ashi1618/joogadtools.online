/* JoogadTools 1.0.0 */
/* Image Compressor. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, size, base, R, SEG, TXT, HINT, dl, newCanvas, toBlob, scenePhoto, album, JT} = JTKit;
{
const A = album(); let shown;
const EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'};
/* One photo in, smaller file out */
async function shrink(it, c, v) {
  const type = v.type === 'same' ? (EXT[it.type] ? it.type : 'image/jpeg') : v.type, k = v.max > 0 ? Math.min(1, v.max / c.width) : 1, o = newCanvas(c.width * k, c.height * k), g = o.getContext('2d'); g.imageSmoothingQuality = 'high';
  if (type === 'image/jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height); } g.drawImage(c, 0, 0, o.width, o.height);
  const data = await toBlob(o, type, v.q / 100); it.out = data.size; return {data, name: `${base(it.name)}-small.${EXT[data.type]}`};
}
JT({
  family: 'photo',
  file: {accept: 'image/*', many: true, title: 'Upload photos', hint: 'Sample shown. Add one or many.', take: l => A.load(l)},
  start: () => A.sample(scenePhoto(2400), 'sample-balloon.jpg', 'image/jpeg', .98),
  stage: '<canvas class="fit" id="out" role="img" aria-label="Left half original, right half compressed"></canvas><span class="tag" id="tag"></span>',
  tools: [
    ['Quality', R('q', 'Quality', 5, 100, 70, '%'), HINT('Lower quality gives a smaller file. PNG ignores this setting.')],
    ['File type', SEG('type', [['same', 'Same'], ['image/jpeg', 'JPG'], ['image/webp', 'WebP'], ['image/png', 'PNG']])],
    ['Size', TXT('max', 'Longest width in px, 0 keeps it', 1920, 'number', 'min="0" max="10000" step="10"')],
    ['Compare', R('cut', 'Divider', 0, 100, 50, '%'), HINT('Left of the line is the original. Right is compressed.')],
    ['Files', '<ul class="list" id="files" style="margin:0"></ul>']],
  wait: 120, ready: A.ready,
  async make(v) {
    const c = await A.open(), it = A.it, key = [v.type, v.q, v.max, it.name, it.bytes].join();
    if (shown?.key !== key) { const r = await shrink(it, c, v); shown = {...r, key, bmp: await createImageBitmap(r.data)}; }
    const o = $('out'), g = o.getContext('2d'); o.width = c.width; o.height = c.height; const x = o.width * v.cut / 100;
    g.drawImage(c, 0, 0); g.save(); g.beginPath(); g.rect(x, 0, o.width, o.height); g.clip(); g.clearRect(0, 0, o.width, o.height); g.drawImage(shown.bmp, 0, 0, o.width, o.height); g.restore();
    g.fillStyle = '#fff'; g.fillRect(x - o.width / 500, 0, o.width / 250, o.height);
    const d = Math.round((1 - shown.data.size / it.bytes) * 100); $('tag').textContent = `${size(it.bytes)} to ${size(shown.data.size)}, ${d >= 0 ? d + '% smaller' : -d + '% bigger'}`;
    jt.state(A.items.length > 1 ? `Photo ${A.at + 1} of ${A.items.length}` : `${shown.bmp.width} × ${shown.bmp.height} px`); A.list(i => i.out ? `${size(i.bytes)} to ${size(i.out)}` : size(i.bytes));
  },
  save: [['This photo', '', () => dl(shown.data, shown.name)],
    ['All photos', 'ZIP', async v => { await A.zip('compressed-photos.zip', (it, c) => shrink(it, c, v)); A.list(i => `${size(i.bytes)} to ${size(i.out)}`); jt.state(`Total ${size(A.items.reduce((s, i) => s + i.out, 0))} of ${size(A.items.reduce((s, i) => s + i.bytes, 0))}`); }]]
});
}
})();
