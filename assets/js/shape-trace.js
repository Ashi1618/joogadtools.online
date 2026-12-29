/* JoogadTools 1.0.0 */
/* Turns a picture of a drawing into lines with nodes, for the Shape Editor.
   A thin part becomes one line along its middle, a solid part becomes a filled outline. */
const traceImage = (() => {
  const pt = (x, y) => ({x, y}), gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y), unit = (p, q) => { const d = gap(p, q) || 1; return pt((q.x - p.x) / d, (q.y - p.y) / d); }, plus = (p, t, k) => pt(p.x + t.x * k, p.y + t.y * k), dot = (a, b) => a.x * b.x + a.y * b.y;

  /* Best cubic curves through a row of points (Schneider's method) */
  const at = (b, t) => { const s = 1 - t, w = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; return pt(b.reduce((v, p, i) => v + p.x * w[i], 0), b.reduce((v, p, i) => v + p.y * w[i], 0)); };
  /* Without fixed directions at the ends both handles are free */
  function loose(p, u) {
    const a = p[0], z = p.at(-1); let g = 0, h = 0, k = 0; const r = pt(0, 0), q = pt(0, 0);
    p.forEach((o, i) => { const t = u[i], s = 1 - t, b1 = 3 * s * s * t, b2 = 3 * s * t * t, A = s * s * s, B = t * t * t; g += b1 * b1; h += b1 * b2; k += b2 * b2; for (const c of ['x', 'y']) { const d = o[c] - a[c] * A - z[c] * B; r[c] += b1 * d; q[c] += b2 * d; } });
    const det = g * k - h * h; return Math.abs(det) < 1e-9 ? [a, mixed(a, z, 1 / 3), mixed(a, z, 2 / 3), z] : [a, pt((r.x * k - q.x * h) / det, (r.y * k - q.y * h) / det), pt((q.x * g - r.x * h) / det, (q.y * g - r.y * h) / det), z];
  }
  const mixed = (p, q, t) => pt(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t);
  function solve(p, u, t1, t2) {
    const a = p[0], z = p.at(-1); let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    if (t1) p.forEach((q, i) => { const t = u[i], s = 1 - t, b0 = s * s * s, b1 = 3 * s * s * t, b2 = 3 * s * t * t, b3 = t * t * t, A = pt(t1.x * b1, t1.y * b1), B = pt(t2.x * b2, t2.y * b2), r = pt(q.x - a.x * (b0 + b1) - z.x * (b2 + b3), q.y - a.y * (b0 + b1) - z.y * (b2 + b3)); c00 += dot(A, A); c01 += dot(A, B); c11 += dot(B, B); x0 += dot(A, r); x1 += dot(B, r); });
    if (!t1) return loose(p, u); const det = c00 * c11 - c01 * c01, d = gap(a, z); let l = det ? (x0 * c11 - x1 * c01) / det : 0, r = det ? (c00 * x1 - c01 * x0) / det : 0; if (l < d * 1e-3 || r < d * 1e-3) l = r = d / 3; return [a, plus(a, t1, l), plus(z, t2, r), z];
  }
  const worst = (p, b, u) => { let e = 0, k = p.length >> 1; p.forEach((q, i) => { const d = gap(at(b, u[i]), q); if (d > e) { e = d; k = i; } }); return [e, clamp(k, 1, p.length - 2)]; };
  const better = (p, b, u) => u.map((t, i) => { const q = at(b, t), s = 1 - t, d1 = k => 3 * (s * s * (b[1][k] - b[0][k]) + 2 * s * t * (b[2][k] - b[1][k]) + t * t * (b[3][k] - b[2][k])), d2 = k => 6 * (s * (b[2][k] - 2 * b[1][k] + b[0][k]) + t * (b[3][k] - 2 * b[2][k] + b[1][k])), ex = q.x - p[i].x, ey = q.y - p[i].y, low = d1('x') ** 2 + d1('y') ** 2 + ex * d2('x') + ey * d2('y'); return low ? clamp(t - (ex * d1('x') + ey * d1('y')) / low, 0, 1) : t; });
  function curves(p, t1, t2, err) {
    const n = p.length, way = (from, to) => unit(p[from], p[to]), m = Math.min(8, n - 1);
    if (n > 7 && (!t1 || !t2)) { // try one free curve first, then keep only its direction at the free ends
      const [b, e] = settle(p, null, null, err), long = Math.max(gap(b[0], b[1]), gap(b[2], b[3])), all = p.reduce((s, q, i) => s + (i ? gap(p[i - 1], q) : 0), 0), good = long < all * 1.5 && gap(b[0], b[1]) > all * .03 && gap(b[2], b[3]) > all * .03;
      if (!t1 && !t2 && good && e <= err) return [b]; t1 ||= good && e < err * 2 ? unit(b[0], b[1]) : way(0, m); t2 ||= good && e < err * 2 ? unit(b[3], b[2]) : way(n - 1, n - 1 - m);
    }
    t1 ||= way(0, m); t2 ||= way(n - 1, n - 1 - m);
    if (n < 3) { const d = gap(p[0], p.at(-1)) / 3; return [[p[0], plus(p[0], t1, d), plus(p.at(-1), t2, d), p.at(-1)]]; }
    const [b, e, k] = settle(p, t1, t2, err);
    if (e <= err) return [b]; const c = unit(p[Math.min(n - 1, k + 4)], p[Math.max(0, k - 4)]); return [...curves(p.slice(0, k + 1), t1, c, err), ...curves(p.slice(k), pt(-c.x, -c.y), t2, err)];
  }
  function settle(p, t1, t2, err) {
    let len = 0, u = p.map((q, i) => i ? len += gap(p[i - 1], q) : 0).map(v => v / (len || 1)), b = solve(p, u, t1, t2), [e, k] = worst(p, b, u);
    for (let n = 0; e > err * .6 && e < err * 12 && n < 160; n++) { u = better(p, b, u); b = solve(p, u, t1, t2); [e, k] = worst(p, b, u); }
    return [b, e, k];
  }

  /* One row of pixels to one line with nodes: find the corners, then fit the parts between them */
  const soft = (p, r, round) => p.map((q, i) => { const n = p.length, m = round ? r : Math.min(r, i, n - 1 - i); let x = 0, y = 0; for (let k = -m; k <= m; k++) { const o = p[(i + k + n) % n]; x += o.x; y += o.y; } return pt(x / (2 * m + 1), y / (2 * m + 1)); });
  function toLine(raw, closed, err, r) {
    const n = raw.length, s = soft(raw, 2, closed); r = Math.min(r, Math.floor(n / 4)); let turn = s.map((p, i) => { if (!closed && (i < r || i >= n - r)) return 0; return Math.acos(clamp(dot(unit(s[(i - r + n) % n], p), unit(p, s[(i + r) % n])), -1, 1)); });
    let marks = turn.map((v, i) => i).filter(i => turn[i] > .87 && turn.every((v, j) => { const d = Math.abs(i - j), e = closed ? Math.min(d, n - d) : d; return !e || e > r || v < turn[i] || v === turn[i] && j > i; }));
    let p = raw, parts = [], t = null;
    if (closed) { const first = marks[0] || 0; p = [...raw.slice(first), ...raw.slice(0, first + 1)]; if (!marks.length) { p = soft(raw, 2, true); p.push(p[0]); t = unit(p.at(-4), p[3]); } marks = marks.map(m => m - first).filter(m => m > 0); }
    [0, ...marks, p.length - 1].reduce((a, b) => { parts.push(p.slice(a, b + 1)); return b; });
    const nodes = [{...p[0], a: null, b: null}];
    for (let q of parts) {
      if (q.length < 2) continue; q = soft(q, 2, false); const a = q[0], z = q.at(-1), d = gap(a, z), off = d ? Math.max(...q.map(o => Math.abs((z.x - a.x) * (a.y - o.y) - (a.x - o.x) * (z.y - a.y)) / d)) : Infinity;
      if (off < Math.max(.8, err * .6)) { nodes.push({...z, a: null, b: null}); continue; }
      const t1 = t, t2 = t && pt(-t.x, -t.y); for (const [, c1, c2, e] of curves(q, t1, t2, err)) { nodes.at(-1).b = c1; nodes.push({...e, a: c2, b: null}); }
    }
    return tidy({closed, nodes});
  }

  /* Middle line of a thin part (Zhang and Suen), one pixel wide */
  const AROUND = w => [-w, -w + 1, 1, w + 1, w, w - 1, -1, -w - 1];
  function thin(m, w) {
    const s = Uint8Array.from(m), o = AROUND(w); let live = []; for (let i = 0; i < s.length; i++) if (s[i]) live.push(i);
    for (let more = true; more;) { more = false; for (const half of [0, 1]) { const cut = []; for (const i of live) { if (!s[i]) continue; const v = o.map(d => s[i + d]), n = v.reduce((a, b) => a + b); if (n < 2 || n > 6) continue; let c = 0; for (let k = 0; k < 8; k++) if (!v[k] && v[(k + 1) % 8]) c++; if (c === 1 && (half ? !(v[0] && v[2] && v[6]) && !(v[0] && v[4] && v[6]) : !(v[0] && v[2] && v[4]) && !(v[2] && v[4] && v[6]))) cut.push(i); } for (const i of cut) s[i] = 0; if (cut.length) more = true; } live = live.filter(i => s[i]); }
    for (const i of live) { const v = o.map(d => s[i + d]); let groups = 0, n = 0; for (let k = 0; k < 8; k++) if (v[k]) { n++; if (!v[(k + 1) % 8] && !(k % 2 === 0 && v[(k + 2) % 8])) groups++; } if (n > 1 && groups < 2) s[i] = 0; } // steps of two pixels become one
    return {s, live: live.filter(i => s[i])};
  }
  function depth(m, w) { // distance to the edge, in pixels
    const d = Float32Array.from(m, v => v ? 1e6 : 0), n = m.length, S = Math.SQRT2; for (let i = w + 1; i < n; i++) if (m[i]) d[i] = Math.min(d[i], d[i - 1] + 1, d[i - w] + 1, d[i - w - 1] + S, d[i - w + 1] + S); for (let i = n - w - 2; i >= 0; i--) if (m[i]) d[i] = Math.min(d[i], d[i + 1] + 1, d[i + w] + 1, d[i + w + 1] + S, d[i + w - 1] + S); return d;
  }
  /* Walks along the middle line. At a crossing it goes straight on. */
  function walks(s, live, w, wide) {
    const o = AROUND(w), seen = new Uint8Array(s.length), xy = i => pt(i % w, i / w | 0), count = i => o.reduce((n, d) => n + s[i + d], 0), out = [], R = Math.ceil(wide) + 2;
    /* Short side branches come from the thickness of the line, for example at a sharp tip */
    for (const i of live) if (s[i] && count(i) === 1) { const arm = [i]; let here = i; while (arm.length < wide * 1.3 + 2) { const on = o.map(d => here + d).filter(j => s[j] && !arm.includes(j)); if (on.length !== 1) { if (on.length > 1) for (const j of arm.slice(0, -1)) s[j] = 0; break; } here = on[0]; arm.push(here); } }
    live = live.filter(i => s[i]);
    const go = i => {
      const path = [i]; seen[i] = 1;
      for (;;) {
        const here = path.at(-1), p = xy(here), dir = path.length > 2 ? unit(xy(path[Math.max(0, path.length - 8)]), p) : null, score = j => dir ? dot(dir, unit(p, xy(j))) : 0;
        let best = null, top = -2; for (const d of o) if (s[here + d] && !seen[here + d] && score(here + d) > top) { top = score(here + d); best = here + d; }
        if (best === null && dir) { top = .85; for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const j = here + y * w + x; if (s[j] && !seen[j] && score(j) > top && o.some(d => s[here + d] && seen[here + d] && !path.slice(-3).includes(here + d))) { top = score(j); best = j; } } }
        if (best === null) return path; seen[best] = 1; path.push(best);
      }
    };
    for (const i of [...live.filter(i => count(i) === 1), ...live]) if (!seen[i]) {
      let path = go(i); if (count(i) > 1) path = [...go(i).slice(1).reverse(), ...path]; const a = xy(path[0]), z = xy(path.at(-1)), closed = path.length > 12 && gap(a, z) < 2.9;
      if (path.length > Math.max(4, wide * .9) || live.length < 6) { const p = path.map(xy); if (!closed) for (const [e, k] of [[0, 1], [p.length - 1, -1]]) { const q = path[e], hit = o.map(d => q + d).find(j => s[j] && !path.includes(j)); if (hit !== undefined) k > 0 ? p.unshift(xy(hit)) : p.push(xy(hit)); } out.push({p, closed}); }
    }
    return out;
  }
  /* Moves every point to the true middle, between the pixels, and measures the width there */
  function centre({p, closed}, wide, high, val, w, h, sizes) {
    const n = p.length, round = soft(p, 3, closed), reach = wide / 2 + 2, look = (x, y) => { const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, g = (i, j) => i < 2 || j < 2 || i > w - 2 || j > h - 2 ? 0 : val(i, j); return (g(a, b) * (1 - u) + g(a + 1, b) * u) * (1 - v) + (g(a, b + 1) * (1 - u) + g(a + 1, b + 1) * u) * v; };
    return round.map((q, i) => { const a = round[closed ? (i - 4 + n) % n : Math.max(0, i - 4)], b = round[closed ? (i + 4) % n : Math.min(n - 1, i + 4)], d = unit(a, b); let sum = 0, off = 0; for (let k = -reach; k <= reach; k += .25) { const v = look(q.x - d.y * k, q.y + d.x * k); sum += v; off += v * k; } const size = sum / high / 4, shift = sum ? off / sum : 0; if (size > wide * 1.5 + 1 || Math.abs(shift) > 1.5) return q; if (closed || i > wide / 2 && i < n - 1 - wide / 2) sizes.push(size); return pt(q.x - d.y * shift, q.y + d.x * shift); });
  }
  /* Edge of a solid part and of its holes */
  function edges(m, w) {
    const next = new Map(), put = (a, b) => next.has(a) ? next.get(a).push(b) : next.set(a, [b]), W = w + 1, out = [];
    for (let i = w; i < m.length - w; i++) if (m[i]) { const x = i % w, y = i / w | 0, a = y * W + x; if (!m[i - w]) put(a, a + 1); if (!m[i + 1]) put(a + 1, a + W + 1); if (!m[i + w]) put(a + W + 1, a + W); if (!m[i - 1]) put(a + W, a); }
    const xy = i => pt(i % W, i / W | 0); for (const start of next.keys()) while (next.get(start).length) { const p = []; let a = start; do { const b = next.get(a).pop(), c = xy(a), d = xy(b); p.push(pt((c.x + d.x) / 2, (c.y + d.y) / 2)); a = b; } while (a !== start && next.get(a)?.length); if (p.length > 9) out.push(p); } return out;
  }

  return (src, detail) => {
    const k = Math.min(1, 900 / Math.max(src.width, src.height)), c = newCanvas(src.width * k, src.height * k), w = c.width, h = c.height, g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, w, h);
    const px = g.getImageData(0, 0, w, h).data, rim = []; for (let x = 0; x < w; x++) rim.push(x, (h - 1) * w + x); for (let y = 1; y < h - 1; y++) rim.push(y * w, y * w + w - 1);
    const clear = rim.filter(i => px[i * 4 + 3] < 128).length > rim.length * .3, mid = o => { const v = rim.map(i => px[i * 4 + o]).sort((a, b) => a - b); return v[v.length >> 1]; }, bg = [mid(0), mid(1), mid(2)];
    const val = new Uint8Array(w * h), bins = new Array(256).fill(0); for (let i = 0; i < val.length; i++) { const j = i * 4; val[i] = clear ? px[j + 3] : Math.max(Math.abs(px[j] - bg[0]), Math.abs(px[j + 1] - bg[1]), Math.abs(px[j + 2] - bg[2])) * px[j + 3] / 255; bins[val[i]]++; }
    let cut = 128; if (!clear) { let sum = bins.reduce((s, n, i) => s + n * i, 0), low = 0, n = 0, top = -1; cut = 0; for (let t = 0; t < 256; t++) { n += bins[t]; low += bins[t] * t; const m = val.length - n; if (!n || !m) continue; const v = n * m * (low / n - (sum - low) / m) ** 2; if (v > top) { top = v; cut = t; } } cut = Math.max(cut, 24); }
    /* Separate parts */
    const tag = new Uint8Array(w * h), parts = []; for (let i = 0; i < val.length; i++) if (val[i] > cut && !tag[i]) { const list = [i]; tag[i] = 1; for (let q = 0; q < list.length; q++) { const x = list[q] % w, y = list[q] / w | 0; for (let b = Math.max(0, y - 1); b <= Math.min(h - 1, y + 1); b++) for (let a = Math.max(0, x - 1); a <= Math.min(w - 1, x + 1); a++) { const j = b * w + a; if (val[j] > cut && !tag[j]) { tag[j] = 1; list.push(j); } } } if (list.length > 11) parts.push(list); }
    if (!parts.length) throw new Error('No drawing was found in this picture. Use dark lines on a plain background.');
    if (parts.length > 400) throw new Error('This picture has too many small parts. Use a clean drawing on a plain background, not a photo.');
    const K = clamp(Math.max(src.width, src.height), 300, 1000) / Math.max(w, h), err = {few: 3, normal: 1.3, exact: .6}[detail], shapes = []; let nodes = 0;
    for (const list of parts) {
      let x0 = w, y0 = h, x1 = 0, y1 = 0, high = 0; for (const i of list) { const x = i % w, y = i / w | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); high = Math.max(high, val[i]); }
      const rgb = [0, 0, 0]; let n = 0; for (const i of list) if (val[i] >= high * .9) { n++; for (const o of [0, 1, 2]) rgb[o] += px[i * 4 + o]; } const colour = '#' + rgb.map(v => Math.round(v / n).toString(16).padStart(2, '0')).join('');
      const cw = x1 - x0 + 5, ch = y1 - y0 + 5, m = new Uint8Array(cw * ch); for (const i of list) m[((i / w | 0) - y0 + 2) * cw + i % w - x0 + 2] = 1;
      const far2 = depth(m, cw), deep = far2.reduce((a, v) => Math.max(a, v), 0), {s, live} = list.length > 14 * deep * deep ? thin(m, cw) : {s: m, live: []}, avg = !live.length ? deep : live.reduce((a, i) => a + far2[i], 0) / live.length, spread = !live.length ? 0 : Math.sqrt(live.reduce((a, i) => a + (far2[i] - avg) ** 2, 0) / live.length), wide = Math.max(1, 2 * avg - 1);
      const line = live.length > wide * 5 && spread < Math.max(.8, avg * .4), shape = {fill: colour, fillOn: !line, line: colour, lineOn: line, w: 4, rule: 'evenodd', lines: []};
      const home = half => p => pt((p.x + half + x0 - 2) * K, (p.y + half + y0 - 2) * K); if (line) { const sizes = []; for (const o of walks(s, live, cw, wide)) shape.lines.push(toLine(centre(o, wide, high, (x, y) => val[(y + y0 - 2) * w + x + x0 - 2], x1 - x0 + 4, y1 - y0 + 4, sizes).map(home(.5)), o.closed, err * K, Math.round(clamp(wide, 6, 14)))); sizes.sort((a, b) => a - b); shape.w = r2(clamp((sizes[sizes.length >> 1] || wide) * K, .5, 60)); } else for (const p of edges(m, cw)) shape.lines.push(toLine(p.map(home(0)), true, err * K, 7));
      shape.lines = shape.lines.filter(l => l.nodes.length > 1); if (!shape.lines.length) continue; for (const l of shape.lines) nodes += l.nodes.length; if (nodes > 4000) throw new Error('This picture has too much detail. Use a clean drawing on a plain background, not a photo.'); shapes.push(shape);
    }
    if (!shapes.length) throw new Error('No drawing was found in this picture. Use dark lines on a plain background.');
    return {doc: {W: Math.max(50, Math.round(w * K)), H: Math.max(50, Math.round(h * K)), shapes}, nodes};
  };
})();
