/* JoogadTools 1.0.0 */
/* Areas and the step by step solution for the Curve Length Calculator. Uses its curve, A, B and helpers. */

/* ---- Slope of a formula as text. Works on the tree that readFormula() keeps in f.tree. ---- */
const slope = (() => {
  const num = t => typeof t === 'number', hasX = t => t === 'x' || Array.isArray(t) && t.slice(1).some(hasX), int = Number.isInteger, gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a || 1; }, same = (a, b) => JSON.stringify(a) === JSON.stringify(b), is = (t, k) => Array.isArray(t) && t[0] === k;
  const part = t => num(t) ? [t, 1] : is(t, '*') && num(t[1]) ? [t[1], t[2]] : is(t, 'neg') ? [-1, t[1]] : [1, t];
  const below = t => part(t)[0] < 0 || is(t, '/') && below(t[1]), ratio = t => num(t) && int(t) ? [t, 1] : is(t, '/') && int(t[1]) && int(t[2]) ? [t[1], t[2]] : is(t, 'neg') && ratio(t[1]) ? [-ratio(t[1])[0], ratio(t[1])[1]] : null, both = (a, b, s) => { const p = ratio(a), q = ratio(b); return p && q && (p[1] > 1 || q[1] > 1) ? div(p[0] * q[1] + s * q[0] * p[1], p[1] * q[1]) : null; };
  const neg = a => num(a) ? -a : is(a, 'neg') ? a[1] : is(a, '*') && num(a[1]) ? mul(-a[1], a[2]) : is(a, '/') ? ['/', neg(a[1]), a[2]] : is(a, '-') ? sub(a[2], a[1]) : ['neg', a];
  const add = (a, b) => num(a) && num(b) ? a + b : a === 0 ? b : b === 0 ? a : both(a, b, 1) ?? (below(b) ? sub(a, neg(b)) : ['+', a, b]);
  const sub = (a, b) => num(a) && num(b) ? a - b : b === 0 ? a : a === 0 ? neg(b) : same(a, b) ? 0 : both(a, b, -1) ?? (below(b) ? add(a, neg(b)) : ['-', a, b]);
  function mul(a, b) {
    if (num(a) && num(b)) return a * b; if (a === 0 || b === 0) return 0; if (a === 1) return b; if (b === 1) return a; if (num(b)) return mul(b, a); if (a === -1) return neg(b); if (is(a, 'neg')) return neg(mul(a[1], b)); if (is(b, 'neg')) return neg(mul(a, b[1]));
    if (num(a) && is(b, '*') && num(b[1])) return mul(a * b[1], b[2]); if (!num(a) && is(a, '*') && num(a[1])) return mul(a[1], mul(a[2], b)); if (!num(a) && is(b, '*') && num(b[1])) return mul(b[1], mul(a, b[2])); if (is(a, '/')) return div(mul(a[1], b), a[2]); if (is(b, '/')) return div(mul(a, b[1]), b[2]); return same(a, b) ? pow(a, 2) : ['*', a, b];
  }
  function div(a, b) {
    if (a === 0) return 0; if (b === 1) return a; if (is(a, '/')) return div(a[1], mul(a[2], b)); if (same(a, b)) return 1; const [n, z] = part(a), [m, w] = part(b); if (!int(n) || !int(m)) return ['/', a, b];
    const g = gcd(n, m) * Math.sign(m), p = mul(n / g, z), q = mul(m / g, w); return q === 1 ? p : ['/', p, q];
  }
  const pow = (a, b) => b === 0 ? 1 : b === 1 ? a : num(a) && int(a) && int(b) && b > 0 ? a ** b : ['^', a, b];
  const FN = {sin: (u, d) => mul(['cos', u], d), cos: (u, d) => neg(mul(['sin', u], d)), tan: (u, d) => div(d, pow(['cos', u], 2)), sinh: (u, d) => mul(['cosh', u], d), cosh: (u, d) => mul(['sinh', u], d), tanh: (u, d) => div(d, pow(['cosh', u], 2)), asin: (u, d) => div(d, ['sqrt', sub(1, pow(u, 2))]), acos: (u, d) => neg(div(d, ['sqrt', sub(1, pow(u, 2))])), atan: (u, d) => div(d, add(1, pow(u, 2))),
    sqrt: (u, d) => div(d, mul(2, ['sqrt', u])), cbrt: (u, d) => div(d, mul(3, pow(['cbrt', u], 2))), abs: (u, d) => div(mul(u, d), ['abs', u]), exp: (u, d) => mul(['exp', u], d), ln: (u, d) => div(d, u), log: (u, d) => div(d, mul(u, ['ln', 10]))};
  function diff(t) {
    if (!hasX(t)) return 0; if (t === 'x') return 1; const [k, a, b] = t;
    if (k === '+') return add(diff(a), diff(b)); if (k === '-') return sub(diff(a), diff(b)); if (k === 'neg') return neg(diff(a)); if (k === '*') return add(mul(diff(a), b), mul(a, diff(b)));
    if (k === '/') return !hasX(b) ? div(diff(a), b) : !hasX(a) ? neg(div(mul(a, diff(b)), pow(b, 2))) : div(sub(mul(diff(a), b), mul(a, diff(b))), pow(b, 2));
    if (k === '^') return !hasX(b) ? (n => mul(mul(n, pow(a, sub(n, 1))), diff(a)))(is(b, 'neg') && num(b[1]) ? -b[1] : b) : !hasX(a) ? mul(a === 'e' ? t : mul(t, ['ln', a]), diff(b)) : mul(t, add(mul(diff(b), ['ln', a]), div(mul(b, diff(a)), a))); return FN[k](a, diff(a));
  }
  const wrap = (s, on) => on ? `(${s})` : s;
  function text(t, p = 0) {
    if (num(t)) return t < 0 ? wrap('-' + text(-t), p > 1) : String(+t.toPrecision(10)); if (typeof t === 'string') return t === 'pi' ? 'π' : t; const [k, a, b] = t;
    if (k === '+') return wrap(`${text(a, 1)} + ${text(b, 1)}`, p > 1); if (k === '-') return wrap(`${text(a, 1)} - ${text(b, 1.5)}`, p > 1); if (k === 'neg') return wrap('-' + text(a, 2), p > 1);
    if ((k === '*' || k === '/') && below(a)) return wrap('-' + text([k, neg(a), b], 2), p > 1);
    if (k === '*') { const r = text(b, 2); return wrap(num(a) && a > 0 && /^[a-zπ(]/.test(r) ? text(a) + r : `${text(a, 2)} · ${r}`, p > 2); } if (k === '/') return wrap(`${text(a, 2)}/${text(b, 3)}`, p > 2);
    if (k === '^') { const e = text(b, 3.5); return wrap(text(a, 4) + (e === '2' ? '²' : e === '3' ? '³' : '^' + e), p > 3); } return `${k}(${text(a)})`;
  }
  return tree => ({y: text(tree), slope: text(diff(tree))});
})();

