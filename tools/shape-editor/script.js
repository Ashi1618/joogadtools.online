/* JoogadTools 1.0.0 */
/* Shape Editor. A drawing is {W, H, shapes}. A shape has colours and lines; a line has nodes in order.
   A node is {x, y, a, b, k}: a = handle before it, b = handle after it (null when that side is straight),
   k = corner, smooth (handles in one line) or even (in one line and equally long). */
const GRID = 20;
let doc = {W: 800, H: 520, shapes: []}, sel = {s: -1, l: 0, n: -1}, seg = null, pen = null, drag = null, ghost = null, view = {x: 0, y: 0, k: 1}, zoomed = false, past = [], now = -1, later, name = 'shape';

const shape = () => doc.shapes[sel.s], line = () => shape()?.lines[sel.l], node = () => line()?.nodes[sel.n];
const look = v => ({fill: v.fill, fillOn: v.fillOn, line: v.line, lineOn: v.lineOn || !v.fillOn, w: v.w, rule: 'nonzero'});
function addReady(i) {
  const [label, d] = READY[i], k = Math.min(doc.W, doc.H) * .5 / 100, shift = doc.shapes.length % 5 * 14, v = jt.values(), open = i < 3;
  const s = {...look(v), fillOn: open ? false : v.fillOn, lineOn: open || v.lineOn || !v.fillOn, lines: readPath(d)}; mapShape(s, p => P(doc.W / 2 + (p.x - 50) * k + shift, doc.H / 2 + (p.y - 50) * k + shift));
  doc.shapes.push(s); pick(doc.shapes.length - 1, 0, 0); if (['pen', 'add'].includes(v.mode)) setMode('edit'); commit(); say(`${label} added. Drag its nodes.`);
}

/* ---- Undo ---- */
function commit() {
  clearTimeout(later); later = 0; const t = JSON.stringify(doc); if (t !== past[now]) { past = past.slice(0, now + 1); past.push(t); if (past.length > 120) past.shift(); now = past.length - 1; } panel(); draw();
}
const soon = () => { clearTimeout(later); later = setTimeout(commit, 350); };
function undo(d) {
  if (later) commit(); if (!past[now + d]) return; pen = null; now += d; doc = JSON.parse(past[now]); if (!shape()) pick(doc.shapes.length - 1, 0, 0); else if (!node()) { sel.l = Math.min(sel.l, shape().lines.length - 1); sel.n = Math.min(sel.n, line().nodes.length - 1); } seg = null; panel(); draw();
}

/* ---- Selection and the panel beside the drawing ---- */
function pick(s, l = 0, n = -1, part = null) { sel = {s, l, n}; seg = part; }
const setMode = m => { document.querySelector(`[name=mode][value=${m}]`).checked = true; tell(m); if (m !== 'pen') endPen(); };
const tell = m => $('how').textContent = {edit: 'Drag a node, a handle or the line itself. Double-click a line to add a node.', move: 'Drag a shape to move it.', pen: 'Click for a corner, press and drag for a curve. Click the first node to close, or press the last node again to finish.', add: 'Press on any line to add a node there.'}[m];
function panel() {
  const s = shape(), n = node(), l = line();
  if (s) { $('fill').value = s.fill; $('line').value = s.line; $('fillOn').checked = s.fillOn; $('lineOn').checked = s.lineOn; $('w').value = s.w; $('w-o').textContent = `${s.w} px`; $('w').style.setProperty('--p', (s.w - 1) / 59 * 100 + '%'); }
  $('nx').closest('fieldset').disabled = !n; $('dup').closest('fieldset').disabled = !s; if (n) { $('nx').value = r2(n.x); $('ny').value = r2(n.y); document.querySelector(`[name=kind][value=${n.k}]`).checked = true; }
  $('bw').value = doc.W; $('bh').value = doc.H; $('undo').disabled = now < 1; $('redo').disabled = now >= past.length - 1; $('gap').textContent = l?.closed ? 'Open shape' : 'Close shape';
  $('fill').disabled = !$('fillOn').checked; $('line').disabled = !$('lineOn').checked;
  jt.state(pen ? 'Drawing' : n ? `Node ${sel.n + 1} of ${l.nodes.length}` : `${doc.shapes.length} ${doc.shapes.length === 1 ? 'shape' : 'shapes'}`);
}
const busy = () => seg && line() && seg.l === sel.l && seg.i < steps(line()) ? seg.i : node() ? line().closed || sel.n < line().nodes.length - 1 ? sel.n : sel.n - 1 : -1; // the part of the line the guide and the buttons work on

/* ---- Designs for nodes, handles and points ----
   Each mark is a list of [path, fill, outline, outline width] in a circle of radius 1.
   n, h, p = colour of nodes, handles and points, w = white, 0 = nothing. Handles point to the right. */
