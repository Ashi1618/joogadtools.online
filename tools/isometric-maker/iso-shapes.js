/* JoogadTools 1.0.0 */
/* Isometric drawing engine. Axes: x goes down to the right, y goes down to the left, z goes up. You always look at the +x, +y and +z sides.
   An item is a box {x, y, z, w, d, h} with a shape in it. up = the way its outline is pushed out: z, x or y. Uses curve-math.js. */
const UNIT = 40, DEG = Math.PI / 180;
const look = {ang: 30, light: 'left', con: 1, out: 'none', outC: '#1d2433', outW: 1.5, bands: false};
let C30 = Math.cos(30 * DEG), S30 = .5, lookKey = '';
function setLook(o) { Object.assign(look, o); C30 = Math.cos(look.ang * DEG); S30 = Math.sin(look.ang * DEG); lookKey = JSON.stringify(look); }
const iso = (x, y, z) => P((x - y) * C30 * UNIT, ((x + y) * S30 - z) * UNIT), n2 = n => { const s = n.toFixed(2).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; }, pxy = p => `${n2(p.x)} ${n2(p.y)}`;

/* ---- Outlines, in a box of A by B. n and k are the two settings of a shape. ---- */
const ovalD = (x, y, a, b) => `M${x} ${y - b}A${a} ${b} 0 0 1 ${x} ${y + b}A${a} ${b} 0 0 1 ${x} ${y - b}Z`, dots = p => 'M' + p.map(q => q.join(' ')).join('L') + 'Z', ringPts = (n, r, inner, turn = -90) => Array.from({length: inner ? n * 2 : n}, (_, i) => { const a = (turn + i * 360 / (inner ? n * 2 : n)) * DEG, R = inner && i % 2 ? inner : r; return [50 + R * Math.cos(a), 50 + R * Math.sin(a)]; });
const roundD = (A, B, r, x = 0, y = 0) => r < 1e-6 ? `M${x} ${y}H${x + A}V${y + B}H${x}Z` : `M${x + r} ${y}H${x + A - r}A${r} ${r} 0 0 1 ${x + A} ${y + r}V${y + B - r}A${r} ${r} 0 0 1 ${x + A - r} ${y + B}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + B - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`;
const fill100 = d => (A, B, i) => { const l = readPath(typeof d === 'function' ? d(i) : d), b = box({lines: l}); mapShape({lines: l}, p => P((p.x - b.x) / b.w * A, (p.y - b.y) / b.h * B)); return l; };
const N = (label, min, max, val) => ({label, min, max, val});
/* kind: solid = outline pushed out, taper = gets narrower to the top, ball, dome, flat pieces: text and pic */
const SOLIDS = {
  box: {name: 'Box', size: [2, 2, 2], d: (A, B) => `M0 0H${A}V${B}H0Z`},
  round: {name: 'Rounded box', size: [3, 3, 1], k: N('Corner radius', 2, 100, 40), d: (A, B, i) => roundD(A, B, Math.min(A, B) / 2 * i.k / 100)},
  cyl: {name: 'Cylinder', size: [2, 2, 2], d: (A, B) => ovalD(A / 2, B / 2, A / 2, B / 2)},
  tube: {name: 'Tube', size: [2, 2, 2], k: N('Size of the hole', 5, 95, 65), d: (A, B, i) => ovalD(A / 2, B / 2, A / 2, B / 2) + ovalD(A / 2, B / 2, A / 2 * i.k / 100, B / 2 * i.k / 100)},
  cone: {name: 'Cone', kind: 'taper', size: [2, 2, 2.5], k: N('Size of the top', 0, 100, 0)},
  pyramid: {name: 'Pyramid', kind: 'taper', size: [2.5, 2.5, 2.2], n: N('Number of sides', 3, 12, 4), k: N('Size of the top', 0, 100, 0)},
  ball: {name: 'Ball', kind: 'ball', size: [2, 2, 2]},
  dome: {name: 'Dome', kind: 'dome', size: [2.4, 2.4, 1.2]},
  roof: {name: 'Roof', up: 'x', size: [3, 3, 1.5], d: (A, B) => `M${A / 2} 0L${A} ${B}H0Z`},
  ramp: {name: 'Ramp', up: 'x', size: [2, 3, 1.5], d: (A, B) => `M${A} 0V${B}H0Z`},
  stairs: {name: 'Stairs', up: 'x', size: [2, 3, 2], n: N('Number of steps', 2, 24, 5), d: (A, B, i) => { let d = `M0 ${B}`; for (let s = 1; s <= i.n; s++) d += `V${B - B * s / i.n}H${A * s / i.n}`; return d + `V${B}Z`; }},
  arch: {name: 'Arch', up: 'x', size: [1, 3, 2.5], k: N('Width of the gap', 20, 90, 60), d: (A, B, i) => { const g = A * i.k / 100, a = (A - g) / 2, top = Math.min(g / 2, B * .85); return `M0 0H${A}V${B}H${A - a}V${B * .15 + top}A${g / 2} ${top} 0 0 0 ${a} ${B * .15 + top}V${B}H0Z`; }},
  tunnel: {name: 'Half round', up: 'x', size: [3, 2.4, 1.2], d: (A, B) => `M0 ${B}A${A / 2} ${B} 0 0 1 ${A} ${B}Z`},
  frame: {name: 'Frame', up: 'x', size: [.3, 2.4, 2], k: N('Size of the hole', 10, 95, 75), d: (A, B, i) => { const e = Math.min(A, B) * (1 - i.k / 100) / 2; return `M0 0H${A}V${B}H0ZM${e} ${e}H${A - e}V${B - e}H${e}Z`; }},
  poly: {name: 'Many sides', size: [2.2, 2.2, 1], n: N('Number of sides', 3, 16, 6), d: fill100(i => dots(ringPts(i.n, 50)))},
  star: {name: 'Star', size: [2.6, 2.6, .8], n: N('Number of tips', 3, 16, 5), k: N('Inner corners', 15, 90, 45), d: fill100(i => dots(ringPts(i.n, 50, i.k / 2)))},
  gear: {name: 'Gear', size: [2.6, 2.6, .6], n: N('Number of teeth', 6, 24, 10), k: N('Size of the hole', 5, 65, 30), d: fill100(i => dots(Array.from({length: i.n * 4}, (_, j) => { const a = (j + .5) * TAU / i.n / 4, r = j % 4 < 2 ? 50 : 38; return [50 + r * Math.cos(a), 50 + r * Math.sin(a)]; })) + ovalD(50, 50, i.k / 2, i.k / 2))},
  heart: {name: 'Heart', size: [2.4, 2.4, .8], d: fill100(READY[11][1])},
  plus: {name: 'Plus', size: [2.4, 2.4, .8], k: N('Width of the arms', 10, 90, 34), d: (A, B, i) => { const a = A * i.k / 200, b = B * i.k / 200, x = A / 2, y = B / 2; return `M${x - a} 0H${x + a}V${y - b}H${A}V${y + b}H${x + a}V${B}H${x - a}V${y + b}H0V${y - b}H${x - a}Z`; }},
  corner: {name: 'L shape', size: [3, 3, 1], k: N('Width of the arms', 10, 90, 40), d: (A, B, i) => `M0 0H${A * i.k / 100}V${B * (1 - i.k / 100)}H${A}V${B}H0Z`},
  arrow: {name: 'Arrow', size: [3, 2, .3], d: (A, B) => `M0 ${B * .3}H${A * .55}V0L${A} ${B / 2}L${A * .55} ${B}V${B * .7}H0Z`},
  own: {name: 'Your drawing', hidden: true, size: [3, 3, .5], d: (A, B, i) => { const l = copyOf(i.lines); mapShape({lines: l}, p => P(p.x * A, p.y * B)); return l; }},
  text: {name: 'Text', kind: 'text', size: [1, 1, 0]}, pic: {name: 'Picture', kind: 'pic', size: [2, 2, 0]}
};
const kindOf = i => SOLIDS[i.t].kind || 'solid', FONTS = {sans: ['Plain', 'Segoe UI, Nirmala UI, Arial, sans-serif'], serif: ['Book', 'Georgia, Cambria, serif'], mono: ['Typewriter', 'Consolas, Courier New, monospace'], wide: ['Wide', 'Verdana, Geneva, sans-serif'], heavy: ['Heavy', 'Impact, Arial Black, sans-serif']};

