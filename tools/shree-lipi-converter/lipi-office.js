/* JoogadTools 1.0.0 */
/* Excel and PowerPoint for the Shree-Lipi converter. Needs kit.js, lipi.js and lipi-files.js first.
   Only text, fonts and sizes change. Tables, slides, formulas and pictures stay as they are. */
const SX = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', DA = 'http://schemas.openxmlformats.org/drawingml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', PPTX = 'application/vnd.openxmlformats-officedocument.presentationml.presentation';

/* A package of XML parts, parsed when first used and written back at the end */
function partBook(files) {
  const docs = new Map(), find = n => files.find(f => f.name === n);
  const get = n => { if (docs.has(n)) return docs.get(n); const f = find(n); if (!f) return null; const d = new DOMParser().parseFromString(new TextDecoder().decode(f.data), 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw new Error('A part of this file is damaged. Open it in Office, save it again and retry.'); docs.set(n, d); return d; };
  const links = n => { const i = n.lastIndexOf('/'), dir = n.slice(0, i), d = get(`${dir}/_rels/${n.slice(i + 1)}.rels`); return d ? [...d.documentElement.children].filter(r => r.getAttribute('TargetMode') !== 'External').map(r => { const t = r.getAttribute('Target'), path = (t.startsWith('/') ? t.slice(1) : `${dir}/${t}`).split('/'), out = []; for (const p of path) p === '..' ? out.pop() : p !== '.' && out.push(p); return {id: r.getAttribute('Id'), type: r.getAttribute('Type').split('/').pop(), name: out.join('/')}; }) : []; };
  const save = changed => { for (const n of changed) find(n).data = new TextEncoder().encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + new XMLSerializer().serializeToString(docs.get(n).documentElement)); };
  return {get, links, save, names: re => files.map(f => f.name).filter(n => re.test(n)).sort((a, b) => a.localeCompare(b, 'en', {numeric: true}))};
}
const tags = (n, ns, name) => [...n.getElementsByTagNameNS(ns, name)], child = (n, name) => n && [...n.children].find(x => x.localName === name), newSeen = () => ({kruti: 0, shree: 0, hindi: 0, other: new Set()});

/* ---- Drawing text: slides, shapes, charts ---- */
function drawingText(doc, look, o, seen, lines) {
  let touched = false; const TAIL = ['sym', 'hlinkClick', 'hlinkMouseOver', 'rtl', 'extLst'];
  const sig = r => { const p = child(r, 'rPr')?.cloneNode(true); if (!p) return ''; for (const a of ['lang', 'altLang', 'dirty', 'err', 'smtClean', 'noProof']) p.removeAttribute(a); return p.attributes.length || p.children.length ? new XMLSerializer().serializeToString(p) : ''; };
  const font = (r, name) => { let p = child(r, 'rPr'); if (!p) { p = doc.createElementNS(DA, 'a:rPr'); r.prepend(p); } for (const k of ['latin', 'ea', 'cs']) child(p, k)?.remove(); const at = [...p.children].find(x => TAIL.includes(x.localName)) || null; for (const k of ['latin', 'ea', 'cs']) { const e = doc.createElementNS(DA, 'a:' + k); e.setAttribute('typeface', name); p.insertBefore(e, at); } return p; };
  for (const p of tags(doc, DA, 'p')) {
    let line = '', a = null; for (const r of [...p.children]) { if (r.localName !== 'r') { a = null; continue; } if (a && sig(a) === sig(r)) { child(a, 't').textContent += child(r, 't').textContent; r.remove(); } else a = r; }
    for (const r of [...p.children]) {
      if (r.localName === 'br') line += ' '; if (r.localName !== 'r') continue; const t = child(r, 't'); if (!t) continue;
      const x = pieces(t.textContent, look(r, 'latin'), o, seen); line += x.raw; if (!x.parts) continue; touched = true;
      r.replaceWith(...x.parts.map(s => {
        const q = r.cloneNode(true); child(q, 't').textContent = s.text; if (s.shree) { seen.hindi++; if (o.to !== 'unicode' || x.kind !== 'u') { const pr = font(q, o.font), z = +look(r, 'sz') || 1800, k = sizeRate(x.kind, o); pr.setAttribute('lang', o.to === 'unicode' ? 'hi-IN' : 'en-US'); if (o.to !== 'unicode') { pr.setAttribute('noProof', '1'); pr.removeAttribute('cap'); } if (Math.abs(k - 1) > .01) pr.setAttribute('sz', Math.max(100, Math.round(z * k / 50) * 50)); } }
        else if (x.kind !== 'u') font(q, o.english); return q;
      }));
    }
    if (line.trim()) lines?.push(line);
  }
  return touched;
}
const simpleLook = (r, what) => { const p = child(r, 'rPr'), d = child(child(r.parentNode, 'pPr'), 'defRPr'); return what === 'sz' ? p?.getAttribute('sz') || d?.getAttribute('sz') : child(p, 'latin')?.getAttribute('typeface') || child(d, 'latin')?.getAttribute('typeface') || ''; };

