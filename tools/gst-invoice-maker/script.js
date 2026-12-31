/* JoogadTools 1.0.0 */
const QRLIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', KEEP = 'joogadtools-invoice', FACE = '"Segoe UI","Noto Sans",Roboto,"Nirmala UI","Noto Sans Devanagari",Arial,sans-serif';
const STATE = {'01': 'Jammu and Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand', '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', 10: 'Bihar', 11: 'Sikkim', 12: 'Arunachal Pradesh', 13: 'Nagaland', 14: 'Manipur', 15: 'Mizoram', 16: 'Tripura', 17: 'Meghalaya', 18: 'Assam', 19: 'West Bengal', 20: 'Jharkhand', 21: 'Odisha', 22: 'Chhattisgarh', 23: 'Madhya Pradesh', 24: 'Gujarat', 26: 'Dadra and Nagar Haveli and Daman and Diu', 27: 'Maharashtra', 29: 'Karnataka', 30: 'Goa', 31: 'Lakshadweep', 32: 'Kerala', 33: 'Tamil Nadu', 34: 'Puducherry', 35: 'Andaman and Nicobar Islands', 36: 'Telangana', 37: 'Andhra Pradesh', 38: 'Ladakh'};
const UT = ['04', '26', '31', '35', '38'], STATES = Object.entries(STATE).sort((a, b) => a[1].localeCompare(b[1])), TYPE = {tax: 'Tax Invoice', supply: 'Bill of Supply', simple: 'Invoice', quote: 'Proforma Invoice'};
const COPY = {none: '', original: 'Original for recipient', transport: 'Duplicate for transporter', supplier: 'Triplicate for supplier'}, RATES = ['0', '0.25', '1.5', '3', '5', '12', '18', '28', '40'], UNITS = ['Nos', 'Pcs', 'Kg', 'Gm', 'Ltr', 'Mtr', 'Sq ft', 'Box', 'Set', 'Hour', 'Day', 'Month', 'Job'];

/* ---- GSTIN, money and words ---- */
const C36 = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const gstDigit = t => { let s = 0; for (let i = 0; i < 14; i++) { const p = C36.indexOf(t[i]) * (i % 2 + 1); s += Math.floor(p / 36) + p % 36; } return C36[(36 - s % 36) % 36]; };
const gstOk = t => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(t) && !!STATE[t.slice(0, 2)] && gstDigit(t) === t[14];
const clean = t => t.replace(/\s/g, '').toUpperCase(), r2 = n => Math.round(+(n * 100).toFixed(4)) / 100;
function words(n) {
  const A = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'], B = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const say = x => { const o = []; for (const [k, w] of [[1e7, 'Crore'], [1e5, 'Lakh'], [1000, 'Thousand'], [100, 'Hundred']]) if (x >= k) { o.push(say(Math.floor(x / k)), w); x %= k; } if (x > 19) { o.push(B[Math.floor(x / 10)]); x %= 10; } if (x) o.push(A[x]); return o.join(' '); };
  const t = Math.round(n * 100), rs = Math.floor(t / 100), ps = t % 100; return `Rupees ${say(rs) || 'Zero'}${ps ? ` and ${say(ps)} Paise` : ''} Only`;
}
/* Every amount is rounded to paise on its own line, then added up, so the printed lines always match the total */
function calc(list, o) {
  const by = {}, sum = {taxable: 0, cgst: 0, sgst: 0, igst: 0, off: 0};
  const lines = list.filter(i => i.name.trim() || +i.price).map(i => {
    const q = Math.max(0, +i.qty || 0), p = Math.max(0, +i.price || 0), d = clamp(+i.disc || 0, 0, 100), r = o.noTax ? 0 : +i.rate, gross = q * p, unit = o.incl && !o.noTax ? 1 + r / 100 : 1, taxable = r2(gross * (1 - d / 100) / unit);
    const igst = o.inter ? r2(taxable * r / 100) : 0, half = o.inter ? 0 : r2(taxable * r / 200), tax = r2(igst + half * 2), t = by[r] ||= {rate: r, taxable: 0, half: 0, igst: 0}; t.taxable = r2(t.taxable + taxable); t.half = r2(t.half + half); t.igst = r2(t.igst + igst);
    sum.taxable = r2(sum.taxable + taxable); sum.cgst = r2(sum.cgst + half); sum.sgst = r2(sum.sgst + half); sum.igst = r2(sum.igst + igst); sum.off = r2(sum.off + gross * d / 100 / unit); return {...i, q, p: p / unit, d, r, taxable, tax, total: r2(taxable + (o.reverse ? 0 : tax))};
  });
  sum.tax = r2(sum.cgst + sum.sgst + sum.igst); const exact = r2(sum.taxable + (o.reverse ? 0 : sum.tax)); sum.total = o.round ? Math.round(exact) : exact; sum.diff = r2(sum.total - exact);
  return {lines, by: Object.values(by).sort((a, b) => a.rate - b.rate), ...sum};
}