const ring = r => `M${-r} 0A${r} ${r} 0 0 1 ${r} 0A${r} ${r} 0 0 1 ${-r} 0Z`, sq = r => `M${-r} ${-r}H${r}V${r}H${-r}Z`;
const poly = (n, r, inner = 0, turn = -90) => 'M' + Array.from({length: inner ? n * 2 : n}, (_, i) => { const a = (turn + i * 360 / (inner ? n * 2 : n)) * Math.PI / 180, R = inner && i % 2 ? inner : r; return `${r2fix(R * Math.cos(a))} ${r2fix(R * Math.sin(a))}`; }).join('L') + 'Z';
const petals = (n, far, r) => Array.from({length: n}, (_, i) => { const a = (i / n - .25) * TAU, x = far * Math.cos(a), y = far * Math.sin(a); return `M${r2fix(x - r)} ${r2fix(y)}A${r} ${r} 0 0 1 ${r2fix(x + r)} ${r2fix(y)}A${r} ${r} 0 0 1 ${r2fix(x - r)} ${r2fix(y)}Z`; }).join('');
const DESIGNS = {
  dots: {name: 'Dots', rod: 'dash', node: [[ring(.8), 'n']], grip: [[ring(.75), 'w', 'h', .28]], point: [[ring(.5), 'p', 'n', .14]]},
  square: {name: 'Square', rod: 'line', node: [[sq(.75), 'w', 'n', .26]], grip: [[ring(.6), 'h']], point: [[sq(.36), 'p']]},
  diamond: {name: 'Diamond', rod: 'line', node: [[poly(4, 1.15), 'n'], [poly(4, .5), 'w']], grip: [[poly(4, .9), 'w', 'h', .24]], point: [[poly(4, .62), 'p']]},
  target: {name: 'Target', rod: 'chain', node: [[ring(.95), 'w', 'n', .18], [ring(.38), 'n'], ['M-1.6 0H-.7M.7 0H1.6M0 -1.6V-.7M0 .7V1.6', 0, 'n', .18]], grip: [[ring(.75), 'w', 'h', .18], [ring(.28), 'h']], point: [[ring(.5), 'w', 'p', .2]]},
  star: {name: 'Star', rod: 'dots', node: [[poly(5, 1.3, .56), 'n']], grip: [[poly(4, 1.15, .34), 'h']], point: [[poly(4, .8, .25), 'p']]},
  arrow: {name: 'Arrow', rod: 'line', turn: true, node: [[sq(.7), 'n']], grip: [['M1.1 0L-.8 .85L-.35 0L-.8 -.85Z', 'h']], point: [['M-.3 -.6L.4 0L-.3 .6', 0, 'p', .28]]},
  flower: {name: 'Flower', rod: 'line', node: [[petals(6, .78, .46), 'n'], [ring(.42), 'p']], grip: [['M-1 0C-.4 -1 .6 -.9 1.2 0C.6 .9 -.4 1 -1 0Z', 'h'], ['M-.7 0H.6', 0, 'w', .13]], point: [[petals(4, .34, .27), 'p']]},
  pin: {name: 'Pin', rod: 'dash', node: [['M0 0C-.85 -1 -1.05 -1.45 -1.05 -1.95A1.05 1.05 0 0 1 1.05 -1.95C1.05 -1.45 .85 -1 0 0Z', 'n'], ['M-.42 -1.95A.42 .42 0 0 1 .42 -1.95A.42 .42 0 0 1 -.42 -1.95Z', 'w']], grip: [[ring(.7), 'h'], [ring(.3), 'w']], point: [[ring(.4), 'p']]},
  cross: {name: 'Cross', rod: 'line', turn: true, node: [['M-.75 -.75L.75 .75M-.75 .75L.75 -.75', 0, 'n', .36]], grip: [['M0 -.85V.85M-.85 0H.85', 0, 'h', .28]], point: [['M0 -.7V.7', 0, 'p', .26]]},
  beads: {name: 'Beads', rod: 'beads', node: [[ring(1), 'n'], [ring(.62), 'w'], [ring(.34), 'n']], grip: [[ring(.8), 'h'], ['M-.4 -.12A.42 .42 0 0 1 -.05 -.45', 0, 'w', .16]], point: [[ring(.45), 'p']]},
  nut: {name: 'Nut', rod: 'rail', node: [[poly(6, 1.15) + ring(.48), 'n']], grip: [[poly(6, .85, 0, 0), 'w', 'h', .26]], point: [[poly(3, .62, 0, 0), 'p']]},
  kite: {name: 'Kite', rod: 'wave', node: [['M0 -1.35L.95 -.25L0 1.35L-.95 -.25Z', 'n'], ['M0 -1.35V1.35M-.95 -.25H.95', 0, 'w', .13]], grip: [['M0 0L.95 -.65V.65ZM0 0L-.95 -.65V.65Z', 'h']], point: [['M0 -.6L.45 0L0 .6L-.45 0Z', 'p']]}
};
const parsed = {};
function stamp(layers, at, angle, s, col) {
  const c = Math.cos(angle) * s, z = Math.sin(angle) * s; return layers.map(([d, f, l, w]) => { const lines = copyOf(parsed[d] ||= readPath(d)); mapShape({lines}, p => P(at.x + p.x * c - p.y * z, at.y + p.x * z + p.y * c)); return {d: writePath(lines), fill: f ? col[f] : null, line: l ? col[l] : null, w: (w || 0) * s, rule: 'evenodd'}; });
}
function rodOf(kind, a, b, s, colour) {
  const len = far(a, b), ux = (b.x - a.x) / len, uy = (b.y - a.y) / len, at = (d, o = 0) => `${r2(a.x + ux * d - uy * o)} ${r2(a.y + uy * d + ux * o)}`, it = {d: `M${at(0)}L${at(len)}`, fill: null, line: colour, w: s * .17};
  if (kind === 'dash') it.dash = [s * .7, s * .5]; if (kind === 'chain') it.dash = [s * 1.1, s * .4, s * .05, s * .4]; if (kind === 'dots') { it.dash = [.01, s * .55]; it.w = s * .26; }
  if (kind === 'rail') it.d = `M${at(0, s * .22)}L${at(len, s * .22)}M${at(0, -s * .22)}L${at(len, -s * .22)}`;
  if (kind === 'wave') { const n = Math.max(2, Math.round(len / s)), k = len / n; it.d = `M${at(0)}` + Array.from({length: n}, (_, i) => `Q${at((i + .5) * k, (i % 2 ? -1 : 1) * s * .6)} ${at((i + 1) * k)}`).join(''); }
  if (kind === 'beads') { const n = Math.max(1, Math.round(len / (s * .8))), k = len / n; return Array.from({length: n - 1}, (_, i) => stamp([[ring(.24), 'h']], P(a.x + ux * k * (i + 1), a.y + uy * k * (i + 1)), 0, s, {h: colour})[0]); }
  return [it];
}
const heading = (l, i, t) => { const a = along(l, i, Math.max(0, t - .02)), b = along(l, i, Math.min(1, t + .02)); return Math.atan2(b.y - a.y, b.x - a.x); };
/* Everything that is drawn and saved on top of the shapes, in groups */
function marksOf(v) {
  const D = DESIGNS[v.design], s = v.size, col = {n: v.cn, h: v.ch, p: v.cp, w: '#ffffff'}, g = {lines: [], points: [], handles: [], nodes: [], names: []}, name = (t, p) => g.names.push({text: t, x: p.x + s * 1.5, y: p.y - s * 1.2, size: Math.max(9, s * 1.5), fill: '#3d4b49'});
  for (const o of v.which === 'one' ? [shape()].filter(Boolean) : doc.shapes) for (const l of o.lines) {
    let count = 0; if (v.grips) for (const n of l.nodes) for (const k of 'ab') if (n[k] && far(n, n[k]) > s * .4) { g.lines.push(...rodOf(D.rod, n, n[k], s, v.ch)); g.handles.push(...stamp(D.grip, n[k], Math.atan2(n[k].y - n.y, n[k].x - n.x), s, col)); }
    for (let i = 0; i < steps(l); i++) for (let j = 1; j <= v.dots; j++) g.points.push(...stamp(D.point, along(l, i, j / (v.dots + 1)), D.turn ? heading(l, i, j / (v.dots + 1)) : 0, s, col));
    l.nodes.forEach((n, i) => { if (v.nodes) g.nodes.push(...stamp(D.node, n, D.turn && steps(l) > 0 ? heading(l, i < steps(l) ? i : i - 1, i < steps(l) ? 0 : 1) : 0, s, col)); });
    if (v.names) { const all = [l.nodes[0]]; for (let i = 0; i < steps(l); i++) { const [p, q] = ends(l, i); if (v.grips && p.b) all.push(p.b); if (v.grips && q.a) all.push(q.a); if (!l.closed || i < steps(l) - 1) all.push(q); } for (const p of all) name(`P${count++}`, p); }
  }
  const l = line(), i = busy();
  if (v.guide && l && i >= 0 && !pen && !flat(l, i)) {
    const q = four(l, i), c = split(q, v.at / 100), rod = (a, b, colour, w, dash) => g.lines.push({d: `M${r2(a.x)} ${r2(a.y)}L${r2(b.x)} ${r2(b.y)}`, fill: null, line: colour, w: s * w, dash: dash && [s * .7, s * .5]}), o = (p, r, colour) => g.points.push(...stamp([[ring(r), 'w', 'h', .15]], p, 0, s, {w: '#ffffff', h: colour}));
    if (!v.grips) { rod(q[0], q[1], '#4c5a58', .15, true); rod(q[2], q[3], '#4c5a58', .15, true); } rod(q[1], q[2], '#4c5a58', .15, true); rod(c.a, c.b, '#4c5a58', .12); rod(c.b, c.d, '#4c5a58', .12); rod(c.e, c.f, '#b35c00', .17); for (const p of [c.a, c.b, c.d]) o(p, .42, '#4c5a58'); for (const p of [c.e, c.f]) o(p, .65, '#b35c00'); g.points.push(...stamp([[ring(.75), 'p', 'n', .2]], c.p, 0, s, col)); if (!v.names) q.forEach((p, k) => name(`P${k}`, p));
  }
  return g;
}
const markSvg = m => m.text ? `<text x="${r2(m.x)}" y="${r2(m.y)}" font-family="Arial, sans-serif" font-weight="700" font-size="${r2(m.size)}" fill="${m.fill}">${m.text}</text>` : `<path fill="${m.fill || 'none'}"${m.fill && m.rule ? ` fill-rule="${m.rule}"` : ''}${m.line ? ` stroke="${m.line}" stroke-width="${r2(m.w)}" stroke-linecap="round" stroke-linejoin="round"${m.dash ? ` stroke-dasharray="${m.dash.map(r2).join(' ')}"` : ''}` : ''} d="${m.d}"/>`;
const allMarks = g => ['lines', 'points', 'handles', 'nodes', 'names'].map(k => [k, g[k]]).filter(([, m]) => m.length);
function preview(k) {
  const D = DESIGNS[k], col = {n: 'currentColor', h: 'currentColor', p: 'currentColor', w: 'var(--hole)'}, a = P(28, k === 'pin' ? 86 : 72), b = P(77, 25); return `<svg viewBox="0 0 100 100" aria-hidden="true">${[...rodOf(D.rod, a, b, 17, 'currentColor'), ...stamp([[ring(1.15), 'w']], b, 0, 17, col), ...stamp(D.grip, b, Math.atan2(b.y - a.y, b.x - a.x), 17, col), ...stamp(D.node, a, 0, 17, col)].map(markSvg).join('')}</svg>`;
}

