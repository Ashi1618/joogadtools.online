/* JoogadTools 1.0.0 */
/* Image Resizer. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, clamp, size, base, R, SEG, CHK, SEL, TXT, COL, HINT, say, dl, lib, newCanvas, toBlob, scenePhoto, album, JT} = JTKit;
{
const A = album(); let result;
const EXT = {'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp'};
const PRE = {'1080x1080': 'Instagram post', '1080x1350': 'Instagram portrait', '1080x1920': 'Story or reel', '1280x720': 'YouTube thumbnail', '820x312': 'Facebook cover', '1500x500': 'X header', '1920x1080': 'Full HD', '600x600': 'Passport upload', '100%': 'Same size', '50%': 'Half size', '25%': 'Quarter size', '200%': '2 times bigger', '400%': '4 times bigger'};
const setSize = p => { const [w, h] = p.endsWith('%') ? [A.pic.width * parseInt(p) / 100, A.pic.height * parseInt(p) / 100] : p.split('x'); $('w').value = Math.round(w); $('h').value = Math.round(h); };

/* AI enlarging is hidden for now: its download is blocked and it takes minutes for a normal photo on most devices.
   To bring it back: set AI_ON to true, allow https://*.hf.co in connect-src of index.html (the model now comes from there), and add the AI text to the page again. */
