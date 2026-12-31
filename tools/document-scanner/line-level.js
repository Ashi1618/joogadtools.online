/* JoogadTools 1.0.0 */
/* Finds printed lines and rows of text that are bent only in one part, and works out how to make them straight. Uses kit.js and page-flatten.js.
   A curve is {axis, kind, a0, a1, at(a)}: axis h runs from left to right, axis v from top to bottom; at gives its height at the place a, in pixels. */
const Level = (() => {
const mid = l => { const b = [...l].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };

/* ---- Reading the picture ---- */
function masks(c) { // thin: darker than the places close by, for lines. ink: darker than the paper around it, for letters.
  const w = c.width, h = c.height, d = c.getContext('2d', {willReadFrequently: true}).getImageData(0, 0, w, h).data, g = new Float32Array(w * h), S = new Float64Array((w + 1) * (h + 1)), thin = new Uint8Array(w * h), ink = new Uint8Array(w * h), r = clamp(Math.round(w / 200), 4, 12), R = Math.round(w / 45);
  for (let y = 0; y < h; y++) { let s = 0; for (let x = 0; x < w; x++) { const k = y * w + x, v = g[k] = .299 * d[k * 4] + .587 * d[k * 4 + 1] + .114 * d[k * 4 + 2]; s += v; S[(y + 1) * (w + 1) + x + 1] = S[y * (w + 1) + x + 1] + s; } }
  const mean = (x, y, r) => { const a = Math.max(0, x - r), b = Math.min(w, x + r + 1), e = Math.max(0, y - r), f = Math.min(h, y + r + 1); return (S[f * (w + 1) + b] - S[e * (w + 1) + b] - S[f * (w + 1) + a] + S[e * (w + 1) + a]) / ((b - a) * (f - e)); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = y * w + x; thin[k] = mean(x, y, r) - g[k] > 14 ? 1 : 0; ink[k] = g[k] < mean(x, y, R) * .8 ? 1 : 0; }
  return {w, h, thin, ink};
}
/* Smooth height of a row of points: a short straight fit around every place */
function smooth(p, wide) { return a => { let lo = 0, hi = p.length; const from = a - wide * 3; while (lo < hi) { const m = lo + hi >> 1; p[m].a < from ? lo = m + 1 : hi = m; } let n = 0, x = 0, y = 0, xx = 0, xy = 0; for (let i = lo; i < p.length && p[i].a <= a + wide * 3; i++) { const t = p[i].a - a, k = Math.exp(-t * t / (2 * wide * wide)); n += k; x += k * t; y += k * p[i].b; xx += k * t * t; xy += k * t * p[i].b; } if (n < 1e-9) return p.reduce((m, q) => Math.abs(q.a - a) < Math.abs(m.a - a) ? q : m).b; const D = n * xx - x * x; return D > n * n * wide * .05 ? (y * xx - x * xy) / D : y / n; }; }
/* Leaves out short jumps, where a stamp, a dot or a letter touches the line */
function calm(p) { const l = p.filter((_, i) => i % 5 === 0 || i === p.length - 1), n = 8; return l.map((q, i) => { const r = Math.min(n, i, l.length - 1 - i), m = l.slice(i - r, i + r + 1).map(s => s.b); return {a: q.a, b: mid(m)}; }).slice(4, -4); } // the ends are left out, because they often touch something else
/* Follows every thin line from left to right, also where it goes up and down. get(a, b) reads the mask. */
function rules(get, W, H, axis) {
  const thick = Math.max(6, Math.round(Math.max(W, H) * .007)), done = []; let live = [];
  for (let a = 0; a < W; a++) {
    const runs = []; for (let b = 0; b < H; b++) if (get(a, b)) { const s = b; while (b < H && get(a, b)) b++; if (b - s <= thick) runs.push({b: (s + b - 1) / 2, used: false}); }
    live.sort((p, q) => q.p.length - p.p.length); const next = []; for (const t of live) { const gap = a - t.a, want = t.b + t.k * gap; let best = null, far = 1.6 + .3 * gap; for (const r of runs) if (!r.used && Math.abs(r.b - want) < far) { far = Math.abs(r.b - want); best = r; } if (best) { best.used = true; t.k = clamp(t.k + .12 * ((best.b - t.b) / gap - t.k), -1.1, 1.1); t.b = best.b; t.a = a; t.p.push({a, b: best.b}); next.push(t); } else if (gap < 14) next.push(t); else if (t.p.length > 24) done.push(t); }
    for (const r of runs) if (!r.used) next.push({a, b: r.b, k: 0, p: [{a, b: r.b}]}); live = next;
  }
  let l = [...done, ...live].map(t => t.p).filter(p => p.length > 24 && p.length > .78 * (p.at(-1).a - p[0].a)).sort((p, q) => p[0].a - q[0].a);
  for (let i = 0; i < l.length; i++) for (let j = 0; j < l.length; j++) { if (i === j || !l[i] || !l[j]) continue; const p = l[i].at(-1), q = l[j][0], gap = q.a - p.a; if (gap > 0 && gap < W * .05 && Math.abs(q.b - p.b) < 4 + .5 * gap) { l[i] = [...l[i], ...l[j]]; l[j] = null; j = -1; } }
  return l.filter(p => p && p.at(-1).a - p[0].a > W * .1).map(calm).map(p => ({axis, kind: 'rule', a0: p[0].a, a1: p.at(-1).a, at: smooth(p, 9)}));
}
/* Rows of letters. Only letters that stand on the row count, so the tails of g and y do not pull it down. */
function rows(ink, w, h) {
  const low = Math.max(5, Math.min(w, h) * .007), box = Flat.regions(ink, w, h, b => b.n > 6 && b.h >= low && b.h < h * .06 && b.w < 3 * b.h && b.w > 1).boxes.sort((a, b) => a.x0 - b.x0); if (box.length > 14000) return [];
  let live = []; const all = []; for (const b of box) { live = live.filter(g => b.x0 - g.at(-1).x1 < h * .1); let best = null, cost = Infinity; for (const g of live) { const p = g.at(-1), high = Math.max(p.h, b.h), gap = b.x0 - p.x1, from = g[Math.max(0, g.length - 5)], k = g.length > 3 ? clamp((p.y1 + p.y0 - from.y1 - from.y0) / 2 / (p.x0 - from.x0), -.8, .8) : 0, off = Math.abs((b.y0 + b.y1 - p.y0 - p.y1) / 2 - k * (b.x0 - p.x0)); if (gap < -.3 * high || gap > 1.7 * high || off > .5 * high || Math.min(p.h, b.h) < .38 * high) continue; const c = Math.abs(gap) + 2 * off; if (c < cost) { cost = c; best = g; } } if (best) best.push(b); else { const g = [b]; live.push(g); all.push(g); } }
  const out = []; for (const g of all) {
    const high = mid(g.map(b => b.h)), long = g.at(-1).x1 - g[0].x0; if (g.length < 5 || long < high * 4) continue; const p = g.map(b => ({a: (b.x0 + b.x1) / 2, b: b.y1}));
    const keep = p.filter((q, i) => { const s0 = clamp(i - 3, 0, Math.max(0, p.length - 7)), n = p.slice(s0, s0 + 7), k = []; for (let s = 0; s < n.length; s++) for (let t = s + 1; t < n.length; t++) if (n[t].a - n[s].a > high) k.push((n[t].b - n[s].b) / (n[t].a - n[s].a)); const m = mid(k); return Math.abs(q.b - mid(n.map(r => r.b - m * (r.a - q.a)))) < Math.max(1.5, high * .12); }); if (keep.length < 4) continue;
    out.push({axis: 'h', kind: 'text', a0: keep[0].a, a1: keep.at(-1).a, high, at: smooth(keep, high * 1.6)});
  } return out;
}
/* How far a curve leaves its own middle height, at places 1/24 of its length apart */
function measure(c) { const v = Array.from({length: 25}, (_, i) => c.at(c.a0 + (c.a1 - c.a0) * i / 24)), m = mid(v); c.mid = m; const d = v.map(x => Math.abs(x - m)); c.off = Math.max(...d); c.even = mid(d); c.tilt = (mid(v.slice(-5)) - mid(v.slice(0, 5))) / (c.a1 - c.a0); return c; }
/* A bent line in a drawing must stay bent. A line counts only if it is nearly straight, if it is a table line with one dent, or if a neighbour is bent in the same way. */
function trusted(l, w, h) {
  return l.filter(c => {
    if (Math.abs(c.tilt) > .1) return false; const size = c.axis === 'h' ? h : w; if (c.off < size * .005) return true;
    if (c.kind === 'rule' && c.even < c.off * .22 && l.filter(n => n.axis !== c.axis && n.kind === 'rule' && n.off < size * .03 && n.mid > c.a0 - 6 && n.mid < c.a1 + 6 && c.mid > n.a0 - 6 && c.mid < n.a1 + 6).length > 2) return true;
    return l.some(n => { if (n === c || n.axis !== c.axis || Math.abs(n.mid - c.mid) > size * .13) return false; const a = Math.max(c.a0, n.a0), b = Math.min(c.a1, n.a1); if (b - a < .45 * Math.min(c.a1 - c.a0, n.a1 - n.a0)) return false; let x = 0, y = 0, xx = 0, yy = 0, xy = 0; const N = 25; for (let i = 0; i < N; i++) { const t = a + (b - a) * i / (N - 1), p = c.at(t), q = n.at(t); x += p; y += q; xx += p * p; yy += q * q; xy += p * q; } const sx = xx - x * x / N, sy = yy - y * y / N; return sy > sx * .02 && (xy - x * y / N) / Math.sqrt(sx * sy + 1e-9) > .6; });
  });
}
function read(c) { const m = masks(c), {w, h} = m, l = [...rules((a, b) => m.thin[b * w + a], w, h, 'h'), ...rules((a, b) => m.thin[a * w + b], h, w, 'v'), ...rows(m.ink, w, h)].map(measure); return {w, h, all: l, good: trusted(l, w, h)}; }
/* The worst line counts. Rows of text are less exact, so one odd row does not decide. */
const rough = r => { const v = r.good.filter(c => c.kind === 'text').map(c => c.off).sort((a, b) => a - b); return Math.max(0, ...r.good.filter(c => c.kind === 'rule').map(c => c.off), v.length ? Math.max(v[v.length * .9 | 0], v.at(-1) * .5) : 0); };

/* ---- The smoothest change that puts every curve where it belongs ---- */
function solve(N, M, data, x) { // data: [node, node, share of the second, wanted, weight]
  const n = N * M, LAP = .005, GRAD = .002, ZERO = 2e-5, A = p => { const o = new Float64Array(n), L = new Float64Array(n); for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < N; i++, k++) { let s = 0; if (i) s += p[k - 1] - p[k]; if (i < N - 1) s += p[k + 1] - p[k]; if (j) s += p[k - N] - p[k]; if (j < M - 1) s += p[k + N] - p[k]; L[k] = s; } for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < N; i++, k++) { let s = 0; if (i) s += L[k - 1] - L[k]; if (i < N - 1) s += L[k + 1] - L[k]; if (j) s += L[k - N] - L[k]; if (j < M - 1) s += L[k + N] - L[k]; o[k] = LAP * s - GRAD * L[k] + ZERO * p[k]; } for (const [a, b, t, , q] of data) { const e = q * (p[a] * (1 - t) + p[b] * t); o[a] += e * (1 - t); o[b] += e * t; } return o; };
  const diag = new Float64Array(n).fill(20 * LAP + 4 * GRAD + ZERO), B = new Float64Array(n); for (const [a, b, t, d, q] of data) { diag[a] += q * (1 - t) ** 2; diag[b] += q * t * t; B[a] += q * d * (1 - t); B[b] += q * d * t; }
  x = x ? Float64Array.from(x) : new Float64Array(n); const r = A(x); let top = 0; for (let i = 0; i < n; i++) r[i] = B[i] - r[i]; const z = r.map((v, i) => v / diag[i]); let p = z.slice(), rz = 0; for (let i = 0; i < n; i++) { rz += r[i] * z[i]; top += B[i] * B[i] / diag[i]; }
  for (let it = 0; it < 500 && rz > top * 1e-7; it++) { const q = A(p); let pq = 0; for (let i = 0; i < n; i++) pq += p[i] * q[i]; const a = rz / pq; let now = 0; for (let i = 0; i < n; i++) { x[i] += a * p[i]; r[i] -= a * q[i]; z[i] = r[i] / diag[i]; now += r[i] * z[i]; } const b = now / rz; rz = now; for (let i = 0; i < n; i++) p[i] = z[i] + b * p[i]; } return x;
}
/* fix: curves to make straight. hold: curves that must stay where they are. */
function field(r, net, fix, hold) {
  const {w, h} = r, {n: N, m: M} = net, part = axis => {
    const H = axis === 'h', A = H ? N : M, B = H ? M : N, la = (H ? w : h) - 1, lb = (H ? h : w) - 1, list = fix.filter(c => c.axis === axis); if (!list.length) return null; const node = (i, b) => H ? b * N + i : i * N + b, places = c => { const o = []; for (let i = Math.ceil(c.a0 / la * (A - 1)); i <= c.a1 / la * (A - 1); i++) o.push([i, c.at(i / (A - 1) * la)]); return o; };
    const base = []; for (let i = 0; i < A; i++) base.push([node(i, 0), node(i, 1), 0, 0, 1], [node(i, B - 1), node(i, B - 2), 0, 0, 1]); const put = (o, i, y, d, q) => { const t = clamp(y / lb * (B - 1), 0, B - 1), j = Math.min(B - 2, t | 0); o.push([node(i, j), node(i, j + 1), t - j, d, q]); };
    for (const c of hold.filter(c => c.axis === axis)) for (const [i, y] of places(c)) put(base, i, y, 0, c.kind === 'text' ? .15 : 1);
    const l = list.map(c => ({c, p: places(c), T: c.mid, long: c.a1 - c.a0 > la * .35, q: c.kind === 'text' ? .15 : 1})).filter(k => k.p.length > 1), some = l.some(k => k.long); let x = null;
    const run = use => { const data = [...base]; for (const k of use) for (const [i, y] of k.p) put(data, i, k.T, y - k.T, k.q); x = solve(N, M, data, x); }; const read = (i, y) => { const t = clamp(y / lb * (B - 1), 0, B - 1), j = Math.min(B - 2, t | 0); return x[node(i, j)] * (1 - t + j) + x[node(i, j + 1)] * (t - j); };
    run(some ? l.filter(k => k.long) : l); if (some && l.some(k => !k.long)) for (let pass = 0; pass < 2; pass++) { for (const k of l) if (!k.long) for (let s = 0; s < 3; s++) k.T = mid(k.p.map(([i, y]) => y - read(i, k.T))); run(l); } // a short row keeps the place that the long lines around it give
    return {x, lb};
  }, X = part('v'), Y = part('h'), a = new Float32Array(N * M * 2); for (let k = 0; k < N * M; k++) { if (X) a[k * 2] = X.x[k] / X.lb; if (Y) a[k * 2 + 1] = Y.x[k] / Y.lb; } return {n: N, m: M, a};
}
function sound(f) { const at = (i, j) => { const k = (j * f.n + i) * 2; return [i / (f.n - 1) + f.a[k], j / (f.m - 1) + f.a[k + 1]]; }; for (let j = 0; j < f.m - 1; j++) for (let i = 0; i < f.n - 1; i++) { const [x, y] = at(i, j), [p, q] = at(i + 1, j), [s, t] = at(i, j + 1); if (((p - x) * (t - y) - (q - y) * (s - x)) * (f.n - 1) * (f.m - 1) < .08) return false; } return true; }
const join = (f, g) => Flat.mergeNet(f, (u, v) => Flat.moved(g, u, v));

