/* JoogadTools 1.0.0 */
/* List of curves, other units and the real size PDF for the Curve Length Calculator. Uses its curve, file, pic and helpers. */

/* ---- Other units ---- */
const convert = (n, from, to) => from === to ? n : MM[from] && MM[to] ? n * MM[from] / MM[to] : null, shortNum = x => (+x.toPrecision(5)).toLocaleString('en-IN', {maximumFractionDigits: 8});
function unitRows(v) {
  if (!curve?.L || !MM[v.unit]) return null; const names = ['mm', 'cm', 'm', ...(v.unit === 'km' ? ['km'] : []), 'in', 'ft'], a = areaOf(v), row = (t, n, power) => [t, ...names.map(u => shortNum(n * (MM[v.unit] / MM[u]) ** power))];
  return {names, list: [row('L', curve.L, 1), row('A to B', Math.abs(B - A) * curve.L, 1), ...(a?.value ? [row('Area, square', a.value, 2)] : [])]};
}
function tellUnits(v) { const r = v.others ? unitRows(v) : null; $('other-units').hidden = !r; if (r) $('other-units').innerHTML = table(['', ...r.names], r.list, r.names.map((_, i) => i + 1)); }
const unitText = v => { const r = unitRows(v); return r ? r.list.map(([t, ...n]) => `${t} in other units: ${n.map((x, i) => `${x} ${r.names[i]}`).join(', ')}`) : []; };

