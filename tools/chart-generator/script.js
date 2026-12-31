/* JoogadTools 1.0.0 */
/* Chart Generator. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {TAU, $, esc, num, OPT, CHK, SEL, TXT, AREA, COL, HINT, dl, newCanvas, toBlob, picPdf, JT} = JTKit;
{
/* First colours pass the colour-blind check in this fixed order. More than eight slices fold into Other. */
const THEMES = {clear: ['Clear, for everyone', ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647']], vibrant: ['Vibrant', ['#ff6384', '#36a2eb', '#ffce56', '#4bc0c0', '#9966ff', '#ff9f40', '#8a8d93', '#2f7d3b']], pastel: ['Pastel', ['#ffb1c1', '#9ad0f5', '#ffe6aa', '#a4dfdf', '#ccb2ff', '#ffc899', '#cfcfcf', '#b9dfa5']], mono: ['Sunset', ['#003f5c', '#2f4b7c', '#665191', '#a05195', '#d45087', '#f95d6a', '#ff7c43', '#ffa600']], neon: ['Neon', ['#39ff14', '#00ffff', '#ff00ff', '#ffe600', '#ff003c', '#00ff88', '#ff00aa', '#7a5cff']]};
let HUES = THEMES.clear[1], INK = '#191919', MUTE = '#666666', BG = '#ffffff', GRID = '#e7e7e7', svg = '';
const blend = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
const nice = m => { const p = 10 ** Math.floor(Math.log10(m || 1)), k = [1, 2, 2.5, 5, 10].find(x => x * p * 4 >= m) * p; return k; }, T = (x, y, s, a = 'middle', z = 15, f = INK, w = 500) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" font-size="${z}" fill="${f}" font-weight="${w}">${esc(s)}</text>`;
function draw(v, d) {
  HUES = THEMES[v.theme][1]; BG = v.paper; INK = v.ink; MUTE = blend(INK, BG, .35); GRID = blend(INK, BG, .88);
  const W = 900, H = 660, c = v.hue, max = Math.max(...d.map(x => x[1]), 0), min = Math.min(...d.map(x => x[1]), 0), step = nice(Math.max(max, -min)), hi = Math.ceil(max / step - 1e-9) * step || step, lo = Math.floor(min / step + 1e-9) * step, tip = (s, b) => `<g class="m" tabindex="0"><title>${esc(s[0])}: ${num(s[1], s[1] % 1 ? 2 : 0)}${esc(v.unit)}</title>${b}</g>`, f = n => num(n, n % 1 ? 1 : 0) + v.unit; let b = '';
  const short = s => s.length > 14 ? s.slice(0, 13) + '…' : s;
  if (v.type === 'bar' || v.type === 'line') {
    const x0 = 90, x1 = W - 40, y0 = 130, y1 = H - 80, y = n => y1 - (n - lo) / (hi - lo) * (y1 - y0), s = (x1 - x0) / d.length, every = Math.ceil(d.length / 10);
    for (let t = lo; t <= hi + step / 2; t += step) b += `<path stroke="${Math.abs(t) < 1e-9 ? blend(INK, BG, .7) : GRID}" d="M${x0} ${y(t).toFixed(1)}H${x1}"/>` + T(x0 - 12, y(t) + 5, f(+t.toFixed(6)), 'end', 14, MUTE);
    d.forEach((p, i) => { if (i % every === 0) b += T(x0 + s * (i + .5), y1 + 28, short(p[0]), 'middle', 15, MUTE); });
    const best = d.reduce((a, p, i) => p[1] > d[a][1] ? i : a, 0);
    if (v.type === 'bar') d.forEach((p, i) => { const w = Math.min(64, s * .62), x = x0 + s * (i + .5) - w / 2, t = y(Math.max(0, p[1])), h = Math.max(1, Math.abs(y(p[1]) - y(0))), r = Math.min(4, h, w / 2), up = p[1] >= 0; b += tip(p, `<path fill="transparent" d="M${x0 + s * i} ${y0}h${s}V${y1}h${-s}z"/><path fill="${c}" d="${up ? `M${x} ${t + h}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` : `M${x} ${t}v${h - r}q0 ${r} ${r} ${r}h${w - 2 * r}q${r} 0 ${r} ${-r}v${-(h - r)}z`}"/>`); if (v.val || i === best) b += T(x + w / 2, up ? t - 9 : t + h + 20, f(p[1]), 'middle', 15, INK, 700); });
    else { const P = d.map((p, i) => [x0 + s * (i + .5), y(p[1])]); b += `<path fill="none" stroke="${c}" stroke-width="2.500" stroke-linejoin="round" d="M${P.map(p => p.map(n => n.toFixed(1)).join(' ')).join('L')}"/>`; P.forEach(([x, q], i) => { b += tip(d[i], `<path fill="transparent" d="M${x0 + s * i} ${y0}h${s}V${y1}h${-s}z"/><circle cx="${x}" cy="${q}" r="5" fill="${c}" stroke="#fff" stroke-width="2"/>`); if (v.val || i === best) b += T(x, q - 14, f(d[i][1]), 'middle', 15, INK, 700); }); }
  } else if (v.type === 'radar') {
    const cx = W / 2, cy = 385, R0 = 215, n = d.length, at = (i, r) => [cx + r * Math.sin(i / n * TAU), cy - r * Math.cos(i / n * TAU)], ring = r => `M${d.map((_, i) => at(i, r).map(z => z.toFixed(1)).join(' ')).join('L')}Z`;
    for (let t = step; t <= hi + step / 2; t += step) b += `<path fill="none" stroke="${GRID}" d="${ring(t / hi * R0)}"/>`; d.forEach((p, i) => { const [x, y] = at(i, R0), [tx, ty] = at(i, R0 + 22); b += `<path stroke="${GRID}" d="M${cx} ${cy}L${x} ${y}"/>` + T(tx, ty + 5, `${short(p[0])} ${f(p[1])}`, Math.abs(tx - cx) < 8 ? 'middle' : tx > cx ? 'start' : 'end', 15, MUTE); });
    b += `<path fill="${c}" fill-opacity=".18" stroke="${c}" stroke-width="2.500" d="M${d.map((p, i) => at(i, p[1] / hi * R0).map(z => z.toFixed(1)).join(' ')).join('L')}Z"/>`; d.forEach((p, i) => { const [x, y] = at(i, p[1] / hi * R0); b += tip(p, `<circle cx="${x}" cy="${y}" r="14" fill="transparent"/><circle cx="${x}" cy="${y}" r="5" fill="${c}" stroke="#fff" stroke-width="2"/>`); });
  } else {
    let q = [...d]; if (q.length > 8) q = [...q.slice(0, 7), ['Other', q.slice(7).reduce((s, p) => s + p[1], 0)]]; const sum = q.reduce((s, p) => s + p[1], 0), cx = 300, cy = 385, R0 = 215, polar = v.type === 'polar', top = Math.max(...q.map(p => p[1])), ri = v.type === 'doughnut' ? 130 : 0; let a = 0;
    if (polar) for (const k of [.25, .5, .75, 1]) b += `<circle cx="${cx}" cy="${cy}" r="${R0 * k}" fill="none" stroke="${GRID}"/>`;
    q.forEach((p, i) => { const r = polar ? R0 * p[1] / top : R0, e = a + (polar ? 1 / q.length : p[1] / sum) * TAU, big = e - a > Math.PI ? 1 : 0, pt = (z, k) => `${(cx + k * Math.sin(z)).toFixed(2)} ${(cy - k * Math.cos(z)).toFixed(2)}`, z = Math.min(e, a + TAU - .0001); if (p[1]) b += tip(p, `<path fill="${HUES[i]}" stroke="${BG}" stroke-width="2" d="M${pt(a, r)}A${r} ${r} 0 ${big} 1 ${pt(z, r)}${ri ? `L${pt(z, ri)}A${ri} ${ri} 0 ${big} 0 ${pt(a, ri)}` : `L${cx} ${cy}`}Z"/>`); a = e; const ly = cy - (q.length - 1) * 21 + i * 42; b += `<rect x="585" y="${ly - 14}" width="18" height="18" rx="3" fill="${HUES[i]}"/>` + T(615, ly + 1, short(p[0]), 'start', 17) + T(W - 40, ly + 1, v.val || polar ? f(p[1]) : (p[1] / sum * 100).toFixed(1) + '%', 'end', 17, INK, 700); });
    if (ri) b += T(cx, cy + 4, f(sum), 'middle', 40, INK, 700) + T(cx, cy + 32, 'Total', 'middle', 16, MUTE);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" font-family="Familjen Grotesk,Segoe UI,Nirmala UI,sans-serif" role="img" aria-label="${esc(v.title)}"><rect width="${W}" height="${H}" fill="${BG}"/>${T(40, 62, v.title, 'start', 32, INK, 700)}${b}</svg>`;
}
async function bitmap(type) { const i = new Image(); i.src = URL.createObjectURL(new Blob([svg.replace('<svg ', '<svg width="1800" height="1320" ')], {type: 'image/svg+xml'})); await i.decode(); const c = newCanvas(1800, 1320); c.getContext('2d').drawImage(i, 0, 0, 1800, 1320); return toBlob(c, type, .95); }
JT({
  family: 'data',
  file: {accept: '.csv,.txt', title: 'Open CSV', hint: 'Two columns: name and value.', take: async ([f]) => { $('data').value = (await f.text()).trim(); }},
  stage: '<div class="doc" style="padding:0;display:grid;place-items:center" id="res"></div>',
  tools: [['Chart', OPT('type', [['bar', 'Bar'], ['line', 'Line'], ['pie', 'Pie'], ['doughnut', 'Doughnut'], ['polar', 'Polar'], ['radar', 'Radar']], 'bar', true), TXT('title', 'Title', 'Tea sold each month')], ['Data', AREA('data', 'One per line: name, value', 'January, 65\nFebruary, 59\nMarch, 80\nApril, 72\nMay, 48\nJune, 91', 8), TXT('unit', 'Unit after numbers', ' kg')], ['Look', SEL('theme', 'Colours', Object.entries(THEMES).map(([k, [l]]) => [k, l])), COL('hue', 'Bars and lines', '#257de0'), COL('paper', 'Background', '#ffffff'), COL('ink', 'Text', '#191919'), CHK('val', 'Show all values', false), HINT('The first colour set is the easiest to tell apart for colour-blind readers.')]],
  input(e, v) { if (e.name === 'theme') $('hue').value = THEMES[v.theme][1][0]; },
  make(v) {
    const d = v.data.split('\n').filter(l => l.trim()).map(l => { const m = l.match(/^(.*?)[,\t;:]\s*(-?[\d.]+(?:,\d{2,3})*(?:\.\d+)?)\s*$/); return m && [m[1].trim().replace(/^"|"$/g, ''), +m[2].replace(/,/g, '')]; }).filter(p => p && isFinite(p[1]));
    if (!d.length) throw new Error('Add at least one line like: January, 65'); if (d.length > 60) throw new Error('Use 60 lines or fewer.'); if (/pie|doughnut|polar|radar/.test(v.type)) { if (d.some(p => p[1] < 0) || !d.some(p => p[1] > 0)) throw new Error('This chart needs values above zero. Use Bar or Line.'); if (v.type === 'radar' && d.length < 3) throw new Error('Radar needs at least 3 lines.'); }
    svg = draw(v, d); $('res').innerHTML = svg; $('res').firstChild.style.cssText = 'width:100%;height:100%'; jt.state(`${d.length} values`);
  },
  save: [['PNG image', '1800 px', async () => dl(await bitmap('image/png'), 'chart.png')], ['JPG image', '1800 px', async () => dl(await bitmap('image/jpeg'), 'chart.jpg')], ['PDF page', 'A4', async () => { const j = new Uint8Array(await (await bitmap('image/jpeg')).arrayBuffer()), w = 842 - 72, h = w * 660 / 900 > 523 ? 523 : w * 660 / 900, k = h * 900 / 660; dl(picPdf(j, 1800, 1320, 842, 595, [[(842 - k) / 2, (595 - h) / 2, k, h]]), 'chart.pdf'); }], ['SVG file', '', () => dl(svg, 'chart.svg', 'image/svg+xml')]]
});
}
})();
