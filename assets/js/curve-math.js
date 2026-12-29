/* JoogadTools 1.0.0 */
/* Curve mathematics shared by the Shape Editor and the Curve Length Calculator.
   A line is {closed, nodes}. A node is {x, y, a, b, k}: a = handle before it, b = handle after it (null when that side is straight),
   k = corner, smooth (handles in one line) or even (in one line and equally long). */
const P = (x, y) => ({x, y}), mix = (p, q, t) => P(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t), far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const r2 = n => +n.toFixed(2), copyOf = o => JSON.parse(JSON.stringify(o));

/* ---- Path text to lines and back ---- */
function arcTo(p, rx, ry, turn, large, sweep, q) {
  rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry || far(p, q) < 1e-9) return [[p, q, q]];
  const f = turn * Math.PI / 180, c = Math.cos(f), s = Math.sin(f), dx = (p.x - q.x) / 2, dy = (p.y - q.y) / 2, x = c * dx + s * dy, y = c * dy - s * dx, big = Math.sqrt(x * x / (rx * rx) + y * y / (ry * ry)); if (big > 1) { rx *= big; ry *= big; }
  const m = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x))), u = m * rx * y / ry, w = -m * ry * x / rx;
  const mx = c * u - s * w + (p.x + q.x) / 2, my = s * u + c * w + (p.y + q.y) / 2, from = Math.atan2((y - w) / ry, (x - u) / rx); let way = Math.atan2((-y - w) / ry, (-x - u) / rx) - from;
  if (sweep && way < 0) way += TAU; if (!sweep && way > 0) way -= TAU; const parts = Math.max(1, Math.ceil(Math.abs(way) / (Math.PI / 2) - 1e-6)), d = way / parts, h = 4 / 3 * Math.tan(d / 4), at = (i, j) => P(mx + c * rx * i - s * ry * j, my + s * rx * i + c * ry * j);
  return Array.from({length: parts}, (_, i) => { const a = from + d * i, b = a + d; return [at(Math.cos(a) - h * Math.sin(a), Math.sin(a) + h * Math.cos(a)), at(Math.cos(b) + h * Math.sin(b), Math.sin(b) - h * Math.cos(b)), i === parts - 1 ? q : at(Math.cos(b), Math.sin(b))]; });
}
function readPath(d) {
  const lines = []; let cur = null, at = P(0, 0), start = at, last = '', hold = at;
  const begin = () => { if (!cur) { cur = {closed: false, nodes: [{x: at.x, y: at.y, a: null, b: null}]}; lines.push(cur); } };
  const curve = (c1, c2, to) => { begin(); const p = cur.nodes.at(-1); if (far(c1, p) > 1e-4) p.b = c1; cur.nodes.push({x: to.x, y: to.y, a: far(c2, to) > 1e-4 ? c2 : null, b: null}); at = to; };
  for (const [, letter, rest] of d.matchAll(/([a-df-z])([^a-df-z]*)/gi)) {
    let C = letter.toUpperCase(), rel = letter !== C; const size = {M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0}[C]; if (size === undefined) throw new Error('This shape uses a path command that is not known.');
    if (C === 'Z') { if (cur) { cur.closed = true; at = start; cur = null; } last = 'Z'; continue; }
    const n = []; let s = rest; // the two flags of an arc may be written without a space
    while ((s = s.replace(/^[\s,]+/, ''))) { const m = (C === 'A' && (n.length % 7 === 3 || n.length % 7 === 4) ? /^[01]/ : /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?/i).exec(s); if (!m) break; n.push(+m[0]); s = s.slice(m[0].length); }
    for (let i = 0; i + size <= n.length; i += size) {
      const v = n.slice(i, i + size), o = rel ? at : P(0, 0), pt = j => P(v[j] + o.x, v[j + 1] + o.y), mirror = ok => ok.includes(last) ? P(2 * at.x - hold.x, 2 * at.y - hold.y) : at, quad = (q, to) => { const p = at; curve(mix(p, q, 2 / 3), mix(to, q, 2 / 3), to); hold = q; };
      if (C === 'M') { at = start = pt(0); cur = null; begin(); C = 'L'; last = 'M'; continue; }
      if (C === 'L') curve(at, pt(0), pt(0)); else if (C === 'H') { const to = P(v[0] + o.x, at.y); curve(at, to, to); } else if (C === 'V') { const to = P(at.x, v[0] + o.y); curve(at, to, to); }
      else if (C === 'C') { const c2 = pt(2); curve(pt(0), c2, pt(4)); hold = c2; } else if (C === 'S') { const c1 = mirror('CS'), c2 = pt(0); curve(c1, c2, pt(2)); hold = c2; }
      else if (C === 'Q') quad(pt(0), pt(2)); else if (C === 'T') quad(mirror('QT'), pt(0));
      else if (C === 'A') { const to = pt(5); for (const [a, b, q] of arcTo(at, v[0], v[1], v[2], !!v[3], !!v[4], to)) curve(a, b, q); }
      last = C;
    }
  }
  return lines.filter(l => l.nodes.length > 1).map(tidy);
}
function tidy(l) {
  const n = l.nodes, first = n[0], end = n.at(-1); if (l.closed && n.length > 2 && far(first, end) < .01) { first.a = end.a; n.pop(); }
  for (const q of n) { q.k = 'corner'; if (q.a && q.b) { const u = far(q, q.a), w = far(q, q.b), c = ((q.a.x - q.x) * (q.b.x - q.x) + (q.a.y - q.y) * (q.b.y - q.y)) / (u * w); if (c < -.9995) q.k = Math.abs(u - w) < .02 * Math.max(u, w) ? 'even' : 'smooth'; } } return l;
}
const steps = l => l.closed ? l.nodes.length : l.nodes.length - 1;
const ends = (l, i) => [l.nodes[i], l.nodes[(i + 1) % l.nodes.length]];
const four = (l, i) => { const [p, q] = ends(l, i); return [p, p.b || p, q.a || q, q]; };
const flat = (l, i) => { const [p, q] = ends(l, i); return !p.b && !q.a; };
function writePath(lines) {
  const z = p => `${r2(p.x)} ${r2(p.y)}`;
  return lines.map(l => { let d = `M${z(l.nodes[0])}`; for (let i = 0; i < steps(l); i++) { const [, a, b, q] = four(l, i); d += flat(l, i) ? (l.closed && i === steps(l) - 1 ? '' : `L${z(q)}`) : `C${z(a)} ${z(b)} ${z(q)}`; } return d + (l.closed ? 'Z' : ''); }).join('');
}