const AI_ON = false;
/* AI enlarging with Real-ESRGAN, on this device. The model takes 64 x 64 squares and returns them 4 times bigger. */
const MODEL = 'https://huggingface.co/imgdesignart/realesrgan-x4-onnx/resolve/main/onnx/model.onnx', ORT = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.0/dist/'; let session;
async function model() {
  if (session) return session; jt.state('Loading AI'); await lib(ORT + 'ort.min.js'); ort.env.wasm.wasmPaths = ORT;
  let cache = null, hit = null; try { cache = await caches.open('jt-ai-model-v1'); hit = await cache.match(MODEL); } catch { /* private window: download each time */ }
  let res; try { res = hit || await fetch(MODEL); } catch { throw new Error('The AI model did not download. Check your connection and try again.'); } if (!res.ok) throw new Error('The AI model did not download. Try again later.');
  const total = +res.headers.get('content-length') || 67e6, parts = [], rd = res.body.getReader(); let n = 0;
  for (;;) { const {done, value} = await rd.read(); if (done) break; parts.push(value); n += value.length; jt.state(`${hit ? 'Loading' : 'Downloading'} AI, ${Math.min(100, Math.round(n / total * 100))}%`); }
  const u = new Uint8Array(n); let at = 0; for (const p of parts) { u.set(p, at); at += p.length; }
  if (cache && !hit) try { await cache.put(MODEL, new Response(u, {headers: {'Content-Length': String(n)}})); } catch { /* storage full: still works, not kept */ }
  return session = await ort.InferenceSession.create(u.buffer, {executionProviders: ['wasm'], graphOptimizationLevel: 'all'});
}
async function enlarge(src) {
  const w = src.width, h = src.height, F = w * h <= 1e6 ? 4 : 2; if (w * h > 4e6) throw new Error(`${A.it.name} already has more than 4 megapixels. AI enlarging is for small photos, so turn it off for this one.`);
  const s = await model(), T = 64, P = 4, S = T - 2 * P, out = newCanvas(w * F, h * F), g = out.getContext('2d'), tile = newCanvas(T, T), tg = tile.getContext('2d', {willReadFrequently: true}), big = newCanvas(T * 4, T * 4), bg = big.getContext('2d'), all = Math.ceil(w / S) * Math.ceil(h / S); let n = 0; g.imageSmoothingQuality = 'high';
  /* Squares overlap by 4 px on each side, so their joins do not show */
  for (let y = 0; y < h; y += S) for (let x = 0; x < w; x += S) {
    const sx = clamp(x - P, 0, Math.max(0, w - T)), sy = clamp(y - P, 0, Math.max(0, h - T)), cw = Math.min(S, w - x), ch = Math.min(S, h - y); tg.fillStyle = '#fff'; tg.fillRect(0, 0, T, T); tg.drawImage(src, -sx, -sy);
    const d = tg.getImageData(0, 0, T, T).data, m = T * T, f = new Float32Array(3 * m); for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) f[k * m + i] = d[i * 4 + k] / 255;
    const r = (await s.run({[s.inputNames[0]]: new ort.Tensor('float32', f, [1, 3, T, T])}))[s.outputNames[0]].data, M = T * T * 16, o = new ImageData(T * 4, T * 4); for (let i = 0; i < M; i++) { for (let k = 0; k < 3; k++) o.data[i * 4 + k] = r[k * M + i] * 255; o.data[i * 4 + 3] = 255; }
    bg.putImageData(o, 0, 0); g.drawImage(big, (x - sx) * 4, (y - sy) * 4, cw * 4, ch * 4, x * F, y * F, cw * F, ch * F); jt.state(`AI at work, ${Math.round(++n / all * 100)}%`); await new Promise(q => setTimeout(q, 0));
  }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(src, 0, 0, out.width, out.height); return out; // keeps see-through areas
}
async function fit(it, src, v) {
  let {w, h} = v; const pc = v.preset.endsWith('%') && parseInt(v.preset) / 100; if (pc) { w = Math.round(src.width * pc); h = Math.round(src.height * pc); } else if (v.lock) h = Math.round(w * src.height / src.width);
  if (!(w >= 1 && h >= 1 && w <= 12000 && h <= 12000) || w * h > 5e7) throw new Error('Enter a width and height from 1 to 12,000 px, up to 50 megapixels.');
  const type = v.type === 'same' ? (EXT[it.type] ? it.type : 'image/png') : v.type, c = newCanvas(w, h), g = c.getContext('2d'); let s = v.ai && it.ai || src; g.imageSmoothingQuality = 'high'; if (!v.clear || type === 'image/jpeg') { g.fillStyle = v.clear ? '#fff' : v.bg; g.fillRect(0, 0, w, h); }
  const k = Math[v.fit === 'cover' ? 'max' : 'min'](w / s.width, h / s.height), a = v.fit === 'stretch' ? w : s.width * k, b = v.fit === 'stretch' ? h : s.height * k;
  while (s.width > a * 2 && s.height > b * 2) { const t = newCanvas(s.width / 2, s.height / 2), q = t.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(s, 0, 0, t.width, t.height); s = t; }
  g.drawImage(s, (w - a) / 2, (h - b) / 2, a, b);
  if (v.sharp) {
    const d = g.getImageData(0, 0, c.width, c.height), p = d.data, o = new Uint8ClampedArray(p), n = c.width * 4, f = v.sharp / 100;
    for (let y = 1; y < c.height - 1; y++) for (let i = y * n + 4; i < y * n + n - 4; i++) if (i % 4 !== 3) p[i] = o[i] * (1 + 4 * f) - f * (o[i - 4] + o[i + 4] + o[i - n] + o[i + n]);
    g.putImageData(d, 0, 0);
  }
  const data = await toBlob(c, type, v.q / 100); return {data, c, soft: k > 1 && v.fit !== 'stretch', name: `${base(it.name)}-${c.width}x${c.height}.${EXT[data.type]}`};
}
JT({
  family: 'photo', go: 'Resize',
  file: {accept: 'image/*', many: true, link: true, title: 'Upload photos', hint: 'Sample shown. Add one or many.', take: async l => { await A.load(l); if ($('preset').value.endsWith('%')) setSize($('preset').value); else if ($('lock').checked) $('h').value = Math.round($('w').value * A.pic.height / A.pic.width); }},
  start: () => A.sample(scenePhoto(2400), 'sample-balloon.jpg', 'image/jpeg', .95),
  stage: '<canvas class="fit" id="out" role="img" aria-label="Resized photo"></canvas><span class="tag" id="tag"></span>',
  tools: [
    ['Size', SEL('preset', 'Ready sizes', [...Object.entries(PRE).map(([k, l]) => [k, l + (k.includes('x') ? `, ${k.replace('x', ' × ')}` : '')]), ['custom', 'Custom']], '1080x1080'),
      `<div class="pair">${TXT('w', 'Width, px', 1080, 'number', 'min="1" max="12000"')}${TXT('h', 'Height, px', 1080, 'number', 'min="1" max="12000"')}</div>`, CHK('lock', 'Keep photo shape', false)],
    ['Fit', SEG('fit', [['cover', 'Fill'], ['contain', 'Show all'], ['stretch', 'Stretch']]), COL('bg', 'Empty area', '#ffffff'), CHK('clear', 'Keep empty area clear', false)],
    ...(AI_ON ? [['AI enlarge', CHK('ai', 'Add detail with AI', false), HINT('For small photos you want bigger. The first use downloads a 64 MB model, then it stays on your device. Press Resize to start it.')]] : []),
    ['Finish', R('sharp', 'Sharpen', 0, 100, 20, '%'), R('q', 'Quality', 10, 100, 90, '%')],
    ['File type', SEG('type', [['same', 'Same'], ['image/jpeg', 'JPG'], ['image/png', 'PNG'], ['image/webp', 'WebP']], 'image/jpeg')],
    ['Files', '<ul class="list" id="files" style="margin:0"></ul>']],
  wait: 150, ready: A.ready, sync: v => $('bg').disabled = v.clear,
  input(e, v) {
    const p = A.pic; if (!p) return;
    if (e.name === 'preset' && v.preset !== 'custom') { setSize(v.preset); if (!v.preset.endsWith('%')) $('lock').checked = false; }
    if (/^[wh]$/.test(e.name)) { $('preset').value = 'custom'; if (v.lock) e.name === 'w' ? $('h').value = Math.round(v.w * p.height / p.width) || 1 : $('w').value = Math.round(v.h * p.width / p.height) || 1; }
    if (e.name === 'lock' && v.lock) { $('preset').value = 'custom'; $('h').value = Math.round(v.w * p.height / p.width) || 1; }
  },
  async make(v, {manual}) {
    const src = await A.open(), it = A.it; if (v.ai && !it.ai && manual) it.ai = await enlarge(src);
    result = await fit(it, src, v); const o = $('out'); o.width = result.c.width; o.height = result.c.height; o.getContext('2d').drawImage(result.c, 0, 0);
    $('tag').textContent = `${result.c.width} × ${result.c.height} px, ${size(result.data.size)}`; jt.state(v.ai && it.ai ? 'AI detail added' : `From ${src.width} × ${src.height}`); it.out = result.data.size; A.list(i => i.out ? `${size(i.bytes)} to ${size(i.out)}` : size(i.bytes));
    if (v.ai && !it.ai) { jt.due(true); jt.state('Press Resize for AI'); } else if (result.soft && !v.ai) say('This is bigger than your photo, so it may look soft.' + (AI_ON ? ' AI enlarge can add detail.' : ''));
  },
  save: [['This photo', '', v => { if (v.ai && !A.it.ai) throw new Error('Press Resize first, so the AI can work on this photo.'); dl(result.data, result.name); }],
    ['All photos', 'ZIP', v => A.zip('resized-photos.zip', async (it, c) => { let t = it; if (v.ai && !it.ai) t = {...it, ai: await enlarge(c)}; return fit(t, c, v); })]]
});
}
})();
