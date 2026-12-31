/* JoogadTools 1.0.0 */
/* Sliding the part from A to B, the radius lines and the start and end angle, for the Curve Length Calculator. Uses its curve, A, B and helpers.
   A closed line may start anywhere. The hidden field zFrom says where, as a share of the whole length, so the part can go past the old start. */
const part1 = x => (x % 1 + 1) % 1, nearTurn = x => x - Math.round(x), canTurn = v => !!curve?.closed && v.shape !== 'curve' && v.shape !== 'file';

/* ---- Start of a closed line ---- */
function pieceOf(p, a, b) { // only from t = a to t = b
  if (p.straight) return linePiece(p.at(a), p.at(b)); if (p.arc) { const q = p.arc; return arcPiece(q.x, q.y, q.rx, q.ry, q.from + q.way * a, q.way * (b - a)); }
  return {...p, c: undefined, at: t => p.at(a + (b - a) * t), d: t => { const d = p.d(a + (b - a) * t); return P(d.x * (b - a), d.y * (b - a)); }};
}
function startAt(c, share) {
  if (!c.closed || !c.L || !(share > 1e-9 && share < 1 - 1e-9)) return c; const q = find(c, share * c.L), p = c.pieces[q.i], out = []; if (q.t < 1 - 1e-9) out.push(pieceOf(p, q.t, 1)); out.push(...c.pieces.slice(q.i + 1), ...c.pieces.slice(0, q.i)); if (q.t > 1e-9) out.push(pieceOf(p, 0, q.t)); return measure({...c, pieces: out});
}
/* Moves the start by a share of the length. Every point stays where it is on the drawing. */
function shiftStart(by) { if (!by) return; const e = $('zFrom'); e.value = part1(+e.value + by); A = clamp(A - by, 0, 1); B = clamp(B - by, 0, 1); more = more.map(s => part1(s - by)); build(jt.values()); }
/* Moves one point. On a closed line A and B may pass the start, and the part between them grows or shrinks without a jump. */
function movePoint(k, s) {
  if (!canTurn(jt.values()) || k !== 'A' && k !== 'B') return setPoint(k, s); const now = placeOf(k), other = k === 'A' ? B : A; let n = now + nearTurn(s - now), by = 0; if (n > 1) by = Math.min(n - 1, other); else if (n < 0) by = -Math.min(-n, 1 - other); shiftStart(by); setPoint(k, clamp(n - by, 0, 1));
}