/* The three directions an outline can lie in: a = to the right in the outline, b = down in it, n = the way it is pushed out */
const PLANES = {
  z: {a: [1, 0, 0], b: [0, 1, 0], n: [0, 0, 1], dims: i => [i.w, i.d, i.h], from: () => [0, 0, 0]},
  x: {a: [0, -1, 0], b: [0, 0, -1], n: [1, 0, 0], dims: i => [i.d, i.h, i.w], from: i => [0, i.d, i.h]},
  y: {a: [1, 0, 0], b: [0, 0, -1], n: [0, 1, 0], dims: i => [i.w, i.h, i.d], from: i => [0, 0, i.h]}
};
const upOf = i => kindOf(i) === 'taper' || kindOf(i) === 'ball' || kindOf(i) === 'dome' ? 'z' : i.up;
/* Text has the size of its letters */
const ruler = newCanvas(1, 1).getContext('2d'), fontOf = i => `${i.bold ? 700 : 400} 100px ${FONTS[i.font][1]}`;
function fitText(i) { ruler.font = fontOf(i); const rows = (i.text || ' ').split('\n'), wide = Math.max(.1, ...rows.map(r => ruler.measureText(r).width / 100)) * i.s, high = rows.length * 1.15 * i.s, [A, B] = i.q % 2 ? [high, wide] : [wide, high]; if (i.up === 'z') { i.w = A; i.d = B; i.h = i.th; } else if (i.up === 'x') { i.d = A; i.h = B; i.w = i.th; } else { i.w = A; i.h = B; i.d = i.th; } }

