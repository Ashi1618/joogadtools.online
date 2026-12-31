/* JoogadTools 1.0.0 */
/* More points than A and B, and the bend at a point, for the Curve Length Calculator. Uses its curve, A, B and helpers. */
const GREEN = '#1f7a4d', MORE_MAX = 24;
let more = []; // places of C, D, E ... as a share of the whole length, like A and B

/* ---- Points ---- */
const letter = i => String.fromCharCode(67 + i), pointList = () => [['A', A], ['B', B], ...more.map((s, i) => [letter(i), s])], placeOf = k => k === 'A' ? A : k === 'B' ? B : more[k.charCodeAt(0) - 67], pointColour = k => k === 'A' ? BLUE : k === 'B' ? HOT : GREEN;
function setPoint(k, s) { if (k === 'A') A = s; else if (k === 'B') B = s; else more[k.charCodeAt(0) - 67] = s; }
/* The point closest to a place. When two lie together, the one that can move that way. */
function closestPoint(s) { const list = pointList().map(([k, q]) => [Math.abs(q - s), k, q]), gap = Math.min(...list.map(p => p[0])), same = list.filter(p => p[0] - gap < 1e-12); return (s > same[0][2] ? same.at(-1) : same[0])[1]; }
function addPoint() {
  if (!curve?.L) return say('Draw a curve first.'); if (more.length >= MORE_MAX) return say('You can use the points A to Z.');
  const s = [0, ...pointList().map(p => p[1]), 1].sort((a, b) => a - b); let best = 0; for (let i = 1; i < s.length - 1; i++) if (s[i + 1] - s[i] > s[best + 1] - s[best] + 1e-9) best = i; more.push((s[best] + s[best + 1]) / 2); showPoints();
}
function dropPoint(i) { const k = letter(i), now = $('bendat').value; more.splice(i, 1); if (now === k) $('bendat').value = 'no'; else if (now > k && now !== 'no') $('bendat').value = String.fromCharCode(now.charCodeAt(0) - 1); showPoints(); }
/* Every part between two neighbours on the line: {name, from, to, len, straight} */
function partsOf() {
  const c = curve, list = pointList().sort((a, b) => a[1] - b[1]), at = s => find(c, s * c.L).p, part = (a, b, s, t) => ({name: `${a} to ${b}`, len: (t - s) * c.L, straight: far(at(s), at(t))}), out = []; if (!c.closed) out.push(part('0', list[0][0], 0, list[0][1]));
  for (let i = 1; i < list.length; i++) out.push(part(list[i - 1][0], list[i][0], list[i - 1][1], list[i][1])); const [k, s] = list.at(-1); if (!c.closed) out.push(part(k, 'L', s, 1)); else { const [first, t] = list[0]; out.push({name: `${k} to ${first}`, len: (1 - s + t) * c.L, straight: far(at(s), at(t))}); } return out;
}
/* Rebuilds the rows after a point was added or removed, then redraws */
function showPoints() {
  $('points').innerHTML = more.map((_, i) => `<div><b>${letter(i)}</b><input type="number" min="0" step="any" data-p="${i}" aria-label="0 to ${letter(i)}"><button type="button" data-cut="${i}" aria-label="Remove point ${letter(i)}">×</button></div>`).join('');
  const now = $('bendat').value; $('bendat').innerHTML = [['no', 'No point'], ...pointList().map(([k]) => [k, `Point ${k}`])].map(([k, t]) => `<option value="${k}">${t}</option>`).join(''); $('bendat').value = [...$('bendat').options].some(o => o.value === now) ? now : 'no'; jt.changed();
}
function tellPoints(v) {
  const on = !!curve?.L; for (const e of $('points').querySelectorAll('input')) if (on && document.activeElement !== e) e.value = +(more[e.dataset.p] * curve.L).toFixed(Math.max(v.dec, 2));
  $('parts').innerHTML = on && more.length ? table(['Part', `Curve, ${unitOf(v)}`, 'Straight'], partsOf().map(p => [p.name, show(p.len, v), show(p.straight, v)]), [1, 2]) : ''; tellBend(v);
}
function pointsFile(v) {
  if (!curve?.L) throw new Error('There is no curve yet.'); const u = unitOf(v), o = find(curve, 0).p, n = x => String(+x.toFixed(Math.max(3, v.dec)) + 0), list = pointList().sort((a, b) => a[1] - b[1]);
  return sheetFile(['Point', `Distance from start (${u})`, `x (${u})`, `y (${u})`, 'Bend radius'], [...list.map(([k, s]) => { const p = find(curve, s * curve.L).p, b = bendAt(s * curve.L); return [k, n(s * curve.L), n(p.x - o.x), n(o.y - p.y), b.corner ? 'corner' : b.r === Infinity ? 'straight' : n(b.r)]; }), [], ['Part', `On the curve (${u})`, `Straight (${u})`], ...partsOf().map(p => [p.name, n(p.len), n(p.straight)])]);
}