/* ---- Areas ---- */
/* Sum of half x dy - y dx along the line. Places are counted from the start, so a far away line loses no digits. */
function ringArea(c) {
  if (!c.pieces.length) return 0; const o = c.pieces[0].at(0); let sum = 0;
  for (const p of c.pieces) for (let i = 0; i < p.n; i++) { const h = .5 / p.n, m = (i + .5) / p.n; for (let g = 0; g < 5; g++) { const t = m + h * GX[g], q = p.at(t), d = p.d(t); sum += GW[g] * h * ((q.x - o.x) * d.y - (q.y - o.y) * d.x) / 2; } } return Math.abs(sum);
}
/* Area between y = f(x) and the x line: all = both sides counted, net = above minus below */
function underArea(c) {
  let all = 0, net = 0; const sum = (p, a, b) => { const m = (a + b) / 2, h = (b - a) / 2; let s = 0; for (let g = 0; g < 5; g++) { const t = m + h * GX[g]; s -= GW[g] * h * p.at(t).y * p.d(t).x; } return s; };
  for (const p of c.pieces) for (let i = 0; i < p.n; i++) { const a = i / p.n, b = (i + 1) / p.n, ya = p.at(a).y, yb = p.at(b).y; if (ya * yb < 0) { let l = a, r = b; for (let k = 0; k < 50; k++) { const m = (l + r) / 2; if (p.at(m).y * ya > 0) l = m; else r = m; } const s = sum(p, a, l), t = sum(p, l, b); all += Math.abs(s) + Math.abs(t); net += s + t; } else { const s = sum(p, a, b); all += Math.abs(s); net += s; } } return {all, net};
}
function crosses(list) { // does a closed line cross itself?
  const n = list.length, turn = (a, b, c) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x); for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (!i && j === n - 1) continue; const a = list[i], b = list[i + 1], c = list[j], d = list[(j + 1) % n]; if (turn(a, b, c) * turn(a, b, d) < 0 && turn(c, d, a) * turn(c, d, b) < 0) return true; } return false;
}
/* {label, value} or {label, note}. Kept with the curve, because moving A and B does not change it. */
function areaOf(v) {
  const c = curve; if (c.area !== undefined) return c.area; const s = v.shape; if (isMaths(s) && s !== 'formula' && c.closed && goesAgain(c)) return c.area = {label: 'Area', note: 'The line goes round more than once'}; if (s === 'formula') { const u = underArea(c); return c.area = {label: 'Area to the x line', value: u.all, net: u.net}; }
  if (s === 'arc' && !c.closed) return c.area = {label: 'Sector area', value: c.r * c.L / 2}; if (!c.closed) return c.area = null;
  if ((s === 'curve' || s === 'file' || isMaths(s)) && crosses(samples.filter((_, i) => i % 3 === 0 && i < 720).map(q => q.p))) return c.area = {label: 'Area', note: 'The line crosses itself'}; return c.area = {label: 'Area', value: ringArea(c)};
}
const square = v => unitOf(v) === 'units' ? 'square units' : unitOf(v) + '²', areaRow = v => { const a = areaOf(v); return a ? [[a.label, a.note || `${show(a.value, v)} ${square(v)}`]] : []; };

