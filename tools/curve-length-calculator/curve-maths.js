/* JoogadTools 1.0.0 */
/* More maths for the Curve Length Calculator: formulas with t, round bodies, comparing two curves, sizes on the drawing.
   Uses its curve, saved and helpers. */

/* ---- Formulas with t, or with the angle θ ---- */
const isMaths = s => s === 'formula' || s === 'param' || s === 'polar';
function readTimed(text) {
  const src = text.toLowerCase().replace(/^\s*[xyr]\s*(\(\s*(t|θ|theta)\s*\))?\s*=/, '').replace(/θ/g, ' t ').replace(/[a-z]+/g, w => { if (w === 't' || w === 'theta') return 'x'; if (FORMULA_FN[w] || w === 'pi' || w === 'e') return w; if (w === 'x' || w === 'y' || w === 'r') throw new Error(`Write t in place of ${w} here.`); return w[0] === 't' && FORMULA_FN[w.slice(1)] ? 'x ' + w.slice(1) : w; });
  try { return readFormula(src); } catch (e) { throw new Error(e.message.replace('Use x,', 'Use t,').replace('such as x^2', 'such as 2cos(t)').replace('(x)', '(t)')); }
}
const timed = f => { const s = slope(f.tree), t = w => w.replace(/(?<![a-z])x/g, 't'); return {y: t(s.y), slope: t(s.slope)}; };
/* f(t) gives {x, y, dx, dy} with y up. The range is cut until the sums are exact. */
function timedPieces(f, from, to) {
  const span = to - from, len = (a, b) => { const m = (a + b) / 2, h = (b - a) / 2; let s = 0; for (let g = 0; g < 5; g++) { const q = f(m + h * GX[g]); s += Number.isFinite(q.x + q.y) ? GW[g] * Math.hypot(q.dx, q.dy) : NaN; } return s * h; }, out = [], START = 48, near = t => Math.abs(t) < span * 1e-9 ? 0 : +t.toPrecision(4), gap = t => new Error(`These formulas have no value, or the curve breaks, near t = ${near(t)}. Choose a range without that place.`); let rough = 0;
  const at = t => { let q = f(t); if (!Number.isFinite(q.x + q.y)) { q = f(t + span * 1e-12); if (!Number.isFinite(q.x + q.y)) q = f(t - span * 1e-12); } return P(q.x, -q.y); }; for (let i = 0; i < START; i++) { const s = len(from + span * i / START, from + span * (i + 1) / START); if (Number.isFinite(s)) rough += s; } if (!(rough > 0)) throw new Error('These formulas give no line. Check them and the range of t.');
  const cut = (a, b, whole, deep) => { const m = (a + b) / 2, p = len(a, m), q = len(m, b), miss = Math.abs(whole - p - q); if (miss <= 1e-10 * rough || deep >= 34 && miss < 1e-5 * rough) { if (!(far(at(a), at(b)) <= (p + q) * 1.0001 + 1e-6 * rough)) throw gap(m); if (out.length >= 4000) throw new Error('This curve has too many waves. Choose a shorter range.'); out.push({n: 2, seg: 4, at: t => at(a + (b - a) * t), d: t => { const z = f(a + (b - a) * t); return P(z.dx * (b - a), -z.dy * (b - a)); }}); return; } if (deep >= 34 || out.length > 4000) throw gap(m); cut(a, m, p, deep + 1); cut(m, b, q, deep + 1); };
  for (let i = 0; i < START; i++) { const a = from + span * i / START, b = from + span * (i + 1) / START; cut(a, b, len(a, b), 0); } if (!(rough < 1e9)) throw new Error('This curve gets too big. Choose a shorter range.'); return {pieces: out, closed: far(at(from), at(to)) < 1e-7 * rough};
}
function timedShape(v) {
  const flat = v.shape === 'param', f = flat ? [readTimed(v.qx), readTimed(v.qy)] : [readTimed(v.ro)], a = readNumber(flat ? v.qa : v.oa, 'the start of t'), b = readNumber(flat ? v.qb : v.ob, 'the end of t'); if (!(b > a)) throw new Error('The end of t must be bigger than the start.');
  return {f, a, b, at: flat ? t => { const [x, dx] = f[0](t), [y, dy] = f[1](t); return {x, y, dx, dy}; } : t => { const [r, d] = f[0](t), c = Math.cos(t), s = Math.sin(t); return {x: r * c, y: r * s, dx: d * c - r * s, dy: d * s + r * c}; }};
}
function makeTimed(v) { try { const s = timedShape(v); return timedPieces(s.at, s.a, s.b); } catch (e) { bad = e.message; return {pieces: [], closed: false}; } }
/* A closed line that goes round two or more times would count its area again and again */
const goesAgain = c => [2, 3, 4].some(k => far(find(c, c.L / k).p, find(c, 0).p) < 1e-6 * c.L && far(find(c, c.L / k + c.L * .01).p, find(c, c.L * .01).p) < 1e-5 * c.L);
function timedSteps(v, {add, n, res, simpson, rule, close, u, u2, area, L}) {
  const s = timedShape(v), w = s.f.map(timed), flat = v.shape === 'param', g = t => { const q = s.at(t); return Math.hypot(q.dx, q.dy); }, k = simpson(g, s.a, s.b), range = `t from ${n(s.a)} to ${n(s.b)}`, val = (f, i) => t => f(t)[i];
  if (flat) { add('What is given', `x = ${w[0].y}`, `y = ${w[1].y}`, range); add('Slopes', 'Find how fast x and y change with t.', {result: `x′ = ${w[0].slope}`}, {result: `y′ = ${w[1].slope}`}); } else { add('What is given', `r = ${w[0].y}, where t is the angle`, range); add('Slope', 'Find how fast r changes with the angle.', {result: `r′ = ${w[0].slope}`}); }
  const root = flat ? '√((x′)² + (y′)²)' : '√(r² + (r′)²)', [c1, c2] = flat ? [val(s.f[0], 1), val(s.f[1], 1)] : [val(s.f[0], 0), val(s.f[0], 1)]; add('Length', `L = ∫ ${root} dt`, ...(k ? [rule, `h = (${n(s.b)} - ${s.a < 0 ? `(${n(s.a)})` : n(s.a)}) ÷ 8 = ${n(k.h)}`, {table: [flat ? ['t', 'x′', 'y′', root, 'Times'] : ['t', 'r', 'r′', root, 'Times'], k.x.map((x, i) => [n(x), n(c1(x)), n(c2(x)), n(k.y[i]), k.w[i]])]}, `Sum = ${n(k.sum)}`, `L ≈ ${n(k.h)} ÷ 3 × ${n(k.sum)} ≈ ${n(k.value)} ${u}`, close(k.value, L)] : ['The curve has a gap at one of the 8 places, so a short table does not work here. The page adds many small parts instead:']), res('L', L));
  if (area) add('Area', area.note ? `${area.note}, so it has no single inside.` : flat ? 'Area = ½ × ∫ (x × y′ - y × x′) dt, without a minus sign' : 'Area = ½ × ∫ r² dt', area.note ? '' : res('Area', area.value, u2));
}