/* ---- Bend ---- */
/* Direction of the line, in radians, with y up. A place right at the end of a part is moved in a little, because a handle may have no length there. */
const heading = (p, t) => { const d = p.d(clamp(t, 1e-6, 1 - 1e-6)); return Math.atan2(-d.y, d.x); }, turnOf = (a, b) => { let t = b - a; while (t > Math.PI) t -= TAU; while (t <= -Math.PI) t += TAU; return t; };
/* How fast the direction turns for one unit of length. Above 0 = to the left when you follow the line. */
function bendRate(p, t) {
  if (p.straight) return 0; t = clamp(t, 1e-3, 1 - 1e-3); const h = 5e-4, a = p.d(t - h), b = p.d(t + h), d = p.d(t), x = (b.x - a.x) / (2 * h), y = (b.y - a.y) / (2 * h), v = Math.hypot(d.x, d.y); return v > 1e-12 ? (d.y * x - d.x * y) / v ** 3 : 0;
}
/* Places where the direction jumps: [{s, turn, a, b}] with the directions before and after */
function cornersOf(c) {
  if (c.corners) return c.corners; const out = [], test = (s, a, b) => { const t = turnOf(a, b); if (Number.isFinite(t) && Math.abs(t) > Math.PI / 180) out.push({s, turn: t, a, b}); };
  c.pieces.forEach((p, i) => { const next = c.pieces[i + 1] || (c.closed ? c.pieces[0] : null); if (next) test(p.s + p.len, heading(p, 1), heading(next, 0)); if (p.len < 1e-6 * c.L) test(p.s, heading(p, 0), heading(p, 1)); }); return c.corners = out;
}
function bendAt(s) {
  const c = curve, near = cornersOf(c).map(k => { const gap = Math.abs(k.s - s); return [c.closed ? Math.min(gap, c.L - gap) : gap, k]; }).sort((a, b) => a[0] - b[0])[0]; if (near && near[0] < .002 * c.L) return {corner: near[1], p: find(c, near[1].s).p, turn: near[1].turn, dir: near[1].a};
  const q = find(c, s), p = c.pieces[q.i], k = bendRate(p, q.t); return {p: q.p, k, r: Math.abs(k) * c.L < 1e-6 ? Infinity : 1 / Math.abs(k), dir: heading(p, q.t)};
}
/* The smallest radius of the whole line, corners left out */
function tightest(c) {
  if (c.tight !== undefined) return c.tight; let best = null; const each = Math.max(4, Math.ceil(400 / c.pieces.length)), small = 1e-6 * c.L;
  for (const p of c.pieces) if (!p.straight && p.len > small) for (let i = 0; i <= each; i++) { const t = i / each, k = Math.abs(bendRate(p, t)); if (k * c.L > 1e-6 && (!best || k > best.k * (1 + 1e-9))) best = {p, t, k}; }
  if (best) { let a = Math.max(0, best.t - 1 / each), b = Math.min(1, best.t + 1 / each); for (let i = 0; i < 40; i++) { const m = a + (b - a) / 3, n = b - (b - a) / 3; if (Math.abs(bendRate(best.p, m)) < Math.abs(bendRate(best.p, n))) a = m; else b = n; } const t = (a + b) / 2, k = Math.abs(bendRate(best.p, t)); if (k > best.k) { best.k = k; best.t = t; } const p = best.p, i = Math.min(p.n - 1, Math.floor(best.t * p.n)); best.s = p.s + p.sums[i] + gauss(p, i / p.n, best.t); best.r = 1 / best.k; }
  return c.tight = best;
}
/* How far the direction turns between two places. net: left minus right. all: both counted. */
function turning(c, s0, s1) {
  let net = 0, all = 0; const a = find(c, s0), b = find(c, s1), add = t => { if (Number.isFinite(t)) { net += t; all += Math.abs(t); } };
  for (let i = a.i; i <= b.i; i++) { const p = c.pieces[i], t0 = i === a.i ? a.t : 0, t1 = i === b.i ? b.t : 1; if (i > a.i) add(turnOf(heading(c.pieces[i - 1], 1), heading(p, 0))); if (!p.straight) { const n = p.seg || 48; let last = heading(p, t0); for (let k = 1; k <= n; k++) { const now = heading(p, t0 + (t1 - t0) * k / n); add(turnOf(last, now)); last = now; } } } return {net, all};
}
const degrees = r => r * 180 / Math.PI, flatAngle = r => { const d = +degrees(r).toFixed(3); return d === -180 ? 180 : d || 0; }, side = t => t > 0 ? 'left' : 'right', angleText = (r, v) => `${num(Math.abs(degrees(r)), Math.min(v.dec, 2))}°`;
/* [label, value] lines for the chosen point */
function bendRows(v) {
  if (v.bendat === 'no' || !curve?.L || placeOf(v.bendat) === undefined) return []; const u = unitOf(v), k = v.bendat, b = bendAt(placeOf(k) * curve.L); if (b.corner) return [[`Corner at ${k}`, `turns ${angleText(b.turn, v)} ${side(b.turn)}`], ['Angle inside the corner', angleText(Math.PI - Math.abs(b.turn), v)]];
  return [[`Bend radius at ${k}`, b.r === Infinity ? 'straight' : `${show(b.r, v)} ${u}`], ...(b.r === Infinity ? [] : [['Bends to the', side(b.k)]]), [`Direction at ${k}`, `${num(flatAngle(b.dir), Math.min(v.dec, 2))}°`]];
}
function tellBend(v) {
  const list = bendRows(v); $('bend-out').hidden = !list.length; if (!list.length) return; const lo = Math.min(A, B) * curve.L, hi = Math.max(A, B) * curve.L, t = turning(curve, lo, hi), tight = tightest(curve), net = Math.abs(t.net) < 1e-6 ? 'no turn in the end' : `${angleText(t.net, v)} ${side(t.net)}`;
  if (hi > lo) { list.push(['Turn from A to B', net]); if (t.all - Math.abs(t.net) > .01) list.push(['All turns from A to B', angleText(t.all, v)]); } list.push(['Smallest radius of the line', tight ? `${show(tight.r, v)} ${unitOf(v)}` : 'no bend']); $('bend-out').innerHTML = list.map(([k, x]) => `<div><dt>${esc(k)}</dt><dd>${esc(x)}</dd></div>`).join('');
}
function goTight() {
  if (!curve?.L) return say('Draw a curve first.'); if (curve.r) return say('A circle bends the same at every point.'); const c = curve, corner = cornersOf(c).reduce((m, k) => !m || Math.abs(k.turn) > Math.abs(m.turn) ? k : m, null), t = tightest(c); if (!corner && !t) return say('This line has no bend.'); if ($('bendat').value === 'no') $('bendat').value = 'A';
  setPoint($('bendat').value, clamp((corner || t).s / c.L, 0, 1)); $('pull').value = 0; jt.changed(); say(corner ? `Point ${$('bendat').value} is now on the sharpest corner.` : `Point ${$('bendat').value} is now where the radius is smallest.`);
}
/* Circle that fits the bend, its radius and the direction of the line */
function bendDrawing(v, X, Y, k, text, w, H) {
  if (v.bendat === 'no' || placeOf(v.bendat) === undefined) return ''; const b = bendAt(placeOf(v.bendat) * curve.L), x = X(b.p), y = Y(b.p), f = n => +n.toFixed(2), ray = (dir, len) => `M${f(x - Math.cos(dir) * len[0])} ${f(y + Math.sin(dir) * len[0])}L${f(x + Math.cos(dir) * len[1])} ${f(y - Math.sin(dir) * len[1])}`; let s = '';
  if (b.corner) s = `<path d="${ray(b.corner.a, [0, 80])}${ray(b.corner.b, [0, 80])}" fill="none" stroke="${PLUM}" stroke-width="2" stroke-dasharray="6 5"/>` + text(clamp(x + 18, 40, w - 60), clamp(y - 20, 20, H - 12), `${num(180 - Math.abs(degrees(b.turn)), 1)}°`, 15, 'start', PLUM, 700);
  else { s = `<path d="${ray(b.dir, [80, 80])}" fill="none" stroke="${PLUM}" stroke-width="2"/>`; const r = b.r * k; if (r > 3 && r < 20000) { const n = b.dir + (b.k > 0 ? 1 : -1) * Math.PI / 2, cx = x + Math.cos(n) * r, cy = y - Math.sin(n) * r, spots = pointList().map(([, q]) => find(curve, q * curve.L).p).map(p => P(X(p), Y(p))), label = m => P(clamp(x + Math.cos(n) * m, 60, w - 60), clamp(y - Math.sin(n) * m, 20, H - 12)), free = m => { const q = label(m); return Math.min(60, ...spots.map(p => Math.hypot((p.x - q.x) * .5, p.y - q.y + 5))); }, m = [Math.min(r * .5, 90), 50, 130, 170, -50, -90].reduce((best, m) => free(m) > free(best) + 8 && free(best) < 26 ? m : best), q = label(m); s = `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${PLUM}" fill-opacity=".07" stroke="${PLUM}" stroke-width="2" stroke-dasharray="6 5"/><path d="M${f(x)} ${f(y)}L${f(cx)} ${f(cy)}" stroke="${PLUM}" stroke-width="1.5"/><circle cx="${f(cx)}" cy="${f(cy)}" r="3.5" fill="${PLUM}"/>` + s + `<g stroke="#ffffff" stroke-width="4" paint-order="stroke">${text(q.x, q.y, `R = ${show(b.r, v)}`, 15, 'middle', PLUM, 700)}</g>`; } }
  return `<clipPath id="bend-area"><rect width="${w}" height="${H}"/></clipPath><g clip-path="url(#bend-area)">${s}</g>`;
}
/* Parts of the step by step solution */
function pointSteps(v, add, n, eq) {
  const u = unitOf(v), list = pointList().sort((a, b) => a[1] - b[1]); if (more.length) { add('Between all the points', 'Each part is the distance of the next point minus the distance of the point before it.', {table: [['Point', 'Distance from the start'], list.map(([k, s]) => [k, n(s * curve.L)])]}, {table: [['Part', 'On the curve', 'Straight'], partsOf().map(p => [p.name, n(p.len), n(p.straight)])]}, curve.closed ? 'The last part goes past the start of the line.' : ''); }
  if (v.bendat === 'no' || placeOf(v.bendat) === undefined) return; const k = v.bendat, b = bendAt(placeOf(k) * curve.L), title = `Bend at ${k}`; if (b.corner) return add(title, `There is a corner here. The direction changes from ${n(flatAngle(b.corner.a))}° to ${n(flatAngle(b.corner.b))}°.`, {result: `It turns ${n(Math.abs(degrees(b.turn)))}° to the ${side(b.turn)}`}, `Angle inside the corner = 180° - ${n(Math.abs(degrees(b.turn)))}°`, {result: `Angle = ${n(180 - Math.abs(degrees(b.turn)))}°`});
  const end = b.r === Infinity ? {result: 'The line is straight here, so there is no bend radius'} : {result: `R ${eq(b.r)} ${n(b.r)} ${u}`}; if (curve.r) return add(title, 'A circle bends the same at every point, so the bend radius is its own radius.', end);
  if (v.shape === 'formula') { const f = readFormula(v.fx), one = slope(f.tree).slope, two = slope(readFormula(one).tree).slope, x = b.p.x, g = readFormula(one)(x)[0], h = readFormula(two)(x)[0]; return add(title, 'R = (1 + (y′)²)^(3/2) ÷ |y″|', `y′ = ${one}`, `y″ = ${two}`, `At ${k}, x ${eq(x)} ${n(x)}: y′ ≈ ${n(g)} and y″ ≈ ${n(h)}`, b.r === Infinity ? '' : `R = (1 + ${g < 0 ? `(${n(g)})` : n(g)}²)^(3/2) ÷ ${n(Math.abs(h))}`, end); }
  add(title, 'R = (x′² + y′²)^(3/2) ÷ |x′ × y″ - y′ × x″|, with the speeds of the curve at this point', end);
}
