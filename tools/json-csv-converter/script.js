/* JoogadTools 1.0.0 */
/* JSON CSV Converter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, size, OPT, CHK, SEL, pane, dl, copy, JT} = JTKit;
{
const cell = (s, d) => new RegExp(`["\\n\\r${d === '|' ? '\\|' : d}]`).test(s) ? `"${s.replace(/"/g, '""')}"` : s;
function parseCSV(t, d) { const rows = [[]]; let q = false, c = ''; for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; } else if (x === '"' && !c) q = true; else if (x === d) { rows.at(-1).push(c); c = ''; } else if (x === '\n') { rows.at(-1).push(c.replace(/\r$/, '')); c = ''; rows.push([]); } else c += x; } if (q) throw new Error('A quote mark is open and never closed. Check the CSV.'); rows.at(-1).push(c.replace(/\r$/, '')); return rows.filter(r => r.length > 1 || r[0] !== ''); }
const flat = (o, p = '', out = {}) => { for (const [k, v] of Object.entries(o)) { const n = p ? `${p}.${k}` : k; v && typeof v === 'object' && !Array.isArray(v) ? flat(v, n, out) : out[n] = Array.isArray(v) ? JSON.stringify(v) : v ?? ''; } return out; };
const tree = (v, k) => v && typeof v === 'object' ? `<details open style="padding-left:16px"><summary>${k === undefined ? '' : `<b>${esc(k)}</b>, `}${Array.isArray(v) ? `${v.length} ${v.length === 1 ? 'item' : 'items'}` : `${Object.keys(v).length} fields`}</summary>${Object.entries(v).map(([a, b]) => tree(b, a)).join('')}</details>` : `<div style="padding-left:32px"><b>${esc(k ?? 'value')}</b>: ${esc(JSON.stringify(v))}</div>`;
let ext = 'csv';
JT({
  family: 'data', go: 'Convert',
  file: {accept: '.json,.csv,.tsv,.txt', title: 'Open data file', hint: 'JSON or CSV. Or paste in the preview.', take: async ([f]) => { $('text').value = await f.text(); }},
  stage: `<div class="panes">${pane('text', 'Input', '[\n  {"city": "Jaipur", "state": "Rajasthan", "weather": {"high": 41, "rain": false}},\n  {"city": "Kochi", "state": "Kerala", "weather": {"high": 32, "rain": true}},\n  {"city": "Shillong", "state": "Meghalaya", "weather": {"high": 24, "rain": true}}\n]', 'code')}<div class="pane code"><b>Result <span id="kind"></span></b><textarea id="out" readonly aria-label="Result" spellcheck="false"></textarea><div class="fill mono" id="tree" hidden></div></div></div>`,
  tools: [['What to do', OPT('act', [['convert', 'Convert', 'JSON to CSV, or back'], ['pretty', 'Format JSON'], ['mini', 'Minify JSON'], ['tree', 'Show as tree']])], ['CSV settings', SEL('d', 'Separator', [[',', 'Comma'], [';', 'Semicolon'], ['\t', 'Tab'], ['|', 'Pipe']]), CHK('head', 'First row has names', true), CHK('types', 'Turn numbers into numbers', true)]],
  wait: 200,
  make(v) {
    const t = v.text.trim(); if (!t) throw new Error('Paste JSON or CSV in the input box first.'); const isJson = /^[[{]/.test(t); let data, out;
    if (isJson) { try { data = JSON.parse(t); } catch (e) { throw new Error(`The JSON has a mistake: ${e.message}`); } }
    else { const r = parseCSV(t, v.d), n = Math.max(...r.map(x => x.length)), h = v.head ? r.shift() : Array.from({length: n}, (_, i) => `column${i + 1}`), conv = s => !v.types ? s : s === 'true' ? true : s === 'false' ? false : /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(s) ? +s : s; data = r.map(x => Object.fromEntries(h.map((k, i) => [k, conv(x[i] ?? '')]))); }
    if (v.act === 'convert' && isJson) { const list = (Array.isArray(data) ? data : [data]).map(x => x && typeof x === 'object' ? flat(x) : {value: x}), h = [...new Set(list.flatMap(Object.keys))]; out = [...(v.head ? [h] : []), ...list.map(x => h.map(k => x[k] ?? ''))].map(r => r.map(c => cell(String(c), v.d)).join(v.d)).join('\n'); ext = 'csv'; jt.state(`${list.length} rows, ${h.length} columns`); }
    else { out = v.act === 'mini' ? JSON.stringify(data) : JSON.stringify(data, null, 2); ext = 'json'; jt.state(`${size(new Blob([out]).size)}`); }
    $('kind').textContent = ext.toUpperCase(); $('out').value = out; const tr = v.act === 'tree'; $('tree').hidden = !tr; $('out').hidden = tr; if (tr) $('tree').innerHTML = tree(data);
  },
  save: [['Result file', '', () => dl($('out').value, `converted.${ext}`, ext === 'csv' ? 'text/csv;charset=utf-8' : 'application/json')], ['Copy result', '', () => copy($('out').value)]]
});
}
})();
