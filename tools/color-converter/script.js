/* JoogadTools 1.0.0 */
/* Color Converter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, clamp, R, OPT, TXT, COL, HINT, facts, table, say, dl, copy, newCanvas, readImage, thumb, JT} = JTKit;
{
const toRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), toHex = c => '#' + c.map(x => clamp(Math.round(x), 0, 255).toString(16).padStart(2, '0')).join('');
const toHsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const M = Math.max(r, g, b), m = Math.min(r, g, b), d = M - m, l = (M + m) / 2, s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, h = !d ? 0 : M === r ? (g - b) / d % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4; return [(h * 60 + 360) % 360, s * 100, l * 100]; };
const fromHsl = (h, s, l) => { s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); }; return [f(0), f(8), f(4)]; };
const lum = c => { const [r, g, b] = c.map(x => (x /= 255) <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; }, ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
let rows = [], pal = [];
/* Browsers do not read CMYK, so turn it into RGB first */
const css = t => { const m = t.trim().match(/^(?:device-)?cmyk\(?\s*([\d.]+)\s*%?[\s,]+([\d.]+)\s*%?[\s,]+([\d.]+)\s*%?[\s,]+([\d.]+)\s*%?\s*\)?$/i); if (!m) return t.trim(); const [c, y, z, k] = m.slice(1).map(x => clamp(+x, 0, 100) / 100); return `rgb(${[c, y, z].map(x => Math.round(255 * (1 - x) * (1 - k))).join()})`; };
JT({
  family: 'photo',
  file: {accept: 'image/*', title: 'Pick from photo', hint: 'Finds the main colour. Or type one below.', take: async ([f]) => { const c = await readImage(f); thumb(c); const t = newCanvas(40, 40), g = t.getContext('2d'); g.drawImage(c, 0, 0, 40, 40); const p = g.getImageData(0, 0, 40, 40).data, b = {}; for (let i = 0; i < p.length; i += 4) { const k = [p[i] >> 5, p[i + 1] >> 5, p[i + 2] >> 5].join(), q = b[k] ||= [0, 0, 0, 0]; q[0]++; for (let j = 0; j < 3; j++) q[j + 1] += p[i + j]; } const m = Object.values(b).sort((x, y) => y[0] - x[0])[0]; put(toHex(m.slice(1).map(x => x / m[0]))); }},
  stage: '<div class="doc" id="doc" style="padding:0"></div>',
  tools: [
    ['Colour', COL('pick', 'Pick', '#e0457b'), TXT('any', 'Or type any format', '#e0457b'), HINT('Works with #e0457b, rgb(224, 69, 123), hsl(339, 71%, 57%), cmyk(0, 69, 45, 12) and names like teal.')],
    ['Hue, saturation, lightness', R('h', 'Hue', 0, 359, 339, '°'), R('s', 'Saturation', 0, 100, 71, '%'), R('l', 'Lightness', 0, 100, 57, '%')],
    ['Contrast', COL('other', 'Compare with', '#ffffff'), HINT('Shows how easy text in one colour is to read on the other.')],
    ['Palette', OPT('pal', [['shades', 'Shades'], ['comp', 'Opposite'], ['ana', 'Neighbours'], ['tri', 'Triad']], 'shades', true)]],
  input(e, v) {
    if (e.name === 'pick') put(v.pick); if (/^[hsl]$/.test(e.name)) put(toHex(fromHsl(v.h, v.s, v.l)), true);
    if (e.name === 'any') { const s = new Option().style; s.color = css(v.any); if (s.color) { const g = newCanvas(1, 1).getContext('2d'); g.fillStyle = s.color; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; $('pick').value = toHex([...d].slice(0, 3)); sliders($('pick').value); } }
  },
  make(v) {
    const s = new Option().style; s.color = css(v.any); if (!s.color) throw new Error('That is not a colour. Try #e0457b or rgb(224, 69, 123).');
    const x = $('pick').value, c = toRgb(x), [h, sa, l] = toHsl(c), k = 1 - Math.max(...c) / 255, cm = c.map(q => k === 1 ? 0 : Math.round((1 - q / 255 - k) / (1 - k) * 100)), on = ratio(c, [255, 255, 255]), ob = ratio(c, [0, 0, 0]), ink = on > ob ? '#fff' : '#000', grade = r => r >= 7 ? 'Very easy to read' : r >= 4.5 ? 'Easy to read' : r >= 3 ? 'Large text only' : 'Hard to read';
    rows = [['HEX', x], ['RGB', `rgb(${c.join(', ')})`], ['HSL', `hsl(${Math.round(h)}, ${Math.round(sa)}%, ${Math.round(l)}%)`], ['CMYK', `${cm.join('%, ')}%, ${Math.round(k * 100)}%`]];
    pal = {shades: [92, 78, 64, 50, 36, 22].map(q => [h, sa, q]), comp: [[h, sa, l], [h + 180, sa, l]], ana: [-60, -30, 0, 30, 60].map(q => [h + q, sa, l]), tri: [0, 120, 240].map(q => [h + q, sa, l])}[v.pal].map(q => toHex(fromHsl((q[0] + 360) % 360, q[1], q[2])));
    $('doc').innerHTML = `<div style="background:${x};color:${ink};padding:clamp(24px,5vw,56px) clamp(16px,2.6vw,34px)"><p class="hero">${x}</p></div><div style="padding:0 clamp(16px,2.6vw,34px) 24px">${facts(rows.slice(1))}<h2>Text on this colour</h2>${table(['Pair', 'Contrast', 'Result'], [['White text', on.toFixed(2), grade(on)], ['Black text', ob.toFixed(2), grade(ob)], [`With ${v.other}`, ratio(c, toRgb(v.other)).toFixed(2), grade(ratio(c, toRgb(v.other)))]])}<p class="say">WCAG asks for 4.5 or more for normal text, and 3 for large text.</p><h2>Palette</h2><div class="tiles">${pal.map(q => `<figure><svg viewBox="0 0 10 7" style="background:${q}"></svg>${q}</figure>`).join('')}</div></div>`; jt.state(x);
  },
  save: [['Copy HEX', '', () => copy(rows[0][1])], ['Copy all formats', '', () => copy(rows.map(r => r.join(': ')).join('\n'))], ['Palette', 'CSS', () => dl(`:root {\n${pal.map((c, i) => `  --colour-${i + 1}: ${c};`).join('\n')}\n}\n`, 'palette.css', 'text/css')]]
});
function sliders(x) { const [h, s, l] = toHsl(toRgb(x)); $('h').value = Math.round(h) % 360; $('s').value = Math.round(s); $('l').value = Math.round(l); }
function put(x, keep) { $('pick').value = $('any').value = x; if (!keep) sliders(x); }
}
})();
