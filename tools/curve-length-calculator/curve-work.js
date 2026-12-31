/* JoogadTools 1.0.0 */
/* Workshop help for the Curve Length Calculator: bending a pipe, cutting from full pipes, a line beside the curve, weight, holes.
   Uses its curve, file, saved and helpers. Names of the inputs here start with z and a capital letter. */
const CENTRE = Math.PI / 180, short = (x, d = 1) => num(x, d).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

/* ---- Bend a pipe, bar or sheet. Parts are measured to the outside corner, as with a tape. ---- */
function bendPlan(v) {
  const read = (t, what, sign) => { const l = t.split(/[,;\s]+/).filter(Boolean).map(Number); if (!l.length || l.length > 40 || l.some(x => !(sign ? Math.abs(x) > 0 && Math.abs(x) < 170 : x > 0 && x <= 1e6))) throw new Error(`Check ${what}. Write ${sign ? 'angles below 170' : 'numbers above 0'} with commas between them.`); return l; };
  const legs = read(v.zLegs, 'the straight parts'), R = v.zRad, T = v.zThk, K = +v.zKf; let ang = read(v.zAng, 'the bends', true); if (!(R >= 0 && T > 0)) throw new Error('Check the inside radius and the thickness.'); if (ang.length === 1) ang = legs.slice(1).map(() => ang[0]);
  if (legs.length < 2) throw new Error('Write at least two straight parts.'); if (ang.length !== legs.length - 1) throw new Error(`${legs.length} straight parts need ${legs.length - 1} ${legs.length === 2 ? 'bend' : 'bends'}. You wrote ${ang.length}.`);
  const back = ang.map(a => Math.tan(Math.abs(a) * CENTRE / 2) * (R + T)), arc = ang.map(a => Math.abs(a) * CENTRE * (R + K * T)), flatLen = legs.map((l, i) => l - (back[i - 1] || 0) - (back[i] || 0)), low = flatLen.findIndex(x => x < -1e-9); if (low >= 0) throw new Error(`Straight part ${low + 1} is too short for its bends. It needs at least ${short(legs[low] - flatLen[low], 2)}.`);
  let at = 0; const marks = ang.map((a, i) => { const from = at += flatLen[i]; at += arc[i]; return {a, from, to: at}; }); return {legs, ang, flatLen, arc, marks, cut: at + flatLen.at(-1), rn: R + K * T, outside: legs.reduce((a, b) => a + b, 0)};
}
function tellBendPlan(v) {
  let t; const u = unitOf(v), n = x => show(x, v); try { const p = bendPlan(v); t = `Cut this length<b>${n(p.cut)} ${u}</b>${table(['Bend', 'Starts at', 'Ends at'], p.marks.map(m => [`${short(Math.abs(m.a), 2)}°`, n(m.from), n(m.to)]), [1, 2])}The outside parts add up to ${n(p.outside)} ${u}. The bends save ${n(p.outside - p.cut)} ${u}.`; } catch (e) { t = esc(e.message); } $('bendplan').innerHTML = t;
}
function drawBent() { // the middle line of the bent pipe becomes the curve, so it is exactly as long as the cut
  let p; try { p = bendPlan(jt.values()); } catch (e) { return say(e.message); } let x = 0, y = 0, dir = 0, d = 'M0 0'; const go = l => { x += Math.cos(dir) * l; y -= Math.sin(dir) * l; };
  p.legs.forEach((_, i) => { if (p.flatLen[i] > 1e-9) { go(p.flatLen[i]); d += `L${x} ${y}`; } if (i < p.ang.length) { const a = p.ang[i] * CENTRE, m = Math.ceil(Math.abs(a) / .3), s = a / m; for (let k = 0; k < m; k++) { const chord = 2 * p.rn * Math.sin(Math.abs(s) / 2); dir += s / 2; go(chord); dir += s / 2; d += `A${p.rn} ${p.rn} 0 0 ${s > 0 ? 0 : 1} ${x} ${y}`; } } });
  keep(); dropPhoto(); own = readPath(d)[0]; sel = 0; setDrawing(false); choose('curve'); $('pull').value = 0; held = false; jt.changed(); say('This is the middle line of the bent piece. It is as long as the piece you cut.');
}