/* draw(net) gives the page picture with that net. Returns the better net, or null when nothing had to change. */
async function all(draw, net, passes = 4, start = 1.6) { // start: how many pixels a line must be off before anything is changed
  let now = read(await draw(net)), was = rough(now), best = null, count = 0; const first = was; if (was < start) return null; for (let i = 0; i < passes && was > .8; i++) { const bent = now.good.filter(c => c.off > 1.5).length, f = join(best || net, field(now, net, now.good, [])); if (!bent || !sound(f)) break; const next = read(await draw(f)), r = rough(next); if (r > was * .93) break; if (!i) count = bent; best = f; now = next; was = r; } return best && {net: best, count, from: first, to: was};
}
/* The printed line or row of text under one place of the page (u, v from 0 to 1) */
async function one(draw, net, u, v) {
  const near = (r, U, V) => { const x = U * (r.w - 1), y = V * (r.h - 1); let best = null, d = Math.max(r.w, r.h) * .013; for (const c of r.all) { const [a, b] = c.axis === 'h' ? [x, y] : [y, x]; if (a < c.a0 - 26 || a > c.a1 + 26) continue; const e = c.at(clamp(a, c.a0, c.a1)) - b, k = c.kind === 'text' && e > 0 ? Math.max(0, e - c.high) : Math.abs(e); if (k < d) { d = k; best = c; } } return best; };
  let f = net, r = read(await draw(net)), c = near(r, u, v), from = 0; if (!c) return null; from = c.off; const [A, B] = c.axis === 'h' ? [r.w - 1, r.h - 1] : [r.h - 1, r.w - 1], a = ((c.axis === 'h' ? u : v)), T = c.mid / B;
  for (let i = 0; i < 3 && c && c.off > 1; i++) { const still = r.good.filter(k => k !== c && k.off < 2.5), g = join(f, field(r, net, [c], still)); if (!sound(g)) { if (!i) throw new Error('This line is bent too much to fix alone. Press Straighten all lines first.'); break; } f = g; r = read(await draw(f)); c = r.all.filter(k => k.axis === c.axis && Math.abs(k.mid / B - T) < .012 && k.a0 <= a * A + 26 && k.a1 >= a * A - 26).sort((p, q) => Math.abs(p.mid / B - T) - Math.abs(q.mid / B - T))[0]; } return {net: f, from, changed: f !== net};
}
/* Paints printed lines white, also when they are not perfectly level. Letters are easier to read without a table around them. */
function wipe(c) { const s = newCanvas(...(k => [c.width * k, c.height * k])(Math.min(1, 1400 / Math.max(c.width, c.height)))), q = s.getContext('2d', {willReadFrequently: true}); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, s.width, s.height); const k = c.width / s.width, g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineWidth = Math.max(5, Math.max(c.width, c.height) * .0034); g.lineJoin = 'round'; for (const l of read(s).all) if (l.kind === 'rule') { g.beginPath(); for (let a = l.a0 - 24; a <= l.a1 + 24; a += 8) { const b = l.at(clamp(a, l.a0, l.a1)); g.lineTo((l.axis === 'h' ? a : b) * k, (l.axis === 'h' ? b : a) * k); } g.stroke(); } return c; }
return {all, one, read, rough, wipe};
})();
