/* JoogadTools 1.0.0 */
/* Word Counter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, num, R, CHK, pane, facts, dl, copy, JT} = JTKit;
{
let report = '';
const STOP = new Set('the a an and or but of to in on at for with from by is are was were be been it its this that these those as i you he she we they my your our their not no so if then than do does did has have had will would can could may there here what which who how when where all any some more most into about over also just'.split(' '));
JT({
  family: 'text', go: 'Count',
  file: {accept: '.txt,.md,.csv,text/*', title: 'Open text file', hint: 'Or type and paste in the preview.', take: async ([f]) => { $('text').value = await f.text(); }},
  stage: `<div class="panes">${pane('text', 'Your text', 'The monsoon reached the city on a Tuesday. By evening every street had a small river of its own, and the tea stalls were full.\n\nPeople waited for the rain to slow down. The rain had other plans. Children folded paper boats, and the boats raced the rain all the way to the market.')}<div class="pane"><div class="fill" id="res"></div></div></div>`,
  tools: [['Reading', R('read', 'Reading speed', 100, 400, 220, ' wpm', 10), R('talk', 'Speaking speed', 80, 200, 130, ' wpm', 10)], ['Most used words', R('min', 'Shortest word', 1, 8, 3, ' letters'), R('top', 'Words to show', 3, 20, 6), CHK('stop', 'Skip common English words', true)]],
  make(v) {
    const t = v.text, w = t.match(/[\p{L}\p{M}\p{N}]+(?:['’-][\p{L}\p{M}\p{N}]+|(?<=\p{N})[.,]\p{N}+)*/gu) || [], chars = [...t].length, sen = (t.match(/(?:[^.!?।\n]|\.(?=\d))+[.!?।]*/g) || []).filter(s => /[\p{L}\p{N}]/u.test(s)).length, par = t.split(/\n\s*\n/).filter(s => s.trim()).length, time = r => { const s = Math.round(w.length / r * 60); return s < 60 ? `${s} sec` : `${Math.floor(s / 60)} min ${s % 60} sec`; };
    const c = {}; for (const x of w) { const k = x.toLowerCase(); if ([...k].length >= v.min && !(v.stop && STOP.has(k))) c[k] = (c[k] || 0) + 1; } const top = Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, v.top), rows = [['Characters', num(chars)], ['Without spaces', num([...t.replace(/\s/g, '')].length)], ['Sentences', num(sen)], ['Paragraphs', num(par)], ['Reading time', time(v.read)], ['Speaking time', time(v.talk)]];
    $('res').innerHTML = `<p class="hero">${num(w.length)} ${w.length === 1 ? 'word' : 'words'}</p>${facts(rows)}${top.length ? `<h2>Most used words</h2><div class="bars">${top.map(([k, n]) => `<div><span>${esc(k)}</span><i style="width:${n / top[0][1] * 100}%"></i><b>${n}</b></div>`).join('')}</div>` : ''}`;
    report = [['Words', num(w.length)], ...rows, ...top.map(([k, n]) => [`"${k}"`, `${n} times`])].map(r => r.join(': ')).join('\n'); jt.state(`${num(w.length)} words`);
  },
  save: [['Copy report', '', () => copy(report)], ['Report', 'TXT', () => dl(report, 'word-count.txt')]]
});
}
})();