/* ---- Pixel magnet: still pixels behind the drawing that nodes stick to. They are never saved. ---- */
const pixelStep = v => { let g = v.gap; while (g * view.k < 8) g *= 2; return g; }; // zoomed out: fewer pixels
function magnet(v = jt.values()) {
  const c = $('pixels'), w = c.clientWidth, h = c.clientHeight, r = Math.min(2, devicePixelRatio || 1); c.hidden = !v.magnet; if (!v.magnet || !w) return;
  if (c.width !== Math.round(w * r) || c.height !== Math.round(h * r)) { c.width = Math.round(w * r); c.height = Math.round(h * r); }
  const g = c.getContext('2d'), k = view.k, step = pixelStep(v), X = -view.x * k, Y = -view.y * k, ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim();
  g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = v.back ? v.bg : '#fff'; g.fillRect(X, Y, doc.W * k, doc.H * k);
  const x0 = Math.floor(view.x / step), x1 = Math.ceil((view.x + w / k) / step), y0 = Math.floor(view.y / step), y1 = Math.ceil((view.y + h / k) / step), size = clamp(step * k * .16, 1.6, 4);
  g.fillStyle = ink; g.globalAlpha = .3;
  for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) g.fillRect(X + i * step * k - size / 2, Y + j * step * k - size / 2, size, size);
  g.globalAlpha = 1;
}

