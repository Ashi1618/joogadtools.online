/* JoogadTools 1.0.0 */
/* Reads a formula in x, such as 2x^2 + sin(x). Nothing is run as code: the text becomes small functions that
   return [value, slope] together, so the slope is exact. readFormula() throws an Error with advice when the text is wrong. */
const FORMULA_FN = {
  sin: ([v, d]) => [Math.sin(v), Math.cos(v) * d], cos: ([v, d]) => [Math.cos(v), -Math.sin(v) * d], tan: ([v, d]) => [Math.tan(v), d / Math.cos(v) ** 2],
  asin: ([v, d]) => [Math.asin(v), d / Math.sqrt(1 - v * v)], acos: ([v, d]) => [Math.acos(v), -d / Math.sqrt(1 - v * v)], atan: ([v, d]) => [Math.atan(v), d / (1 + v * v)],
  sinh: ([v, d]) => [Math.sinh(v), Math.cosh(v) * d], cosh: ([v, d]) => [Math.cosh(v), Math.sinh(v) * d], tanh: ([v, d]) => [Math.tanh(v), d / Math.cosh(v) ** 2],
  sqrt: ([v, d]) => [Math.sqrt(v), d ? d / (2 * Math.sqrt(v)) : 0], cbrt: ([v, d]) => [Math.cbrt(v), d ? d / (3 * Math.cbrt(v) ** 2) : 0], abs: ([v, d]) => [Math.abs(v), Math.sign(v) * d],
  exp: ([v, d]) => [Math.exp(v), Math.exp(v) * d], ln: ([v, d]) => [v > 0 ? Math.log(v) : NaN, d / v], log: ([v, d]) => [v > 0 ? Math.log10(v) : NaN, d / v / Math.LN10]
};
function readFormula(text) {
  const src = text.toLowerCase().replace(/^\s*(y|f\s*\(\s*x\s*\))\s*=/, '').replace(/\*\*/g, '^').replace(/²/g, '^2').replace(/³/g, '^3').replace(/[×·]/g, '*').replace(/÷/g, '/').replace(/[−–]/g, '-').replace(/√\s*(x|[\d.]+)/g, 'sqrt($1)').replace(/√/g, 'sqrt').replace(/π/g, 'pi');
  const list = [], rx = /\s*(?:((?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)|(asin|acos|atan|sinh|cosh|tanh|sin|cos|tan|sqrt|cbrt|abs|exp|ln|log|pi|e|x)|([-+*/^()]))/y;
  for (let at = 0; src.slice(at).trim();) { rx.lastIndex = at; const m = rx.exec(src); if (!m) throw new Error(`“${src.slice(at).trim()[0]}” is not known here. Use x, numbers, + - * / ^, brackets and names such as sin, sqrt or abs.`); list.push(m[1] !== undefined ? +m[1] : m[2] || m[3]); at = rx.lastIndex; }
  if (!list.length) throw new Error('Type a formula, such as x^2.');
  let i = 0; const keep = (f, tree) => Object.assign(f, {tree}), next = () => list[i], // tree = the formula as nested lists, for the step by step solution
    eat = c => next() === c && ++i;
  function sum() { let a = term(); for (;;) { const p = a; if (eat('+')) { const q = term(); a = keep(x => { const u = p(x), w = q(x); return [u[0] + w[0], u[1] + w[1]]; }, ['+', p.tree, q.tree]); } else if (eat('-')) { const q = term(); a = keep(x => { const u = p(x), w = q(x); return [u[0] - w[0], u[1] - w[1]]; }, ['-', p.tree, q.tree]); } else return a; } }
  const times = (p, q) => keep(x => { const u = p(x), w = q(x); return [u[0] * w[0], u[1] * w[0] + u[0] * w[1]]; }, ['*', p.tree, q.tree]);
  function term() { let a = signed(); for (;;) { const p = a, n = next(); if (eat('*')) a = times(p, signed()); else if (eat('/')) { const q = signed(); a = keep(x => { const u = p(x), w = q(x); return [u[0] / w[0], (u[1] * w[0] - u[0] * w[1]) / (w[0] * w[0])]; }, ['/', p.tree, q.tree]); } else if (typeof n === 'number' && typeof list[i - 1] === 'number') throw new Error(`Put a sign between ${list[i - 1]} and ${n}.`); else if (n !== undefined && (typeof n === 'number' || /^[a-z(]/.test(n))) a = times(p, power()); else return a; } }
  function signed() { if (eat('-')) { const p = signed(); return keep(x => { const u = p(x); return [-u[0], -u[1]]; }, ['neg', p.tree]); } if (eat('+')) return signed(); return power(); }
  function power() { const p = atom(); if (!eat('^')) return p; const q = signed(); return keep(x => { const [u, a] = p(x), [w, b] = q(x), v = u ** w; return [v, (a && w ? w * u ** (w - 1) * a : 0) + (b ? v * Math.log(u) * b : 0)]; }, ['^', p.tree, q.tree]); }
  function atom() {
    const t = next(); i++; if (typeof t === 'number') return keep(() => [t, 0], t); if (t === 'x') return keep(x => [x, 1], t); if (t === 'pi') return keep(() => [Math.PI, 0], t); if (t === 'e') return keep(() => [Math.E, 0], t);
    if (FORMULA_FN[t]) { if (next() !== '(') throw new Error(`Put brackets after ${t}, such as ${t}(x).`); const p = atom(), f = FORMULA_FN[t]; return keep(x => f(p(x)), [t, p.tree]); }
    if (t === '(') { const p = sum(); if (!eat(')')) throw new Error('A closing bracket is missing.'); return p; }
    throw new Error(t === undefined ? 'The formula is not finished.' : `“${t}” is in the wrong place.`);
  }
  const f = sum(); if (i < list.length) throw new Error(`“${next()}” is in the wrong place.`); return f;
}
/* A fixed number, such as 2pi or 3/4 */
function readNumber(text, label) { let n; try { n = readFormula(text)(NaN)[0]; } catch { n = NaN; } if (!Number.isFinite(n) || Math.abs(n) > 1e6) throw new Error(`Check ${label}. Use a number, such as 4, -2.5 or 2pi.`); return n; }

/* Cuts the curve y = f(x) into pieces that are short enough for exact sums. Steep places get more pieces. */
function formulaPieces(f, from, to) {
  const GXF = [0, .5384693101056831, .9061798459386640], GWF = [.5688888888888889, .4786286704993665, .2369268850561891], len = (a, b) => { const m = (a + b) / 2, h = (b - a) / 2; let s = 0; for (let i = 0; i < 3; i++) for (const k of i ? [-1, 1] : [1]) { const [y, d] = f(m + k * h * GXF[i]); s += Number.isFinite(y) ? GWF[i] * Math.hypot(1, d) : NaN; } return s * h; };
  const span = to - from, tiny = span * 1e-12, y = x => { let v = f(x)[0]; if (!Number.isFinite(v)) { const a = f(Math.min(to, x + tiny))[0]; v = Number.isFinite(a) ? a : f(Math.max(from, x - tiny))[0]; } return v; }, out = [], START = 32; let rough = span;
  for (let i = 0; i < START; i++) { const s = len(from + span * i / START, from + span * (i + 1) / START); if (Number.isFinite(s)) rough += s; }
  const near = x => Math.abs(x) < span * 1e-9 ? 0 : +x.toPrecision(4), gap = x => new Error(`This formula has no value, or the curve breaks, near x = ${near(x)}. Choose a range without that place.`);
  const cut = (a, b, whole, deep) => {
    const m = (a + b) / 2, p = len(a, m), q = len(m, b), miss = Math.abs(whole - p - q);
    if (miss <= 1e-11 * rough || deep >= 42 && miss < 1e-4 * rough) { const ya = y(a), yb = y(b); if (!(Math.hypot(b - a, yb - ya) <= (p + q) * 1.000001 + 1e-6 * rough)) { let l = a, r = b; for (let k = 0; k < 45; k++) { const c = (l + r) / 2, yc = y(c); if (Math.abs(yc - y(l)) > Math.abs(y(r) - yc)) r = c; else l = c; } throw gap(r); } if (out.length >= 4000) throw new Error(`This curve has too many waves, or breaks, near x = ${near(a)}. Choose a shorter range.`); out.push({n: 2, seg: 4, at: t => { const x = a + (b - a) * t; return P(x, -y(x)); }, d: t => P(b - a, -f(a + (b - a) * t)[1] * (b - a))}); return; }
    if (deep >= 42) throw gap(a); cut(a, m, p, deep + 1); cut(m, b, q, deep + 1);
  };
  for (let i = 0; i < START; i++) { const a = from + span * i / START, b = from + span * (i + 1) / START; cut(a, b, len(a, b), 0); } if (!(rough < 1e9)) throw new Error('This curve gets too tall. Choose a shorter range.'); return out;
}
