/* JoogadTools 1.0.0 */
const QRLIB = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js', FACE = '"Segoe UI","Noto Sans",Roboto,"Nirmala UI","Noto Sans Devanagari",Arial,sans-serif', SAMPLE = 'yourshop@example';
/* Card width and height in mm, then how many fit on one A4 page: columns, rows, page lies on its side */
const SIZE = {a6: ['Counter card, A6', 105, 148.5, 2, 2, 0], a5: ['Counter stand, A5', 148.5, 210, 2, 1, 1], a4: ['Wall poster, A4', 210, 297, 1, 1, 0], a7: ['Table card, A7', 74.25, 105, 4, 2, 1], sq: ['Square sticker, 9 cm', 90, 90, 2, 3, 0]};
const WORDS = {en: ['Scan to pay', 'with any UPI app'], hi: ['स्कैन करके भुगतान करें', 'किसी भी UPI ऐप से'], both: ['Scan to pay', 'स्कैन करके भुगतान करें']};
let logo = null, cards = [], last = null;

const upiOk = t => /^[\w.-]{2,}@[A-Za-z][A-Za-z0-9]+$/.test(t);
const link = (id, name, amount, note) => `upi://pay?pa=${encodeURIComponent(id).replace('%40', '@')}&pn=${encodeURIComponent(name)}${amount ? `&am=${amount.toFixed(2)}` : ''}&cu=INR${note ? `&tn=${encodeURIComponent(note)}` : ''}`;
function money(t, where) { const n = Number(String(t).replace(/[₹,\s]/g, '')); if (!(n > 0) || n > 1e7 || !/^\d*\.?\d{0,2}$/.test(String(t).replace(/[₹,\s]/g, ''))) throw new Error(`${where} needs an amount like 20 or 49.50.`); return n; }
function readItems(text) {
  return text.split('\n').map(l => l.trim()).filter(Boolean).map((l, i) => { const m = l.match(/^(.*?)[\s,:-]*(?:₹|rs\.?)?\s*([\d,]*\.?\d+)$/i); if (!m || !m[1].trim()) throw new Error(`Line ${i + 1} should have a name and a price, like Tea, 10.`); return {item: m[1].trim().slice(0, 60), amount: money(m[2], m[1].trim())}; });
}
function code(text) { qrcode.stringToBytes = s => [...new TextEncoder().encode(s)]; const q = qrcode(0, logo ? 'H' : 'M'); q.addData(text); q.make(); return q; }
const shade = c => { const [r, g, b] = [1, 3, 5].map(i => (parseInt(c.slice(i, i + 2), 16) / 255) ** 2.2); return r * .213 + g * .715 + b * .072; };