async function convertPptx(bytes, o) {
  const files = await unzip(bytes), book = partBook(files), seen = newSeen(), lines = [], changed = []; if (!book.get('ppt/presentation.xml')) throw new Error('This is not a PowerPoint .pptx file.');
  const ph = n => { while (n && n.localName !== 'sp') n = n.parentNode; const e = n && [...n.getElementsByTagName('*')].find(x => x.localName === 'ph'); return n && {el: n, type: e?.getAttribute('type') || (e ? 'body' : ''), idx: e?.getAttribute('idx') || '0', is: !!e}; };
  const level = (box, n) => child(child(box, `lvl${n}pPr`), 'defRPr'), listOf = sp => child(child(sp, 'txBody'), 'lstStyle');
  const spots = d => d ? [...d.getElementsByTagName('*')].filter(x => x.localName === 'ph').map(x => ph(x)) : [];
  const looker = name => { // a run takes its font from its shape, then the layout, the master and the theme
    const up = (n, t) => n && book.links(n).find(l => l.type === t)?.name, note = /notesSlides\//.test(name), layout = note ? null : /slideMasters\//.test(name) ? null : /slideLayouts\//.test(name) ? name : up(name, 'slideLayout'), master = /slideMasters\//.test(name) ? name : up(layout || name, note ? 'notesMaster' : 'slideMaster'), theme = up(master, 'theme'), L = layout && book.get(layout), M = master && book.get(master), T = theme && book.get(theme), lp = spots(L), mp = spots(M);
    const styles = M && [...M.documentElement.children].find(x => x.localName === 'txStyles'), themeFont = k => T ? child(tags(T, DA, k + 'Font')[0], 'latin')?.getAttribute('typeface') || '' : '';
    return (r, what) => {
      const p = r.parentNode, n = +(child(p, 'pPr')?.getAttribute('lvl') || 0) + 1, me = ph(r), chain = [child(r, 'rPr'), level(child(p.parentNode, 'lstStyle'), n)];
      if (me?.is) { const same = l => l.find(x => x.idx === me.idx && x.type === me.type) || l.find(x => x.type === me.type) || l.find(x => me.type === 'ctrTitle' && x.type === 'title' || me.type === 'subTitle' && x.type === 'body' || x.idx === me.idx && x.idx !== '0'); chain.push(level(listOf(same(lp)?.el), n), level(listOf(same(mp)?.el), n)); }
      const kind = /itle$/.test(me?.type || '') && me.type !== 'subTitle' ? 'titleStyle' : me?.is ? 'bodyStyle' : 'otherStyle'; chain.push(level(child(styles, kind), n));
      for (const c of chain) { const v = what === 'sz' ? c?.getAttribute('sz') : child(c, 'latin')?.getAttribute('typeface'); if (v) return v === '+mj-lt' ? themeFont('major') : v === '+mn-lt' ? themeFont('minor') : v; } return what === 'sz' ? '' : themeFont('minor');
    };
  };
  for (const n of book.names(/^ppt\/(slides|notesSlides|slideLayouts|slideMasters)\/[^/]+\.xml$/)) { const own = /^ppt\/(slides|notesSlides)\//.test(n), at = lines.length; if (drawingText(book.get(n), looker(n), o, own ? seen : newSeen(), own ? lines : null)) changed.push(n); if (own && lines.length > at) lines.push(''); }
  for (const n of book.names(/^ppt\/(charts\/chart|diagrams\/(?:data|drawing))[^/]*\.xml$/)) if (drawingText(book.get(n), simpleLook, o, seen, null)) changed.push(n);
  book.save(changed); return {blob: new Blob([await zipFiles(files)], {type: PPTX}), text: lines.join('\n').trim(), skipped: 0, ...seen};
}

/* ---- Excel ---- */
async function convertXlsx(bytes, o) {
  const files = await unzip(bytes), book = partBook(files), seen = newSeen(), lines = [], changed = new Set(); if (!book.get('xl/workbook.xml')) throw new Error('This is not an Excel .xlsx file.');
  const sheets = book.names(/^xl\/worksheets\/sheet[^/]*\.xml$/), sst = book.get('xl/sharedStrings.xml'), styles = book.get('xl/styles.xml'), list = sst ? [...sst.documentElement.children].filter(x => x.localName === 'si') : [], el = (d, n) => d.createElementNS(SX, n);
  if (!styles || book.get('xl/workbook.xml').documentElement.namespaceURI !== SX) throw new Error('Save this file in Excel as “Excel Workbook (*.xlsx)”, not Strict, and try again.');
  const fonts = child(styles.documentElement, 'fonts'), xfs = child(styles.documentElement, 'cellXfs'), val = (n, k) => child(n, k)?.getAttribute('val') || '', fontOf = s => fonts.children[+(xfs.children[+s || 0]?.getAttribute('fontId') || 0)];
  const newStyle = {}, cellStyle = (s, name, k) => newStyle[[s, name, k]] ??= (() => {
    const f = fontOf(s).cloneNode(true); for (const x of ['charset', 'family', 'scheme']) child(f, x)?.remove(); let n = child(f, 'name'); if (!n) { n = el(styles, 'name'); f.append(n); } n.setAttribute('val', name); const z = child(f, 'sz'); if (z && k !== 1) z.setAttribute('val', Math.max(1, Math.round(+z.getAttribute('val') * k * 2) / 2));
    fonts.append(f); fonts.setAttribute('count', fonts.children.length); const x = xfs.children[+s || 0].cloneNode(true); x.setAttribute('fontId', fonts.children.length - 1); x.setAttribute('applyFont', '1'); xfs.append(x); xfs.setAttribute('count', xfs.children.length); changed.add('xl/styles.xml'); return String(xfs.children.length - 1);
  })();
  const put = (d, text) => { const t = el(d, 't'); t.textContent = text; if (text !== text.trim() || /\n/.test(text)) t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve'); return t; };
  const runProps = (d, from, name, k) => { const p = el(d, 'rPr'); for (const x of from?.children || []) { if (['name', 'rFont', 'charset', 'family', 'scheme'].includes(x.localName)) continue; const q = el(d, x.localName); for (const a of x.attributes) q.setAttribute(a.name, a.value); if (x.localName === 'sz' && k !== 1) q.setAttribute('val', Math.max(1, Math.round(+q.getAttribute('val') * k * 2) / 2)); p.append(q); } const f = el(d, 'rFont'); f.setAttribute('val', name); p.prepend(f); return p; };
  /* Converts one text with its runs. Returns null when nothing changes. */
  function rich(box, font, d) {
    const runs = [...box.children].filter(x => x.localName === 'r'), src = runs.length ? runs.map(r => { const p = child(r, 'rPr'); return {t: child(r, 't')?.textContent || '', p: p || font, name: val(p, 'rFont') || val(font, 'name')}; }) : [{t: child(box, 't')?.textContent || '', p: font, name: val(font, 'name')}];
    const got = src.map(x => ({...x, ...pieces(x.t, x.name, o, seen)})), raw = got.map(x => x.raw).join(''); if (got.every(x => !x.parts)) return {raw};
    const out = got.flatMap(x => (x.parts || [{text: x.t, keep: true}]).map(s => { if (s.keep) return {text: s.text, p: x.p, name: x.name, k: 1}; if (s.shree) seen.hindi++; const old = x.kind !== 'u', swap = s.shree && (old || o.to !== 'unicode'); return {text: s.text, p: x.p, name: swap ? o.font : old ? o.english : x.name, k: swap ? sizeRate(x.kind, o) : 1, swap: swap || old}; }));
    const si = el(d, box.localName), plain = !runs.length && out.every(x => x.name === out[0].name && x.k === out[0].k); if (plain) si.append(put(d, out.map(x => x.text).join(''))); else for (const x of out) { const r = el(d, 'r'); r.append(runProps(d, x.p, x.name, x.k), put(d, x.text)); si.append(r); }
    const main = out.find(x => x.swap && x.name === o.font) || out.find(x => x.swap); return {raw, si, text: out.map(x => x.text).join(''), style: main && (plain || !runs.length) ? [main.name, main.k] : null};
  }
  /* A table heading that a formula names must keep its text, or the formula breaks */
  const formulas = sheets.flatMap(n => tags(book.get(n), SX, 'f').map(f => f.textContent)).join('\n') + book.names(/^xl\/tables\/[^/]+\.xml$/).flatMap(n => ['calculatedColumnFormula', 'totalsRowFormula'].flatMap(k => tags(book.get(n), SX, k).map(f => f.textContent))).join('\n'), cache = {}; let skipped = 0, math = false;
  for (const n of sheets) {
    const d = book.get(n), heads = {}, col = a => [...a].reduce((s, c) => s * 26 + c.charCodeAt(0) - 64, 0), name = i => { let s = ''; for (; i; i = (i - 1 - (i - 1) % 26) / 26) s = String.fromCharCode(65 + (i - 1) % 26) + s; return s; };
    for (const l of book.links(n).filter(x => x.type === 'table')) { const t = book.get(l.name).documentElement; if (t.getAttribute('headerRowCount') === '0') continue; const [, c, r] = t.getAttribute('ref').match(/^([A-Z]+)(\d+)/); tags(t, SX, 'tableColumn').forEach((e, i) => heads[name(col(c) + i) + r] = {e, file: l.name, keep: formulas.includes(`[${e.getAttribute('name')}]`)}); }
    for (const row of tags(d, SX, 'row')) {
      const line = []; for (const c of row.children) {
        if (c.localName !== 'c') continue; const type = c.getAttribute('t') || 'n', s = c.getAttribute('s') || '0', v = child(c, 'v'), f = child(c, 'f'), head = heads[c.getAttribute('r')], font = fontOf(s), kind = keyOf(val(font, 'name'), o.from); if (f) math = true;
        if (type === 's' && v) {
          const i = +v.textContent, key = `${i}|${s}`, x = head?.keep ? {raw: decode(list[i].textContent, kind, val(font, 'name'))} : cache[key] ??= (() => { const r = rich(list[i], font, sst); if (r.si) { sst.documentElement.append(r.si); list.push(r.si); r.at = list.length - 1; changed.add('xl/sharedStrings.xml'); } return r; })();
          if (head?.keep) skipped++; line.push(x.raw); if (x.si) { v.textContent = x.at; if (x.style) c.setAttribute('s', cellStyle(s, ...x.style)); changed.add(n); if (head) { head.e.setAttribute('name', x.text.replace(/\r?\n/g, '_x000a_')); changed.add(head.file); } }
        } else if (type === 'inlineStr' && child(c, 'is')) { const x = rich(child(c, 'is'), font, d); line.push(x.raw); if (x.si) { child(c, 'is').replaceWith(x.si); if (x.style) c.setAttribute('s', cellStyle(s, ...x.style)); changed.add(n); } }
        else if (type === 'str' && f) { const x = pieces(v?.textContent || '', val(font, 'name'), o, seen); line.push(x.raw); if (x.parts && v) { v.textContent = x.parts.map(p => p.text).join(''); if (kind !== 'u' || o.to !== 'unicode' && x.parts.some(p => p.shree)) c.setAttribute('s', cellStyle(s, o.font, sizeRate(x.kind, o))); changed.add(n); if (/"[^"]*[A-Za-z\u0900-\u097f][^"]*"/.test(f.textContent)) skipped++; } }
        else if (type === 'n' && v) { line.push(v.textContent); if (kind === 'k' && o.to !== 'kruti') { c.setAttribute('s', cellStyle(s, o.english, 1)); changed.add(n); } }
      }
      if (line.some(x => x.trim())) lines.push(line.join('\t'));
    }
    if (lines.at(-1)) lines.push('');
  }
  for (const n of book.names(/^xl\/comments[^/]*\.xml$/)) { const d = book.get(n); for (const t of tags(d, SX, 'text')) { const x = rich(t, null, d); if (x.si) { t.replaceWith(x.si); changed.add(n); } } }
  for (const n of book.names(/^xl\/(drawings|charts)\/(drawing|chart)[^/]*\.xml$/)) if (drawingText(book.get(n), simpleLook, o, seen, null)) changed.add(n);
  if (sst && changed.has('xl/sharedStrings.xml')) { sst.documentElement.removeAttribute('count'); sst.documentElement.setAttribute('uniqueCount', list.length); }
  if (math && changed.size) { const c = tags(book.get('xl/workbook.xml'), SX, 'calcPr')[0]; if (c) { c.setAttribute('fullCalcOnLoad', '1'); changed.add('xl/workbook.xml'); } }
  book.save(changed); return {blob: new Blob([await zipFiles(files)], {type: XLSX}), text: lines.join('\n').trim(), skipped, ...seen};
}
