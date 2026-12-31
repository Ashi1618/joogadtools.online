/* JoogadTools 1.0.0 */
/* Image Quality Checker. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, size, base, R, SEL, HINT, facts, table, say, dl, copy, lib, newCanvas, readImage, toBlob, thumb, scenePhoto, JT} = JTKit;
{
let src, meta, report;
/* Camera details saved inside the photo */
async function photoInfo(f) {
  let e; try { await lib('https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/full.umd.js'); e = await exifr.parse(f, true); } catch { return null; } if (!e) return null;
  const t = e.ExposureTime, r = [['Camera', [e.Make, e.Model].filter(Boolean).join(' ')], ['Lens', e.LensModel], ['Taken', e.DateTimeOriginal instanceof Date ? e.DateTimeOriginal.toLocaleString('en-IN') : ''], ['Shutter', t ? (t < 1 ? `1/${Math.round(1 / t)} sec` : `${t} sec`) : ''], ['Aperture', e.FNumber ? `f/${+e.FNumber.toFixed(1)}` : ''], ['ISO', e.ISO], ['Focal length', e.FocalLength ? `${Math.round(e.FocalLength)} mm` : ''], ['Flash', typeof e.Flash === 'string' ? e.Flash : ''], ['Software', e.Software], ['Artist', e.Artist], ['Copyright', e.Copyright]].filter(x => x[1]);
  return {rows: r.map(([k, x]) => [k, String(x)]), at: isFinite(e.latitude) && isFinite(e.longitude) ? [e.latitude.toFixed(6), e.longitude.toFixed(6)] : null};
}
JT({
  family: 'photo', go: 'Check',
  file: {accept: 'image/*', title: 'Upload photo', hint: 'Sample shown. Click, drop or paste.', take: async ([f]) => { src = await readImage(f); meta = {name: f.name, bytes: f.size, gps: await gps(f), info: await photoInfo(f)}; thumb(src); }},
  start: async () => { src = scenePhoto(2000); meta = {name: 'sample-balloon.jpg', bytes: (await toBlob(src, 'image/jpeg', .92)).size}; thumb(src); },
  stage: '<div class="doc" id="doc"></div>',
  tools: [
    ['Print check', SEL('paper', 'Paper', [['210x297', 'A4'], ['148x210', 'A5'], ['102x152', '4 × 6 inch photo'], ['297x420', 'A3'], ['600x900', 'Poster, 60 × 90 cm']]), R('dpi', 'Print detail needed', 100, 300, 300, ' dpi', 10)],
    ['Colours', R('n', 'Main colours', 3, 8, 6)],
    ['What the score means', HINT('Half comes from size in pixels, a third from sharpness, and the rest from light. Sharpness is an estimate: a soft background can lower it.')]],
  make(v) {
    const w = src.fullW || src.width, h = src.fullH || src.height, k = Math.min(1, 700 / Math.max(src.width, src.height)), c = newCanvas(src.width * k, src.height * k), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(src, 0, 0, c.width, c.height);
    const p = g.getImageData(0, 0, c.width, c.height).data, W = c.width, L = new Float32Array(p.length / 4), bins = {}; let sum = 0, dark = 0, hot = 0, clear = 0;
    /* See-through areas count as white paper */ for (let q = 0; q < p.length; q += 4) if (p[q + 3] < 255) { const a = p[q + 3] / 255; for (let k = q; k < q + 3; k++) p[k] = p[k] * a + 255 * (1 - a); }
    for (let i = 0; i < L.length; i++) { const q = i * 4, l = .2126 * p[q] + .7152 * p[q + 1] + .0722 * p[q + 2]; L[i] = l; sum += l; dark += l < 12; hot += l > 248; clear += p[q + 3] < 250; const b = [p[q], p[q + 1], p[q + 2]].map(x => x >> 5).join(), t = bins[b] ||= [0, 0, 0, 0]; t[0]++; t[1] += p[q]; t[2] += p[q + 1]; t[3] += p[q + 2]; }
    let m = 0, m2 = 0, n = 0; for (let y = 1; y < c.height - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, e = 4 * L[i] - L[i - 1] - L[i + 1] - L[i - W] - L[i + W]; m += e; m2 += e * e; n++; }
    const sharp = n ? m2 / n - (m / n) ** 2 : 0, light = sum / L.length, mp = w * h / 1e6, all = L.length, colours = [];
    for (const t of Object.values(bins).sort((a, b) => b[0] - a[0])) { const q = t.slice(1).map(x => Math.round(x / t[0])); if (colours.every(o => Math.hypot(...o.q.map((x, i) => x - q[i])) > 52)) colours.push({q, hex: '#' + q.map(x => x.toString(16).padStart(2, '0')).join('')}); if (colours.length >= v.n) break; }
    const [pw, ph] = v.paper.split('x').map(Number).sort((a, b) => a - b), dpi = Math.round(Math.min(Math.min(w, h) / pw, Math.max(w, h) / ph) * 25.4);
    const score = Math.round(Math.min(1, mp / 8) * 50 + Math.min(1, sharp / 300) * 33 + (1 - Math.min(1, Math.abs(light - 125) / 110)) * 17), word = score > 79 ? 'Very good' : score > 59 ? 'Good' : score > 39 ? 'Fair' : 'Weak';
    const gcd = (a, b) => b ? gcd(b, a % b) : a, r = gcd(w, h), ratio = Math.max(w, h) / r > 40 ? (w / h).toFixed(2) + ' : 1' : `${w / r} : ${h / r}`;
    const rows = [['Size', `${w} × ${h} px`], ['Megapixels', mp.toFixed(1)], ['Shape', ratio], ['File size', size(meta.bytes)], ['Sharpness', `${sharp > 300 ? 'Sharp' : sharp > 80 ? 'Okay' : 'Soft'} (${Math.round(sharp)})`], ['Light', light < 70 ? 'Dark' : light > 190 ? 'Very bright' : 'Balanced'], ['Lost shadows', (dark / all * 100).toFixed(1) + '%'], ['Lost highlights', (hot / all * 100).toFixed(1) + '%'], ['See-through areas', clear ? 'Yes' : 'No'], ['Print detail', `${dpi} dpi`], ['Location saved inside', meta.gps || meta.info?.at ? 'Yes' : 'Not found']], info = meta.info?.rows || [], at = meta.info?.at;
    const uses = [['Instagram post', 1080, 1080], ['YouTube thumbnail', 1280, 720], ['Full HD screen', 1920, 1080], ['4K screen', 3840, 2160]];
    $('doc').innerHTML = `<p class="lead">${esc(meta.name)}</p><p class="hero">${score} of 100</p><p class="say">${word}. ${dpi >= v.dpi ? `Sharp enough to print on the chosen paper.` : `For the chosen paper it needs ${v.dpi} dpi, and this photo gives ${dpi}.`}${meta.gps || at ? ' The file also stores where it was taken. Remove that before sharing in public.' : ''}</p>${facts(rows)}${info.length || at ? `<h2>Saved by the camera</h2>${info.length ? facts(info) : ''}${at ? `<p class="say">Taken at <a href="https://www.google.com/maps?q=${at}" target="_blank" rel="noopener noreferrer">${at.join(', ')}, open in Google Maps</a></p>` : ''}` : ''}<h2>Big enough for</h2>${table(['Use', 'Needs', 'Result'], uses.map(([a, x, y]) => [a, `${x} × ${y}`, w >= x && h >= y ? 'Yes' : 'Too small']))}<h2>Main colours</h2><div class="tiles">${colours.map(o => `<figure><svg viewBox="0 0 10 6" style="background:${o.hex}"></svg>${o.hex}</figure>`).join('')}</div>`;
    report = `${meta.name}\nScore: ${score} of 100 (${word})\n${[...rows, ...info].map(x => x.join(': ')).join('\n')}${at ? `\nPlace: ${at.join(', ')}` : ''}\nColours: ${colours.map(o => o.hex).join(', ')}`; jt.state(`${word}, ${score} of 100`);
  },
  save: [['Report', 'TXT', () => dl(report, `${base(meta.name)}-report.txt`)], ['Copy report', '', () => copy(report)]]
});
/* Looks for a GPS block in the photo's EXIF data */
async function gps(f) {
  const d = new DataView(await f.slice(0, 262144).arrayBuffer()); if (d.byteLength < 20 || d.getUint16(0) !== 0xFFD8) return false;
  try { for (let o = 2; o + 4 < d.byteLength;) { const m = d.getUint16(o), n = d.getUint16(o + 2); if (m === 0xFFE1 && d.getUint32(o + 4) === 0x45786966) { const t = o + 10, le = d.getUint16(t) === 0x4949, i = t + d.getUint32(t + 4, le); for (let k = 0, c = d.getUint16(i, le); k < c; k++) if (d.getUint16(i + 2 + k * 12, le) === 0x8825) return true; return false; } if (m >> 8 !== 0xFF || m === 0xFFDA) return false; o += 2 + n; } } catch { } return false;
}
}
})();