/* ---- Cut the list from full pipes ---- */
let packKey = '', packed = null;
function cutPlan(v) {
  if (!saved.length) throw new Error('Add curves to the list first. Each one is cut from a full length.'); const full = v.zStk * MM[v.zStkU], saw = v.zKerf; if (!(full > 0)) throw new Error('Check the length of one full pipe.'); if (!(saw >= 0)) throw new Error('Check the width of the saw cut.');
  const items = [], out = []; for (const e of saved) { const twice = saved.some(q => q !== e && q.name === e.name); const s = entrySize(e, v), mm = convert(s.L, s.unit, 'mm'); if (mm === null) out.push(e.name); else for (let i = 0; i < e.count; i++) { if (items.length >= 400) throw new Error('The list has more than 400 pieces. Cut it in two parts.'); items.push({name: twice ? `${e.name}, ${short(mm / MM[v.zStkU], 4)} ${v.zStkU}` : e.name, mm}); } }
  if (!items.length) throw new Error('The curves in the list have no real unit, such as cm.'); const long = items.find(i => i.mm > full + 1e-6); if (long) throw new Error(`${long.name} is longer than one full pipe.`);
  const key = JSON.stringify([items, full, saw, out]); if (key === packKey) return packed; items.sort((a, b) => b.mm - a.mm);
  const total = items.reduce((s, i) => s + i.mm, 0), least = Math.max(Math.ceil((total + items.length * saw) / (full + saw) - 1e-9), items.filter(i => i.mm * 2 + saw > full + 1e-6).length);
  const put = list => { const bins = []; for (const i of list) { let best = null; for (const b of bins) if (b.left - i.mm - saw >= -1e-6 && (!best || b.left < best.left)) best = b; if (!best) { best = {left: full + saw, list: []}; bins.push(best); } best.left -= i.mm + saw; best.list.push(i); } return bins; };
  /* The biggest piece first is mostly best already. Then small changes of the order are tried. */
  let best = put(items), seed = 7; const rnd = n => (seed = seed * 16807 % 2147483647) % n, tries = Math.min(1500, 6e6 / items.length ** 2 | 0); for (let t = 0, order = [...items]; t < tries && best.length > least; t++) { const next = [...order]; for (let k = 0; k <= t % 4; k++) { const a = rnd(next.length), b = rnd(next.length); [next[a], next[b]] = [next[b], next[a]]; } const b = put(next); if (b.length <= best.length) { best = b; order = next; } }
  const groups = new Map(); for (const b of best) { const names = new Map(); for (const i of b.list.sort((p, q) => q.mm - p.mm || (p.name < q.name ? -1 : 1))) names.set(i.name, (names.get(i.name) || 0) + 1); const word = [...names].map(([n, k]) => k > 1 ? `${k} × ${n}` : n).join(', '), left = Math.max(0, b.left - saw), g = groups.get(word + left.toFixed(3)); if (g) g.times++; else groups.set(word + left.toFixed(3), {times: 1, word, left}); }
  packKey = key; return packed = {bins: best.length, least, groups: [...groups.values()], waste: best.length * full - total, total, full, pieces: items.length, out};
}
function tellCuts(v) {
  let t; try { const p = cutPlan(v), k = MM[v.zStkU], n = x => short(x / k, 3); t = `${p.pieces} ${p.pieces === 1 ? 'piece' : 'pieces'} need<b>${p.bins} full ${p.bins === 1 ? 'pipe' : 'pipes'}</b>${p.bins === p.least ? 'Fewer is not possible.' : `Perhaps ${p.least} could do, but no such way was found.`} ${short(p.waste / p.bins / p.full * 100)}% is left over.<div class="wide">${table(['Pipes', 'Cut from each', `Left, ${v.zStkU}`], p.groups.map(g => [g.times, g.word, n(g.left)]), [2])}</div>${p.out.length ? `${p.out.length} in the list have no real unit and are left out.` : ''}`; } catch (e) { t = esc(e.message); } $('cutplan').innerHTML = t;
}
const cutsFile = v => { const p = cutPlan(v); return sheetFile(['Pipes', 'Cut from each', `Left over (${v.zStkU})`], [...p.groups.map(g => [g.times, safeCell(g.word), String(+(g.left / MM[v.zStkU]).toFixed(4))]), [p.bins, 'Full pipes in all', '']]); };