/* ---- Turn the curve round an axis ---- */
function roundBody(v) {
  if (v.zAx === 'no' || !curve?.L) return null; if (v.zAxD === '' || !Number.isFinite(v.zAxD)) throw new Error('Type the distance of the axis.'); const up = v.zAx === 'up', [x0, , , y1] = bounds(samples.map(q => q.p)), maths = isMaths(v.shape), axis = up ? (maths ? 0 : x0) - v.zAxD : (maths ? 0 : y1) + v.zAxD, rho = p => up ? p.x - axis : axis - p.y, r = samples.map(q => rho(q.p)), lo = Math.min(...r), hi = Math.max(...r), tiny = 1e-9 * curve.L;
  if (lo < -tiny && hi > tiny) throw new Error('The curve crosses the axis. Move the axis away from it.'); let S = 0, V = 0; for (const p of curve.pieces) { const m = Math.max(p.n, 2); for (let i = 0; i < m; i++) { const h = .5 / m, c = (i + .5) / m; for (let g = 0; g < 5; g++) { const t = c + h * GX[g], q = rho(p.at(t)), d = p.d(t); S += GW[g] * h * 2 * Math.PI * Math.abs(q) * Math.hypot(d.x, d.y); V += GW[g] * h * Math.PI * q * q * (up ? d.y : d.x); } } } return {S, V: Math.abs(V), up, rho, wide: 2 * Math.max(Math.abs(lo), Math.abs(hi))};
}
const bodyRows = v => { try { const b = roundBody(v), u = unitOf(v), k = MM[v.unit]; return b ? [['Round body, surface', `${show(b.S, v)} ${square(v)}`], ['Round body, volume', `${show(b.V, v)} ${u === 'units' ? 'cubic units' : u + '³'}`], ...(k ? [['It holds', `${num(b.V * k ** 3 / 1e6, 3)} litres`]] : [])] : []; } catch { return []; } };
function bodyPicture(b) {
  const pts = samples.filter((_, i) => i % 6 === 0).map(q => P(Math.abs(b.rho(q.p)), b.up ? q.p.y : q.p.x)), z = pts.map(p => p.y), z0 = Math.min(...z), z1 = Math.max(...z), r = Math.max(...pts.map(p => p.x)) || 1, k = Math.min(86 / r, 150 / (z1 - z0 || 1)), f = n => n.toFixed(1), X = x => f(100 + x * k), Y = y => f(105 + (y - (z0 + z1) / 2) * k), side = s => 'M' + pts.map(p => `${X(s * p.x)} ${Y(p.y)}`).join('L') + (curve.closed ? 'Z' : '');
  const rings = pts.filter((_, i) => i % 8 === 0).map(p => `<ellipse cx="100" cy="${Y(p.y)}" rx="${f(p.x * k)}" ry="${f(p.x * k * .26)}"/>`).join(''); return `<svg viewBox="0 0 200 210" role="img" aria-label="The round body"><g fill="none" stroke="${INK}"${b.up ? '' : ' transform="rotate(-90 100 105)"'}><path d="M100 4V206" stroke-dasharray="6 5" stroke-opacity=".5"/><g stroke-opacity=".28">${rings}</g><path d="${side(1)}" stroke="${HOT}" stroke-width="3.5" stroke-linejoin="round"/><path d="${side(-1)}" stroke-width="2" stroke-linejoin="round"/></g></svg>`;
}
function tellBody(v) {
  $('zAxD').closest('label').hidden = v.zAx === 'no'; $('body3').hidden = v.zAx === 'no'; if (v.zAx === 'no') return; let t; try { const b = roundBody(v); t = b ? `${bodyPicture(b)}<dl>${bodyRows(v).map(([k, x]) => `<div><dt>${k.replace('Round body, s', 'S').replace('Round body, v', 'V')}</dt><dd>${esc(x)}</dd></div>`).join('')}</dl>${curve.closed ? '' : 'The volume is for flat closed ends. The surface is without them.'}` : 'Draw a curve first.'; } catch (e) { t = esc(e.message); } $('body3').innerHTML = t;
}

