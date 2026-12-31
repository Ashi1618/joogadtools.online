/* JoogadTools 1.0.0 */
/* Bulk Map QR Codes. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, SEG, OPT, CHK, SEL, AREA, COL, say, dl, lib, zipFiles, qrSvg, qrPng, JT} = JTKit;
{
let list = [], done = [];
JT({
  family: 'place',
  file: {accept: '.csv,.txt', title: 'Upload CSV', hint: 'Latitude, longitude, name.', take: async ([f]) => { $('data').value = (await f.text()).trim(); }},
  stage: '<div class="doc"><div class="tiles" id="res" style="margin:0"></div></div>',
  tools: [['Places', AREA('data', 'One per line: latitude, longitude, name', '28.6129, 77.2295, India Gate\n27.1751, 78.0421, Taj Mahal\n18.9220, 72.8347, Gateway of India\n26.9239, 75.8267, Hawa Mahal\n9.9658, 76.2421, Fort Kochi\n25.3109, 83.0107, Dashashwamedh Ghat', 8)], ['Opens in', OPT('app', [['g', 'Google Maps'], ['geo', 'Phone’s map app']])], ['Look', SEL('shape', 'Dots', [['square', 'Square'], ['round', 'Rounded'], ['extra', 'Extra rounded'], ['dot', 'Round dots'], ['classy', 'Leaf'], ['diamond', 'Diamond']], 'round'), SEL('eye', 'Corners', [['round', 'Rounded'], ['square', 'Square'], ['dot', 'Round']]), COL('fg', 'Code', '#0c3550'), COL('bg', 'Background', '#ffffff'), CHK('names', 'Print the name below', true)], ['File type', SEG('type', [['png', 'PNG'], ['svg', 'SVG'], ['webp', 'WebP']])]],
  wait: 300,
  async make(v) {
    await lib('https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js'); const bad = []; list = [];
    v.data.split('\n').forEach((l, i) => { if (!l.trim()) return; const m = l.match(/^\s*"?(-?[\d.]+)"?\s*[,;\t]\s*"?(-?[\d.]+)"?\s*(?:[,;\t]\s*"?(.*?)"?)?\s*$/), a = m && +m[1], b = m && +m[2]; if (m && Math.abs(a) <= 90 && Math.abs(b) <= 180) list.push([a, b, m[3] || `Place ${list.length + 1}`]); else if (!(i === 0 && /lat/i.test(l))) bad.push(i + 1); });
    if (!list.length) throw new Error('Add at least one line like: 28.6129, 77.2295, India Gate'); if (list.length > 500) throw new Error('Use 500 places or fewer at a time.');
    done = list.map(([a, b, n]) => qrSvg(v.app === 'g' ? `https://www.google.com/maps/search/?api=1&query=${a},${b}` : `geo:${a},${b}`, {...v, label: v.names ? n : ''})); $('res').innerHTML = done.map((s, i) => `<figure>${s}${esc(list[i][2])}<br>${list[i][0]}, ${list[i][1]}</figure>`).join(''); jt.state(`${list.length} codes`); if (bad.length) say(`Skipped line ${bad.slice(0, 5).join(', ')}. The format is latitude, longitude, name.`);
  },
  save: [['All codes', 'ZIP', async v => dl(await zipFiles(await Promise.all(done.map(async (s, i) => ({name: `${String(i + 1).padStart(3, '0')}-${list[i][2].replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')}.${v.type}`, data: v.type === 'svg' ? s : await qrPng(s, 800, `image/${v.type}`)})))), 'map-qr-codes.zip')], ['Sample CSV', '', () => dl('latitude,longitude,name\n28.6129,77.2295,India Gate\n27.1751,78.0421,Taj Mahal\n', 'sample-places.csv', 'text/csv')]]
});
}
})();