/* ---- Step by step ---- */
/* Returns parts {title, lines}. A line is text, {result: text} for a result or {table: [head, rows]}. */
function stepsOf(v) {
  const c = curve, u = unitOf(v), u2 = square(v), dec = Math.max(3, v.dec), n = x => { const s = num(Math.abs(x) < .5 / 10 ** dec ? 0 : x, dec); return s.replace(/\.?0+$/, ''); }, eq = x => Math.abs(+x.toFixed(dec) - x) < 1e-9 * Math.max(1, Math.abs(x)) ? '=' : '≈', L = c.L, out = [], add = (title, ...lines) => out.push({title, lines: lines.flat().filter(Boolean)}), res = (t, x, w = u) => ({result: `${t} ${eq(x)} ${n(x)}${w === '°' ? '' : ' '}${w}`.trim()});
  const lo = Math.min(A, B) * L, hi = Math.max(A, B) * L, ab = hi - lo, p = find(c, lo).p, q = find(c, hi).p, straight = far(p, q), area = areaOf(v), K = SHAPES[v.shape], s = v.shape, rad = Math.PI / 180;
  const simpson = (g, a, b, parts = 8) => { const h = (b - a) / parts, x = Array.from({length: parts + 1}, (_, i) => a + i * h), y = x.map(g), w = x.map((_, i) => i === 0 || i === parts ? 1 : i % 2 ? 4 : 2); return y.every(Number.isFinite) ? {h, x, y, w, sum: y.reduce((t, k, i) => t + k * w[i], 0), value: y.reduce((t, k, i) => t + k * w[i], 0) * h / 3} : null; };
  const rule = 'Simpson’s rule: cut the range into 8 equal parts, multiply the values by 1, 4, 2, 4, 2, 4, 2, 4, 1, add them, then multiply by h ÷ 3.', close = (x, real) => `${Math.abs(x - real) < .005 * real ? 'This is already very close.' : 'The curve bends too much for only 8 parts.'} With many more parts, as this page does:`;
  if (K.fields) add('What is given', K.fields.map(([id, t]) => `${t} = ${n(v[id])}${COUNTS.includes(id) ? '' : ' ' + u}`));

  if (s === 'circle' || s === 'arc') {
    const r = c.r, g = s === 'arc' ? +v.aa : 360, half = g / 2 * rad;
    if (s === 'circle') add('Length of the circle', 'L = 2 × π × r', `L = 2 × 3.14159 × ${n(r)}`, res('L', L)); else add('Length of the arc', 'L = 2 × π × r × angle ÷ 360', `L = 2 × 3.14159 × ${n(r)} × ${n(g)} ÷ 360`, res('L', L));
    if (s === 'circle') add('Area', 'Area = π × r²', `Area = 3.14159 × ${n(r)}² = 3.14159 × ${n(r * r)}`, res('Area', area.value, u2));
    else { const sec = Math.PI * r * r * g / 360, tri = r * r * Math.sin(g * rad) / 2; add('Sector area', 'The sector is the slice from the centre to the arc.', 'Area = π × r² × angle ÷ 360', `Area = 3.14159 × ${n(r * r)} × ${n(g)} ÷ 360`, res('Sector area', sec, u2)); if (g < 360) add('Chord, height and segment', 'Chord = 2 × r × sin(angle ÷ 2)', `Chord = 2 × ${n(r)} × sin(${n(g / 2)}°)`, res('Chord', 2 * r * Math.sin(half)), 'Height of the arc = r × (1 - cos(angle ÷ 2))', `Height = ${n(r)} × (1 - cos(${n(g / 2)}°))`, res('Height', r * (1 - Math.cos(half))), 'The segment is the part between the chord and the arc. Segment = sector - ½ × r² × sin(angle)', `Segment = ${n(sec)} - ½ × ${n(r * r)} × sin(${n(g)}°)`, res('Segment area', sec - tri, u2)); }
    if (ab > 0) { const t = ab / r; add('From A to B', `On the curve: ${n(hi)} - ${n(lo)}`, res('A to B', ab), `Angle = A to B ÷ r = ${n(ab)} ÷ ${n(r)} ${eq(t)} ${n(t)} radians`, `In degrees: ${n(t)} × 180 ÷ π`, res('Angle', t / rad, '°'), `Straight distance = 2 × r × sin(angle ÷ 2) = 2 × ${n(r)} × sin(${n(t / rad / 2)}°)`, res('Straight', straight), 'Slice from the centre between A and B = ½ × r × A to B', res('Slice', r * ab / 2, u2)); }
  } else if (s === 'square') { add('Length all around', 'L = 4 × side', `L = 4 × ${n(v.qs)}`, res('L', L)); add('Area', 'Area = side × side', `Area = ${n(v.qs)} × ${n(v.qs)}`, res('Area', area.value, u2)); }
  else if (s === 'rect') { add('Length all around', 'L = 2 × (width + height)', `L = 2 × (${n(v.rw)} + ${n(v.rh)}) = 2 × ${n(v.rw + v.rh)}`, res('L', L)); add('Area', 'Area = width × height', `Area = ${n(v.rw)} × ${n(v.rh)}`, res('Area', area.value, u2)); }
  else if (s === 'triangle') { const h = L / 2, d = [v.ta, v.tb, v.tc]; add('Length all around', 'L = a + b + c', `L = ${d.map(n).join(' + ')}`, res('L', L)); add('Area by Heron’s formula', 's = L ÷ 2', `s = ${n(L)} ÷ 2 ${eq(h)} ${n(h)}`, 'Area = √(s × (s - a) × (s - b) × (s - c))', `Area = √(${n(h)} × ${d.map(x => n(h - x)).join(' × ')})`, `Area = √${n(h * d.reduce((t, x) => t * (h - x), 1))}`, res('Area', area.value, u2)); }
  else if (s === 'polygon') { const m = v.pn, e = v.ps; add('Length all around', 'L = number of sides × one side', `L = ${n(m)} × ${n(e)}`, res('L', L)); add('Area', 'Area = n × side² ÷ (4 × tan(180° ÷ n))', `Area = ${n(m)} × ${n(e * e)} ÷ (4 × tan(${n(180 / m)}°))`, `Area = ${n(m * e * e)} ÷ ${n(4 * Math.tan(Math.PI / m))}`, res('Area', area.value, u2)); }
  else if (s === 'star') { const m = v.sn, R = v.so, r = v.si, a = 180 / m; add('One edge', 'The centre, a tip and the next inner corner make a triangle. Its angle at the centre is 180° ÷ tips.', `Angle = 180° ÷ ${n(m)} ${eq(a)} ${n(a)}°`, 'Edge = √(R² + r² - 2 × R × r × cos(angle))', `Edge = √(${n(R * R)} + ${n(r * r)} - 2 × ${n(R)} × ${n(r)} × cos(${n(a)}°))`, res('Edge', L / 2 / m)); add('Length all around', 'L = 2 × tips × edge', `L = 2 × ${n(m)} × ${n(L / 2 / m)}`, res('L', L)); add('Area', 'Area = tips × R × r × sin(angle)', `Area = ${n(m)} × ${n(R)} × ${n(r)} × sin(${n(a)}°)`, res('Area', area.value, u2)); }
  else if (s === 'ellipse') {
    const a = v.ea, b = v.eb, g = t => Math.hypot(a * Math.sin(t), b * Math.cos(t)), k = simpson(g, 0, Math.PI / 2); add('Length all around', 'An ellipse has no short exact formula. Its four quarters are equal, so find one quarter and multiply by 4.', `L = 4 × ∫ √(a² sin² t + b² cos² t) dt, from t = 0 to t = π ÷ 2, with a = ${n(a)} and b = ${n(b)}`, rule, {table: [['t', 'Value', 'Times'], k.x.map((x, i) => [n(x), n(k.y[i]), k.w[i]])]}, `Sum = ${n(k.sum)}, h = π ÷ 16 ≈ ${n(k.h)}`, `One quarter = ${n(k.h)} ÷ 3 × ${n(k.sum)} ≈ ${n(k.value)}`, `L ≈ 4 × ${n(k.value)} ≈ ${n(4 * k.value)} ${u}`, close(4 * k.value, L), res('L', L));
    add('Area', 'Area = π × a × b', `Area = 3.14159 × ${n(a)} × ${n(b)}`, res('Area', area.value, u2));
  } else if (s === 'wave') {
    const h = v.wh, l = v.wl, w = v.wn, m = TAU * h / l, k = simpson(x => Math.hypot(1, m * Math.cos(TAU * x / l)), 0, l / 4), whole = Math.abs(w * 4 - Math.round(w * 4)) < 1e-9; add('Slope of the wave', 'y = h × sin(2πx ÷ λ), where h is the height and λ is the length of one wave', 'y′ = (2πh ÷ λ) × cos(2πx ÷ λ)', `2πh ÷ λ = 2 × 3.14159 × ${n(h)} ÷ ${n(l)} ≈ ${n(m)}`);
    add('Length', 'L = ∫ √(1 + (y′)²) dx', ...(whole ? [`Each quarter of a wave has the same length, so find one quarter, from x = 0 to x = ${n(l / 4)}.`, rule, {table: [['x', '√(1 + (y′)²)', 'Times'], k.x.map((x, i) => [n(x), n(k.y[i]), k.w[i]])]}, `Sum = ${n(k.sum)}, h = ${n(k.h)}`, `One quarter = ${n(k.h)} ÷ 3 × ${n(k.sum)} ≈ ${n(k.value)}`, `There are ${n(w)} × 4 = ${n(4 * w)} quarters: L ≈ ${n(4 * w)} × ${n(k.value)} ≈ ${n(4 * w * k.value)} ${u}`, close(4 * w * k.value, L)] : [`Add it from x = 0 to x = ${n(w)} × ${n(l)} = ${n(w * l)}, in many small parts.`]), res('L', L));
  } else if (s === 'spiral') {
    const r0 = v.gs, g = v.gg, k = g / TAU, r1 = r0 + g * v.gn, F = r => (r * Math.hypot(r, k) + k * k * Math.log(r + Math.hypot(r, k))) / 2; add('Radius', 'The radius grows by the gap in each turn: r = start + k × θ, with k = gap ÷ 2π', `k = ${n(g)} ÷ 6.28319 ≈ ${n(k)}`, `End radius = ${n(r0)} + ${n(v.gn)} × ${n(g)} = ${n(r1)}`);
    add('Length', 'L = ∫ √(r² + k²) dθ = (F(end) - F(start)) ÷ k', 'F(r) = ½ × (r × √(r² + k²) + k² × ln(r + √(r² + k²)))', `F(${n(r1)}) ≈ ${n(F(r1))}`, `F(${n(r0)}) ≈ ${n(F(r0))}`, `L = (${n(F(r1))} - ${n(F(r0))}) ÷ ${n(k)}`, res('L', L));
  } else if (s === 'formula') {
    const f = readFormula(v.fx), a = readNumber(v.fa), b = readNumber(v.fb), w = slope(f.tree), k = simpson(x => Math.hypot(1, f(x)[1]), a, b), y = simpson(x => f(x)[0], a, b), cols = k && y; add('What is given', `y = ${w.y}`, `x from ${n(a)} to ${n(b)}`); add('Slope', 'Find how fast y changes with x.', {result: `y′ = ${w.slope}`});
    add('Length', 'L = ∫ √(1 + (y′)²) dx', `L = ∫ √(1 + (${w.slope})²) dx, from x = ${n(a)} to x = ${n(b)}`, ...(cols ? [rule, `h = (${n(b)} - ${a < 0 ? `(${n(a)})` : n(a)}) ÷ 8 = ${n(k.h)}`, {table: [['x', 'y′', '√(1 + (y′)²)', 'Times'], k.x.map((x, i) => [n(x), n(f(x)[1]), n(k.y[i]), k.w[i]])]}, `Sum = ${n(k.sum)}`, `L ≈ ${n(k.h)} ÷ 3 × ${n(k.sum)} ≈ ${n(k.value)} ${u}`, close(k.value, L)] : ['The curve is straight up or has a gap at one of the 8 places, so a short table does not work here. The page adds many small parts instead:']), res('L', L));
    const mixed = area.value - Math.abs(area.net) > 1e-9 * area.value; add('Area between the curve and the x line', 'Area = ∫ y dx', ...(cols ? [`The same 8 parts with the values of y: ${y.y.map(n).join(', ')}`, `∫ y dx ≈ ${n(y.h)} ÷ 3 × ${n(y.sum)} ≈ ${n(y.value)}`] : []), `With many more parts: ∫ y dx ${eq(area.net)} ${n(area.net)} ${u2}`, mixed ? 'Part of the curve is below the x line and counts as minus there. With both sides counted as plus:' : area.net < 0 ? 'The curve is below the x line, so drop the minus sign:' : '', res('Area', area.value, u2));
  } else if (isMaths(s)) timedSteps(v, {add, n, res, simpson, rule, close, u, u2, area, L});
  else {
    const max = 12, o = c.pieces[0].at(0), at = p => `(${n(p.x - o.x)}, ${n(o.y - p.y)})`, line = c.pieces.every(p => p.straight); add('Cut the line into parts', `It has ${c.pieces.length} ${c.pieces.length === 1 ? 'part' : 'parts'}. Places are counted from the start of the line, x to the right and y up.`, 'A straight part is √((x₂ - x₁)² + (y₂ - y₁)²).', line ? '' : 'A curved part is ∫ √(x′(t)² + y′(t)²) dt, added up in 24 short steps.', {table: [['Part', 'From', 'To', 'Length'], c.pieces.slice(0, max).map((p, i) => [`${i + 1}, ${p.straight ? 'straight' : 'curved'}`, at(p.at(0)), at(p.at(1)), n(p.len)])]}, c.pieces.length > max ? `and ${c.pieces.length - max} more parts` : '');
    add('Total length', c.pieces.length > 1 && c.pieces.length <= max ? `L = ${c.pieces.map(p => n(p.len)).join(' + ')}` : 'L = all parts added together', res('L', L));
    if (area) { if (area.note) add('Area', 'The line crosses itself, so it has no single inside. Move the nodes apart to get an area.'); else { const pts = c.pieces.map(p => p.at(0)).map(p => P(p.x - o.x, o.y - p.y)), each = pts.map((p, i) => { const q = pts[(i + 1) % pts.length]; return p.x * q.y - q.x * p.y; }); add('Area', ...(line && pts.length <= max ? ['For corners (x₁, y₁), (x₂, y₂) and so on, add x₁ × y₂ - x₂ × y₁ for every side and take half.', `Sum = ${each.map(x => x < 0 ? `(${n(x)})` : n(x)).join(' + ')} ${eq(each.reduce((a, b) => a + b))} ${n(each.reduce((a, b) => a + b))}`, 'Area = half of it, without a minus sign'] : ['Area = ½ × ∫ (x dy - y dx), added up once around the line']), res('Area', area.value, u2)); } }
  }

  if (ab > 0 && !c.r) { const o = isMaths(s) ? P(0, 0) : c.pieces[0].at(0), a = P(p.x - o.x, o.y - p.y), b = P(q.x - o.x, o.y - q.y), [first, last] = A <= B ? ['A', 'B'] : ['B', 'A']; add('From A to B', `From the start of the line, ${first} is at ${n(lo)} and ${last} is at ${n(hi)}.`, `On the curve: ${n(hi)} - ${n(lo)}`, res('A to B', ab), `${first} is at (${n(a.x)}, ${n(a.y)}) and ${last} is at (${n(b.x)}, ${n(b.y)}).`, `Straight distance = √((${n(b.x)} - ${a.x < 0 ? `(${n(a.x)})` : n(a.x)})² + (${n(b.y)} - ${a.y < 0 ? `(${n(a.y)})` : n(a.y)})²)`, res('Straight', straight), c.closed ? `The other way around: ${n(L)} - ${n(ab)} ${eq(L - ab)} ${n(L - ab)} ${u}` : ''); }
  pointSteps(v, add, n, eq);
  const k = cutsOf(v), m = costOf(v); if (k?.at) { const span = v.cutab ? ab : L; add('Equal parts', v.cutby === 'n' ? `One part = ${n(span)} ÷ ${n(v.cutn)}` : `Number of parts = ${n(span)} ÷ ${n(k.step)}, whole parts only = ${k.full}`, v.cutby === 'n' ? res('One part', k.step) : `Left at the end = ${n(span)} - ${k.full} × ${n(k.step)} ${eq(k.left)} ${n(k.left)} ${u}`); }
  if (m && !m.err && m.rate) add('Cost', `Length needed = ${n(m.one)} × ${n(v.qty)}${v.waste ? ` × (1 + ${n(v.waste)} ÷ 100)` : ''} ${eq(m.need)} ${n(m.need)} ${u}`, m.per !== u ? `In ${m.per}: ${eq(m.big)} ${n(m.big)} ${m.per}` : '', `Cost = ${n(m.big)} × ₹${n(m.rate)}`, {result: `Cost = ${rupees(m.money)}`});
  return out;
}
const STEP_NOTE = 'Numbers are shown rounded. The page counts with more digits, so the last digit can differ by one.';
const stepWarn = v => photoOn(v) && !pic.set ? 'The scale of the photo is not set, so these lengths are not real yet.' : '';
const stepHtml = v => `${stepWarn(v) ? `<p class="hint low">${inLang(stepWarn(v))}</p>` : ''}<ol>${stepsIn(v).map(s => `<li><h3>${esc(s.title)}</h3>${s.lines.map(l => l.result ? `<p class="big">${esc(l.result)}</p>` : l.table ? `<div class="wide">${table(l.table[0], l.table[1])}</div>` : `<p>${esc(l)}</p>`).join('')}</li>`).join('')}</ol><p class="hint">${inLang(STEP_NOTE)}</p>`;
const stepText = v => [inLang(`${SHAPES[v.shape].name}, step by step`), inLang(stepWarn(v)), ...stepsIn(v).flatMap((s, i) => ['', `${i + 1}. ${s.title}`, ...s.lines.flatMap(l => l.result ? [l.result] : l.table ? [l.table[0].join('\t'), ...l.table[1].map(r => r.join('\t'))] : [l])]), '', inLang(STEP_NOTE)].join('\n');