/* ---- Two curves together ---- */
let twinKey = '', twinNow = null;
function twin(v) {
  const e = saved[+v.zCmp]; if (v.zCmp === 'no' || !e) return null; const s = entrySize(e, v), k = convert(1, s.unit, v.unit); if (k === null) throw new Error('The two curves have units that cannot be compared.'); const key = JSON.stringify([e.shape, e.values, e.own, s.unit, v.unit]); if (key === twinKey) return twinNow;
  let g; if (e.own) g = {pieces: ofLine(copyOf(e.own)), closed: e.own.closed}; else { const old = bad, vals = {...v, shape: e.shape}; for (const [id, x] of e.values) vals[id] = isMaths(e.shape) ? x : +x; try { g = SHAPES[e.shape].make(vals); } finally { bad = old; } }
  const c = measure({closed: g.closed, pieces: g.pieces.map(p => ({n: p.n, seg: p.seg, straight: p.straight, at: t => { const q = p.at(t); return P(q.x * k, q.y * k); }, d: t => { const q = p.d(t); return P(q.x * k, q.y * k); }}))}); if (!c.L) throw new Error('This curve cannot be read any more.'); c.name = e.name; c.dots = trace(c, 0, c.L); const few = Array.from({length: 240}, (_, i) => find(c, c.L * i / 240).p); c.size = c.closed && !crosses(few) && !goesAgain(c) ? ringArea(c) : null; twinKey = key; return twinNow = c;
}
function twinDots(v) { let c; try { c = twin(v); } catch { c = null; } if (!c || !curve?.L) return []; const a = bounds(samples.map(q => q.p)), b = bounds(c.dots), s = find(curve, 0).p, dx = v.zCmpAt === 'mid' ? (a[0] + a[2] - b[0] - b[2]) / 2 : v.zCmpAt === 'start' ? s.x - c.dots[0].x : 0, dy = v.zCmpAt === 'mid' ? (a[1] + a[3] - b[1] - b[3]) / 2 : v.zCmpAt === 'start' ? s.y - c.dots[0].y : 0; return c.dots.map(p => P(p.x + dx, p.y + dy)); }
function tellTwin(v) {
  const want = [['no', 'No curve'], ...saved.map((e, i) => [String(i), e.name])], key = JSON.stringify(want); if ($('zCmp').dataset.k !== key) { const now = $('zCmp').value; $('zCmp').dataset.k = key; $('zCmp').innerHTML = want.map(([k, t]) => `<option value="${k}">${esc(t)}</option>`).join(''); $('zCmp').value = want.some(([k]) => k === now) ? now : 'no'; if ($('zCmp').value !== now) v = {...v, zCmp: 'no'}; }
  $('zCmpAt').closest('label').hidden = v.zCmp === 'no'; $('twin').hidden = v.zCmp === 'no' && saved.length > 0; if (!saved.length) { $('twin').textContent = 'Add a curve to the list first. Then you can lay it over another one.'; return; } if (v.zCmp === 'no') return;
  let t; try { const c = twin(v), a = areaOf(v)?.value, row = (k, x, y) => [k, show(x, v), show(y, v), `${x > y ? '+' : ''}${show(x - y, v)}`, y ? `${x > y ? '+' : ''}${num((x / y - 1) * 100, 2)}%` : '']; t = curve?.L ? `<div class="wide">${table(['', 'This', 'The other', 'Difference', ''], [row(`L, ${unitOf(v)}`, curve.L, c.L), ...(a && curve.closed && c.size ? [row('Area', a, c.size)] : [])], [1, 2, 3, 4])}</div>The other is ${esc(c.name)}, the purple line.` : 'Draw a curve first.'; } catch (e) { t = esc(e.message); } $('twin').innerHTML = t;
}