/* ---- Drawing on the board ---- */
function fit() { zoomed = false; const b = $('board'), w = b.clientWidth, h = b.clientHeight, top = $('modes').offsetHeight + 14; view.k = Math.max(.02, Math.min((w - 28) / doc.W, (h - top - 14) / doc.H)); view.x = doc.W / 2 - w / 2 / view.k; view.y = doc.H / 2 - (h + top) / 2 / view.k; }
const painted = s => `fill="${s.fillOn ? s.fill : 'none'}"${s.rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${s.lineOn ? ` stroke="${s.line}" stroke-width="${r2(s.w)}" stroke-linecap="round" stroke-linejoin="round"` : ''}`;
function draw() {
  const b = $('board'), v = jt.values(), u = 1 / view.k, w = b.clientWidth, h = b.clientHeight, f = n => +n.toFixed(3); if (!w) return; b.setAttribute('viewBox', [view.x, view.y, w * u, h * u].map(f).join(' '));
  let o = `<rect width="${doc.W}" height="${doc.H}" fill="${v.magnet ? 'none' : v.back ? v.bg : '#fff'}" stroke="var(--edge)" stroke-width="${u}"/>`;
  if (v.grid) { let d = ''; const g = GRID * view.k < 7 ? GRID * 5 : GRID * 2; for (let x = g; x < doc.W; x += g) d += `M${x} 0V${doc.H}`; for (let y = g; y < doc.H; y += g) d += `M0 ${y}H${doc.W}`; o += `<path d="${d}" stroke="#8a8f98" stroke-opacity=".32" stroke-width="${f(u)}" fill="none"/>`; }
  o += doc.shapes.map(s => `<path d="${writePath(s.lines)}" ${painted(s)}/>`).join('');
  o += allMarks(marksOf(v)).map(([, m]) => m.map(markSvg).join('')).join('');
  const s = shape(), dot = (p, r, c) => `<circle cx="${f(p.x)}" cy="${f(p.y)}" r="${f(r * u)}" class="${c}"/>`, rod = (p, q, c) => `<path d="M${f(p.x)} ${f(p.y)}L${f(q.x)} ${f(q.y)}" class="${c}"/>`;
  if (s && v.mode !== 'move') {
    const l = line(), i = busy();
    if (l && !v.grips) { const show = new Map(); if (i >= 0 && !pen) { show.set(ends(l, i)[0], ['b']); show.set(ends(l, i)[1], [...show.get(ends(l, i)[1]) || [], 'a']); } if (node()) show.set(node(), ['a', 'b']); for (const [n, sides] of show) for (const k of sides) if (n[k]) o += rod(n, n[k], 'rod') + dot(n[k], 7.5, 'grip'); }
    if (!v.nodes) { o += `<path d="${writePath(s.lines)}" class="trace"/>`; for (const m of s.lines) for (const n of m.nodes) o += dot(n, 6, 'node'); }
    if (node()) o += dot(node(), Math.max(10, v.size * view.k * 1.5), 'on');
    if (pen && ghost && l) { const n = l.nodes.at(-1), c = n.b || n; o += `<path class="dash" d="M${f(n.x)} ${f(n.y)}C${f(c.x)} ${f(c.y)} ${f(ghost.x)} ${f(ghost.y)} ${f(ghost.x)} ${f(ghost.y)}"/>`; }
  } else if (s) { const a = box(s); o += `<rect class="dash" x="${f(a.x - 8 * u)}" y="${f(a.y - 8 * u)}" width="${f(a.w + 16 * u)}" height="${f(a.h + 16 * u)}"/>`; }
  if (v.mode === 'add' && ghost) o += dot(ghost, 7, 'here');
  b.innerHTML = o; b.dataset.mode = v.mode; magnet(v);
}

/* ---- What is under the pointer ---- */
const spot = e => { const r = $('board').getBoundingClientRect(); return P(view.x + (e.clientX - r.left) / view.k, view.y + (e.clientY - r.top) / view.k); };
const snap = p => {
  const v = jt.values(); if (v.snap) return P(Math.round(p.x / GRID) * GRID, Math.round(p.y / GRID) * GRID); if (!v.magnet || !v.stick) return p;
  const g = pixelStep(v), q = P(Math.round(p.x / g) * g, Math.round(p.y / g) * g); return far(p, q) * view.k < Math.min(9, g * view.k * .35) ? q : p; // only close to a pixel, free in between
};
const inside = (s, p) => s.fillOn && probe.isPointInPath(new Path2D(writePath(s.lines)), p.x, p.y, s.rule);
function hitLine(p, reach) { // the chosen shape first, then from front to back
  for (const s of [sel.s, ...doc.shapes.map((_, i) => doc.shapes.length - 1 - i)]) { const o = doc.shapes[s]; if (!o) continue; let best = null; o.lines.forEach((l, a) => { for (let i = 0; i < steps(l); i++) { const n = nearest(l, i, p); if (n.gap < Math.max(reach, o.lineOn ? o.w / 2 : 0) && (!best || n.gap < best.gap)) best = {s, l: a, i, t: n.t, gap: n.gap}; } }); if (best) return best; }
  return null;
}
function hit(p, reach) {
  const s = shape();
  if (s) {
    let best = null; const test = (q, o) => { const d = far(q, p); if (d < reach && (!best || d < best.d)) best = {...o, d}; }, l = line(), i = busy();
    s.lines.forEach((m, a) => m.nodes.forEach((n, j) => test(n, {type: 'node', s: sel.s, l: a, n: j})));
    if (l) { const grips = []; if (node()) grips.push([sel.n, 'a'], [sel.n, 'b']); if (jt.values().grips) l.nodes.forEach((_, j) => grips.push([j, 'a'], [j, 'b'])); if (i >= 0) grips.push([i, 'b'], [(i + 1) % l.nodes.length, 'a']); for (const [j, k] of grips) { const n = l.nodes[j]; if (n[k] && far(n, n[k]) * view.k > 5) test(n[k], {type: 'grip', s: sel.s, l: sel.l, n: j, k}); } }
    if (best) return best;
  }
  const on = hitLine(p, reach * .8); if (on) return {type: 'line', ...on};
  for (let k = doc.shapes.length - 1; k >= 0; k--) if (inside(doc.shapes[k], p)) return {type: 'body', s: k}; return null;
}

/* ---- Pen ---- */
function endPen() {
  if (!pen) return; const s = doc.shapes[pen.s]; pen = null; ghost = null; if (s && s.lines[0].nodes.length < 2) { doc.shapes.pop(); pick(doc.shapes.length - 1); } commit();
}
function penDown(p, reach, v) {
  const q = snap(p), s = pen && doc.shapes[pen.s], nodes = s?.lines[0].nodes;
  if (nodes?.length > 1 && far(nodes.at(-1), p) < reach) return endPen();
  if (nodes?.length > 1 && far(nodes[0], p) < reach) { s.lines[0].closed = true; s.fillOn = v.fillOn; pick(pen.s, 0, 0); endPen(); return; }
  if (!s) { doc.shapes.push({...look(v), fillOn: false, lineOn: true, lines: [{closed: false, nodes: []}]}); pen = {s: doc.shapes.length - 1}; }
  const l = doc.shapes[pen.s].lines[0]; l.nodes.push({...q, a: null, b: null, k: 'corner'}); pick(pen.s, 0, l.nodes.length - 1); drag = {type: 'pen', from: p, moved: false};
}