/* ---- Curve mathematics ---- */
const split = (c, t) => { const a = mix(c[0], c[1], t), b = mix(c[1], c[2], t), d = mix(c[2], c[3], t), e = mix(a, b, t), f = mix(b, d, t); return {a, b, d, e, f, p: mix(e, f, t)}; };
const along = (l, i, t) => flat(l, i) ? mix(...ends(l, i), t) : split(four(l, i), t).p;
function nearest(l, i, p) {
  let best = 0, gap = Infinity; const test = t => { const d = far(along(l, i, t), p); if (d < gap) { gap = d; best = t; } };
  for (let k = 0; k <= 30; k++) test(k / 30); for (let w = 1 / 30; w > 1e-4; w /= 2) { const t = best; test(Math.max(0, t - w)); test(Math.min(1, t + w)); } return {t: best, gap};
}
function addNode(l, i, t) {
  const [p, q] = ends(l, i); let n;
  if (flat(l, i)) n = {...mix(p, q, t), a: null, b: null, k: 'corner'}; else { const c = split(four(l, i), t); if (p.b) p.b = c.a; if (q.a) q.a = c.d; n = {...c.p, a: c.e, b: c.f, k: 'smooth'}; for (const m of [p, q]) if (m.k === 'even') m.k = 'smooth'; }
  l.nodes.splice(i + 1, 0, n); return i + 1;
}
/* Keeps the other handle in line after one was moved */
function align(n, moved) {
  const m = n[moved], o = moved === 'a' ? 'b' : 'a'; if (n.k === 'corner' || !m || !n[o]) return; const u = far(n, m); if (u < 1e-6) return;
  const w = n.k === 'even' ? u : far(n, n[o]); n[o] = P(n.x - (m.x - n.x) / u * w, n.y - (m.y - n.y) / u * w);
}
const beside = (l, i, d) => l.closed ? l.nodes[(i + d + l.nodes.length) % l.nodes.length] : l.nodes[i + d];
function setKind(l, i, k) {
  const n = l.nodes[i]; n.k = k; if (k === 'corner') return;
  const before = beside(l, i, -1), after = beside(l, i, 1), p = before || n, q = after || n;
  if (!n.a && !n.b) { const d = far(p, q) || 1, u = P((q.x - p.x) / d, (q.y - p.y) / d); if (before) { const w = far(n, p) / 3; n.a = P(n.x - u.x * w, n.y - u.y * w); } if (after) { const w = far(n, q) / 3; n.b = P(n.x + u.x * w, n.y + u.y * w); } }
  else if (!n.a && before) { n.a = P(n.x, n.y - far(n, p) / 3); align(n, 'b'); } else if (!n.b && after) { n.b = P(n.x, n.y - far(n, q) / 3); align(n, 'a'); }
  align(n, 'b');
}
function curveIt(l, i, bow = 0) { const [p, q] = ends(l, i); if (!flat(l, i)) return; const x = (q.y - p.y) * bow, y = (p.x - q.x) * bow, a = mix(p, q, 1 / 3), b = mix(p, q, 2 / 3); p.b = P(a.x + x, a.y + y); q.a = P(b.x + x, b.y + y); }
/* Pulls the line itself: both handles move so that the touched point follows the pointer */
function bend(l, i, t, d) {
  curveIt(l, i); const [p, q] = ends(l, i); p.b ||= P(p.x, p.y); q.a ||= P(q.x, q.y); t = clamp(t, .08, .92);
  const w = t <= 1 / 6 ? 0 : t <= .5 ? ((6 * t - 1) / 2) ** 3 / 2 : t <= 5 / 6 ? (1 - ((6 * (1 - t) - 1) / 2) ** 3) / 2 + .5 : 1, f = (1 - w) / (3 * t * (1 - t) ** 2), g = w / (3 * t * t * (1 - t));
  p.b = P(p.b.x + d.x * f, p.b.y + d.y * f); q.a = P(q.a.x + d.x * g, q.a.y + d.y * g); align(p, 'b'); align(q, 'a');
}
const eachNode = (shape, fn) => { for (const l of shape.lines) for (const n of l.nodes) fn(n); };
const mapShape = (shape, fn) => eachNode(shape, n => { const p = fn(n); if (n.a) n.a = fn(n.a); if (n.b) n.b = fn(n.b); n.x = p.x; n.y = p.y; });
function box(shape) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const l of shape.lines) for (let i = 0; i < steps(l); i++) { const c = four(l, i), ts = [0, 1]; for (const k of ['x', 'y']) { const [p, q, r, s] = c.map(v => v[k]), a = s - 3 * r + 3 * q - p, b = 2 * (r - 2 * q + p), d = q - p; if (Math.abs(a) < 1e-9) { if (Math.abs(b) > 1e-9) ts.push(-d / b); } else { const g = b * b - 4 * a * d; if (g >= 0) ts.push((-b + Math.sqrt(g)) / (2 * a), (-b - Math.sqrt(g)) / (2 * a)); } } for (const t of ts) if (t >= 0 && t <= 1) { const p = along(l, i, t); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); } }
  return {x: x0, y: y0, w: x1 - x0, h: y1 - y0};
}

