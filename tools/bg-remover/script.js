/* JoogadTools 1.0.0 */
/* Background Remover. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, size, base, R, SEG, OPT, COL, HINT, say, dl, newCanvas, toBlob, mangoPhoto, album, JT} = JTKit;
{
const A = album(); let cut, key, out, ai;
async function aiCut(c) {
  jt.state('Loading AI model'); try { ai ||= await import('https://cdn.jsdelivr.net/npm/@imgly/background-removal@1.5.8/+esm'); } catch { throw new Error('The AI model did not load. Check your connection, or use Plain background.'); }
  /* progress must return nothing, or the library stops */
  const b = await createImageBitmap(await (ai.removeBackground || ai.default)(await toBlob(c), {progress: (n, a, t) => { jt.state(`${/fetch/.test(n) ? 'Downloading AI' : 'AI at work'}, ${Math.round(a / t * 100)}%`); }}).catch(e => { console.error(e); throw new Error('The AI could not finish. Check your connection, reload the page and try again.'); })), o = newCanvas(c.width, c.height); o.getContext('2d').drawImage(b, 0, 0, o.width, o.height); return o;
}
const remove = (c, v) => v.how === 'ai' ? aiCut(c) : flood(c, v.tol * 4.4, v.soft);
const onto = (c, bg) => { const o = newCanvas(c.width, c.height), g = o.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, o.width, o.height); } g.drawImage(c, 0, 0); return o; }, paper = v => v.bg === 'none' ? '' : v.bg === 'own' ? v.own : v.bg;
/* A busy background needs AI. The plain method would cut into the subject. */
function pick() { const how = flatEdge(A.pic) > .9 ? 'plain' : 'ai'; document.querySelector(`[name=how][value=${how}]`).checked = true; return how; }
/* Share of the top and upper sides that has one flat colour. Clothes often touch the bottom. */
function flatEdge(c) { const t = newCanvas(120, 120), g = t.getContext('2d'); g.drawImage(c, 0, 0, 120, 120); const p = g.getImageData(0, 0, 120, 120).data, e = []; for (let i = 0; i < 120; i++) { e.push(i); if (i < 72) e.push(i * 120, i * 120 + 119); } const m = [0, 1, 2].map(k => e.map(i => p[i * 4 + k]).sort((a, b) => a - b)[e.length >> 1]); return e.filter(i => p[i * 4 + 3] < 20 || Math.hypot(...m.map((x, k) => x - p[i * 4 + k])) < 60).length / e.length; }
JT({
  family: 'photo', go: 'Remove',
  file: {accept: 'image/*', many: true, link: true, title: 'Upload photos', hint: 'Sample shown. Add one or many.', take: async l => { await A.load(l); key = ''; if (pick() === 'ai' && !ai) say('This background is not plain, so AI is selected. Press Remove to start.'); }},
  start: () => A.sample(mangoPhoto('#dfe6ea'), 'sample-mango.png', 'image/png'),
  stage: '<canvas class="fit check" id="out" role="img" aria-label="Photo without background"></canvas>',
  tools: [
    ['Method', OPT('how', [['plain', 'Plain background', 'Instant'], ['ai', 'AI, any photo', 'Slower']]), HINT('AI downloads its model the first time, about 95 MB. Your photo stays in this browser.')],
    ['Plain background', R('tol', 'Colour range', 2, 60, 14, '%'), R('soft', 'Soft edge', 0, 6, 1, ' px')],
    ['New background', SEG('bg', [['none', 'Clear'], ['#ffffff', 'White'], ['own', 'Colour']]), COL('own', 'Colour', '#ffa45c')],
    ['Files', '<ul class="list" id="files" style="margin:0"></ul>']],
  wait: 120, ready: A.ready, sync: v => document.querySelectorAll('#tools fieldset')[1].hidden = v.how === 'ai', reset: () => pick(), input(e) { if (e.name === 'own') document.querySelector('[name=bg][value=own]').checked = true; if (e.name === 'how' && e.value === 'plain' && flatEdge(A.pic) <= .9) say('This background is not plain. This method can cut holes in the person or object. Use AI for this photo.'); },
  async make(v, {manual}) {
    const c = await A.open(), k = [A.at, A.it.name, A.it.bytes, v.how, v.how === 'ai' || [v.tol, v.soft]].join(); A.list(i => size(i.bytes));
    /* The big download starts only when the button is pressed */ const hold = v.how === 'ai' && !ai && !manual;
    if (hold) { cut = null; key = ''; } else if (k !== key) { cut = await remove(c, v); key = k; }
    out = cut ? onto(cut, paper(v)) : c; const o = $('out'); o.width = out.width; o.height = out.height; o.getContext('2d').drawImage(out, 0, 0); jt.state(hold ? 'Press Remove to start AI' : `${out.width} × ${out.height} px`); if (hold) jt.due(true);
  },
  save: [['This photo', 'PNG', async () => { if (!cut) throw new Error('Press Remove first.'); dl(await toBlob(out), `${base(A.it.name)}-no-background.png`); }], ['White background', 'JPG', async () => { if (!cut) throw new Error('Press Remove first.'); dl(await toBlob(onto(cut, '#fff'), 'image/jpeg', .94), `${base(A.it.name)}-white.jpg`); }],
    ['All photos', 'ZIP', async v => { if (v.how === 'ai' && !ai) throw new Error('Press Remove first.'); await A.zip('no-background.zip', async (it, c) => ({name: `${base(it.name)}-no-background.png`, data: await toBlob(onto(await remove(c, v), paper(v)))})); }]]
});
/* Clears every pixel that connects to the border and is close to the border colour */
function flood(s, tol, soft) {
  const c = newCanvas(s.width, s.height), g = c.getContext('2d'), w = c.width, h = c.height; g.drawImage(s, 0, 0); const d = g.getImageData(0, 0, w, h), p = d.data, seen = new Uint8Array(w * h), q = new Int32Array(w * h); let n = 0, i = 0;
  const med = a => a.sort((x, y) => x - y)[a.length >> 1], edge = []; for (let x = 0; x < w; x += 4) edge.push(x, (h - 1) * w + x); for (let y = 0; y < h; y += 4) edge.push(y * w, y * w + w - 1); const bg = [0, 1, 2].map(k => med(edge.map(e => p[e * 4 + k])));
  const near = e => p[e * 4 + 3] < 20 || Math.hypot(p[e * 4] - bg[0], p[e * 4 + 1] - bg[1], p[e * 4 + 2] - bg[2]) < tol, push = e => { if (!seen[e] && near(e)) { seen[e] = 1; q[n++] = e; } };
  for (let x = 0; x < w; x++) { push(x); push((h - 1) * w + x); } for (let y = 0; y < h; y++) { push(y * w); push(y * w + w - 1); }
  while (i < n) { const e = q[i++], x = e % w; if (x) push(e - 1); if (x < w - 1) push(e + 1); if (e >= w) push(e - w); if (e < w * (h - 1)) push(e + w); }
  const m = newCanvas(w, h), mg = m.getContext('2d'), md = mg.createImageData(w, h); for (let e = 0; e < w * h; e++) md.data[e * 4 + 3] = seen[e] ? 0 : 255; mg.putImageData(md, 0, 0);
  g.globalCompositeOperation = 'destination-in'; if (soft) g.filter = `blur(${soft}px)`; g.drawImage(m, 0, 0); return c;
}
}
})();
