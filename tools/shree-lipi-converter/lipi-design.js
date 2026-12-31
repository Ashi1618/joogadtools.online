/* JoogadTools 1.0.0 */
/* CorelDRAW and Illustrator for the Shree-Lipi converter: SVG drawings, and the .lipi text file
   that the CorelDRAW macro and the Illustrator script write and read. Needs kit.js, lipi.js and lipi-files.js first. */
const firstFont = f => (f || '').split(',')[0].trim().replace(/^["']|["']$/g, '');

/* The style each element really gets, worked out in a frame where no script can run and nothing loads */
async function svgStyles(root) {
  const f = document.createElement('iframe'); f.setAttribute('sandbox', 'allow-same-origin'); f.style.cssText = 'position:fixed;left:-9999px;top:0;width:900px;height:600px;border:0;visibility:hidden'; f.srcdoc = '<!DOCTYPE html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><body></body>';
  await new Promise(ok => { f.onload = ok; document.body.append(f); }); const copy = root.cloneNode(true); copy.querySelectorAll('script,foreignObject,image').forEach(x => x.replaceWith(root.ownerDocument.createElementNS(root.namespaceURI, 'g')));
  /* CSS refuses an unquoted name with a part that starts with a digit, such as Kruti Dev 010, so those get quotes */
  const quoted = v => v.split(',').map(n => /(^|\s)\d/.test(n.trim()) && !/["']/.test(n) ? `'${n.trim()}'` : n).join(','), inCss = t => t.replace(/(font-family\s*:\s*)([^;}]+)/gi, (_, a, v) => a + quoted(v));
  for (const e of [copy, ...copy.querySelectorAll('*')]) { if (e.hasAttribute('font-family')) e.setAttribute('font-family', quoted(e.getAttribute('font-family'))); if (e.hasAttribute('style')) e.setAttribute('style', inCss(e.getAttribute('style'))); if (e.localName === 'style') e.textContent = inCss(e.textContent); }
  const real = [...root.querySelectorAll('*')], out = new Map(); const marks = [...copy.querySelectorAll('*')]; f.contentDocument.body.append(f.contentDocument.adoptNode(copy));
  if (real.length === marks.length) real.forEach((e, i) => { if (/^(text|tspan|textPath|a)$/.test(e.localName)) { const c = f.contentWindow.getComputedStyle(marks[i]); out.set(e, {font: firstFont(c.fontFamily), size: parseFloat(c.fontSize) || 16}); } });
  else { const p = [...root.querySelectorAll('text,tspan,textPath')], q = [...copy.querySelectorAll('text,tspan,textPath')]; p.forEach((e, i) => { const c = q[i] && f.contentWindow.getComputedStyle(q[i]); out.set(e, {font: firstFont(c?.fontFamily), size: parseFloat(c?.fontSize) || 16}); }); }
  f.remove(); return out;
}
async function convertSvg(bytes, o) {
  const bom = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : '', named = new TextDecoder('latin1').decode(bytes.subarray(0, 200)).match(/encoding=["']([\w-]+)/i)?.[1]; let code = bom || named || 'utf-8'; if (!bom && /utf-?16/i.test(code)) code = 'utf-8'; let source; try { source = new TextDecoder(code).decode(bytes); } catch { source = new TextDecoder().decode(bytes); }
  const doc = new DOMParser().parseFromString(source, 'image/svg+xml'), root = doc.documentElement; if (root.localName !== 'svg' || doc.getElementsByTagName('parsererror').length) throw new Error('This SVG file does not open. Export it again and retry.');
  const texts = [...root.querySelectorAll('text')], seen = {kruti: 0, shree: 0, hindi: 0, other: new Set()}, lines = []; if (!texts.some(t => t.textContent.trim())) throw new Error('This SVG has no text, only curves. Export it again and choose to keep text as text.');
  const style = await svgStyles(root), NS = root.namespaceURI, look = e => style.get(e) || {font: '', size: 16}, only = (e, a) => { const v = e.getAttribute(a); if (v && /[\s,]/.test(v.trim())) e.setAttribute(a, v.trim().split(/[\s,]+/)[0]); };
  const leaf = e => e?.localName === 'tspan' && !e.children.length, same = (a, b) => look(a).font === look(b).font && look(a).size === look(b).size && ['class', 'style', 'fill'].every(k => a.getAttribute(k) === b.getAttribute(k)) && (!b.hasAttribute('y') || a.getAttribute('y') === b.getAttribute('y')) && (!b.hasAttribute('dy') || !parseFloat(b.getAttribute('dy')));
  for (const t of texts) {
    /* Drawing programs cut a word into pieces to place each letter. The pieces are joined, or ि would lose its letter. */
    for (const a of [...t.querySelectorAll('tspan')]) { if (!a.isConnected || !leaf(a)) continue; let b; while ((b = a.nextSibling) && leaf(b) && same(a, b) && (Lipi.isKruti(look(a).font) || Lipi.isShree(look(a).font) || /[\u0900-\u097f]/.test(a.textContent + b.textContent) || o.from === 'kruti' || o.from === 'shree')) { a.textContent += b.textContent; b.remove(); } }
    let line = '', y = null; const walk = doc.createTreeWalker(t, NodeFilter.SHOW_TEXT), nodes = []; while (walk.nextNode()) nodes.push(walk.currentNode);
    for (const n of nodes) {
      const e = n.parentNode, s = look(e), at = e.getAttribute('y') || e.getAttribute('dy'); if (at && y !== null && at !== y && line.trim()) { lines.push(line.trim()); line = ''; } if (at) y = at;
      const x = pieces(n.textContent, s.font, o, seen); line += x.raw; if (!x.parts) continue; for (let p = e; p && p !== root; p = p.parentNode) { for (const a of ['x', 'y', 'dx', 'dy', 'rotate']) only(p, a); p.removeAttribute('textLength'); p.removeAttribute('lengthAdjust'); }
      n.replaceWith(...x.parts.map(p => {
        if (p.shree) seen.hindi++; const swap = p.shree && (x.kind !== 'u' || o.to !== 'unicode'); if (!swap && x.kind === 'u') return doc.createTextNode(p.text); const q = doc.createElementNS(NS, 'tspan'); q.textContent = p.text; q.style.fontFamily = `"${(swap ? o.font : o.english).replace(/["\\]/g, '')}"`; if (swap) { q.style.fontSize = Math.round(s.size * sizeRate(x.kind, o) * 100) / 100 + 'px'; if (o.to !== 'unicode') q.style.fontVariant = 'normal'; } return q;
      }));
    }
    if (line.trim()) lines.push(line.trim());
  }
  return {blob: new Blob(['<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(root)], {type: 'image/svg+xml'}), text: lines.join('\n'), skipped: 0, ...seen};
}

/* .lipi file. Each R line is one run of text with one font: place (3 numbers), letters, font, size, text.
   The answer has the same R lines, last run first so that places stay true, each followed by P lines: font, size in thousandths, text. */
const lipiOut = t => t.replace(/[\\\t\r\n]/g, c => ({'\\': '\\\\', '\t': '\\t', '\r': '\\r', '\n': '\\n'}[c])), lipiIn = t => t.replace(/\\([\\trn])/g, (_, c) => ({'\\': '\\', t: '\t', r: '\r', n: '\n'}[c]));
async function convertLipi(bytes, o) {
  const l = new TextDecoder().decode(bytes).split(/\r?\n/), head = l[0].split('\t'), seen = {kruti: 0, shree: 0, hindi: 0, other: new Set()}, out = [], lines = []; let place = '';
  if (head[0] !== 'JOOGAD-LIPI') throw new Error('This is not a text file from the CorelDRAW macro or the Illustrator script.'); if (head[3] === 'done') throw new Error('This file is already converted. Use it in step 2 of the macro or script.');
  for (const r of l.slice(1)) {
    const f = r.split('\t'); if (f[0] !== 'R' || f.length < 8) continue; const x = pieces(lipiIn(f[7]), f[5], o, seen), here = f[1] + ' ' + f[2]; if (here !== place) lines.push(''); place = here; lines[lines.length - 1] += (lines.at(-1) && !/\s$/.test(lines.at(-1)) && !/^\s/.test(x.raw) && f[3] !== String(convertLipi.next) ? '\n' : '') + x.raw; convertLipi.next = +f[3] + +f[4];
    if (x.parts) out.unshift([r, ...x.parts.map(p => { if (p.shree) seen.hindi++; const swap = p.shree && (x.kind !== 'u' || o.to !== 'unicode'); return ['P', swap ? o.font : x.kind !== 'u' ? o.english : '', swap ? Math.round(sizeRate(x.kind, o) * 1000) : 1000, lipiOut(p.text)].join('\t'); })].join('\r\n'));
  }
  if (!lines.length) throw new Error('This file has no text. Run step 1 in CorelDRAW or Illustrator again.');
  return {blob: new Blob([[[...head.slice(0, 3), 'done'].join('\t'), ...out, ''].join('\r\n')], {type: 'text/plain'}), text: lines.join('\n').trim(), skipped: 0, ...seen};
}