/* ---- Sliding A and B together ---- */
function startSlide(way, p, extra) { return {type: 'slide', way, p, A, B, more: [...more], from: +$('zFrom').value, d: 0, last: null, ...extra}; }
function slideTo(g, d) { // d = how far from where it began, as a share of the length
  const lo = Math.min(g.A, g.B), hi = Math.max(g.A, g.B), turn = canTurn(jt.values()) && g.way !== 'ruler'; let by = 0; if (!turn) d = clamp(d, -lo, 1 - hi); else if (hi + d > 1) by = hi + d - 1; else if (lo + d < 0) by = lo + d; g.d = d;
  A = clamp(g.A + d - by, 0, 1); B = clamp(g.B + d - by, 0, 1); if (!turn) return; const from = part1(g.from + by), e = $('zFrom'); more = g.more.map(s => part1(s - by)); if (Math.abs(+e.value - from) > 1e-12) { e.value = from; build(jt.values()); }
}
function slide(g, p, q) {
  if (g.way === 'ruler') return slideTo(g, (p.x - g.p.x) / ($('plot').clientWidth - 68)); const m = curve.mid, now = +$('zFrom').value;
  if (m?.r) { const w = screen(m), a = Math.atan2(p.y - w.y, p.x - w.x); if (Math.hypot(p.x - w.x, p.y - w.y) < 8) return void (g.last = null); if (g.last !== null) slideTo(g, g.d - turnOf(g.last, a) * m.way * m.r / curve.L); g.last = a; return; } // angles on the screen go the other way round
  if (g.way === 'part') { const s = closest(q).s + now; if (g.last !== null) slideTo(g, g.d + (canTurn(jt.values()) ? nearTurn(s - g.last) : s - g.last)); g.last = s; return; }
  const at = s => find(curve, (canTurn(jt.values()) ? part1(s + g.from - now) : clamp(s, 0, 1)) * curve.L).p, gap = d => far(mix(at(g.A + d), at(g.B + d), g.f), q); let best = g.d, low = gap(best), step = .004; // the place of the straight line that comes closest to the mouse
  for (let i = -15; i <= 15; i++) { const d = g.d + i * step, x = gap(d); if (x < low) { low = x; best = d; } } for (let i = 0; i < 12; i++) { step /= 2; for (const d of [best - step, best + step]) { const x = gap(d); if (x < low) { low = x; best = d; } } } slideTo(g, best);
}
const toLine = (p, a, b) => { const x = b.x - a.x, y = b.y - a.y, t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return {t, gap: far(p, P(a.x + x * t, a.y + y * t))}; };
/* What can be taken hold of at a place on the ruler, or on the drawing away from the curve */
function rulerGrip(p, reach) { const w = $('plot').clientWidth - 68, s = (p.x - 34) / w; if (pointList().some(([, q]) => Math.abs(q - s) * w < reach) || s <= Math.min(A, B) || s >= Math.max(A, B)) return null; return startSlide('ruler', p); }
/* The mark in the middle of the straight line goes before everything but the points */
function markGrip(p, v, reach) { if (!curve?.L || v.pull || !v.chord || A === B) return null; const a = screen(find(curve, A * curve.L).p), b = screen(find(curve, B * curve.L).p); return far(a, b) > 90 && far(p, mix(a, b, .5)) < reach ? startSlide('chord', p, {f: toLine(p, a, b).t}) : null; }
function lineGrip(p, v, reach) {
  if (!curve?.L || v.pull) return null; const ends = [['A', A], ['B', B]].map(([k, s]) => [k, screen(find(curve, s * curve.L).p)]), m = raysOn(v) ? screen(curve.mid) : null;
  if (m && far(p, m) > 16) { const r = ends.map(([k, e]) => [toLine(p, m, e).gap, k]).sort((a, b) => a[0] - b[0])[0]; if (r[0] < reach * .6) return {type: 'ray', k: r[1]}; }
  if (v.chord && A !== B) { const h = toLine(p, ends[0][1], ends[1][1]); if (h.gap < reach * .8) return startSlide('chord', p, {f: h.t}); } return null;
}