/* ---- The solution as an A4 PDF. Pages are drawn as pictures, so every maths sign looks the same on every device. ---- */
async function stepPdf(v) {
  if (!curve?.L) throw new Error('There is no curve yet.'); const W = 794, H = 1123, M = 56, Z = 2.2, pages = [], font = (size, bold) => `${bold ? 700 : 400} ${size}px "Segoe UI", "Nirmala UI", Arial, sans-serif`; let g, y;
  const page = () => { const c = newCanvas(W * Z, H * Z); g = c.getContext('2d'); g.scale(Z, Z); g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic'; y = M; pages.push(c); }, room = h => { if (y + h > H - M) page(); };
  const wrap = (t, w) => { const list = []; let now = ''; for (let word of t.split(' ')) { while (g.measureText(word).width > w) { let k = word.length - 1; while (k > 1 && g.measureText(word.slice(0, k)).width > w) k--; if (now) { list.push(now); now = ''; } list.push(word.slice(0, k)); word = word.slice(k); } const next = now ? `${now} ${word}` : word; if (g.measureText(next).width > w && now) { list.push(now); now = word; } else now = next; } if (now) list.push(now); return list; };
  const write = (t, size, bold, colour, x = M, gap = 4) => { g.font = font(size, bold); const rows = wrap(t, W - M - x), h = size * 1.42; for (const r of rows) { room(h); g.font = font(size, bold); g.fillStyle = colour; g.fillText(r, x, y + size); y += h; } y += gap; };
  page(); write(inLang(`${SHAPES[v.shape].name}, step by step`), 25, true, INK, M, 8); if (stepWarn(v)) write(inLang(stepWarn(v)), 15, true, HOT);
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(sheet(v)); await im.decode(); const w = W - 2 * M, h = w * 820 / 1200; g.drawImage(im, M, y, w, h); y += h + 20;
  stepsIn(v).forEach((s, i) => {
    room(84); y += 8; write(`${i + 1}. ${s.title}`, 18, true, INK, M, 3); for (const l of s.lines) { if (l.result) write(l.result, 17, true, HOT, M + 22); else if (!l.table) write(l, 15, false, '#1f3a43', M + 22); else { const n = l.table[0].length, each = (W - 2 * M - 22) / n, row = (r, bold) => { room(23); g.font = font(14, bold); g.fillStyle = bold ? INK : '#1f3a43'; r.forEach((t, k) => g.fillText(String(t), M + 22 + k * each, y + 15, each - 8)); g.fillStyle = '#c6d3d6'; g.fillRect(M + 22, y + 21, W - 2 * M - 22, .8); y += 23; }; row(l.table[0], true); l.table[1].forEach(r => row(r)); y += 8; } }
  });
  y += 10; write(inLang(STEP_NOTE), 13, false, '#48656e'); pages.forEach((c, i) => { const k = c.getContext('2d'); k.font = font(12); k.fillStyle = '#48656e'; k.textAlign = 'right'; k.fillText(inLang(`Page ${i + 1} of ${pages.length}`), W - M, H - 26); });
  const parts = [], at = []; let len = 0; const put = d => { const b = typeof d === 'string' ? Uint8Array.from(d, c => c.charCodeAt(0)) : d; parts.push(b); len += b.length; }, obj = (id, head, data) => { at[id] = len; put(`${id} 0 obj\n${head}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`); const s = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
  for (const [i, c] of pages.entries()) { const id = 3 + i * 3, d = new Uint8Array(await (await toBlob(c, 'image/jpeg', .9)).arrayBuffer()); obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /I ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`); obj(id + 1, `<< /Length ${s.length} >>`, s); obj(id + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${d.length} >>`, d); }
  const start = len; put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${at.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`); return new Blob(parts, {type: 'application/pdf'});
}
