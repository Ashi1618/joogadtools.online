/* JoogadTools 1.0.0 */
/* Writes the PDF itself: JPG files go in as they are, so no library is needed.
   A page is {W, H, cells: [{x, y, w, h, pic}]} in points from the top left. A pic is {w, h, data}, and {bits: 1} for packed black and white.
   A page may also have words: [{t, x, y, w, h}]. They are not drawn, but people can search and copy them in every language. */
function writePdf(pages, title, numbers, first = 1) {
  const parts = [], at = []; let len = 0; const put = x => { const u = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; parts.push(u); len += u.length; }, f = n => +n.toFixed(2);
  const obj = (n, head, data) => { at[n] = len; put(`${n} 0 obj\n${head}\n`); if (data) { put('stream\n'); put(data); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); let id = 5; const kids = [];
  const signs = [...new Set(pages.flatMap(p => (p.words || []).flatMap(w => [...w.t, ' '])))], code = new Map(signs.map((c, i) => [c, [i / 250 | 0, (i % 250 + 1).toString(16).padStart(2, '0')]])), fonts = []; // empty letters: each knows only which character it stands for
  for (let i = 0; i < signs.length; i += 250) { const l = signs.slice(i, i + 250), font = id++, cmap = id++, glyph = id++, rows = l.map((c, n) => `<${(n + 1).toString(16).padStart(2, '0')}> <${[...Array(c.length)].map((_, k) => c.charCodeAt(k).toString(16).padStart(4, '0')).join('')}>`), parts = []; for (let k = 0; k < rows.length; k += 100) { const r = rows.slice(k, k + 100); parts.push(`${r.length} beginbfchar\n${r.join('\n')}\nendbfchar`); }
    const m = `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def 1 begincodespacerange <00> <FF> endcodespacerange\n${parts.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`; obj(cmap, `<< /Length ${m.length} >>`, m); obj(glyph, '<< /Length 8 >>', '500 0 d0');
    obj(font, `<< /Type /Font /Subtype /Type3 /FontBBox [0 -200 500 800] /FontMatrix [.001 0 0 .001 0 0] /CharProcs << ${l.map((_, n) => `/g${n + 1} ${glyph} 0 R`).join(' ')} >> /Encoding << /Type /Encoding /Differences [1 ${l.map((_, n) => `/g${n + 1}`).join(' ')}] >> /FirstChar 1 /LastChar ${l.length} /Widths [${l.map(() => 500).join(' ')}] /Resources << >> /ToUnicode ${cmap} 0 R >>`); fonts.push(font); }
  pages.forEach((p, i) => {
    const page = id++, body = id++, pics = p.cells.map(() => id++); kids.push(`${page} 0 R`); let s = '';
    p.cells.forEach((c, n) => { s += `q ${f(c.w)} 0 0 ${f(c.h)} ${f(c.x)} ${f(p.H - c.y - c.h)} cm /I${n} Do Q\n`; obj(pics[n], `<< /Type /XObject /Subtype /Image /Width ${c.pic.w} /Height ${c.pic.h} ${c.pic.bits ? `/ColorSpace /DeviceGray /BitsPerComponent 1 /Filter /FlateDecode /DecodeParms << /Predictor 15 /Colors 1 /BitsPerComponent 1 /Columns ${c.pic.w} >>` : '/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode'} /Length ${c.pic.data.length} >>`, c.pic.data); });
    if (numbers) { const t = String(first + i); s += `BT /F1 10 Tf ${f(p.W / 2 - t.length * 2.78)} 14 Td (${t}) Tj ET\n`; }
    if (p.words?.length) { s += 'BT 3 Tr\n'; for (const w of p.words) { const l = [...w.t]; if (!l.length) continue; const z = Math.max(1, w.h); s += `${f(w.w / (l.length * .5 * z) * 100)} Tz 1 0 0 1 ${f(w.x)} ${f(p.H - w.y - w.h * .8)} Tm`; let now = -1, hex = ''; for (const c of [...l, ' ']) { const [n, h] = code.get(c); if (n !== now) { if (hex) s += ` <${hex}> Tj`; s += ` /T${n} ${f(z)} Tf`; now = n; hex = ''; } hex += h; } s += ` <${hex}> Tj\n`; } s += 'ET\n'; }
    obj(body, `<< /Length ${s.length} >>`, s);
    obj(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(p.W)} ${f(p.H)}] /Contents ${body} 0 R /Resources << /Font << /F1 4 0 R${fonts.map((x, n) => ` /T${n} ${x} 0 R`).join('')} >> /XObject << ${pics.map((x, n) => `/I${n} ${x} 0 R`).join(' ')} >> >> >>`);
  });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${kids.length} /Kids [${kids.join(' ')}] >>`);
  obj(3, `<< /Title <FEFF${[...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}> /Producer (JoogadTools) >>`); obj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const x = len; put(`xref\n0 ${id}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${id} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`);
  return new Blob(parts, {type: 'application/pdf'});
}