/* ---- A line beside the curve, at the same distance everywhere ---- */
/* Every point is moved sideways. Where the moved line crosses itself it is cut, and only parts that keep the full distance stay. */
function besideLine(c, d, left) {
  const raw = [], src = [], sgn = left ? 1 : -1, put = (p, a) => raw.push(P(p.x + Math.sin(a) * d * sgn, p.y - Math.cos(a) * d * sgn)), way = (p, t) => { const q = p.d(clamp(t, 1e-6, 1 - 1e-6)); return Math.atan2(q.y, q.x); };
  const join = (p, a, b) => { let t = b - a; while (t > Math.PI) t -= TAU; while (t <= -Math.PI) t += TAU; if (t * sgn > 1e-4) { const m = Math.ceil(Math.abs(t) / .06); for (let i = 1; i < m; i++) put(p, a + t * i / m); } };
  c.pieces.forEach((p, i) => { const m = p.straight ? 1 : clamp(Math.round(1400 * p.len / c.L), 8, 400); for (let k = 0; k <= m; k++) { const q = p.at(k / m); put(q, way(p, k / m)); if (k || !i) src.push(q); } const next = c.pieces[i + 1] || (c.closed ? c.pieces[0] : null); if (next) join(p.at(1), way(p, 1), way(next, 0)); }); if (c.closed) raw.push({...raw[0]});
  const N = raw.length - 1, hits = Array.from({length: N}, () => []); let id = 0;
  for (let i = 0; i < N; i++) { const a = raw[i], b = raw[i + 1], x0 = Math.min(a.x, b.x), x1 = Math.max(a.x, b.x), y0 = Math.min(a.y, b.y), y1 = Math.max(a.y, b.y); for (let j = i + 2; j < N; j++) { if (c.closed && !i && j === N - 1) continue; const p = raw[j], q = raw[j + 1]; if (p.x < x0 && q.x < x0 || p.x > x1 && q.x > x1 || p.y < y0 && q.y < y0 || p.y > y1 && q.y > y1) continue; const ux = b.x - a.x, uy = b.y - a.y, wx = q.x - p.x, wy = q.y - p.y, det = ux * wy - uy * wx; if (!det) continue; const s = ((p.x - a.x) * wy - (p.y - a.y) * wx) / det, t = ((p.x - a.x) * uy - (p.y - a.y) * ux) / det; if (s < 0 || s >= 1 || t < 0 || t >= 1) continue; const at = P(a.x + ux * s, a.y + uy * s); id++; hits[i].push({t: s, at, id}); hits[j].push({t, at, id}); } }
  const parts = []; let now = {from: 0, pts: [raw[0]]}; for (let i = 0; i < N; i++) { for (const h of hits[i].sort((a, b) => a.t - b.t)) { now.pts.push(h.at); now.to = h.id; parts.push(now); now = {from: h.id, pts: [h.at]}; } now.pts.push(raw[i + 1]); } now.to = c.closed ? 0 : -1; parts.push(now);
  if (c.closed && parts.length > 1) { const z = parts.pop(); parts[0] = {from: z.from, to: parts[0].to, pts: [...z.pts, ...parts[0].pts.slice(1)]}; }
  const long = l => l.reduce((s, p, i) => i ? s + far(l[i - 1], p) : 0, 0), gap = p => { let m = Infinity; const n = src.length; for (let i = 1; i < n; i++) { const a = src[i - 1], b = src[i], x = b.x - a.x, y = b.y - a.y, t = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1), g = Math.hypot(a.x + x * t - p.x, a.y + y * t - p.y); if (g < m) m = g; } return m; }, half = (l, f) => { let s = long(l) * f; for (let i = 1; i < l.length; i++) { const e = far(l[i - 1], l[i]); if (s <= e) return mix(l[i - 1], l[i], e ? s / e : 0); s -= e; } return l.at(-1); };
  const good = parts.filter(p => long(p.pts) > 1e-9 * c.L && [.25, .5, .75].every(f => gap(half(p.pts, f)) > d * .998 - 1e-6 * c.L)), rings = [];
  while (good.length) { let r = good.shift(), start = r.from, closed = false; const pts = [...r.pts]; for (;;) { if (r.to === start && (c.closed || r.to > 0)) { closed = true; break; } const k = good.findIndex(p => p.from === r.to && r.to > 0); if (k < 0) break; r = good.splice(k, 1)[0]; pts.push(...r.pts.slice(1)); } const L = long(pts); if (L > .02 * d) rings.push({pts, closed, L}); }
  return rings;
}
function besideOf(v) {
  if (v.zOff === 'no' || !curve?.L || !(v.zOffD > 0) || v.pull) return []; const key = `${v.zOff} ${v.zOffD}`; if (curve.beside?.key === key) return curve.beside.list; let turn = 0; if (curve.closed) for (let i = 1; i < samples.length; i++) turn += samples[i - 1].p.x * samples[i].p.y - samples[i].p.x * samples[i - 1].p.y;
  const outLeft = !curve.closed || turn > 0, list = []; if (v.zOff !== 'in') list.push(...besideLine(curve, v.zOffD, outLeft).map(r => ({...r, side: 'out'}))); if (v.zOff !== 'out') list.push(...besideLine(curve, v.zOffD, !outLeft).map(r => ({...r, side: 'in'}))); curve.beside = {key, list}; return list;
}
const ringSize = l => Math.abs(l.reduce((s, p, i) => { const q = l[(i + 1) % l.length]; return s + (p.x - l[0].x) * (q.y - l[0].y) - (q.x - l[0].x) * (p.y - l[0].y); }, 0)) / 2;
const besideRows = v => besideOf(v).map(r => [`${curve.closed ? r.side === 'out' ? 'Outside line' : 'Inside line' : r.side === 'out' ? 'Left line' : 'Right line'}`, `${show(r.L, v)} ${unitOf(v)}`]);
function tellBeside(v) {
  $('zOffD').closest('label').hidden = v.zOff === 'no'; $('beside').hidden = v.zOff === 'no'; if (v.zOff === 'no' || !curve?.L) return; const l = besideOf(v), u = unitOf(v); $('beside').innerHTML = !(v.zOffD > 0) ? 'Use a distance above 0.' : !l.length ? 'There is no room for a line at this distance.' : besideRows(v).map(([k, t], i) => `${k}<b>${esc(t)}</b>${l[i].closed ? `${esc(show(ringSize(l[i].pts), v))} ${esc(square(v))} inside it` : ''}`).join('<br>');
}