/* ---- Pointer ---- */
function down(e) {
  if (e.button || drag) return; const b = $('board'), v = jt.values(), p = spot(e), reach = (e.pointerType === 'mouse' ? 11 : 20) / view.k; b.classList.add('hand'); b.focus({preventScroll: true}); e.preventDefault(); if (later) commit(); b.setPointerCapture(e.pointerId);
  if (v.mode === 'pen') { penDown(p, reach, v); panel(); return draw(); }
  if (v.mode === 'add' && hit(p, reach)?.type !== 'node') { const h = hitLine(p, reach * 1.4); if (!h) return say('Press on a line to add a node there.'); const l = doc.shapes[h.s].lines[h.l], n = addNode(l, h.i, h.t); pick(h.s, h.l, n); ghost = null; commit(); drag = {type: 'node', from: p, orig: copyOf(shape()), moved: false, ...sel}; return; }
  const h = hit(p, reach);
  if (!h) { drag = {type: 'pan', cx: e.clientX, cy: e.clientY, x: view.x, y: view.y, moved: false}; return; }
  if (v.mode === 'move') { pick(h.s, 0, -1); drag = {...h, type: 'body'}; }
  else { if (h.type === 'line') pick(h.s, h.l, -1, {l: h.l, i: h.i}); else if (h.type === 'node') pick(h.s, h.l, h.n); else if (h.type === 'body' && h.s !== sel.s) pick(h.s, 0, -1); drag = h; }
  Object.assign(drag, {from: p, orig: copyOf(shape()), moved: false}); panel(); draw();
}
function move(e) {
  const p = spot(e), v = jt.values();
  if (!drag) { if (v.mode === 'pen' && pen) { ghost = snap(p); draw(); } else if (v.mode === 'add') { const h = hitLine(p, 18 / view.k); ghost = h ? along(doc.shapes[h.s].lines[h.l], h.i, h.t) : null; draw(); } return; }
  if (drag.type === 'pan') { const dx = e.clientX - drag.cx, dy = e.clientY - drag.cy; if (Math.hypot(dx, dy) > 4) drag.moved = true; if (drag.moved) { zoomed = true; view.x = drag.x - dx / view.k; view.y = drag.y - dy / view.k; draw(); } return; }
  if (!drag.moved && far(p, drag.from) * view.k < 3) return; drag.moved = true; const d = P(p.x - drag.from.x, p.y - drag.from.y);
  if (drag.type === 'pen') { const n = node(); n.b = snap(p); n.a = P(2 * n.x - n.b.x, 2 * n.y - n.b.y); n.k = 'even'; ghost = null; return draw(); }
  const s = doc.shapes[drag.s] = copyOf(drag.orig), l = s.lines[drag.l || 0], n = l.nodes[drag.n];
  if (drag.type === 'node') { const q = snap(P(n.x + d.x, n.y + d.y)); shift(n, q.x - n.x, q.y - n.y); }
  else if (drag.type === 'grip') { if (e.altKey) n.k = 'corner'; n[drag.k] = snap(P(n[drag.k].x + d.x, n[drag.k].y + d.y)); align(n, drag.k); }
  else if (drag.type === 'line') bend(l, drag.i, drag.t, d);
  else { const c = jt.values().snap ? P(0, 0) : box(drag.orig), t = snap(P(c.x + d.x, c.y + d.y)), g = P(t.x - c.x, t.y - c.y); mapShape(s, q => P(q.x + g.x, q.y + g.y)); }
  panel(); draw();
}
const shift = (n, x, y) => { n.x += x; n.y += y; for (const k of 'ab') if (n[k]) n[k] = P(n[k].x + x, n[k].y + y); };
function up(e) {
  const d = drag; drag = null; if (!d) return; if (d.type === 'pan') { if (!d.moved && e.type === 'pointerup') { pick(-1); panel(); draw(); } return; }
  if (e.type === 'pointercancel' && d.orig) doc.shapes[d.s] = d.orig; commit();
}
function twice(e) {
  if (jt.values().mode !== 'edit') return; const p = spot(e), h = hit(p, 11 / view.k); if (!h) return;
  if (h.type === 'line') { pick(h.s, h.l, addNode(doc.shapes[h.s].lines[h.l], h.i, h.t)); commit(); } else if (h.type === 'node') { pick(h.s, h.l, h.n); setKind(line(), sel.n, node().k === 'corner' ? 'smooth' : 'corner'); commit(); }
}
function zoom(by, p) { const k = clamp(view.k * by, .02, 40), r = view.k / k; view.x = p.x - (p.x - view.x) * r; view.y = p.y - (p.y - view.y) * r; view.k = k; zoomed = true; draw(); }
const middle = () => P(view.x + $('board').clientWidth / 2 / view.k, view.y + $('board').clientHeight / 2 / view.k);