/* ---- Drawing the A4 pages. Sizes are in points; S is pixels per point. ---- */
function paper(v, m, S) {
  const W = 595.28, H = 841.89, M = 34, R = W - M, pages = [], K = v.accent, noTax = m.noTax; let g, y;
  const font = (s, b) => g.font = `${b ? 700 : 400} ${s}px ${FACE}`;
  const wrap = (t, w) => { const out = []; for (const para of String(t).split('\n')) { let l = ''; for (let word of para.split(/\s+/)) { while (g.measureText(word).width > w && word.length > 1) { let n = word.length; while (n > 1 && g.measureText((l ? l + ' ' : '') + word.slice(0, n)).width > w) n--; if (n < 2 && l) { out.push(l); l = ''; continue; } out.push((l ? l + ' ' : '') + word.slice(0, n)); l = ''; word = word.slice(n); } const t2 = l ? l + ' ' + word : word; if (g.measureText(t2).width > w && l) { out.push(l); l = word; } else l = t2; } out.push(l); } return out; };
  const high = (t, w, s = 9, b = false) => { if (!String(t).trim()) return 0; font(s, b); return wrap(t, w).length * s * 1.36; };
  const put = (t, x, top, {s = 9, b = false, al = 'left', col = '#222', w = 0, fit = 0} = {}) => { if (!String(t).trim()) return 0; font(s, b); if (fit) { const k = fit / g.measureText(t).width; if (k < 1) font(s * k, b); } g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; const l = w ? wrap(t, w) : [String(t)]; l.forEach((q, i) => g.fillText(q, x, top + s * 1.02 + i * s * 1.36)); return l.length * s * 1.36; };
  const rule = (yy, col = '#bbb', t = .6, a = M, b = R) => { g.fillStyle = col; g.fillRect(a, yy, b - a, t); };
  const page = () => { const c = newCanvas(W * S, H * S); g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(S, S); g.fillStyle = K; g.fillRect(0, 0, W, 7); if (m.sample) { g.save(); g.translate(W / 2, H / 2); g.rotate(-.7); g.fillStyle = '#00000010'; g.font = `700 130px ${FACE}`; g.textAlign = 'center'; g.fillText('SAMPLE', 0, 40); g.restore(); } pages.push({c, g}); y = 28; };
  const need = h => { if (y + h > H - 44) page(); };
  page();

  /* Seller on the left, invoice details on the right */
  let a = y, b = y; if (logo) { const k = Math.min(120 / logo.width, 54 / logo.height); g.imageSmoothingQuality = 'high'; g.drawImage(logo, M, a, logo.width * k, logo.height * k); a += logo.height * k + 8; }
  a += put(v.sname || 'Your business name', M, a, {s: 15, b: true, w: 285}) + 2; a += put(v.saddr, M, a, {w: 285, col: '#444'}); if (v.type !== 'simple') a += put(v.sgst && `GSTIN: ${clean(v.sgst)}`, M, a, {b: true}); a += put(m.sellState && `State: ${STATE[v.sstate]}, code ${v.sstate}`, M, a, {col: '#444', w: 285}); a += put(v.scontact, M, a, {w: 285, col: '#444'});
  b += put(TYPE[v.type], R, b, {s: 19, b: true, al: 'right', col: K}) + 2; b += put(COPY[v.copy], R, b, {s: 8, al: 'right', col: '#555'}) + 5;
  const day = d => d ? d.split('-').reverse().join('-') : '';
  for (const [k, t] of [[v.type === 'quote' ? 'Proforma no.' : 'Invoice no.', v.no], ['Date', day(v.date)], ['Due date', day(v.due)], ...(noTax ? [] : [['Place of supply', STATE[v.pos] ? `${STATE[v.pos]} (${v.pos})` : ''], ['Reverse charge', v.reverse ? 'Yes' : 'No']])]) if (t) { put(k, 350, b, {col: '#555'}); b += Math.max(12.3, put(t, R, b, {b: true, al: 'right', w: 130})) + 1; }
  y = Math.max(a, b) + 10; rule(y, K, 1.2); y += 8;
  a = b = y; const two = v.ship.trim(), cw = two ? 250 : R - M; a += put('Bill to', M, a, {s: 8, col: '#555'}); a += put(v.bname || 'Customer', M, a, {s: 11, b: true, w: cw}); a += put(v.baddr, M, a, {w: cw, col: '#444'}); if (!noTax || v.bgst) a += put(v.bgst && `GSTIN: ${clean(v.bgst)}`, M, a, {b: true}); a += put(v.bcontact, M, a, {w: cw, col: '#444'});
  if (two) { b += put('Ship to', 310, b, {s: 8, col: '#555'}); b += put(v.ship, 310, b, {w: R - 310, col: '#444'}); } y = Math.max(a, b) + 10;

  /* Items */
  const disc = m.lines.some(l => l.d), cols = [['#', 18], ['Item', 0], [v.hsnname === 'sac' ? 'SAC' : 'HSN/SAC', 50], ['Qty', 54, 1], ['Rate', 60, 1], ...(disc ? [['Disc.', 34, 1]] : []), ...(noTax ? [] : [['Taxable', 64, 1], ['GST', 56, 1]]), ['Amount', 68, 1]]; cols[1][1] = R - M - cols.reduce((s, c) => s + c[1], 0);
  const head = () => { g.fillStyle = K; g.fillRect(M, y, R - M, 18); let x = M; for (const [t, w, n] of cols) { put(t, n ? x + w - 4 : x + 4, y + 4, {s: 8.5, b: true, al: n ? 'right' : 'left', col: '#fff'}); x += w; } y += 18; }; head();
  m.lines.forEach((l, i) => {
    const iw = cols[1][1] - 8, h = Math.max(high(l.name, iw, 9, true) + high(l.note || '', iw, 8), noTax ? 12 : 22) + 9; if (y + h > H - 44) { page(); head(); }
    const cells = [String(i + 1), null, l.hsn, `${+l.q.toFixed(3)} ${l.unit}`, num(l.p, 2), ...(disc ? [l.d ? `${+l.d.toFixed(2)}%` : ''] : []), ...(noTax ? [] : [num(l.taxable, 2), null]), num(noTax ? l.taxable : l.total, 2)]; let x = M;
    cols.forEach(([t, w, n], k) => { if (t === 'Item') { const d = put(l.name, x + 4, y + 4, {b: true, w: iw}); put(l.note || '', x + 4, y + 4 + d, {s: 8, w: iw, col: '#555'}); } else if (t === 'GST') { put(`${l.r}%`, x + w - 4, y + 4, {al: 'right'}); put(num(l.tax, 2), x + w - 4, y + 15, {s: 8, al: 'right', col: '#555', fit: w - 6}); } else put(cells[k], n ? x + w - 4 : x + 4, y + 4, {al: n ? 'right' : 'left', fit: w - 6}); x += w; }); y += h; rule(y - 1, '#ddd');
  });
  y += 8;

  /* Totals on the right; words and tax table on the left */
  const ut = UT.includes(v.pos) ? 'UTGST' : 'SGST', tot = [...(m.off ? [['Discount given', num(m.off, 2)]] : []), [noTax ? 'Subtotal' : 'Taxable amount', num(m.taxable, 2)], ...(noTax ? [] : m.inter ? [['IGST', num(m.igst, 2)]] : [['CGST', num(m.cgst, 2)], [ut, num(m.sgst, 2)]]), ...(v.reverse && !noTax ? [['Tax paid by customer', `- ${num(m.tax, 2)}`]] : []), ...(m.diff ? [['Round off', (m.diff > 0 ? '+ ' : '- ') + num(Math.abs(m.diff), 2)]] : [])];
  const say = words(m.total), lw = 290, taxH = noTax ? 0 : 26 + m.by.length * 13; need(Math.max(tot.length * 14 + 30, 14 + high(say, lw, 10, true) + taxH)); a = b = y;
  for (const [k, t] of tot) { put(k, 372, b, {col: '#444'}); put(t, R - 4, b, {al: 'right'}); b += 14; } g.fillStyle = K; g.fillRect(364, b + 2, R - 364, 23); put('Total', 372, b + 7, {s: 11, b: true, col: '#fff'}); put('₹' + num(m.total, 2), R - 4, b + 6, {s: 12.5, b: true, al: 'right', col: '#fff', fit: 130}); b += 32;
  a += put('Amount in words', M, a, {s: 8, col: '#555'}); a += put(say, M, a, {s: 10, b: true, w: lw}) + 8;
  if (!noTax) { const tc = m.inter ? [['Rate', 50], ['Taxable', 110], ['IGST', 130]] : [['Rate', 40], ['Taxable', 90], ['CGST', 80], [ut, 80]], row = (l, bold) => { let x = M; l.forEach((t, i) => { x += tc[i][1]; put(t, i ? x : M, a, {s: 8.5, b: bold, al: i ? 'right' : 'left'}); }); a += 13; }; row(tc.map(t => t[0]), true); rule(a - 2, '#bbb', .6, M, M + lw); for (const t of m.by) row([`${t.rate}%`, num(t.taxable, 2), ...(m.inter ? [num(t.igst, 2)] : [num(t.half, 2), num(t.half, 2)])]); }
  y = Math.max(a, b) + 10;

  /* Payment, signature, notes */
  const bankH = high(v.bank, 180), qr = m.qr; need(Math.max(qr ? 104 : 0, bankH + 16, 84)); rule(y); y += 8; a = y; let x = M;
  if (qr) { const n = qr.getModuleCount(), z = 78 / n; g.fillStyle = '#000'; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) g.fillRect(x + c * z, a + r * z, z + .04, z + .04); put('Scan to pay by UPI', x + 39, a + 81, {s: 7.5, al: 'center', col: '#444'}); x += 96; }
  if (v.bank.trim()) { const d = put('Bank details', x, a, {s: 8, col: '#555'}); put(v.bank, x, a + d, {w: 180}); }
  put(`For ${v.sname || 'Your business name'}`, R, a, {al: 'right', b: true, w: 190}); put(v.signer || 'Authorised signatory', R, a + 64, {al: 'right', col: '#444'}); y += Math.max(qr ? 94 : 0, bankH + 14, 78) + 8;
  const law = v.type === 'supply' && v.compo ? 'Composition taxable person, not eligible to collect tax on supplies.\n' : v.type === 'quote' ? 'This is a proforma invoice, not a tax invoice.\n' : '', end = law + v.terms; if (end.trim()) { const h = high(end, R - M, 8.5); need(h + 12); put(end, M, y, {s: 8.5, w: R - M, col: '#444'}); y += h; }
  pages.forEach((p, i) => { g = p.g; put(`${v.no ? v.no + ', ' : ''}page ${i + 1} of ${pages.length}`, W / 2, H - 26, {s: 7.5, al: 'center', col: '#777'}); });
  return pages.map(p => p.c);
}