/* ---- Holes inside a closed line of the file ---- */
function nest() {
  if (file.nest) return file.nest; const all = file.lines.map((l, i) => { if (!l.line.closed || crosses(l.dots.filter((_, k) => l.dots.length < 300 || k % Math.ceil(l.dots.length / 300) === 0))) return null; const x = l.dots.map(p => p.x), y = l.dots.map(p => p.y); return {i, dots: l.dots, area: ringArea({pieces: ofLine(l.line).map(p => p)}), x0: Math.min(...x), x1: Math.max(...x), y0: Math.min(...y), y1: Math.max(...y)}; });
  const within = (p, l) => { let on = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j]; if (a.y > p.y !== b.y > p.y && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) on = !on; } return on; };
  const inside = all.map(a => a ? all.filter(b => b && b !== a && b.area > a.area * 1.000001 && a.x0 >= b.x0 && a.x1 <= b.x1 && a.y0 >= b.y0 && a.y1 <= b.y1 && [0, .33, .66].filter(f => within(a.dots[Math.floor(f * a.dots.length)], b.dots)).length > 1).map(b => b.i) : []); return file.nest = {all, inside}; // inside[i] = the lines around line i
}
/* Holes are taken away, and an island in a hole is counted again. Lines without a tick do not count. */
function netArea(v) {
  if (v.shape !== 'file' || !file) return null; const {all, inside} = nest(), on = i => file.lines[i].on, s = fileScale(v) ** 2, at = file.at; let one = null, holes = 0; if (all[at]) { one = all[at].area; all.forEach((a, i) => { if (!a || i === at || !on(i) || !inside[i].includes(at)) return; const deep = inside[i].filter(j => j === at || on(j) && inside[j].includes(at)).length; one += deep % 2 ? -a.area : a.area; if (deep === 1) holes++; }); }
  let sum = 0, n = 0; all.forEach((a, i) => { if (!a || !on(i)) return; n++; sum += inside[i].filter(on).length % 2 ? -a.area : a.area; }); return {one: one === null ? null : one * s, holes, all: sum * s, n};
}
const holeRows = v => { const a = netArea(v); if (!a) return []; const t = x => `${show(x, v)} ${square(v)}`; return [...(a.holes ? [[`Area without ${a.holes === 1 ? 'the hole' : `${a.holes} holes`}`, t(a.one)]] : []), ...(a.n > 1 ? [['All ticked shapes, area', t(a.all)]] : [])]; };