/* ---- Lines and sizes over the drawing ---- */
const overPoints = v => [...besideOf(v).flatMap(r => r.pts), ...twinDots(v)];
function overDrawing(v, X, Y, k, text, w, H) {
  const f = n => +n.toFixed(2), path = (l, z) => 'M' + l.map(p => `${X(p)} ${Y(p)}`).join('L') + (z ? 'Z' : ''); let s = ''; for (const r of besideOf(v)) s += `<path d="${path(r.pts, r.closed)}" fill="none" stroke="${GREEN}" stroke-width="3" stroke-linejoin="round"/>`; const t = twinDots(v); if (t.length) s += `<path d="${path(t, twinNow.closed)}" fill="none" stroke="${PLUM}" stroke-width="3.5" stroke-opacity=".75" stroke-linejoin="round"/>`;
  return s + (v.zDims ? sizeDrawing(v, X, Y, k, text, w, H, f) : '');
}
function sizeDrawing(v, X, Y, k, text, w, H, f) {
  const c = curve, [x0, y0, x1, y1] = bounds(samples.map(q => q.p)), a = X(P(x0, y0)), b = X(P(x1, y0)), t = Y(P(x0, y0)), d = Y(P(x0, y1)), by = clamp(d + 26, 20, H - 12), lx = clamp(a - 26, 14, w - 14), u = unitOf(v), taken = [], word = (x, y, n, col = INK) => { // a label that would cover another one is left out
    x = clamp(x, 26, w - 26); y = clamp(y + 5, 14, H - 6); const half = n.length * 4.1 + 3; if (taken.some(q => Math.abs(q.x - x) < q.half + half && Math.abs(q.y - y) < 16)) return ''; taken.push({x, y, half}); return `<g stroke="#ffffff" stroke-width="4" paint-order="stroke">${text(x, y, n, 14, 'middle', col, 700)}</g>`; }; let s = '';
  if (b - a > 20) s += `<path d="M${a} ${by - 6}v12M${b} ${by - 6}v12M${a} ${by}H${b}" stroke="${BLUE}" stroke-width="1.5" fill="none"/>` + word((a + b) / 2, by, `${show(x1 - x0, v)} ${u}`, BLUE); if (d - t > 20) s += `<path d="M${lx - 6} ${t}h12M${lx - 6} ${d}h12M${lx} ${t}V${d}" stroke="${BLUE}" stroke-width="1.5" fill="none"/><g transform="translate(${f(lx)} ${f((t + d) / 2)}) rotate(-90)" stroke="#ffffff" stroke-width="4" paint-order="stroke">${text(0, 5, `${show(y1 - y0, v)} ${u}`, 14, 'middle', BLUE, 700)}</g>`;
  if (c.r && v.zRays) return s; if (c.r) { const o = c.pieces[0].arc, p = find(c, c.L * .12).p; return s + `<path d="M${X(o)} ${Y(o)}L${X(p)} ${Y(p)}" stroke="${PLUM}" stroke-width="1.5"/><circle cx="${X(o)}" cy="${Y(o)}" r="3" fill="${PLUM}"/>` + word((X(o) + X(p)) / 2, (Y(o) + Y(p)) / 2, `R ${show(c.r, v)}`, PLUM); }
  let turn = 0; for (let i = 1; i < samples.length; i++) turn += samples[i - 1].p.x * samples[i].p.y - samples[i].p.x * samples[i - 1].p.y; const out = c.closed && turn < 0 ? -1 : 1;
  const list = cornersOf(c), nums = () => { if (c.pieces.length <= 24 && !isMaths(v.shape)) for (const p of c.pieces) { if (p.len * k < 44 || !p.straight && !p.c) continue; const m = p.at(.5), q = p.d(.5), l = Math.hypot(q.x, q.y) || 1; s += word(X(m) + q.y / l * 17 * out, Y(m) - q.x / l * 17 * out, show(p.len, v)); } }; if (list.length <= 24) for (const q of list) { const p = find(c, q.s).p, x = Math.cos(q.b) - Math.cos(q.a), y = Math.sin(q.a) - Math.sin(q.b), l = Math.hypot(x, y) || 1; s += word(X(p) + x / l * 27, Y(p) + y / l * 27, `${short(180 - Math.abs(q.turn) / CENTRE)}°`, PLUM); } nums(); return s;
}
function tellMaths(v) { tellBody(v); tellTwin(v); }