/* ---- List of curves ---- */
let saved = [], savedNo = 0; // {name, shape, L, unit, count, values, own, A, B, more, pic, u}
/* A curve drawn on the open photo follows the scale of that photo */
const entrySize = (e, v) => e.pic && e.pic === pic ? {L: e.L * pic.u / e.u, unit: v.unit} : {L: e.L, unit: e.unit};
/* The list is kept in this browser, so it is still there after a refresh. The photo itself is not kept, so its curves are stored at the size they have now. */
const LIST_KEY = 'jt-curves'; let kept = '[]', keepTimer = 0, gone = null; // gone = the list before it was cleared
function storeList() {
  clearTimeout(keepTimer); keepTimer = 0; const text = JSON.stringify(saved.map(e => ({...e, pic: null, u: 1})));
  if (text === kept) return; try { if (saved.length) localStorage.setItem(LIST_KEY, text); else localStorage.removeItem(LIST_KEY); kept = text; } catch { kept = text; say('This browser could not keep the list. Save the table of curves before you close the page.'); }
}
const keepList = () => { if (!keepTimer) keepTimer = setTimeout(storeList, 300); };
function loadList() {
  let list = []; try { const text = localStorage.getItem(LIST_KEY) || '[]'; list = JSON.parse(text); kept = text; } catch { /* storage is off or the list is damaged */ }
  saved = cleanList(list); numberList(); showList();
}
const numberList = () => { savedNo = saved.reduce((m, e) => Math.max(m, +/\((\d+)\)$/.exec(e.name)?.[1] || 0), saved.length); }; // the next new name
addEventListener('pagehide', () => { if (keepTimer) storeList(); });
addEventListener('storage', e => { if (e.key === LIST_KEY && window.jt) { clearTimeout(keepTimer); keepTimer = 0; loadList(); jt.changed(); } }); // changed on another open page
function clearList() { if (gone && !saved.length) { saved = gone; gone = null; } else { if (!saved.length) return; gone = saved; saved = []; } showList(); jt.changed(); }
function listTotal(v) { let sum = 0, out = 0; for (const e of saved) { const s = entrySize(e, v), n = convert(s.L, s.unit, v.unit); if (n === null) out++; else sum += n * e.count; } return {sum, out}; }
function addToList() {
  const v = jt.values(); if (!curve?.L) return say('There is no curve yet.'); if (saved.length >= 100) return say('The list can hold 100 curves.'); if (v.shape === 'curve' && pic && !pic.set) return say('Set the scale of the photo first.');
  const s = v.shape, drawn = s === 'curve' || s === 'file', line = s === 'file' ? copyOf(file.lines[file.at].line) : drawn ? copyOf(own) : null; if (s === 'file') { const k = fileScale(v); mapShape({lines: [line]}, p => P(p.x * k, p.y * k)); } const ids = idsOf(s), onPic = s === 'curve' && pic;
  saved.push({name: `${s === 'file' ? `Line ${file.at + 1}` : SHAPES[s].name} (${++savedNo})`, shape: drawn ? 'curve' : s, L: curve.L, unit: v.unit, count: 1, values: ids.map(id => [id, $(id).value]), own: line, A, B, from: +$('zFrom').value, more: [...more], pic: onPic || null, u: onPic ? pic.u : 1}); showList(); jt.changed();
}
function showList() {
  $('saved').innerHTML = saved.map((e, i) => `<div><input type="text" class="name" maxlength="60" value="${esc(e.name)}" data-name="${i}" aria-label="Name of curve ${i + 1}"><button type="button" data-open="${i}" title="Open this curve again" aria-label="Open ${esc(e.name)} again">Open<span></span></button><input type="number" min="1" step="1" value="${e.count}" data-q="${i}" aria-label="How many of ${esc(e.name)}"><button type="button" data-drop="${i}" aria-label="Remove ${esc(e.name)}">×</button></div>`).join(''); $('saved').hidden = !saved.length; if (saved.length) gone = null; $('clearlist').hidden = !saved.length && !gone; $('clearlist').textContent = saved.length ? 'Clear the list' : 'Bring the list back';
}
function tellList(v) {
  for (const e of saved) if (e.pic && e.pic === pic) { const r = pic.u / e.u; if (r !== 1) mapShape({lines: [e.own]}, p => P(p.x * r, p.y * r)); e.L *= r; e.u = pic.u; e.unit = v.unit; } // so the right size stays when the photo is closed
  keepList();
  $('saved').querySelectorAll('span').forEach((s, i) => { const e = entrySize(saved[i], v), n = convert(e.L, e.unit, v.unit); s.textContent = n === null ? `${show(e.L, v)} ${e.unit}` : `${show(n, v)} ${unitOf(v)}`; });
  const t = listTotal(v), all = saved.reduce((s, e) => s + e.count, 0); $('saved-out').hidden = !saved.length; $('saved-out').innerHTML = `${all} ${all === 1 ? 'curve' : 'curves'} together<b>${esc(`${show(t.sum, v)} ${unitOf(v)}`)}</b>${t.out ? `${t.out} not counted, because ${t.out === 1 ? 'its unit' : 'their units'} cannot be changed to ${esc(unitOf(v))}.` : ''}`;
}
function openFromList(i) {
  const e = saved[i], here = e.pic && e.pic === pic; if (e.shape === 'curve') { if (pic && !here) { dropPhoto(); past = []; $('undo').disabled = true; } else keep(); own = copyOf(e.own); if (here) resize(pic.u / e.u); sel = 0; } if (!here) $('unit').value = e.unit; for (const [id, x] of e.values) $(id).value = x;
  choose(e.shape); setDrawing(false); $('pull').value = 0; A = e.A; B = e.B; $('zFrom').value = e.from || 0; more = [...e.more]; held = false; showPoints();
}
function listFile(v) {
  if (!saved.length) throw new Error('Add a curve to the list first.'); const n = x => String(+x.toFixed(Math.max(3, v.dec))), t = listTotal(v); return sheetFile(['Curve', `Length (${unitOf(v)})`, 'How many', `Together (${unitOf(v)})`], [...saved.map(e => { const s = entrySize(e, v), x = convert(s.L, s.unit, v.unit); return x === null ? [safeCell(e.name), `${n(s.L)} ${s.unit}`, e.count, 'not counted'] : [safeCell(e.name), n(x), e.count, n(x * e.count)]; }), ['Total', '', '', n(t.sum)]]);
}