/* ---- Weight ---- */
const METALS = [['7.85', 'Steel'], ['8', 'Stainless steel'], ['2.7', 'Aluminium'], ['8.96', 'Copper'], ['8.5', 'Brass'], ['1.4', 'PVC'], ['1.19', 'Acrylic'], ['2.5', 'Glass'], ['0.6', 'Plywood'], ['own', 'Another material']];
function weigh(v) {
  if (v.zKind === 'no') return null; const k = MM[v.unit], t = v.zT, d = v.zD, w = v.zW, rho = v.zMat === 'own' ? v.zDen : +v.zMat, want = (x, what) => { if (!(x > 0)) throw new Error(`Check ${what}. Use a number above 0.`); }; if (!k) throw new Error('Choose a real unit first, such as cm.'); if (!curve?.L) throw new Error('There is no curve yet.'); if (v.shape === 'curve' && pic && !pic.set) throw new Error('Set the scale of the photo first.'); want(rho, 'the weight of 1 cm³'); let face = null, vol;
  if (v.zKind === 'sheet') { want(t, 'the thickness'); const a = areaOf(v), net = netArea(v)?.one ?? a?.value; if (!curve.closed || !net) throw new Error('A cut out sheet needs a closed curve that does not cross itself.'); if (!(v.qty > 0 && v.waste >= 0)) throw new Error('Check the pieces and the wastage in Cost.'); face = net * k * k * v.qty * (1 + v.waste / 100); vol = face * t; }
  else { const m = costOf(v); if (m.err) throw new Error(m.err); const L = m.need * k; if (v.zKind === 'strip') { want(w, 'the width'); want(t, 'the thickness'); face = L * w; vol = face * t; } else { want(d, 'the outside diameter'); if (v.zKind === 'pipe') { want(t, 'the wall'); if (2 * t >= d) throw new Error('The wall is too thick for this diameter.'); } vol = L * Math.PI * (v.zKind === 'bar' ? d * d / 4 : (d - t) * t); } }
  return {kg: vol / 1000 * rho / 1000, face};
}
const kilos = kg => kg < 1 ? `${num(kg * 1000, 1)} g` : `${num(kg, 3)} kg`, weightRows = v => { try { const w = weigh(v); return w ? [['Weight', kilos(w.kg)]] : []; } catch { return []; } };
function tellWeight(v) {
  const k = v.zKind, set = (id, on) => { $(id).closest('label').hidden = !on; }; set('zW', k === 'strip'); set('zD', k === 'bar' || k === 'pipe'); set('zT', k !== 'no' && k !== 'bar'); set('zMat', k !== 'no'); set('zDen', k !== 'no' && v.zMat === 'own'); $('weight').hidden = k === 'no'; if (k === 'no') return;
  let t; try { const w = weigh(v); t = `${k === 'sheet' ? `For ${short(v.qty, 2)} ${v.qty === 1 ? 'piece' : 'pieces'}` : 'For the length counted in Cost'}<b>${kilos(w.kg)}</b>${w.face ? `One side of it is ${num(w.face / 1e6, 4)} m².` : ''}`; } catch (e) { t = esc(e.message); } $('weight').innerHTML = t;
}
function tellWork(v) { tellBendPlan(v); tellCuts(v); tellBeside(v); tellWeight(v); }