/* Quarter turns, mirror and free angle inside the outline */
function placer(i, A, B) {
  const c = Math.cos((i.a || 0) * DEG), s = Math.sin((i.a || 0) * DEG); return p => { let x = p.x, y = p.y; if (i.q === 1) [x, y] = [A - y, x]; else if (i.q === 2) [x, y] = [A - x, B - y]; else if (i.q === 3) [x, y] = [y, B - x]; if (i.flip) x = A - x; x -= A / 2; y -= B / 2; return P(A / 2 + x * c - y * s, B / 2 + x * s + y * c); };
}
function outline(i) {
  const [A, B] = PLANES[upOf(i)].dims(i), raw = SOLIDS[i.t].d(...(i.q % 2 ? [B, A] : [A, B]), i), l = typeof raw === 'string' ? readPath(raw) : raw; mapShape({lines: l}, placer(i, A, B)); return l;
}

/* ---- Colours ---- */
const rgb = h => [1, 3, 5].map(k => parseInt(h.slice(k, k + 2), 16)), hex = c => '#' + c.map(v => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join(''), blend = (a, b, t) => a.map((v, k) => v + (b[k] - v) * t);
function tones(i) {
  const c = rgb(i.c), k = look.con, dark = [18, 20, 48], top = blend(c, [255, 255, 255], .2 * k), lit = c, dim = blend(c, dark, .34 * k), [l, r] = look.light === 'left' ? [lit, dim] : look.light === 'right' ? [dim, lit] : [blend(c, dark, .18 * k), blend(c, dark, .26 * k)]; return i.own ? {t: c, l: rgb(i.cl), r: rgb(i.cr), b: blend(rgb(i.cr), dark, .3 * k)} : {t: top, l, r, b: blend(c, dark, .52 * k)};
}
const shade = (t, n) => { const w = n.map(v => v * v), sum = w[0] + w[1] + w[2] || 1; return [0, 1, 2].map(k => ((n[0] > 0 ? t.r : t.b)[k] * w[0] + (n[1] > 0 ? t.l : t.b)[k] * w[1] + (n[2] > 0 ? t.t : t.b)[k] * w[2]) / sum); };
const faceOf = n => n[2] >= n[0] && n[2] >= n[1] ? 'z' : n[0] >= n[1] ? 'x' : 'y';

/* ---- One item as SVG, with its corner at 0, 0, 0 ---- */
const made = new Map(); let madeNo = 0;
const ink = fill => look.out === 'none' ? `stroke="${fill}" stroke-width=".6" stroke-linejoin="round"` : `stroke="${look.out === 'white' ? '#ffffff' : look.outC}" stroke-width="${look.outW}" stroke-linejoin="round"`;
function fade(id, p, q, stops) { // a gradient between two places; bands = the same in hard steps
  if (look.bands) { const s = []; for (let i = 0; i < 4; i++) { const at = (i + .5) / 4, k = stops.findIndex(z => z[0] >= at), b = stops[k < 0 ? stops.length - 1 : k], a = stops[Math.max(0, (k < 0 ? stops.length : k) - 1)], col = blend(a[1], b[1], clamp((at - a[0]) / (b[0] - a[0] || 1), 0, 1)); s.push([i / 4, col], [(i + 1) / 4, col]); } stops = s; }
  return `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n2(p.x)}" y1="${n2(p.y)}" x2="${n2(q.x)}" y2="${n2(q.y)}">${stops.map(([o, c]) => `<stop offset="${+o.toFixed(3)}" stop-color="${hex(c)}"/>`).join('')}</linearGradient>`;
}
const sideOf = c => { const d = far(c[0], c[1]) > 1e-9 ? [c[0], c[1]] : far(c[0], c[2]) > 1e-9 ? [c[0], c[2]] : [c[0], c[3]]; return P(d[1].x - d[0].x, d[1].y - d[0].y); }, endOf = c => { const d = far(c[2], c[3]) > 1e-9 ? [c[2], c[3]] : far(c[1], c[3]) > 1e-9 ? [c[1], c[3]] : [c[0], c[3]]; return P(d[1].x - d[0].x, d[1].y - d[0].y); };
/* Turns every closed line the same way round, and holes the other way */
function rightWay(lines) {
  const pts = lines.map(l => { const o = []; for (let i = 0; i < steps(l); i++) for (let t = 0; t < 8; t++) o.push(along(l, i, t / 8)); return o; }), inside = (p, l) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) if (l[i].y > p.y !== l[j].y > p.y && p.x < (l[j].x - l[i].x) * (p.y - l[i].y) / (l[j].y - l[i].y) + l[i].x) on = !on; return on; };
  return lines.map((l, i) => { const a = pts[i].reduce((s, p, k) => { const q = pts[i][(k + 1) % pts[i].length]; return s + p.x * q.y - q.x * p.y; }, 0), hole = pts.filter((o, k) => k !== i && inside(pts[i][1], o)).length % 2 === 1; return a > 0 === hole ? {closed: true, nodes: [...l.nodes].reverse().map(n => ({...n, a: n.b, b: n.a}))} : l; });
}
function drawSolid(i, id) {
  const pl = PLANES[upOf(i)], [, , len] = pl.dims(i), o = pl.from(i), V = [1, 1, 2 * S30], dot = u => u[0] * V[0] + u[1] * V[1] + u[2] * V[2], va = dot(pl.a), vb = dot(pl.b), tone = tones(i), at = (p, n) => iso(...[0, 1, 2].map(k => o[k] + p.x * pl.a[k] + p.y * pl.b[k] + n * pl.n[k])), U = p => p.y * va - p.x * vb, D = p => p.x * va + p.y * vb;
  const lines = rightWay(outline(i).filter(l => { l.closed = true; return l.nodes.length > 1; })), runs = []; let defs = '', s = '';
  if (len > 1e-6) for (const l of lines) {
    const parts = []; for (let k = 0; k < steps(l); k++) { const c = four(l, k), st = flat(l, k); if (far(c[0], c[3]) < 1e-9 && st) continue; if (st) { parts.push({c, st}); continue; } const u = c.map(U), d0 = u[1] - u[0], d1 = u[2] - u[1], d2 = u[3] - u[2], a = d0 - 2 * d1 + d2, b = 2 * (d1 - d0), cuts = []; if (Math.abs(a) < 1e-12) { if (b) cuts.push(-d0 / b); } else { const g = b * b - 4 * a * d0; if (g > 0) cuts.push((-b - Math.sqrt(g)) / 2 / a, (-b + Math.sqrt(g)) / 2 / a); }
      let rest = c, from = 0; for (const t of cuts.filter(t => t > 1e-3 && t < .999).sort((p, q) => p - q)) { const z = split(rest, (t - from) / (1 - from)); parts.push({c: [rest[0], z.a, z.e, z.p]}); rest = [z.p, z.f, z.d, rest[3]]; from = t; } parts.push({c: rest}); }
    const tiny = 1e-7 * (Math.abs(va) + Math.abs(vb)), front = p => U(p.c[3]) - U(p.c[0]) > tiny, sharp = (p, q) => { const a = endOf(p.c), b = sideOf(q.c); return (a.x * b.x + a.y * b.y) / (Math.hypot(a.x, a.y) * Math.hypot(b.x, b.y) || 1) < .985; }, joined = parts.map((p, k) => { const q = parts[(k + parts.length - 1) % parts.length]; return front(p) && front(q) && !sharp(q, p); });
    const n = parts.length, first = Math.max(0, joined.indexOf(false)); let run = null; for (let k = 0; k < n; k++) { const j = (first + k) % n, p = parts[j]; if (!front(p)) { run = null; continue; } if (run && joined[j]) run.push(p); else runs.push(run = [p]); }
  }
  const info = runs.map(r => ({r, a: U(r[0].c[0]), b: U(r.at(-1).c[3])})), deep = (q, u) => { const p = q.r.find(p => U(p.c[3]) >= u - 1e-12) || q.r.at(-1); let lo = 0, hi = 1; if (p.st) { const a = U(p.c[0]); lo = hi = (u - a) / (U(p.c[3]) - a); } else for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (U(split(p.c, m).p) < u) lo = m; else hi = m; } return D(p.st ? mix(p.c[0], p.c[3], lo) : split(p.c, lo).p); };
  const seen = new Set(), order = [], visit = q => { if (seen.has(q)) return; seen.add(q); for (const z of info) { if (z === q || seen.has(z)) continue; const a = Math.max(q.a, z.a), b = Math.min(q.b, z.b); if (b - a < 1e-6) continue; const m = (a + b) / 2; if (deep(z, m) < deep(q, m) - 1e-9) visit(z); } order.push(q); }; info.forEach(visit);
  order.forEach(({r, a, b}, k) => {
    const seg = (p, n, back) => back ? p.st ? `L${pxy(at(p.c[0], n))}` : `C${pxy(at(p.c[2], n))} ${pxy(at(p.c[1], n))} ${pxy(at(p.c[0], n))}` : p.st ? `L${pxy(at(p.c[3], n))}` : `C${pxy(at(p.c[1], n))} ${pxy(at(p.c[2], n))} ${pxy(at(p.c[3], n))}`, n3 = t => { const m = Math.hypot(t.x, t.y) || 1, na = t.y / m, nb = -t.x / m; return [0, 1, 2].map(j => na * pl.a[j] + nb * pl.b[j]); };
    const d = `M${pxy(at(r[0].c[0], 0))}${r.map(p => seg(p, 0)).join('')}L${pxy(at(r.at(-1).c[3], len))}${[...r].reverse().map(p => seg(p, len, true)).join('')}Z`, mid = r[r.length >> 1], nm = n3(mid.st ? sideOf(mid.c) : (() => { const z = split(mid.c, .5); return P(z.f.x - z.e.x, z.f.y - z.e.y); })()); let fill;
    if (r.length === 1 && r[0].st) fill = hex(shade(tone, nm)); else { const stops = []; for (const p of r) for (const t of p.st ? [0, 1] : [0, .33, .67, 1]) { const z = t === 0 ? [p.c[0], sideOf(p.c)] : t === 1 ? [p.c[3], endOf(p.c)] : (() => { const q = split(p.c, t); return [q.p, P(q.f.x - q.e.x, q.f.y - q.e.y)]; })(), off = (U(z[0]) - a) / (b - a); if (!stops.length || off - stops.at(-1)[0] > .02 || t === 1 && p === r.at(-1)) stops.push([off, shade(tone, n3(z[1]))]); }
      const e = iso(...pl.n), m = Math.hypot(e.x, e.y), p = at(r[0].c[0], 0), q = at(r.at(-1).c[3], 0), w = P(q.x - p.x, q.y - p.y), f = (w.x * e.x + w.y * e.y) / m / m; defs += fade(`${id}${k}`, p, P(p.x + w.x - e.x * f, p.y + w.y - e.y * f), stops); fill = `url(#${id}${k})`; }
    s += `<path data-f="${faceOf(nm)}" d="${d}" fill="${fill}" ${ink(fill)}/>`;
  });
  const top = hex(shade(tone, pl.n)), cap = lines.map(l => { let d = `M${pxy(at(l.nodes[0], len))}`; for (let k = 0; k < steps(l); k++) { const c = four(l, k); d += flat(l, k) ? k === steps(l) - 1 ? '' : `L${pxy(at(c[3], len))}` : `C${pxy(at(c[1], len))} ${pxy(at(c[2], len))} ${pxy(at(c[3], len))}`; } return d + 'Z'; }).join('');
  return {defs, s: s + `<path data-f="${upOf(i)}" d="${cap}" fill="${top}" fill-rule="evenodd" ${ink(top)}/>`};
}
/* Pyramid and cone: the top is the base made smaller */
function drawTaper(i, id) {
  const smooth = i.t === 'cone', n = smooth ? 64 : i.n, put = placer(i, i.w, i.d), [A, B] = i.q % 2 ? [i.d, i.w] : [i.w, i.d], ring = smooth ? Array.from({length: n}, (_, k) => [.5 + Math.cos(k * TAU / n) / 2, .5 + Math.sin(k * TAU / n) / 2]) : n === 4 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : (() => { const p = ringPts(n, 50), x = p.map(q => q[0]), y = p.map(q => q[1]), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0; return p.map(q => [(q[0] - x0) / w, (q[1] - y0) / h]); })();
  let pts = ring.map(([x, y]) => put(P(x * A, y * B))); if (i.flip) pts.reverse(); const k = i.k / 100, mx = pts.reduce((s, p) => s + p.x, 0) / n, my = pts.reduce((s, p) => s + p.y, 0) / n, high = pts.map(p => P(mx + (p.x - mx) * k, my + (p.y - my) * k)), tone = tones(i), lo = pts.map(p => iso(p.x, p.y, 0)), hi = high.map(p => iso(p.x, p.y, i.h)), faces = [];
  for (let j = 0; j < n; j++) { const m = (j + 1) % n, p = pts[j], q = pts[m], t = high[j], e = [q.x - p.x, q.y - p.y], u = [t.x - p.x, t.y - p.y, i.h], nn = [e[1] * u[2], -e[0] * u[2], e[0] * u[1] - e[1] * u[0]]; faces.push({j, m, nn, on: nn[0] + nn[1] + nn[2] * 2 * S30 > 1e-9}); }
  let defs = '', s = ''; if (!smooth) for (const f of faces) { if (!f.on) continue; const col = hex(shade(tone, f.nn)); s += `<path data-f="${faceOf(f.nn)}" d="M${pxy(lo[f.j])}L${pxy(lo[f.m])}L${pxy(hi[f.m])}${k ? `L${pxy(hi[f.j])}` : ''}Z" fill="${col}" ${ink(col)}/>`; }
  else { const off = faces.findIndex((f, j) => f.on && !faces[(j + n - 1) % n].on), run = []; for (let j = 0; j < n; j++) { const f = faces[(Math.max(0, off) + j) % n]; if (!f.on) break; run.push(f); } if (run.length) { const x = run.map(f => (lo[f.j].x + lo[f.m].x) / 2), a = Math.min(...x), b = Math.max(...x), stops = run.map((f, j) => [(x[j] - a) / (b - a || 1), shade(tone, f.nn)]).sort((p, q) => p[0] - q[0]).filter((_, j, l) => j % 4 === 0 || j === l.length - 1); defs = fade(id + 'c', P(a, 0), P(b, 0), stops); const all = run.length === n, d = all ? `M${lo.map(pxy).join('L')}Z` : `M${pxy(lo[run[0].j])}L${run.map(f => pxy(lo[f.m])).join('L')}L${k ? [...run].reverse().map(f => pxy(hi[f.m])).join('L') + 'L' + pxy(hi[run[0].j]) : pxy(hi[0])}Z`; s = `<path data-f="y" d="${d}" fill="url(#${id}c)" ${ink(`url(#${id}c)`)}/>`; } }
  if (k) { const col = hex(tone.t); s += `<path data-f="z" d="M${hi.map(pxy).join('L')}Z" fill="${col}" ${ink(col)}/>`; } return {defs, s};
}
/* Ball and dome: the outline of an ellipsoid is an ellipse in the drawing too */
function drawBall(i, id) {
  const half = i.t === 'dome', r = [i.w / 2, i.d / 2, half ? i.h : i.h / 2], X = [C30, -C30, 0], Y = [S30, S30, -1], mul = (u, v) => u.reduce((s, q, k) => s + q * v[k] * r[k] * r[k], 0), a = mul(X, X), b = mul(X, Y), c = mul(Y, Y), o = iso(i.w / 2, i.d / 2, half ? 0 : i.h / 2), l1 = Math.sqrt(a), l2 = b / l1, l3 = Math.sqrt(c - l2 * l2), tone = tones(i), R = Math.max(l1, Math.hypot(l2, l3)) * UNIT, side = look.light === 'left' ? -1 : look.light === 'right' ? 1 : 0; let d;
  if (!half) { const K = .5522847, m = (x, y) => pxy(P(o.x + l1 * x * UNIT, o.y + (l2 * x + l3 * y) * UNIT)); d = `M${m(1, 0)}C${m(1, K)} ${m(K, 1)} ${m(0, 1)}C${m(-K, 1)} ${m(-1, K)} ${m(-1, 0)}C${m(-1, -K)} ${m(-K, -1)} ${m(0, -1)}C${m(K, -1)} ${m(1, -K)} ${m(1, 0)}Z`; }
  else { const p = []; for (let k = 0; k < 96; k++) { const t = k * TAU / 96, u = [Math.cos(t), Math.sin(t)], q = X.map((v, j) => r[j] * r[j] * (v * u[0] + Y[j] * u[1])); if (q[2] >= 0) { const m = Math.sqrt(a * u[0] * u[0] + 2 * b * u[0] * u[1] + c * u[1] * u[1]); p.push(iso(q[0] / m + r[0], q[1] / m + r[1], q[2] / m)); } p.push(iso(r[0] + r[0] * u[0], r[1] + r[1] * u[1], 0)); } d = `M${hull(p).map(pxy).join('L')}Z`; }
  const stops = [[0, blend(tone.t, [255, 255, 255], .35 * look.con)], [.35, tone.t], [.7, side < 0 ? tone.l : tone.r], [1, tone.b]]; if (side > 0) stops[2][1] = tone.r; const hard = look.bands ? stops.flatMap(([, c], k) => [[[0, .25, .55, .85][k], c], [[.25, .55, .85, 1][k], c]]) : stops;
  return {defs: `<radialGradient id="${id}b" gradientUnits="userSpaceOnUse" cx="${n2(o.x + side * R * .32)}" cy="${n2(o.y - R * (half ? .62 : .38))}" r="${n2(R * 1.38)}">${hard.map(([q, c]) => `<stop offset="${q}" stop-color="${hex(c)}"/>`).join('')}</radialGradient>`, s: `<path data-f="z" d="${d}" fill="url(#${id}b)" ${ink(`url(#${id}b)`)}/>`};
}
function drawFlat(i, id, pics) {
  const pl = PLANES[i.up], [A, B, len] = pl.dims(i), o = pl.from(i), put = placer(i, A, B), at = (p, n) => { const q = put(p); return iso(...[0, 1, 2].map(k => o[k] + q.x * pl.a[k] + q.y * pl.b[k] + n * pl.n[k])); }, [wide, high] = i.q % 2 ? [B, A] : [A, B];
  const grid = n => { const p = at(P(0, 0), n), x = at(P(1, 0), n), y = at(P(0, 1), n); return (q, r) => [(x.x - p.x) * q, (x.y - p.y) * q, (y.x - p.x) * r, (y.y - p.y) * r, p.x, p.y].map(v => +v.toFixed(4)).join(' '); };
  if (i.t === 'pic') return {defs: '', s: `<image data-f="${i.up}" width="1" height="1" preserveAspectRatio="none" transform="matrix(${grid(len)(wide, high)})" href="${pics[i.pic]?.data || ''}"/>`};
  const tone = tones(i), words = (n, col) => `<g transform="matrix(${grid(n)(i.s / 100, i.s / 100)})" fill="${col}">${i.text.split('\n').map((r, k) => `<text x="${n2(wide / i.s * 50)}" y="${n2(k * 115 + 86)}" text-anchor="middle">${esc(r)}</text>`).join('')}</g>`, many = len > 0 ? clamp(Math.ceil(len * UNIT / 1.2), 1, 40) : 0, dark = hex(blend(rgb(i.c), [18, 20, 48], .4 * look.con)); let s = ''; for (let k = 0; k < many; k++) s += words(len * k / many, i.own ? i.cl : dark);
  return {defs: '', s: `<g data-f="${i.up}" font-family="${FONTS[i.font][1]}" font-size="100" font-weight="${i.bold ? 700 : 400}">${s}${words(len, i.c)}</g>`};
}
const SHAPE_KEYS = ['t', 'w', 'd', 'h', 'up', 'q', 'a', 'flip', 'n', 'k', 'c', 'own', 'cl', 'cr', 'text', 'font', 's', 'bold', 'pic', 'lid'];
function drawItem(i, pics = {}) {
  const key = lookKey + JSON.stringify(SHAPE_KEYS.map(k => i[k])); let m = made.get(key); if (m) return m; if (made.size > 3000) made.clear(); const id = `i${(++madeNo).toString(36)}-`, kind = kindOf(i);
  m = kind === 'solid' ? drawSolid(i, id) : kind === 'taper' ? drawTaper(i, id) : kind === 'ball' || kind === 'dome' ? drawBall(i, id) : drawFlat(i, id, pics); made.set(key, m); return m;
}

/* ---- Room an item takes, and what lies behind what ---- */
function roomOf(i) {
  const r = {x0: i.x, y0: i.y, z0: i.z, x1: i.x + i.w, y1: i.y + i.d, z1: i.z + i.h}; if (!i.a) return r; const up = upOf(i), [A, B] = PLANES[up].dims(i), c = Math.abs(Math.cos(i.a * DEG)), s = Math.abs(Math.sin(i.a * DEG)), ga = (A * c + B * s - A) / 2, gb = (A * s + B * c - B) / 2; if (up === 'z') { r.x0 -= ga; r.x1 += ga; r.y0 -= gb; r.y1 += gb; } else { if (up === 'x') { r.y0 -= ga; r.y1 += ga; } else { r.x0 -= ga; r.x1 += ga; } r.z0 -= gb; r.z1 += gb; } return r;
}
function inOrder(items) {
  const E = 1e-4, q = items.map((i, n) => { const r = roomOf(i); return {i, n, r, u0: r.x0 - r.y1, u1: r.x1 - r.y0, v0: (r.x0 + r.y0) * S30 - r.z1, v1: (r.x1 + r.y1) * S30 - r.z0, m: r.x0 + r.x1 + r.y0 + r.y1 + 2 * S30 * (r.z0 + r.z1), behind: []}; });
  for (let a = 0; a < q.length; a++) for (let b = a + 1; b < q.length; b++) { const p = q[a], o = q[b]; if (p.u1 <= o.u0 + E || o.u1 <= p.u0 + E || p.v1 <= o.v0 + E || o.v1 <= p.v0 + E) continue; const s = p.r, t = o.r, back = s.x1 <= t.x0 + E || s.y1 <= t.y0 + E || s.z1 <= t.z0 + E, fore = t.x1 <= s.x0 + E || t.y1 <= s.y0 + E || t.z1 <= s.z0 + E; if (back && fore) continue; let first = back; if (!back && !fore) first = p.i.o !== o.i.o ? p.i.o < o.i.o : Math.abs(p.m - o.m) > E ? p.m < o.m : true; if (first) o.behind.push(p); else p.behind.push(o); }
  const out = [], seen = new Set(), visit = p => { if (seen.has(p)) return; seen.add(p); p.behind.sort((a, b) => a.m - b.m).forEach(visit); out.push(p.i); }; [...q].sort((a, b) => a.m - b.m).forEach(visit); return out;
}
function hull(p) { p = [...p].sort((a, b) => a.x - b.x || a.y - b.y); const half = l => { const o = []; for (const q of l) { while (o.length > 1 && (o.at(-1).x - o.at(-2).x) * (q.y - o.at(-2).y) - (o.at(-1).y - o.at(-2).y) * (q.x - o.at(-2).x) <= 1e-9) o.pop(); o.push(q); } o.pop(); return o; }; return [...half(p), ...half([...p].reverse())]; }
/* Shadow on the ground: the foot of the item, pulled away from the light */
function shadowOf(items) {
  const [lx, ly] = {left: [.28, -.62], right: [-.62, .28], top: [.2, .2]}[look.light]; let d = ''; for (const i of items) { if (i.z < -.001 || kindOf(i) === 'text' || kindOf(i) === 'pic' || i.op < .5) continue; const r = roomOf(i), kind = kindOf(i), round = kind === 'ball' || kind === 'dome' || i.t === 'cone' || (i.t === 'cyl' || i.t === 'tube') && i.up === 'z', foot = kind === 'solid' && i.up === 'z' ? outline(i).flatMap(l => Array.from({length: steps(l) * 6}, (_, k) => along(l, Math.floor(k / 6), k % 6 / 6))).map(p => P(p.x + i.x, p.y + i.y)) : round ? Array.from({length: 32}, (_, k) => P((r.x0 + r.x1) / 2 + Math.cos(k * TAU / 32) * i.w / 2, (r.y0 + r.y1) / 2 + Math.sin(k * TAU / 32) * i.d / 2)) : [P(r.x0, r.y0), P(r.x1, r.y0), P(r.x1, r.y1), P(r.x0, r.y1)];
    const mx = (r.x0 + r.x1) / 2, my = (r.y0 + r.y1) / 2, top = kind === 'taper' ? i.k / 100 : 1, pts = kind === 'ball' ? foot.flatMap(p => [P(p.x + lx * (i.z + i.h / 2), p.y + ly * (i.z + i.h / 2))]) : foot.flatMap(p => [P(p.x + lx * r.z0, p.y + ly * r.z0), P(mx + (p.x - mx) * (kind === 'dome' ? .6 : top) + lx * r.z1, my + (p.y - my) * (kind === 'dome' ? .6 : top) + ly * r.z1)]); d += 'M' + hull(pts).map(p => pxy(iso(p.x, p.y, 0))).join('L') + 'Z'; } return d;
}
/* All corners of an item in the drawing */
const cornersOfRoom = r => [r.x0, r.x1].flatMap(x => [r.y0, r.y1].flatMap(y => [r.z0, r.z1].map(z => iso(x, y, z))));
/* Things that end at the ground are floors. The shadow falls on them, and only without a floor on the empty ground. */
const isFloor = i => i.z + i.h < .001 && kindOf(i) !== 'text' && kindOf(i) !== 'pic';
function paint(items, pics, marks = false, shadow = false) { // marks = with the numbers the board needs
  const defs = new Map(), order = inOrder(items), floors = shadow ? order.filter(isFloor) : []; let s = '', shade1 = ''; if (shadow) { const d = shadowOf(items); if (d) { if (floors.length) defs.set('floor', `<clipPath id="floor">${floors.map(i => `<path transform="translate(${pxy(iso(i.x, i.y, i.z))})" d="${[...drawItem(i, pics).s.matchAll(/ d="([^"]+)"/g)].at(-1)[1]}"/>`).join('')}</clipPath>`); shade1 = `<path${marks ? '' : ' id="Shadow"'} d="${d}" fill="#14183a" fill-opacity=".17"${floors.length ? ' clip-path="url(#floor)"' : ''}${marks ? ' pointer-events="none"' : ''}/>${marks ? '' : '\n'}`; } if (!floors.length) s = shade1; }
  const list = floors.length ? [...floors, null, ...order.filter(i => !isFloor(i))] : order; for (const i of list) { if (!i) { s += shade1; continue; } const m = drawItem(i, pics), p = iso(i.x, i.y, i.z); if (m.defs) defs.set(m, m.defs); s += `<g ${marks ? `data-i="${i.id}"` : `id="${esc(i.name.replace(/[^\p{L}\p{N}_-]+/gu, '-'))}-${i.id}"`} transform="translate(${pxy(p)})"${i.op < 1 ? ` opacity="${i.op}"` : ''}>${marks ? m.s : m.s.replace(/ data-f="."/g, '')}</g>${marks ? '' : '\n'}`; } return {defs: [...defs.values()].join(''), s};
}