/* ---- Buttons ---- */
function dropNode() {
  const l = line(), s = shape(); if (!node()) return dropShape(); if (pen) pen = null; const i = sel.n; l.nodes.splice(i, 1); if (!l.closed) { if (l.nodes.length) { l.nodes[0].a = null; l.nodes.at(-1).b = null; } }
  if (l.nodes.length < 2) { s.lines.splice(sel.l, 1); if (!s.lines.length) { doc.shapes.splice(sel.s, 1); pick(doc.shapes.length - 1); } else pick(sel.s, 0, 0); } else pick(sel.s, sel.l, Math.min(i, l.nodes.length - 1)); commit();
}
function dropShape() { if (!shape()) return; pen = null; doc.shapes.splice(sel.s, 1); pick(doc.shapes.length - 1); commit(); }
const around = fn => { const s = shape(), b = box(s), m = P(b.x + b.w / 2, b.y + b.h / 2); mapShape(s, p => { const q = fn(p.x - m.x, p.y - m.y); return P(q[0] + m.x, q[1] + m.y); }); commit(); };
const reorder = to => { const [s] = doc.shapes.splice(sel.s, 1); doc.shapes.splice(to, 0, s); pick(to, 0, sel.n); commit(); };
const ACTS = {
  undo: () => undo(-1), redo: () => undo(1), del: dropNode, in: () => zoom(1.35, middle()), out: () => zoom(1 / 1.35, middle()),
  addmid: () => { const i = busy(); if (i < 0) return; pick(sel.s, sel.l, addNode(line(), i, .5)); commit(); }, delnode: dropNode,
  straight: () => { const i = busy(); if (i < 0) return; const [p, q] = ends(line(), i); p.b = q.a = null; p.k = q.k = 'corner'; commit(); }, curved: () => { const i = busy(); if (i < 0) return; if (!flat(line(), i)) return say('This part is already curved. Drag its handles.'); curveIt(line(), i, .25); commit(); },
  gap: () => { const l = line(); pen = null; if (l.closed) { const k = Math.max(0, busy()) + 1; l.nodes.push(...l.nodes.splice(0, k)); l.closed = false; l.nodes[0].a = null; l.nodes.at(-1).b = null; pick(sel.s, sel.l, 0); } else { if (l.nodes.length < 3 && flat(l, 0)) return say('Add one more node first. Two nodes on a straight line have no inside.'); l.closed = true; } commit(); },
  next: () => { const l = line(); pick(sel.s, sel.l, (sel.n + 1) % l.nodes.length); panel(); draw(); },
  dup: () => { const s = copyOf(shape()); mapShape(s, p => P(p.x + 20, p.y + 20)); doc.shapes.splice(sel.s + 1, 0, s); pick(sel.s + 1, 0, sel.n); commit(); }, kill: dropShape,
  flipx: () => around((x, y) => [-x, y]), flipy: () => around((x, y) => [x, -y]), turn: () => around((x, y) => { const a = Math.PI / 12, c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; }),
  big: () => around((x, y) => [x * 1.1, y * 1.1]), small: () => around((x, y) => [x / 1.1, y / 1.1]), front: () => reorder(doc.shapes.length - 1), back1: () => reorder(0),
  measure: () => {
    let svg; try { svg = svgText({...jt.values(), back: false, area: 'tight'}); } catch (e) { return say(e.message); } const page = '../curve-length-calculator/index.html#shape-editor';
    try { localStorage.setItem('jt-measure', JSON.stringify({svg, name, time: Date.now()})); } catch { return say('This drawing could not be sent. Save it as SVG and open it in the Curve Length Calculator.'); } if (!window.open(page, '_blank')) say('The browser blocked the new page. Allow pop-ups for this site and try again.');
  },
  clear: () => { if (!doc.shapes.length) return; pen = null; doc.shapes = []; pick(-1); commit(); say('Board cleared. Undo brings it back.'); }
};

/* ---- Keys ---- */
function keys(e) {
  if (e.target.closest('textarea,select,input:not([type=radio],[type=checkbox],[type=range])')) return; const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase(), on = e.target === $('board');
  if (c && (k === 'z' || k === 'y')) { e.preventDefault(); return undo(k === 'y' || e.shiftKey ? 1 : -1); } if (!on) return;
  if (c && k === 'd' && shape()) { e.preventDefault(); return ACTS.dup(); } if (c || e.altKey) return;
  if (k === 'delete' || k === 'backspace') { e.preventDefault(); return dropNode(); } if ((k === 'enter' || k === 'escape') && pen) { e.preventDefault(); return endPen(); } if (k === 'escape') { pick(-1); panel(); return draw(); }
  if (k === 'n' && line()) return ACTS.next(); if (k === '+' || k === '=') return ACTS.in(); if (k === '-') return ACTS.out();
  const d = {arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1]}[k]; if (!d || !shape()) return; e.preventDefault(); const m = e.shiftKey ? 10 : 1;
  if (node()) shift(node(), d[0] * m, d[1] * m); else mapShape(shape(), p => P(p.x + d[0] * m, p.y + d[1] * m)); panel(); draw(); soon();
}


/* ---- Save ---- */
function area(v, m) {
  if (later) commit(); endPen(); if (!doc.shapes.length) throw new Error('The board is empty. Add or draw a shape first.'); const board = v.area === 'board';
  let [x0, y0, x1, y1] = board ? [0, 0, doc.W, doc.H] : [Infinity, Infinity, -Infinity, -Infinity], grow = (x, y, w, h) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, w); y1 = Math.max(y1, h); };
  if (m) for (const [, list] of allMarks(m)) for (const o of list) { if (o.text) grow(o.x, o.y - o.size, o.x + o.size * .65 * o.text.length, o.y + 2); else { const n = o.d.match(/-?[\d.]+/g).map(Number), e = o.line ? o.w / 2 : 0; for (let i = 0; i < n.length; i += 2) grow(n[i] - e, n[i + 1] - e, n[i] + e, n[i + 1] + e); } } // a handle outside the board is not cut off
  if (!board) for (const s of doc.shapes) { const b = box(s), e = s.lineOn ? s.w / 2 : 0; x0 = Math.min(x0, b.x - e); y0 = Math.min(y0, b.y - e); x1 = Math.max(x1, b.x + b.w + e); y1 = Math.max(y1, b.y + b.h + e); } return {x: x0, y: y0, w: Math.max(1, x1 - x0), h: Math.max(1, y1 - y0)};
}
function svgText(v, on) {
  if (later) commit(); endPen(); const m = on ? marksOf(v) : null, a = area(v, m), q = [a.x, a.y, a.w, a.h].map(r2).join(' ');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" version="1.1" width="${r2(a.w)}" height="${r2(a.h)}" viewBox="${q}">\n${v.back ? `<rect x="${r2(a.x)}" y="${r2(a.y)}" width="${r2(a.w)}" height="${r2(a.h)}" fill="${v.bg}"/>\n` : ''}<g id="drawing">\n${doc.shapes.map(s => `<path ${painted(s)} d="${writePath(s.lines)}"/>`).join('\n')}\n</g>\n${m ? `<g id="jt-marks">\n${allMarks(m).map(([k, list]) => `<g id="${k}">\n${list.map(markSvg).join('\n')}\n</g>`).join('\n')}\n</g>\n` : ''}</svg>\n`;
}
function picture(v, solid, on) {
  if (later) commit(); endPen(); const m = on ? marksOf(v) : null, a = area(v, m), k = +v.times, w = Math.round(a.w * k), h = Math.round(a.h * k); if (w * h > 36e6 || Math.max(w, h) > 12000) throw new Error(`${num2(w)} × ${num2(h)} px is too big for a browser. Choose a smaller picture size.`);
  const c = newCanvas(w, h), g = c.getContext('2d'); if (v.back || solid) { g.fillStyle = v.back ? v.bg : '#ffffff'; g.fillRect(0, 0, c.width, c.height); } g.scale(c.width / a.w, c.height / a.h); g.translate(-a.x, -a.y); g.lineCap = g.lineJoin = 'round';
  for (const s of doc.shapes) { const p = new Path2D(writePath(s.lines)); if (s.fillOn) { g.fillStyle = s.fill; g.fill(p, s.rule); } if (s.lineOn) { g.strokeStyle = s.line; g.lineWidth = s.w; g.stroke(p); } }
  if (m) for (const [, list] of allMarks(m)) for (const o of list) { if (o.text) { g.font = `700 ${o.size}px Arial, sans-serif`; g.fillStyle = o.fill; g.fillText(o.text, o.x, o.y); continue; } const p = new Path2D(o.d); if (o.fill) { g.fillStyle = o.fill; g.fill(p, o.rule || 'nonzero'); } if (o.line) { g.strokeStyle = o.line; g.lineWidth = o.w; g.setLineDash(o.dash || []); g.stroke(p); g.setLineDash([]); } }
  return c;
}