/* ---- Ready shapes, drawn in a box of 100 ---- */
const corners = (n, r, r2 = 0, turn = -90) => 'M' + Array.from({length: r2 ? n * 2 : n}, (_, i) => { const a = (turn + i * 360 / (r2 ? n * 2 : n)) * Math.PI / 180, R = r2 && i % 2 ? r2 : r; return `${r2 ? r2fix(50 + R * Math.cos(a)) : r2fix(50 + r * Math.cos(a))} ${r2fix(50 + R * Math.sin(a))}`; }).join('L') + 'Z', r2fix = n => n.toFixed(2);
const READY = [['Curve', 'M6 82C34 4 62 98 94 18'], ['Line', 'M8 80L92 20'], ['Wave', 'M4 50C14 20 24 20 35 50S56 80 66 50S86 20 96 50'], ['Circle', 'M50 8A42 42 0 0 1 50 92A42 42 0 0 1 50 8Z'],
  ['Square', 'M12 12H88V88H12Z'], ['Rounded square', 'M30 12H70A18 18 0 0 1 88 30V70A18 18 0 0 1 70 88H30A18 18 0 0 1 12 70V30A18 18 0 0 1 30 12Z'], ['Triangle', 'M50 12L92 86H8Z'], ['Diamond', 'M50 6L88 50L50 94L12 50Z'],
  ['Pentagon', corners(5, 46)], ['Hexagon', corners(6, 45)], ['Star', corners(5, 48, 20)], ['Heart', 'M50 88C20 66 6 50 6 32C6 18 17 9 29 9C39 9 46 15 50 24C54 15 61 9 71 9C83 9 94 18 94 32C94 50 80 66 50 88Z'],
  ['Drop', 'M50 6C66 30 82 46 82 64A32 32 0 0 1 18 64C18 46 34 30 50 6Z'], ['Leaf', 'M10 90C4 40 40 8 92 8C94 60 62 96 10 90Z'], ['Arrow', 'M6 36H56V14L94 50L56 86V64H6Z'], ['Speech bubble', 'M22 12H78A14 14 0 0 1 92 26V56A14 14 0 0 1 78 70H48L26 92V70H22A14 14 0 0 1 8 56V26A14 14 0 0 1 22 12Z']];