/* ---- Real size PDF. The line is drawn as a line, not as a picture, in millimetres. Big curves go over several pages. ---- */
const PAPER = {a4: ['A4', 210, 297], a3: ['A3', 297, 420], letter: ['Letter', 215.9, 279.4]}, EDGE = 10, FOOT = 20, PAGES = 60;
function printPlan(v) {
  const k = MM[v.unit]; if (!k) throw new Error('Choose a real unit first, such as cm.'); if (!curve?.L) throw new Error('There is no curve yet.'); if (v.shape === 'curve' && pic && !pic.set) throw new Error('Set the scale of the photo first.');
  const all = v.shape === 'file' && v.pwhat === 'all', lines = all ? file.lines.filter(l => l.on) : null; if (all && !lines.length) throw new Error('Tick a line of the file first.'); const s = all ? fileScale(v) * k : k; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const list of all ? lines.map(l => l.dots) : [samples.map(q => q.p), curve.pieces.map(p => p.at(0)), ...besideOf(v).map(r => r.pts)]) for (const p of list) { x0 = Math.min(x0, p.x * s); x1 = Math.max(x1, p.x * s); y0 = Math.min(y0, p.y * s); y1 = Math.max(y1, p.y * s); }
  const w = x1 - x0, h = y1 - y0, [name, a, b] = PAPER[v.paper], fits = [[a, b], [b, a]].map(([W, H]) => { const tw = W - 2 * EDGE, th = H - EDGE - FOOT, cols = Math.max(1, Math.ceil((w + 6) / tw)), rows = Math.max(1, Math.ceil((h + 6) / th)); return {W, H, tw, th, cols, rows, count: cols * rows}; }), best = fits[1].count < fits[0].count ? fits[1] : fits[0];
  if (best.count > PAGES) throw new Error(`The curve is ${num(w / 10, 1)} × ${num(h / 10, 1)} cm and needs ${num(best.count)} pages. The most is ${PAGES}.`); return {...best, name, w, h, x0, y0, x1, y1, k, lines, s, ox: (x0 + x1) / 2 - best.cols * best.tw / 2, oy: (y0 + y1) / 2 - best.rows * best.th / 2};
}
function tellPrint(v) {
  $('pwhat').closest('label').hidden = v.shape !== 'file'; let t; try { const p = printPlan(v); t = `${num(p.w / 10, 1)} × ${num(p.h / 10, 1)} cm on ${p.count} ${p.count === 1 ? 'page' : 'pages'} of ${p.name}${p.count > 1 ? `, ${p.cols} across and ${p.rows} down` : ''}.`; } catch (e) { t = e.message; } $('print-out').textContent = t;
}
function sizePdf(v) {
  const p = printPlan(v), f = n => +n.toFixed(3), F = n => f(n).toFixed(3), word = t => `(${t.replace(/[^\x20-\x7e]/g, '?').replace(/[\\()]/g, '\\$&')})`, put = (t, x, y, size, flip, bold) => `BT /${bold ? 'B' : 'H'} ${size} Tf 1 0 0 ${flip ? -1 : 1} ${F(x)} ${F(y)} Tm ${word(t)} Tj ET\n`;
  const list = p.lines ? p.lines.map(l => ({c: measure({pieces: ofLine(l.line)}), closed: l.line.closed})) : [{c: curve, closed: curve.closed}], total = list.reduce((s, l) => s + l.c.L, 0) * p.s, step = Math.max(.5, total / 40000); let d = '';
  for (const {c, closed} of list) { const at = c.pieces[0].at(0); d += `${F(at.x * p.s)} ${F(at.y * p.s)} m\n`; for (const q of c.pieces) { const n = q.straight ? 1 : clamp(Math.ceil(q.len * p.s / step), 8, 5000); for (let i = 1; i <= n; i++) { const z = q.at(i / n); d += `${F(z.x * p.s)} ${F(z.y * p.s)} l\n`; } } d += closed ? 's\n' : 'S\n'; }
  if (!p.lines) for (const r of besideOf(v)) d += `[2 1.6] 0 d\n${r.pts.map((q, i) => `${F(q.x * p.s)} ${F(q.y * p.s)} ${i ? 'l' : 'm'}\n`).join('')}${r.closed ? 's' : 'S'}\n[] 0 d\n`; // the line beside it, dashed
  let form = `.35 w 1 J 1 j 0 G\n${d}`; const tick = (s, len, t, size, bold) => { const q = find(curve, s), m = Math.hypot(q.d.x, q.d.y) || 1, nx = -q.d.y / m, ny = q.d.x / m, x = q.p.x * p.k, y = q.p.y * p.k; form += `${F(x - nx * len)} ${F(y - ny * len)} m ${F(x + nx * len)} ${F(y + ny * len)} l S\n` + put(t, x + nx * (len + size * .7) - size * .28 * t.length, y + ny * (len + size * .7) + size * .35, size, true, bold); };
  const cuts = cutsOf(v); form += '.25 w\n'; if (cuts?.at) cuts.at.forEach((s, i) => tick(s, 2, String(i + 1), 2.6)); if (v.pdots) for (const [k, s] of pointList()) tick(s * curve.L, 3.5, k, 4.2, true);
  const parts = [], at = []; let len = 0; const add = t => { const b = Uint8Array.from(t, c => c.charCodeAt(0)); parts.push(b); len += b.length; }, obj = (id, head, data) => { at[id] = len; add(`${id} 0 obj\n${data === undefined ? head : `<< ${head} /Length ${data.length} >>\nstream\n${data}\nendstream`}\nendobj\n`); }, S = 72 / 25.4, what = p.lines ? `${p.lines.length} lines, together` : 'Length';
  add('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); obj(1, '<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'); obj(2, `<< /Type /Pages /Count ${p.count} /Kids [${Array.from({length: p.count}, (_, i) => `${6 + i * 2} 0 R`).join(' ')}] >>`); obj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>');
  obj(5, `/Type /XObject /Subtype /Form /BBox [${[p.x0 - 12, p.y0 - 12, p.x1 + 12, p.y1 + 12].map(f).join(' ')}] /Resources << /Font << /H 3 0 R /B 4 0 R >> >>`, form);
  for (let r = 0, i = 0; r < p.rows; r++) for (let c = 0; c < p.cols; c++, i++) {
    let s = `${f(S * 1000) / 1000} 0 0 ${f(S * 1000) / 1000} 0 0 cm\nq ${EDGE} ${FOOT} ${f(p.tw)} ${f(p.th)} re W n 1 0 0 -1 ${F(EDGE - p.ox - c * p.tw)} ${F(FOOT + p.th + p.oy + r * p.th)} cm /F Do Q\n`; if (p.count > 1) s += `q .15 w .55 G ${EDGE} ${FOOT} ${f(p.tw)} ${f(p.th)} re S Q\n`;
    s += `.3 w 0 G 10 13 m 60 13 l S 10 11.5 m 10 14.5 l S 60 11.5 m 60 14.5 l S\n` + put('This line must be 50 mm. If not, print again at 100% (Actual size).', 63, 12, 2.9) + put(`Page ${i + 1} of ${p.count}${p.count > 1 ? `, row ${r + 1}, column ${c + 1}` : ''}`, p.W - EDGE - 42, 12, 2.9) + put(`${what}: ${show(total / p.k, v)} ${v.unit}.${p.count > 1 ? ' Cut along the thin frame and join the pages edge to edge.' : ''}`, 10, 7, 2.9);
    obj(6 + i * 2, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.W * S)} ${f(p.H * S)}] /Resources << /Font << /H 3 0 R /B 4 0 R >> /XObject << /F 5 0 R >> >> /Contents ${7 + i * 2} 0 R >>`); obj(7 + i * 2, '', s);
  }
  const start = len; add(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${at.length} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`); return new Blob(parts, {type: 'application/pdf'});
}

/* ---- A drawing sent by the Shape Editor ---- */
function fromEditor() {
  if (location.hash !== '#shape-editor') return; let d = null; try { d = JSON.parse(localStorage.getItem('jt-measure')); localStorage.removeItem('jt-measure'); } catch { /* storage is switched off */ } if (!d || Date.now() - d.time > 120000) return;
  try { openDrawing(openSvg(d.svg), d.name); $('fname').textContent = 'From the Shape Editor'; jt.changed(); } catch (e) { say(e.message); }
}