let photo = null, hidden = 0; // hidden = points per part before a big drawing switched them off
function load(d, title) {
  pen = null; if (later) commit(); doc = d; name = title; setMode('edit'); pick(doc.shapes.length - 1, 0, 0); let n = 0; for (const s of doc.shapes) eachNode(s, () => n++);
  const many = n > 60; $('which').value = many ? 'one' : 'all'; $('guide').checked = false; if (n > 12) { if (+$('dots').value) hidden = $('dots').value; $('dots').value = 0; $('names').checked = false; } else if (hidden) { $('dots').value = hidden; hidden = 0; } fit(); commit(); return n;
}
function traced(c, title) { const r = traceImage(c, jt.values().detail), n = load(r.doc, title); say(`${num2(n)} nodes made on ${r.doc.shapes.length} ${r.doc.shapes.length === 1 ? 'shape' : 'shapes'}. Drag them to change the drawing.`); }

const act = (id, label) => `<button type="button" class="btn" data-act="${id}" id="${id}">${label}</button>`, two = (...b) => `<div class="pair">${b.join('')}</div>`, mini = (id, label, d) => `<button type="button" data-act="${id}" id="${id}" title="${label}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg></button>`;
JT({
  family: 'photo', title: 'Shape Editor', sub: ['Bend any shape', 'with nodes', 'and handles'], go: 'Fit to screen', wait: 0,
  icon: '<path fill="none" stroke="var(--yellow)" stroke-width="4" d="M22 94L44 24M98 26L78 96"/><path fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" d="M22 94C44 24 78 96 98 26"/><circle cx="44" cy="24" r="9" fill="var(--yellow)"/><circle cx="78" cy="96" r="9" fill="var(--yellow)"/><path fill="var(--coral)" d="M12 84h20v20H12zM88 16h20v20H88z"/>',
  file: {accept: 'image/*,.svg', title: 'Open a picture', hint: 'PNG, JPG or SVG. A drawing without nodes gets new ones.', take: async ([f]) => {
    if (/\.svg$/i.test(f.name) || f.type === 'image/svg+xml') {
      if (f.size > 5e6) throw new Error('This file is bigger than 5 MB. Open a simpler drawing.'); const r = openSvg(await f.text()); photo = null; load(r.doc, base(f.name)); if (r.skipped.length) say(`Opened, but ${r.skipped.map(k => ({text: 'text', image: 'photos', use: 'copies'}[k])).join(' and ')} in the file were left out.`); return;
    }
    const c = await readImage(f); traced(c, base(f.name)); photo = {c, name: base(f.name)}; thumb(c);
  }},
  stage: `<canvas id="pixels" aria-hidden="true"></canvas><svg id="board" tabindex="0" role="application" aria-label="Drawing board. Arrow keys move the chosen node, N goes to the next node, Delete removes it."></svg><div class="modes" id="modes"><div class="seg n4">${radios('mode', [['edit', 'Edit'], ['move', 'Move'], ['pen', 'Draw'], ['add', 'Add node']]).replace(/<input /g, '<input form="tools" ')}</div><div class="minis">${mini('undo', 'Undo', 'M9 7L4 12l5 5M4 12h10a6 6 0 0 1 6 6')}${mini('redo', 'Redo', 'M15 7l5 5-5 5M20 12H10a6 6 0 0 0-6 6')}${mini('del', 'Delete the chosen node or shape', 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13')}${mini('out', 'Zoom out', 'M5 12h14')}${mini('in', 'Zoom in', 'M5 12h14M12 5v14')}</div></div>`,
  tools: [
    ['Add a shape', `<div class="ready">${READY.map(([n, d], i) => `<button type="button" data-ready="${i}" title="${n}" aria-label="${n}"><svg viewBox="-6 -6 112 112" aria-hidden="true"><path d="${d}"${i < 3 ? ' class="open"' : ''}/></svg></button>`).join('')}</div>`, HINT('', 'how')],
    ['Design of nodes and handles', `<div class="designs">${Object.entries(DESIGNS).map(([k, d], i) => `<label title="${d.name}"><input type="radio" name="design" value="${k}" aria-label="${d.name}" ${i ? '' : 'checked'}>${preview(k)}</label>`).join('')}</div>`, R('size', 'Size', 4, 30, 9, ' px'), COL('cn', 'Nodes', '#16201e'), COL('ch', 'Handles', '#0072b2'), COL('cp', 'Points', '#f2c200'), CHK('nodes', 'Show nodes', true), CHK('grips', 'Show handles', true), R('dots', 'Points between nodes', 0, 9, 3), CHK('names', 'Names, P0, P1, P2', false), SEL('which', 'Show them on', [['all', 'All shapes'], ['one', 'Only the chosen shape']], 'all')],
    ['Nodes from a picture', SEG('detail', [['few', 'Few'], ['normal', 'Normal'], ['exact', 'Exact']], 'normal'), HINT('Open a PNG or JPG with clear lines on a plain background. The tool finds the curve and puts nodes and handles on it.')],
    ['Chosen node', SEG('kind', [['corner', 'Corner'], ['smooth', 'Smooth'], ['even', 'Even']]), two(TXT('nx', 'Across', 0, 'number', 'step="any"'), TXT('ny', 'Down', 0, 'number', 'step="any"')), two(act('addmid', 'Add node'), act('delnode', 'Delete node')), two(act('straight', 'Make straight'), act('curved', 'Make curved')), two(act('gap', 'Close shape'), act('next', 'Next node'))],
    ['Colours', CHK('fillOn', 'Fill', false), COL('fill', 'Fill colour', '#ffa45c'), CHK('lineOn', 'Outline', true), COL('line', 'Outline colour', '#0072b2'), R('w', 'Outline width', 1, 60, 5, ' px')],
    ['Chosen shape', two(act('dup', 'Copy'), act('kill', 'Delete')), two(act('flipx', 'Flip sideways'), act('flipy', 'Flip upside down')), two(act('small', 'Smaller'), act('big', 'Bigger')), two(act('front', 'To front'), act('back1', 'To back')), act('turn', 'Turn by 15 degrees')],
    ['Length', act('measure', 'Measure the length'), HINT('Opens this drawing in the Curve Length Calculator, on a new page.')],
    ['How the curve is made', CHK('guide', 'Show how it is made', false), R('at', 'Point on the curve', 0, 100, 50, '%')],
    ['Pixel magnet', CHK('magnet', 'Pixels in the background', true), CHK('stick', 'Nodes stick to pixels', true), R('gap', 'Gap between pixels', 5, 50, 20, ' px', 5), HINT('A node close to a pixel moves onto it. Pixels are not saved in your file.')],
    ['Board', two(TXT('bw', 'Width, px', 800, 'number', 'min="50" max="4000"'), TXT('bh', 'Height, px', 520, 'number', 'min="50" max="4000"')), CHK('grid', 'Show grid', false), CHK('snap', 'Snap to grid', false), CHK('back', 'Background colour', false), COL('bg', 'Background', '#ffffff'), act('clear', 'Clear the board')],
    ['When you save', SEL('area', 'Save', [['board', 'The whole board'], ['tight', 'Only the shapes, no empty edges']], 'board'), SEL('times', 'PNG and JPG size', [['1', 'Same as the board'], ['2', '2 times bigger'], ['4', '4 times bigger'], ['8', '8 times bigger']], '2'), HINT('SVG stays sharp at any size and opens in CorelDRAW and Illustrator.')]],
  sync(v) {
    tell(v.mode); $('stick').disabled = $('gap').disabled = !v.magnet;
    $('bg').disabled = !v.back; $('fill').disabled = !v.fillOn; $('line').disabled = !v.lineOn;
  },
  input(e, v) {
    const s = shape(), n = node(), k = e.name; if (k === 'detail') { if (photo) try { traced(photo.c, photo.name); } catch (x) { say(x.message); } return; } if (k === 'mode') { ghost = null; if (v.mode !== 'pen') endPen(); return panel(); }
    if (s && ['fill', 'line', 'w'].includes(k)) { s[k] = v[k]; soon(); } else if (s && (k === 'fillOn' || k === 'lineOn')) { s[k] = v[k]; if (!s.fillOn && !s.lineOn) { s[k === 'fillOn' ? 'lineOn' : 'fillOn'] = true; panel(); } soon(); }
    else if (n && (k === 'nx' || k === 'ny')) { if (isFinite(v[k])) { shift(n, k === 'nx' ? v.nx - n.x : 0, k === 'ny' ? v.ny - n.y : 0); soon(); } } else if (n && k === 'kind') { setKind(line(), sel.n, v.kind); commit(); }
    else if (k === 'bw' || k === 'bh') { const x = v[k]; if (x >= 50 && x <= 4000) { doc[k === 'bw' ? 'W' : 'H'] = Math.round(x); if (!zoomed) fit(); soon(); } }
  },
  make(v, {manual}) { if (manual) fit(); draw(); },
  resize() { if (!window.jt) return; if (!zoomed) fit(); draw(); },
  ready() {
    const b = $('board'); b.onpointerdown = down; b.onpointermove = move; b.onpointerup = b.onpointercancel = up; b.ondblclick = twice; b.onpointerleave = () => { if (!drag && ghost) { ghost = null; draw(); } };
    b.addEventListener('wheel', e => { e.preventDefault(); zoom(Math.exp(-clamp(e.deltaY, -120, 120) * .002), spot(e)); }, {passive: false});
    document.addEventListener('keydown', e => { b.classList.remove('hand'); keys(e); }); document.addEventListener('click', e => { const t = e.target.closest('[data-act],[data-ready]'); if (!t) return; if (t.dataset.ready) { endPen(); addReady(+t.dataset.ready); } else ACTS[t.dataset.act](); });
    for (const id of ['bw', 'bh', 'nx', 'ny']) $(id).onblur = () => panel();
  },
  start() { doc.shapes = [{fill: '#ffa45c', fillOn: false, line: '#0072b2', lineOn: true, w: 5, rule: 'nonzero', lines: readPath('M96 420C300 60 510 470 704 110')}]; $('guide').checked = true; pick(0, 0, 0); return Promise.resolve().then(() => commit()); },
  reset() { zoomed = false; fit(); panel(); },
  save: [
    ['With nodes', 'SVG', v => dl(svgText(v, true), `${name}-nodes.svg`, 'image/svg+xml')], ['With nodes', 'PNG', async v => dl(await toBlob(picture(v, false, true)), `${name}-nodes.png`)], ['With nodes', 'JPG', async v => dl(await toBlob(picture(v, true, true), 'image/jpeg', .95), `${name}-nodes.jpg`)],
    ['Only the drawing', 'SVG', v => dl(svgText(v), `${name}.svg`, 'image/svg+xml')], ['Only the drawing', 'PNG', async v => dl(await toBlob(picture(v, false)), `${name}.png`)], ['Only the drawing', 'JPG', async v => dl(await toBlob(picture(v, true), 'image/jpeg', .95), `${name}.jpg`)],
    ['Copy SVG code', 'With nodes', v => copy(svgText(v, true))]]
});