/* A PDF with one picture per page, so Hindi and the rupee sign look the same everywhere */
function picturePdf(list, title) {
  const parts = [], at = []; let len = 0; const put = x => { const u = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; parts.push(u); len += u.length; }, obj = (n, h, d) => { at[n] = len; put(`${n} 0 obj\n${h}\n`); if (d) { put('stream\n'); put(d); put('\nendstream\n'); } put('endobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n'); const s = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
  list.forEach((c, i) => { const n = 4 + i * 3, d = unb64(c.toDataURL('image/jpeg', .93).split(',')[1]); obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${d.length} >>`, d); obj(n + 1, `<< /Length ${s.length} >>`, s); obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Contents ${n + 1} 0 R /Resources << /XObject << /I ${n + 2} 0 R >> >> >>`); });
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${list.length} /Kids [${list.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`); obj(3, `<< /Title <FEFF${[...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}> /Producer (JoogadTools) >>`);
  const x = len, n = 4 + list.length * 3; put(`xref\n0 ${n}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(parts, {type: 'application/pdf'});
}

/* ---- Page state ---- */
const demo14 = t => t + gstDigit(t), DEMO = {sname: 'Surya Home Store', sgst: demo14('27AAAAA0000A1Z'), bname: 'Meera Interiors', bgst: demo14('29BBBBB1111B1Z')};
const demoItems = () => [{name: 'Cotton curtain, 7 ft', note: 'Blue, pair', hsn: '6303', qty: 4, unit: 'Set', price: 1250, disc: 10, rate: '5'}, {name: 'LED table lamp', note: '', hsn: '9405', qty: 2, unit: 'Nos', price: 899, disc: 0, rate: '18'}, {name: 'Fitting charges', note: '', hsn: '9987', qty: 1, unit: 'Job', price: 600, disc: 0, rate: '18'}];
const blank = () => ({name: '', note: '', hsn: '', qty: 1, unit: 'Nos', price: '', disc: 0, rate: '18'}), MINE = ['sname', 'sgst', 'sstate', 'saddr', 'scontact', 'upi', 'bank', 'signer', 'terms', 'accent', 'type'];
let items = demoItems(), logo = null, last = null;
const set = (n, x) => { $(n).value = x; }, nextNo = t => /\d/.test(t) ? t.replace(/(\d+)(?!.*\d)/, d => String(+d + 1).padStart(d.length, '0')) : t ? t + '-2' : '';
const store = {get() { try { return JSON.parse(localStorage.getItem(KEEP)); } catch { return null; } }, put(x) { try { x ? localStorage.setItem(KEEP, JSON.stringify(x)) : localStorage.removeItem(KEEP); return true; } catch { return false; } }};
const remember = no => { if (!$('keep').checked) return; const x = Object.fromEntries(MINE.map(k => [k, $(k).value])); x.logo = logo ? logo.toDataURL('image/png') : ''; x.last = no ?? store.get()?.last ?? ''; if (!store.put(x)) say('This browser did not allow saving your details.'); };
function editor() {
  const f = (i, k, label, more = '') => `<label class="field"><span>${label}</span><input ${more || 'type="text"'} data-i="${i}" data-k="${k}" value="${esc(items[i][k])}" autocomplete="off"></label>`, s = (i, k, label, l) => `<label class="field"><span>${label}</span><select data-i="${i}" data-k="${k}">${l.map(([a, b]) => `<option value="${a}" ${String(items[i][k]) === a ? 'selected' : ''}>${b}</option>`).join('')}</select></label>`, n = 'type="number" min="0" step="any" inputmode="decimal"';
  $('lines').innerHTML = items.map((_, i) => `<div class="line-item"><header>Item ${i + 1}<button type="button" data-drop="${i}" aria-label="Remove item ${i + 1}">Remove</button></header>${f(i, 'name', 'Name')}${f(i, 'note', 'Details, if any')}<div class="pair">${f(i, 'hsn', 'HSN or SAC', 'type="text" inputmode="numeric" maxlength="8"')}${s(i, 'unit', 'Unit', UNITS.map(u => [u, u]))}${f(i, 'qty', 'Quantity', n)}${f(i, 'price', 'Price, ₹', n)}${f(i, 'disc', 'Discount, %', n + ' max="100"')}${s(i, 'rate', 'GST', RATES.map(r => [r, r + '%']))}</div></div>`).join('');
}
function freshBuyer() { for (const k of ['bname', 'bgst', 'baddr', 'bcontact', 'ship', 'due']) set(k, ''); set('pos', $('sstate').value); set('date', today()); items = [blank()]; editor(); }
function tips(v, m) {
  const t = [], bad = x => t.push([x, 1]), soft = x => t.push([x, 0]), sg = clean(v.sgst), bg = clean(v.bgst);
  if (m.sample) bad('Sample details are still on this invoice. Change your business and customer before you use it.');
  if (!v.sname.trim()) bad('Add your business name.'); if (!v.saddr.trim()) soft('Add your business address.');
  if (v.type === 'tax' && !sg) bad('A tax invoice needs your GSTIN. Without GST registration you cannot charge GST, so choose Simple bill.'); if (sg && v.type !== 'simple' && !gstOk(sg)) bad('Your GSTIN does not look right. Check all 15 characters.'); else if (sg && v.type !== 'simple' && sg.slice(0, 2) !== v.sstate) bad('Your GSTIN starts with the code of another state.');
  if (bg && !gstOk(bg)) bad('The customer GSTIN does not look right. Check all 15 characters.'); if (!v.bname.trim()) soft('Add the customer name.');
  if (!v.no.trim()) bad('Add an invoice number.'); else if (v.type !== 'quote' && !/^[A-Za-z0-9/-]{1,16}$/.test(v.no.trim())) bad('GST invoice numbers can have up to 16 characters: letters, digits, - and /.');
  if (!m.lines.length) bad('Add at least one item.'); else { if (!m.noTax && m.lines.some(l => !l.hsn.trim())) soft('Some items have no HSN or SAC code.'); if (m.lines.some(l => !l.q || !l.p)) soft('Some items have no price or quantity.'); }
  if (!m.noTax && !bg && m.total >= 50000 && !v.baddr.trim()) bad('For ₹50,000 or more, the customer address is needed even without a GSTIN.');
  if (v.upi.trim() && !/^[\w.-]{2,}@[A-Za-z][A-Za-z0-9]+$/.test(v.upi.trim())) bad('The UPI ID does not look right, so no QR code was added.');
  return t;
}
const doc = () => paper(last.v, last.m, 200 / 72), called = () => `${TYPE[last.v.type].toLowerCase().replace(/ /g, '-')}-${last.v.no.trim().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-') || 'draft'}`;

JT({
  family: 'money', title: 'GST Invoice Maker', sub: ['A proper bill', 'with GST and', 'UPI QR code'], go: 'Make invoice',
  icon: '<path fill="#fff" d="M18 10h70v98l-10-7-10 7-10-7-10 7-10-7-10 7-10-7z"/><path fill="var(--yellow)" d="M18 10h70v20H18z"/><path stroke="var(--ink)" stroke-width="6" d="M30 46h46M30 60h46"/><path fill="var(--coral)" d="M62 66h44v36H62z"/><text x="84" y="95" font-size="30" font-weight="700" text-anchor="middle" font-family="Segoe UI,sans-serif" fill="var(--ink)">₹</text>',
  file: {accept: 'image/*', title: 'Add your logo', hint: 'If you have one. JPG or PNG.', take: async ([f]) => { const c = await readImage(f), k = Math.min(1, 600 / Math.max(c.width, c.height)); logo = newCanvas(c.width * k, c.height * k); const g = logo.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, logo.width, logo.height); thumb(logo); $('nologo').hidden = false; remember(); }},
  stage: '<div class="sheets" id="sheets" tabindex="0" aria-label="Invoice pages"></div>',
  tools: [
    ['Check before you send', '<ul id="tips"></ul>', BTN('fresh', 'Start a new invoice')],
    ['Invoice', SEL('type', 'Kind', [['tax', 'Tax invoice'], ['supply', 'Bill of supply, no GST charged'], ['simple', 'Simple bill, not in GST'], ['quote', 'Proforma invoice']]), `<div id="compobox">${CHK('compo', 'I am in the composition scheme', true)}</div>`, TXT('no', 'Number', 'INV/2026/001', 'text', 'maxlength="30" autocomplete="off"'), TXT('date', 'Date', today(), 'date'), TXT('due', 'Pay by', today(15), 'date'), SEL('copy', 'Copy', [['original', 'Original for recipient'], ['transport', 'Duplicate for transporter'], ['supplier', 'Triplicate for supplier'], ['none', 'Do not print']])],
    ['Items', '<div id="lines"></div>', BTN('more', 'Add an item'), `<div id="inclbox">${CHK('incl', 'Prices include GST', false)}</div>`, CHK('round', 'Round total to a rupee', true)],
    ['Your business', TXT('sname', 'Name', DEMO.sname, 'text', 'maxlength="90" autocomplete="off"'), `<div id="sgstbox">${TXT('sgst', 'GSTIN', DEMO.sgst, 'text', 'maxlength="18" autocapitalize="characters" autocomplete="off" spellcheck="false"')}</div>`, SEL('sstate', 'State', STATES, '27'), AREA('saddr', 'Address', '12 Laxmi Road\nPune 411030'), TXT('scontact', 'Phone or email', '', 'text', 'maxlength="90" autocomplete="off"'), CHK('keep', 'Remember on this device', false), HINT('Saves your business, payment details and logo in this browser only.'), '<button type="button" class="btn" id="nologo" hidden>Remove logo</button>'],
    ['Customer', TXT('bname', 'Name', DEMO.bname, 'text', 'maxlength="90" autocomplete="off"'), TXT('bgst', 'GSTIN, if they have one', DEMO.bgst, 'text', 'maxlength="18" autocapitalize="characters" autocomplete="off" spellcheck="false"'), AREA('baddr', 'Address', '4 Church Street\nBengaluru 560001'), TXT('bcontact', 'Phone or email', '', 'text', 'maxlength="90" autocomplete="off"'), AREA('ship', 'Ship to, if different', '', 2)],
    ['Tax', SEL('pos', 'Place of supply', STATES, '29'), SEL('split', 'GST split', [['auto', 'Choose from the states'], ['intra', 'CGST and SGST'], ['inter', 'IGST, also for SEZ']]), CHK('reverse', 'Reverse charge', false), HINT('', 'why')],
    ['Payment', TXT('upi', 'UPI ID for the QR code', '', 'text', 'placeholder="name@bank" autocomplete="off" spellcheck="false"'), AREA('bank', 'Bank details', ''), TXT('signer', 'Signature line', 'Authorised signatory', 'text', 'maxlength="60"'), AREA('terms', 'Notes or terms', 'Thank you for your business.', 2)],
    ['Look', COL('accent', 'Main colour', '#1f3d12')]],
  wait: 200,
  sync(v) {
    const tax = v.type === 'tax' || v.type === 'quote'; $('compobox').hidden = v.type !== 'supply'; $('sgstbox').hidden = v.type === 'simple'; $('inclbox').hidden = !tax; $('pos').closest('fieldset').hidden = !tax;
  },
  input(e, v) {
    if (e.dataset.k) { items[e.dataset.i][e.dataset.k] = e.value; return; }
    const c = clean(e.value || '').slice(0, 2); if (e.name === 'sgst' && clean(e.value).length === 15 && STATE[c]) { set('sstate', c); if (!clean(v.bgst)) set('pos', c); } if (e.name === 'bgst' && clean(e.value).length === 15 && STATE[c]) set('pos', c);
    if (e.name === 'keep' && !v.keep) { store.put(null); say('Saved details removed from this browser.'); } else if (e.name === 'keep' || MINE.includes(e.name)) remember();
  },
  async make(v) {
    const noTax = v.type === 'supply' || v.type === 'simple', inter = v.split === 'auto' ? v.sstate !== v.pos : v.split === 'inter', m = calc(items, {noTax, inter, incl: v.incl, reverse: v.reverse && !noTax, round: v.round});
    Object.assign(m, {noTax, inter, sellState: !!STATE[v.sstate], sample: v.sname === DEMO.sname || v.bname === DEMO.bname || clean(v.sgst) === DEMO.sgst && v.type !== 'simple' || clean(v.bgst) === DEMO.bgst});
    const t = tips(v, m), upi = v.upi.trim(); m.qr = null;
    if (upi && m.total > 0 && !t.some(x => x[0].startsWith('The UPI ID'))) { await lib(QRLIB); qrcode.stringToBytes = s => [...new TextEncoder().encode(s)]; m.qr = qrcode(0, 'M'); m.qr.addData(`upi://pay?pa=${encodeURIComponent(upi).replace('%40', '@')}&pn=${encodeURIComponent(v.sname.trim())}&am=${m.total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(v.no.trim())}`); m.qr.make(); }
    last = {v, m}; const l = paper(v, m, Math.min(2.4, 1.3 * (devicePixelRatio || 1))), box = $('sheets'), top = box.scrollTop; l.forEach((c, i) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Page ${i + 1}, total ₹${num(m.total, 2)}`); }); box.replaceChildren(...l); box.scrollTop = top;
    $('tips').innerHTML = t.map(([x, b]) => `<li class="${b ? 'bad' : ''}">${x}</li>`).join('') || '<li>No missing details found. Check the rates and codes yourself.</li>'; $('why').textContent = inter ? 'IGST is used because the supply goes to another state or an SEZ.' : 'CGST and SGST are used because both states are the same.'; if (v.split !== 'auto') $('why').textContent = 'You chose this split yourself.';
    jt.state(`Total ₹${num(m.total, 2)}`);
  },
  ready() {
    editor(); $('more').onclick = () => { items.push(blank()); editor(); $('lines').lastElementChild.querySelector('input').focus(); jt.changed(); };
    $('lines').onclick = e => { const b = e.target.closest('[data-drop]'); if (!b) return; items.splice(+b.dataset.drop, 1); if (!items.length) items = [blank()]; editor(); jt.changed(); };
    $('fresh').onclick = () => { const was = $('sname').value === DEMO.sname; for (const k of ['sname', 'sgst', 'saddr']) if ($(k).value === $(k).defaultValue) set(k, ''); set('no', was ? $('no').value : nextNo($('no').value.trim())); freshBuyer(); jt.changed(); say('New invoice started'); };
    $('nologo').onclick = () => { logo = null; $('nologo').hidden = true; remember(); const i = document.querySelector('#upbox img'); if (i) i.replaceWith(Object.assign(document.createElement('span'), {className: 'pic'})); $('fname').textContent = 'If you have one. JPG or PNG.'; jt.changed(); };
    const k = store.get(); if (k) { $('keep').checked = true; for (const n of MINE) if (typeof k[n] === 'string') set(n, k[n]); if (k.last) set('no', nextNo(k.last)); freshBuyer(); if (/^data:image\/png;base64,/.test(k.logo || '')) { const im = new Image(); im.onload = () => { logo = newCanvas(im.width, im.height); logo.getContext('2d').drawImage(im, 0, 0); thumb(logo); $('nologo').hidden = false; window.jt?.changed(); }; im.src = k.logo; } }
  },
  reset() { items = demoItems(); editor(); },
  save: [['Invoice', 'PDF', () => { dl(picturePdf(doc(), called()), called() + '.pdf'); remember(last.v.no.trim()); }],
    ['Picture', 'PNG', async () => { const l = doc(); if (l.length === 1) dl(await toBlob(l[0]), called() + '.png'); else { const f = []; for (const [i, c] of l.entries()) f.push({name: `page-${i + 1}.png`, data: await toBlob(c)}); dl(await zipFiles(f), called() + '.zip'); } }],
    ['Print', '', async () => {
      document.getElementById('printer')?.remove(); const f = document.createElement('iframe'); f.id = 'printer'; f.title = 'Print'; f.style.cssText = 'position:fixed;width:0;height:0;border:0'; document.body.append(f); const d = f.contentDocument;
      d.head.innerHTML = '<style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:210mm;height:296.5mm;break-after:page}img:last-child{break-after:auto}</style>'; d.title = called(); const im = paper(last.v, last.m, 300 / 72).map(c => { const i = d.createElement('img'); i.src = c.toDataURL('image/png'); return i; }); d.body.append(...im); await Promise.all(im.map(i => i.decode())); f.contentWindow.focus(); f.contentWindow.print(); remember(last.v.no.trim());
    }]]
});
