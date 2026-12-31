/* JoogadTools 1.0.0 */
/* Case Converter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, num, OPT, CHK, pane, dl, copy, JT} = JTKit;
{
const words = s => s.replace(/(\p{L})['’](?=\p{L})/gu, '$1').replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, '$1 $2').match(/[\p{L}\p{M}\p{N}]+/gu) || [], cap = w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(), lines = f => s => s.split('\n').map(f).join('\n');
const CASES = {
  title: ['Title Case', s => s.toLowerCase().replace(/(^|[\s"(\-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())], sentence: ['Sentence case', s => s.toLowerCase().replace(/(^|[.!?]\s+|\n\s*)(\p{L})/gu, (m, a, b) => a + b.toUpperCase())], upper: ['UPPERCASE', s => s.toUpperCase()], lower: ['lowercase', s => s.toLowerCase()],
  camel: ['camelCase', lines(s => words(s).map((w, i) => i ? cap(w) : w.toLowerCase()).join(''))], pascal: ['PascalCase', lines(s => words(s).map(cap).join(''))], snake: ['snake_case', lines(s => words(s).join('_').toLowerCase())], kebab: ['kebab-case', lines(s => words(s).join('-').toLowerCase())], constant: ['CONSTANT_CASE', lines(s => words(s).join('_').toUpperCase())], dot: ['dot.case', lines(s => words(s).join('.').toLowerCase())],
  toggle: ['tOGGLE cASE', s => [...s].map(c => c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()).join('')], alt: ['aLtErNaTiNg', s => { let i = 0; return [...s].map(c => /\p{L}/u.test(c) ? i++ % 2 ? c.toUpperCase() : c.toLowerCase() : c).join(''); }]
};
JT({
  family: 'text', go: 'Convert',
  file: {accept: '.txt,.md,text/*', title: 'Open text file', hint: 'Or type and paste in the preview.', take: async ([f]) => { $('text').value = await f.text(); }},
  stage: `<div class="panes">${pane('text', 'Your text', 'the quick brown fox jumps over the lazy dog. PACK MY BOX with five dozen mangoes')}${pane('out', 'Result', '', '', 'readonly')}</div>`,
  tools: [['Change to', OPT('to', Object.entries(CASES).map(([k, [l]]) => [k, l]), 'title', true)], ['Clean up', CHK('trim', 'Remove extra spaces', false), CHK('blank', 'Remove empty lines', false)]],
  make(v) { let t = v.text; if (v.trim) t = t.split('\n').map(l => l.replace(/[ \t]+/g, ' ').trim()).join('\n'); if (v.blank) t = t.replace(/\n\s*\n+/g, '\n'); const o = $('out').value = CASES[v.to][1](t); jt.state(`${num([...o].length)} characters, ${num((o.match(/\S+/g) || []).length)} words, ${num(o ? o.split('\n').length : 0)} lines`); },
  save: [['Copy result', '', () => copy($('out').value)], ['Text file', 'TXT', () => dl($('out').value, 'converted.txt')]]
});
}
})();