/* One QR with its white border of four modules, which scanners need */
function drawCode(g, q, x, y, s) {
  const n = q.getModuleCount(), z = s / (n + 8); g.fillStyle = '#fff'; g.fillRect(x, y, s, s); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) { const a = Math.round((c + 4) * z * g.k) / g.k, b = Math.round((r + 4) * z * g.k) / g.k; g.fillRect(x + a, y + b, Math.round((c + 5) * z * g.k) / g.k - a, Math.round((r + 5) * z * g.k) / g.k - b); }
  if (logo) { const L = n * z * .2, o = x + (s - L) / 2, p = y + (s - L) / 2, e = z * .8, k = Math.min(L / logo.width, L / logo.height); g.fillStyle = '#fff'; g.fillRect(o - e, p - e, L + e * 2, L + e * 2); g.drawImage(logo, x + (s - logo.width * k) / 2, y + (s - logo.height * k) / 2, logo.width * k, logo.height * k); }
}
/* Draws a card 100 units wide. px is its width in pixels. */
function drawCard(card, v, px) {
  const [, mw, mh] = SIZE[v.size], H = 100 * mh / mw, c = newCanvas(px, px * mh / mw), g = c.getContext('2d'), bold = v.style === 'bold', K = v.accent, on = bold ? shade(K) > .36 ? '#14141c' : '#ffffff' : '#14141c', dim = bold ? on : '#4a4a55'; g.scale(px / 100, px / 100); g.imageSmoothingQuality = 'high';
  g.fillStyle = bold ? K : '#fff'; g.fillRect(0, 0, 100, H + 1); if (v.style === 'frame') { g.strokeStyle = K; g.lineWidth = 3.4; g.strokeRect(4.2, 4.2, 91.6, H - 8.4); }
  const font = (s, b) => g.font = `${b ? 700 : 500} ${s}px ${FACE}`, sq = H < 110, side = sq ? 55 : 74;
  const split = (t, s, b, max) => { font(s, b); if (g.measureText(t).width <= 84) return [[t], s]; const w = t.split(' '); if (max > 1 && w.length > 1) { let best = null; for (let i = 1; i < w.length; i++) { const l = [w.slice(0, i).join(' '), w.slice(i).join(' ')], m = Math.max(...l.map(x => g.measureText(x).width)); if (!best || m < best[1]) best = [l, m]; } return [best[0], Math.min(s, s * 84 / best[1])]; } return [[t], s * 84 / g.measureText(t).width]; };
  const block = (rows, top, room) => { // rows of [text, size, bold, colour, lines allowed], shrunk together when they need more room
    const l = rows.filter(r => r[0]).map(([t, s, b, col, n]) => { const [a, z] = split(t, s, b, n); return {a, z, b, col}; }), tall = l.reduce((s, r) => s + r.a.length * r.z * 1.3, 0), k = Math.min(1, room / tall); let y = top + (room - tall * k) / 2; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (const r of l) for (const t of r.a) { font(r.z * k, r.b); g.fillStyle = r.col; g.fillText(t, 50, y + r.z * k * 1.02); y += r.z * k * 1.3; }
  };
  const pad = sq ? 7 : 9, foot = sq ? 23 : 38, top = H - foot - side - 1, [w1, w2] = WORDS[v.lang]; block([[v.name.trim(), sq ? 10 : 11.5, true, on, 2]], pad, top - pad - 2);
  const x = (100 - side) / 2; if (v.style !== 'bold') { g.fillStyle = v.style === 'frame' ? K : '#14141c'; g.fillRect(x - .7, top - .7, side + 1.4, side + 1.4); } g.k = px / 100; drawCode(g, card.q, x, top, side);
  const cost = card.amount ? '₹' + num(card.amount, card.amount % 1 ? 2 : 0) : '';
  if (sq && card.item) block([[`${card.item}  ${cost}`, 9, true, on, 1], [w1, 5, true, on, 1]], top + side + 1.5, foot - pad + 1); // a small square has room for two lines only
  else block([[card.item, 8, true, on, 2], [cost, 13, true, on, 1], [w1, card.amount ? 6 : 8.5, true, on, 1], [w2, 5, false, dim, 1], [v.showid ? v.upi.trim() : '', 4.8, false, dim, 1]], top + side + 1.5, foot - pad + 1);
  if (last.sample) { g.save(); g.translate(50, top + side / 2); g.rotate(-.5); g.fillStyle = '#d3122e'; g.fillRect(-50, -8, 100, 16); g.fillStyle = '#fff'; font(11, true); g.textAlign = 'center'; g.fillText('SAMPLE', 0, 4); g.restore(); }
  return c;
}
/* A4 pages. With one card the page is filled with copies; with a list every item gets its own card. */
function pageCount(v) { const [, , , c, r] = SIZE[v.size]; return Math.ceil(cards.length / (c * r)); }
function drawPage(v, i, dpi) {
  const [, w, h, cols, rows, side] = SIZE[v.size], k = dpi / 25.4, W = side ? 297 : 210, H = side ? 210 : 297, c = newCanvas(W * k, H * k), g = c.getContext('2d'), per = cols * rows, mx = (W - w * cols) / 2, my = (H - h * rows) / 2; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
  for (let n = 0; n < per; n++) { const card = cards.length === 1 ? cards[0] : cards[i * per + n]; if (!card) break; const d = drawCard(card, v, Math.round(w * k)); g.drawImage(d, (mx + n % cols * w) * k, (my + (n / cols | 0) * h) * k, w * k, h * k); d.width = 1; }
  if (per > 1) { g.strokeStyle = '#9a9aa3'; g.lineWidth = Math.max(1, .15 * k); g.setLineDash([2 * k, 1.5 * k]); g.beginPath(); for (let a = mx ? 0 : 1; a <= cols - (mx ? 0 : 1); a++) { g.moveTo((mx + a * w) * k, 0); g.lineTo((mx + a * w) * k, c.height); } for (let b = my ? 0 : 1; b <= rows - (my ? 0 : 1); b++) { g.moveTo(0, (my + b * h) * k); g.lineTo(c.width, (my + b * h) * k); } g.stroke(); }
  return c;
}
function pagesPdf(v, title) {
  const parts = [], at = []; let len = 0; const put = x => { const u = typeof x === 'string' ? Uint8Array.from(x, c => c.charCodeAt(0)) : x; parts.push(u); len += u.length; }, obj = (n, h, d) => { at[n] = len; put(`${n} 0 obj\n${h}\n`); if (d) { put('stream\n'); put(d); put('\nendstream\n'); } put('endobj\n'); };
  const side = SIZE[v.size][5], [W, H] = side ? [841.89, 595.28] : [595.28, 841.89], s = `q ${W} 0 0 ${H} 0 0 cm /I Do Q`, count = pageCount(v); put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  for (let i = 0; i < count; i++) { const n = 4 + i * 3, c = drawPage(v, i, count > 12 ? 200 : 300), d = unb64(c.toDataURL('image/jpeg', .94).split(',')[1]); obj(n + 2, `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${d.length} >>`, d); obj(n + 1, `<< /Length ${s.length} >>`, s); obj(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Contents ${n + 1} 0 R /Resources << /XObject << /I ${n + 2} 0 R >> >> >>`); c.width = 1; }
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, `<< /Type /Pages /Count ${count} /Kids [${[...Array(count)].map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`); obj(3, `<< /Title <FEFF${[...Array(title.length)].map((_, i) => title.charCodeAt(i).toString(16).padStart(4, '0')).join('')}> /Producer (JoogadTools) >>`);
  const x = len, n = 4 + count * 3; put(`xref\n0 ${n}\n0000000000 65535 f \n${at.slice(1).map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(parts, {type: 'application/pdf'});
}
const slug = t => t.trim().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'shop';
const mine = () => { if (last.sample) throw new Error('This is a sample. Add your own UPI ID and shop name first.'); };
async function pictures(draw, end) { const v = last.v, l = []; for (const [i, c] of cards.entries()) { const p = draw(c, v); l.push({name: `${cards.length > 1 ? `${String(i + 1).padStart(2, '0')}-${slug(c.item)}` : slug(v.name)}-${end}.png`, data: await toBlob(p)}); p.width = 1; } l.length > 1 ? dl(await zipFiles(l), `${slug(v.name)}-${end}.zip`) : dl(l[0].data, l[0].name); }

JT({
  family: 'place', title: 'UPI QR Maker', sub: ['Payment cards', 'to print for', 'your shop'], go: 'Make cards',
  icon: '<path fill="#fff" d="M24 8h72v104H24z"/><path fill="var(--yellow)" d="M24 8h72v20H24z"/><path fill="var(--ink)" d="M36 38h18v18H36zM66 38h18v18H66zM36 66h18v18H36zM66 66h8v8h-8zM76 76h8v8h-8z"/><path fill="#fff" d="M41 43h8v8h-8zM71 43h8v8h-8zM41 71h8v8h-8z"/><path fill="var(--coral)" d="M24 92h72v20H24z"/>',
  file: {accept: 'image/*', title: 'Add your logo', hint: 'For the middle of the QR', take: async ([f]) => { const c = await readImage(f), k = Math.min(1, 500 / Math.max(c.width, c.height)); logo = newCanvas(c.width * k, c.height * k); const g = logo.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, logo.width, logo.height); thumb(logo); $('nologo').hidden = false; }},
  stage: '<div class="show one" id="show" tabindex="0" aria-label="Payment cards"></div>',
  tools: [
    ['Who gets the money', TXT('upi', 'UPI ID', SAMPLE, 'text', 'autocomplete="off" autocapitalize="none" spellcheck="false" inputmode="email" maxlength="100"'), TXT('name', 'Shop or account name', 'Your Shop Name', 'text', 'autocomplete="off" maxlength="60"'), HINT('This page cannot check who owns an ID. Scan the printed card and pay ₹1 to yourself before you use it.')],
    ['Amount', OPT('mode', [['open', 'Customer types the amount'], ['fixed', 'Same amount every time'], ['list', 'One QR for each item']]), `<div id="fixedbox">${TXT('amount', 'Amount, ₹', '100', 'text', 'inputmode="decimal" autocomplete="off"')}</div>`, `<div id="listbox">${AREA('list', 'Items and prices, one on each line', 'Tea, 10\nCoffee, 20\nSamosa plate, 35\nCold drink, 40', 6)}</div>`, TXT('note', 'Payment note, if any', '', 'text', 'maxlength="50" autocomplete="off"')],
    ['Card', SEL('size', 'Size', Object.entries(SIZE).map(([k, s]) => [k, s[0]])), SEG('style', [['bold', 'Bold'], ['frame', 'Frame'], ['plain', 'Less ink']]), COL('accent', 'Colour', '#0c3550'), SEL('lang', 'Words on the card', [['both', 'English and Hindi'], ['en', 'English'], ['hi', 'Hindi']]), CHK('showid', 'Show the UPI ID', true), '<button type="button" class="btn" id="nologo" hidden>Remove logo</button>'],
    ['Preview', SEG('view', [['card', 'Card'], ['page', 'A4 page']]), HINT('', 'fits')]],
  wait: 150,
  sync(v) { $('fixedbox').hidden = v.mode !== 'fixed'; $('listbox').hidden = v.mode !== 'list'; $('accent').closest('label').hidden = v.style === 'plain'; },
  async make(v) {
    const id = v.upi.trim(), name = v.name.trim(); if (!upiOk(id)) throw new Error('Enter a UPI ID like name@bank.'); if (!name) throw new Error('Enter the shop or account name.');
    const list = v.mode === 'list' ? readItems(v.list) : [{item: '', amount: v.mode === 'fixed' ? money(v.amount, 'The card') : 0}]; if (!list.length) throw new Error('Add at least one item and price.'); if (list.length > 100) throw new Error('Use up to 100 items at a time.');
    await lib(QRLIB); cards = list.map(c => ({...c, q: code(link(id, name, c.amount, [c.item, v.note.trim()].filter(Boolean).join(', ').slice(0, 80)))})); last = {v, sample: id === SAMPLE || name === 'Your Shop Name'};
    const pages = pageCount(v), per = SIZE[v.size][3] * SIZE[v.size][4], box = $('show'), page = v.view === 'page', r = Math.min(2, devicePixelRatio || 1); box.className = 'show ' + (page ? 'page' : cards.length > 1 ? 'many' : 'one');
    const out = page ? [...Array(Math.min(pages, 6))].map((_, i) => drawPage(v, i, 75 * r)) : cards.map(c => drawCard(c, v, (cards.length > 1 ? 260 : 520) * r)); out.forEach((c, i) => { c.setAttribute('role', 'img'); c.setAttribute('aria-label', page ? `A4 page ${i + 1}` : `Payment card ${name}${cards[i].item ? ', ' + cards[i].item : ''}${cards[i].amount ? ', ₹' + cards[i].amount : ''}`); }); box.replaceChildren(...out);
    $('fits').textContent = `${per === 1 ? 'One card fills an A4 page.' : `${per} cards fit on an A4 page.`}${pages > 6 && page ? ` Showing the first 6 of ${pages} pages.` : ''} Print at actual size, 100%.`; jt.state(cards.length > 1 ? `${cards.length} cards, ${pages} ${pages > 1 ? 'pages' : 'page'}` : 'Card ready');
  },
  ready() { $('nologo').onclick = () => { logo = null; $('nologo').hidden = true; const i = document.querySelector('#upbox img'); if (i) i.replaceWith(Object.assign(document.createElement('span'), {className: 'pic'})); $('fname').textContent = 'For the middle of the QR'; jt.changed(); }; },
  save: [['A4 pages to print', 'PDF', () => { mine(); dl(pagesPdf(last.v, last.v.name.trim() + ' UPI QR'), slug(last.v.name) + '-upi-cards.pdf'); }],
    ['Card picture', 'PNG', async () => { mine(); await pictures((c, v) => drawCard(c, v, 1400), 'card'); }],
    ['Only the QR', 'PNG', async () => { mine(); await pictures(c => { const p = newCanvas(1200, 1200), g = p.getContext('2d'); g.k = 1; g.imageSmoothingQuality = 'high'; drawCode(g, c.q, 0, 0, 1200); return p; }, 'qr'); }]]
});