/* ---- Centre, radius lines and angles ---- */
const angleTo = (m, p) => Math.atan2(m.y - p.y, p.x - m.x); // 0 = right, a quarter turn = up
/* The centre of the line: {x, y, r, way}. r only for a circle or a part of one, also when a formula or your own curve makes it. way = 1 against the clock. */
function centreOf(c, v) {
  if (!c.L || samples.length < 9) return null; const pts = samples.map(q => q.p); let m = null; const [a, b, d] = [pts[0], pts[240], pts[480]], k = 2 * (a.x * (b.y - d.y) + b.x * (d.y - a.y) + d.x * (a.y - b.y));
  if (Math.abs(k) > 1e-9 * c.L ** 2) { const s = p => p.x * p.x + p.y * p.y, x = (s(a) * (b.y - d.y) + s(b) * (d.y - a.y) + s(d) * (a.y - b.y)) / k, y = (s(a) * (d.x - b.x) + s(b) * (a.x - d.x) + s(d) * (b.x - a.x)) / k, r = far(a, P(x, y)); if (c.L > r * .17 && c.L < r * TAU * 1.001 && pts.every(p => Math.abs(far(p, P(x, y)) - r) < 1e-3 * r)) m = {x, y, r}; }
  if (c.r && c.pieces[0].arc) m = {x: c.pieces[0].arc.x, y: c.pieces[0].arc.y, r: c.r}; if (!m && /^(ellipse|polygon|star|polar)$/.test(v.shape)) m = {x: 0, y: 0}; if (!m) return null;
  let net = 0; for (let i = 1; i < pts.length; i++) if (far(pts[i], m) > 1e-9 * c.L && far(pts[i - 1], m) > 1e-9 * c.L) net += turnOf(angleTo(m, pts[i - 1]), angleTo(m, pts[i])); return {...m, way: net < 0 ? -1 : 1};
}
const raysOn = v => v.zRays && !!curve?.L && !!curve.mid;
/* The place on the line at an angle, closest to the place now. null = the line does not go there. */
function placeAt(a, now) {
  const c = curve, m = c.mid, off = s => turnOf(a, angleTo(m, find(c, s * c.L).p)); let best = null; const take = s => { const g = Math.abs(c.closed ? nearTurn(s - now) : s - now); if (!best || g < best.g) best = {g, s}; }, d = samples.map(q => turnOf(a, angleTo(m, q.p)));
  for (let i = 0; i < d.length; i++) { if (Math.abs(d[i]) < 1e-7) { take(samples[i].s); continue; } if (!i || d[i - 1] * d[i] >= 0 || Math.abs(d[i]) > 1.5 || Math.abs(d[i - 1]) > 1.5 || Math.abs(d[i - 1]) < 1e-7) continue; let x = samples[i - 1].s, y = samples[i].s; for (let n = 0; n < 40; n++) { const h = (x + y) / 2; if (off(h) * d[i - 1] > 0) x = h; else y = h; } take((x + y) / 2); } return best && best.s;
}
/* The start angle belongs to the point from which the part runs against the clock */
let roles = null; const rolesNow = () => { const [lo, hi] = A <= B ? ['A', 'B'] : ['B', 'A']; return curve.mid.way > 0 ? {zA0: lo, zA1: hi} : {zA0: hi, zA1: lo}; };
function typeAngle(id, text) {
  if (!curve?.mid || text === '' || !Number.isFinite(+text)) return; const v = jt.values(), r = roles || rolesNow(), k = r[id], other = r[id === 'zA0' ? 'zA1' : 'zA0'], s = placeAt(+text * CENTRE, placeOf(k)), out = $('angle-out'); out.hidden = s !== null; if (s === null) { const [p, q] = [0, 1].map(e => part1(angleTo(curve.mid, samples.at(-e).p) / TAU) * 360), [f, t] = curve.mid.way > 0 ? [p, q] : [q, p]; out.textContent = curve.mid.r ? `This arc only runs from ${num(f, 1)}° to ${num(t, 1)}°. Choose Circle, or make the arc longer.` : 'The line does not pass this angle.'; return; }
  setPoint(k, s); if (!canTurn(v)) return; const turns = (+$('zA1').value - +$('zA0').value) / 360, [first, last] = curve.mid.way > 0 ? [r.zA0, r.zA1] : [r.zA1, r.zA0]; if (turns && Math.abs(turns - Math.round(turns)) < 1e-9) { shiftStart(placeOf(first)); setPoint(first, 0); setPoint(last, 1); } else if (placeOf(last) < placeOf(first) - 1e-9) { const gone = placeOf(first), span = part1(placeOf(last) - gone); shiftStart(gone); setPoint(first, 0); setPoint(last, span); }
}
function tellAngles(v) {
  const m = curve?.L && curve.mid; $('angle-box').hidden = !m; if (!m) return; const r = roles || rolesNow(), full = Math.abs(B - A) > 1 - 1e-9 && curve.closed, deg = k => +(part1(+(angleTo(m, find(curve, placeOf(k) * curve.L).p) / TAU).toFixed(9)) * 360).toFixed(Math.max(2, Math.min(v.dec, 4))), a = deg(r.zA0); if (!roles) $('angle-out').hidden = true;
  for (const [id, n, t] of [['zA0', a, 'Start angle'], ['zA1', full ? a + 360 : deg(r.zA1), 'End angle']]) { const e = $(id); if (document.activeElement !== e) e.value = n; e.closest('label').firstChild.textContent = `${t}, ${r[id]}`; }
}
const angleRows = v => { const m = curve.mid; return m?.r && !curve.r ? [['Radius of this circle', `${show(m.r, v)} ${unitOf(v)}`]] : []; };
function raysDrawing(v, X, Y, k, text) {
  if (!raysOn(v)) return ''; const m = curve.mid, f = n => +n.toFixed(2), x = X(m), y = Y(m), lo = Math.min(A, B) * curve.L, hi = Math.max(A, B) * curve.L; let s = ''; const words = [];
  for (const [n, q] of [['A', A], ['B', B]]) { const p = find(curve, q * curve.L).p, r = far(p, m), px = X(p) - x, py = Y(p) - y, l = Math.hypot(px, py) || 1; s += `<path d="M${x} ${y}L${X(p)} ${Y(p)}" fill="none" stroke="${pointColour(n)}" stroke-width="2.5"/>`; if (l > 90 && (n === 'A' || !m.r)) { const up = px < 0 ? -1 : 1, off = 14 + 26 * Math.abs(py) / l; words.push([f(x + px * .58 + py / l * off * up), f(y + py * .58 - px / l * off * up + 5), `r = ${show(r, v)}`, pointColour(n)]); } }
  const pts = hi > lo ? trace(curve, lo, hi).filter(p => far(p, m) > 1e-9 * curve.L) : []; if (pts.length > 1) {
    let sum = 0, half = null; const small = p => { const l = far(p, m); return P(x + (p.x - m.x) / l * 24, y + (p.y - m.y) / l * 24); }, turns = pts.slice(1).map((p, i) => turnOf(angleTo(m, pts[i]), angleTo(m, p))), all = turns.reduce((a, b) => a + b, 0); turns.forEach((t, i) => { sum += t; if (half === null && Math.abs(sum) >= Math.abs(all) / 2) half = angleTo(m, pts[i + 1]); });
    const size = Math.min(...[lo, hi].map(q => far(find(curve, q).p, m) * k)); if (size > 60 && Math.abs(all) > .02) { s += `<path d="M${pts.map(small).map(p => `${f(p.x)} ${f(p.y)}`).join('L')}" fill="none" stroke="${PLUM}" stroke-width="2.5"/>`; const [p, q] = [lo, hi].map(d => find(curve, d).p), mark = P((X(p) + X(q)) / 2, (Y(p) + Y(q)) / 2), side = half !== null && v.chord && Math.hypot(mark.x - x - Math.cos(half) * 50, mark.y - y + Math.sin(half) * 42) < 42 ? -.6 : 1; /* the mark on the straight line would cover the number */ if (half !== null) words.push([f(x + Math.cos(half) * 50 * side), f(y - Math.sin(half) * 42 * side + 5), `${num(Math.abs(degrees(all)), Math.min(v.dec, 1))}°`, PLUM]); }
  } return s + `<circle cx="${x}" cy="${y}" r="5" fill="${INK}" stroke="#ffffff" stroke-width="2"/><g stroke="#ffffff" stroke-width="4" paint-order="stroke">${words.map(([a, b, t, c]) => text(a, b, t, 15, 'middle', c, 700)).join('')}</g>`;
}
/* A small mark that says: take hold here */
const grip = (x, y, a = 0) => `<g transform="translate(${+x.toFixed(2)} ${+y.toFixed(2)}) rotate(${+a.toFixed(1)})"><rect x="-13" y="-8" width="26" height="16" rx="8" fill="#ffffff" stroke="${INK}" stroke-width="2"/><path d="M-4 -3.5V3.5M0 -3.500V3.5M4 -3.500V3.5" stroke="${INK}" stroke-width="1.8" stroke-linecap="round"/></g>`;
