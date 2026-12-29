/* JoogadTools 1.0.0 */
/* Reads the outlines of an SVG file for the Shape Editor and the Curve Length Calculator. Needs kit.js and curve-math.js. */
const MAX_NODES = 4000, probe = newCanvas(1, 1).getContext('2d');

/* ---- Open an SVG file. Only the outlines and plain colours are read; nothing of the file is put on the page. ---- */
function openSvg(text) {
  const x = new DOMParser().parseFromString(text, 'image/svg+xml'), root = x.documentElement; if (x.querySelector('parsererror') || root.localName !== 'svg') throw new Error('This SVG file cannot be read. Save it again from your drawing program.');
  const rules = {}; for (const s of x.querySelectorAll('style')) for (const [, names, body] of s.textContent.matchAll(/([^{}]+)\{([^}]*)\}/g)) for (const n of names.split(',')) { const m = /^\s*\.([\w-]+)\s*$/.exec(n); if (m) rules[m[1]] = (rules[m[1]] || '') + ';' + body; }
  const from = (css, k) => { let v; for (const m of (css || '').matchAll(new RegExp(`(?:^|;)\\s*${k}\\s*:\\s*([^;!]+)`, 'g'))) v = m[1].trim(); return v; };
  const prop = (el, k) => { for (let e = el; e?.getAttribute; e = e.parentNode) { const v = from(e.getAttribute('style'), k) ?? (e.getAttribute('class') || '').split(/\s+/).map(c => from(rules[c], k)).filter(Boolean).pop() ?? e.getAttribute(k); if (v && v !== 'inherit') return v; } };
  const colour = (v, other) => { if (!v || v === 'currentColor') return other; if (v.startsWith('url')) return '#888888'; probe.fillStyle = other; probe.fillStyle = v; const c = probe.fillStyle; return c[0] === '#' ? c : '#' + c.match(/[\d.]+/g).slice(0, 3).map(n => Math.round(n).toString(16).padStart(2, '0')).join(''); };
  const num = (el, k, d = 0) => { const v = parseFloat(el.getAttribute(k)); return isFinite(v) ? v : d; }, skipped = new Set(), shapes = []; let count = 0;
  const outline = el => { const n = (k, d) => num(el, k, d); switch (el.localName) {
    case 'path': return el.getAttribute('d') || ''; case 'line': return `M${n('x1')} ${n('y1')}L${n('x2')} ${n('y2')}`;
    case 'polyline': case 'polygon': { const q = (el.getAttribute('points') || '').trim(); return q ? `M${q}${el.localName === 'polygon' ? 'Z' : ''}` : ''; }
    case 'circle': case 'ellipse': { const a = el.localName === 'circle' ? n('r') : n('rx'), b = el.localName === 'circle' ? a : n('ry'), X = n('cx'), Y = n('cy'); return a && b ? `M${X} ${Y - b}A${a} ${b} 0 0 1 ${X} ${Y + b}A${a} ${b} 0 0 1 ${X} ${Y - b}Z` : ''; }
    case 'rect': { const X = n('x'), Y = n('y'), w = n('width'), h = n('height'); let a = num(el, 'rx', num(el, 'ry')), b = num(el, 'ry', a); a = Math.min(a, w / 2); b = Math.min(b, h / 2); return w && h ? a && b ? `M${X + a} ${Y}H${X + w - a}A${a} ${b} 0 0 1 ${X + w} ${Y + b}V${Y + h - b}A${a} ${b} 0 0 1 ${X + w - a} ${Y + h}H${X + a}A${a} ${b} 0 0 1 ${X} ${Y + h - b}V${Y + b}A${a} ${b} 0 0 1 ${X + a} ${Y}Z` : `M${X} ${Y}H${X + w}V${Y + h}H${X}Z` : ''; } } };
  for (const el of root.querySelectorAll('*')) {
    if (el.closest('#jt-marks')) continue; if (/^(text|image|use)$/.test(el.localName)) skipped.add(el.localName); if (!/^(path|line|polyline|polygon|circle|ellipse|rect)$/.test(el.localName) || el.closest('defs,clipPath,mask,symbol,pattern,marker') || prop(el, 'display') === 'none') continue;
    const lines = readPath(outline(el)); if (!lines.length) continue; let m = new DOMMatrix(); for (let e = el; e && e !== root; e = e.parentNode) { const t = e.transform?.baseVal.consolidate(); if (t) m = DOMMatrix.fromMatrix(t.matrix).multiply(m); }
    const fill = prop(el, 'fill'), stroke = prop(el, 'stroke'), s = {fill: colour(fill, '#000000'), fillOn: fill !== 'none' && el.localName !== 'line', line: colour(stroke, '#000000'), lineOn: !!stroke && stroke !== 'none', w: r2(clamp((parseFloat(prop(el, 'stroke-width')) || 1) * Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)), .1, 400)), rule: prop(el, 'fill-rule') === 'evenodd' ? 'evenodd' : 'nonzero', lines};
    if (!s.fillOn && !s.lineOn) continue; mapShape(s, p => P(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f)); eachNode(s, () => count++); if (count > MAX_NODES) throw new Error(`This drawing has more than ${num2(MAX_NODES)} nodes. Open a simpler one.`); shapes.push(s);
  }
  if (!shapes.length) throw new Error(skipped.has('text') ? 'This file only has text. Convert the text to curves first, then save it again.' : 'No shapes were found in this file.');
  let vb = (root.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number); if (vb.length !== 4 || !vb.every(isFinite) || vb[2] <= 0 || vb[3] <= 0) { const w = num(root, 'width'), h = num(root, 'height'), b = shapes.map(box), x0 = Math.min(...b.map(q => q.x)), y0 = Math.min(...b.map(q => q.y)); vb = w > 0 && h > 0 && !/%/.test(root.getAttribute('width') + root.getAttribute('height')) ? [0, 0, w, h] : [x0 - 10, y0 - 10, Math.max(...b.map(q => q.x + q.w)) - x0 + 20, Math.max(...b.map(q => q.y + q.h)) - y0 + 20]; }
  const big = Math.max(vb[2], vb[3]), k = big > 2000 ? 1000 / big : big < 300 ? 600 / big : 1; for (const s of shapes) { mapShape(s, p => P((p.x - vb[0]) * k, (p.y - vb[1]) * k)); s.w = r2(s.w * k); }
  /* k = our units for one unit of the file. mm = millimetres for one unit of the file, or null when the file gives no real size. */
  const real = /^\s*([\d.]+)\s*(mm|cm|in|pt|pc)\s*$/i.exec(root.getAttribute('width') || ''), mm = real && +real[1] > 0 ? root.getAttribute('viewBox') ? real[1] * {mm: 1, cm: 10, in: 25.4, pt: 25.4 / 72, pc: 25.4 / 6}[real[2].toLowerCase()] / vb[2] : 25.4 / 96 : null;
  return {doc: {W: Math.max(50, Math.round(vb[2] * k)), H: Math.max(50, Math.round(vb[3] * k)), shapes}, skipped: [...skipped], k, mm};
}
const num2 = n => n.toLocaleString('en-IN');
