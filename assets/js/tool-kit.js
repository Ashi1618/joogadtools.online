/* JoogadTools 1.0.0 */
/* Shared layout code for every tool page.
   The page HTML holds the frame (name, heading, article, footer). A tool's script.js calls JT({...})
   with its preview, controls and a make() function. This file draws them, collects the control
   values, runs make(), and handles upload, reset and save. Everything lives in window.JTKit. */
(() => {
'use strict';
const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = (n, d = 0) => Number(n).toLocaleString('en-IN', {minimumFractionDigits: d, maximumFractionDigits: d});
const size = b => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;
const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-'); };
const base = n => n.replace(/\.[^.]+$/, '') || 'file';

/* One colour pair per tool family */
const FAMILY = {
  dots: {panel: '#ffd12e', ink: '#221a7a', cta: '#ff5a64', mark: '<circle r="9"/>'},
  grid: {panel: '#ff9ac1', ink: '#0f4740', cta: '#ffd12e', mark: '<path d="M-9.500-9.500h19v19h-19z"/>'},
  studio: {panel: '#86d0ff', ink: '#5c1026', cta: '#ffc53d', mark: '<path d="M-9-12h18v24h-18z"/><path fill="#86d0ff" d="M-6.500 12c0-7 3-9 6.500-9s6.500 2 6.500 9z"/><circle cy="-3" r="4.600" fill="#86d0ff"/>'},
  photo: {panel: '#ffa45c', ink: '#3b1248', cta: '#ffe14d', mark: '<rect x="-9" y="-7" width="18" height="14"/><circle cx="-3" cy="-1" r="2.6" fill="#ffa45c"/>'},
  text: {panel: '#c9b3ff', ink: '#2a1458', cta: '#ff8f70', mark: '<path d="M-9-8h18v4h-18zM-9-2h18v4h-18zM-9 4h11v4h-11z"/>'},
  data: {panel: '#7fe0c0', ink: '#0d3b4a', cta: '#ff9a70', mark: '<path d="M-9 2h5v7h-5zM-2.5-3h5v12h-5zM4-9h5v18h-5z"/>'},
  money: {panel: '#c8ec5a', ink: '#1f3d12', cta: '#ff9ccb', mark: '<circle r="9"/><path fill="#c8ec5a" d="M-4-5h8v2h-8zM-4-1h8v2h-8z"/>'},
  secret: {panel: '#ff7a5c', ink: '#2b1020', cta: '#ffd54a', mark: '<path d="M-8-1h16v10h-16zM-5.500-1v-3a5.500 5.500 0 0 1 11 0v3h-3v-3a2.500 2.500 0 0 0-5 0v3z"/>'},
  file: {panel: '#9db8ff', ink: '#14246b', cta: '#ffb43d', mark: '<path d="M-7-10h9l5 5v15h-14z"/>'},
  place: {panel: '#6fd8e6', ink: '#0c3550', cta: '#ffcf3f', mark: '<path d="M0 10c-5-7-7-9-7-13a7 7 0 0 1 14 0c0 4-2 6-7 13z"/><circle cy="-3" r="2.600" fill="#6fd8e6"/>'}
};

/* Control builders. Each returns markup; the name becomes the key in the values object. */
const R = (n, label, min, max, val, unit = '', step = 1) => `<div class="row"><div><label class="lab" for="${n}">${label}</label><output id="${n}-o"></output></div><input type="range" id="${n}" name="${n}" min="${min}" max="${max}" value="${val}" step="${step}" data-u="${unit}"></div>`;
const radios = (n, list, on) => list.map(([v, l, s], i) => `<label><input type="radio" name="${n}" value="${esc(v)}" ${(on === undefined ? !i : v === on) ? 'checked' : ''}>${l}${s ? `<small>${s}</small>` : ''}</label>`).join('');
const SEG = (n, list, on) => `<div class="seg n${list.length}">${radios(n, list, on)}</div>`;
const OPT = (n, list, on, two) => `<div class="opts ${two ? 'two' : ''}">${radios(n, list, on)}</div>`;
const CHK = (n, label, on) => `<label class="sw">${label} <input type="checkbox" name="${n}" id="${n}" ${on ? 'checked' : ''}></label>`;
const SEL = (n, label, list, on) => `<label class="field"><span>${label}</span><select name="${n}" id="${n}">${list.map(([v, l]) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${l}</option>`).join('')}</select></label>`;
const TXT = (n, label, val = '', type = 'text', more = '') => `<label class="field" data-for="${n}"><span>${label}</span><input type="${type}" name="${n}" id="${n}" value="${esc(val)}" ${more}></label>`;
const AREA = (n, label, val = '', rows = 3) => `<label class="field" data-for="${n}"><span>${label}</span><textarea name="${n}" id="${n}" rows="${rows}">${esc(val)}</textarea></label>`;
const COL = (n, label, val) => `<label class="pick">${label} <input type="color" name="${n}" id="${n}" value="${val}"></label>`;
const BTN = (id, label) => `<button type="button" class="btn" id="${id}">${label}</button>`;
const HINT = (t, id = '') => `<p class="hint" ${id ? `id="${id}"` : ''}>${t}</p>`;
const pane = (n, label, val = '', cls = '', more = '') => `<div class="pane ${cls}"><b><label for="${n}">${label}</label> <span id="${n}-n"></span></b><textarea id="${n}" ${more.includes('readonly') ? '' : `name="${n}" form="tools"`} spellcheck="false" ${more}>${esc(val)}</textarea></div>`;
const facts = list => `<dl class="facts">${list.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const table = (head, rows, numeric = []) => `<table><thead><tr>${head.map((h, i) => `<th class="${numeric.includes(i) ? 'n' : ''}">${esc(h)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((c, i) => `<td class="${numeric.includes(i) ? 'n' : ''}">${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

/* Messages, downloads, libraries */
let sayTimer;
function say(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => $('toast').hidden = true, 4500); }
function dl(data, name, type = 'text/plain;charset=utf-8') {
  const blob = data instanceof Blob ? data : new Blob([data], {type}), a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 8000); say(`Saved ${name}`);
}
async function copy(text) { try { await navigator.clipboard.writeText(text); say('Copied'); } catch { say('The browser blocked copying. Select the text and copy it yourself.'); } }
/* Helper files from CDNs. Each one is checked against a known hash before it may run. */
const SRI = {
  'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.3.2/dist/pdf-lib.min.js': 'efrYiIOZVx/z6FwzQ4YHz9HQQSNM6M8//Qt5tToZqfqqS0qazRX/CMz9IcN83p4y',
  'https://cdn.jsdelivr.net/npm/@vladmandic/face-api@1.7.15/dist/face-api.min.js': 'RJMMh0fwlB53Qq1Bn1+XUmUjo4hP+w8tsH/xyQS+yZIBHzsQHQ3a9S+OHgHRDCvz',
  'https://cdn.jsdelivr.net/npm/exifr@7.1.3/dist/full.umd.js': 'KrOocIA+lZcNUz2MDavnT/FuX+CbTREJihUi0bp8QUSwhE2AkGTNpv2b7yMbBkx5',
  'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.0/dist/ort.min.js': '8qLWF+KIuuge6W7BbMGF2/Czq28A753/7153UfFMQ6YD9JsC1yluVOcKyB83loGb',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js': 'GJqSu7vueQ9qN0E9yLPb3Wtpd7OrgK8KmYzC8T1IysG1bcvxvIO4qtYR/D3A991F',
  'https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js': 'mgWScxWVKP8F7PBbpNp7i/aSb17kN0LcifBpahAplF3Mn0GR4/u1oMpWIm2rD8yY',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css': 'sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H',
  'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js': 'cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH',
  'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js': '/1qUCSGwTur9vjf/z9lmu/eCUYbpOTgSjmpbMQZ1/CtX2v/WcAIKqRv+U1DUCG6e',
  'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js': 'mZT2gIty7ZDdOGkxfP6joZcYdMW1Jvj9dRlfpTmaJAKKXTqzygtB22k7FLe+KZC1',
  'https://unpkg.com/@zip.js/zip.js@2.7.45/dist/zip.min.js': 'uZACKPiuh0Kslj0t/pqCR7eFitr5JhWg6DBOZjKghxdb5bi6g5WcyfBCuP499S57',
  'https://unpkg.com/pdf-lib@1.17.1/dist/pdf-lib.min.js': 'weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI'
};
const libs = {};
function lib(url) {
  return libs[url] ||= new Promise((ok, no) => {
    const css = url.endsWith('.css'), s = document.createElement(css ? 'link' : 'script');
    if (SRI[url]) s.integrity = 'sha384-' + SRI[url];
    s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    if (css) { s.rel = 'stylesheet'; s.href = url; } else s.src = url;
    s.onload = ok; s.onerror = () => { delete libs[url]; s.remove(); no(new Error('This tool loads a helper file from the internet. Check your connection and try again.')); };
    document.head.append(s);
  });
}

/* Pictures */
const newCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
async function readImage(file) {
  if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image. Choose a JPG, PNG or WebP photo.`);
  const url = URL.createObjectURL(file), im = new Image(); im.src = url;
  try { await im.decode(); } catch { throw new Error(`This browser cannot open ${file.name}. Save it as JPG or PNG and try again.`); } finally { setTimeout(() => URL.revokeObjectURL(url), 0); }
  const w = im.naturalWidth || 1000, h = im.naturalHeight || 1000, k = Math.min(1, Math.sqrt(16e6 / (w * h))), c = newCanvas(w * k, h * k); // phones refuse canvases above about 16 megapixels
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); c.fullW = w; c.fullH = h; return c;
}
const toBlob = (c, type = 'image/png', q) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('Could not create the image. Try a smaller size.')), type, q));
function thumb(c) {
  const t = newCanvas(144, 144), m = Math.min(c.width, c.height), old = document.querySelector('#upbox .pic, #upbox img'); if (!old) return;
  t.getContext('2d').drawImage(c, (c.width - m) / 2, (c.height - m) / 2, m, m, 0, 0, 144, 144); const i = new Image(); i.alt = ''; i.src = t.toDataURL(); old.replaceWith(i);
}
/* A picture from a web address, as a File. Sites can refuse this, so the message says what to do. */
async function fromLink(link) {
  let u; try { u = new URL(link.trim()); } catch { throw new Error('Paste a full link that starts with https://'); }
  if (!/^(https?|data):$/.test(u.protocol)) throw new Error('Paste a full link that starts with https://');
  const name = decodeURIComponent(u.pathname.split('/').pop() || '') || 'picture';
  if (u.protocol === 'data:') { const b = await (await fetch(u)).blob(); return new File([b], 'picture', {type: b.type}); }
  const im = new Image(); im.crossOrigin = 'anonymous'; im.referrerPolicy = 'no-referrer'; im.src = u.href;
  try { await im.decode(); } catch { throw new Error('That site does not let other pages read its pictures. Save the picture to your device and upload it.'); }
  const k = Math.min(1, Math.sqrt(16e6 / (im.naturalWidth * im.naturalHeight))), c = newCanvas(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  return new File([await toBlob(c)], base(name) + '.png', {type: 'image/png'});
}
/* Sample photo: a balloon over hills */
function scenePhoto(w = 1600) {
  const c = newCanvas(w, w * .75), g = c.getContext('2d'); g.scale(w / 1200, w / 1200);
  const s = g.createLinearGradient(0, 0, 0, 760); ['#2f7fb5', '#8cc7d8', '#ffd9b0', '#ffb08a'].forEach((k, i) => s.addColorStop(i / 3, k)); g.fillStyle = s; g.fillRect(0, 0, 1200, 900);
  const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
  disc(930, 560, 56, '#fff3cf'); for (const [x, y, k] of [[190, 200, 1], [980, 250, .9]]) { for (const [a, b, r] of [[-70, 10, 34], [-30, -12, 48], [25, -22, 56], [75, 2, 40]]) disc(x + a * k, y + b * k, r * k, '#ffffffe0'); }
  [['#9a7fa8', 640, 42, 150, .4], ['#5b978c', 715, 36, 190, 2.2], ['#22604c', 800, 28, 230, 4.1]].forEach(([f, y, a, d, p]) => { g.fillStyle = f; g.beginPath(); g.moveTo(0, 900); for (let x = 0; x <= 1200; x += 6) g.lineTo(x, y + a * Math.sin(x / d + p) + a * .4 * Math.sin(x / d * 2.7 + p)); g.lineTo(1200, 900); g.fill(); });
  g.save(); g.translate(570, 350); const env = k => { g.beginPath(); g.moveTo(0, -270); g.bezierCurveTo(k * 1.28, -270, k * 1.25, 40, k * .2, 215); g.lineTo(-k * .2, 215); g.bezierCurveTo(-k * 1.25, 40, -k * 1.28, -270, 0, -270); g.closePath(); };
  [[235, '#e5325f'], [178, '#ffd12e'], [112, '#e5325f'], [42, '#fff4dc']].forEach(([k, f]) => { env(k); g.fillStyle = f; g.fill(); }); env(235);
  const h = g.createRadialGradient(-80, -130, 30, 0, -40, 290); h.addColorStop(0, '#ffffff60'); h.addColorStop(.45, '#ffffff00'); h.addColorStop(1, '#3c00326b'); g.fillStyle = h; g.fill();
  g.strokeStyle = '#4a2b22'; g.lineWidth = 4; for (const k of [-1, 1]) { g.beginPath(); g.moveTo(k * 44, 215); g.lineTo(k * 32, 278); g.stroke(); } g.fillStyle = '#8b5232'; g.fillRect(-38, 274, 76, 54); g.restore(); return c;
}
/* Sample object: a mango, on a clear or plain background */
function mangoPhoto(bg) {
  const c = newCanvas(1200, 900), g = c.getContext('2d'); if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1200, 900); }
  const body = new Path2D('M610 250c150-40 290 70 280 230-10 170-170 260-330 240-170-20-260-140-230-260 30-110 150-170 280-210z'), f = g.createRadialGradient(540, 400, 30, 610, 490, 340);
  ['#ffe27a', '#ffb62e', '#f47a1f', '#c93a2b'].forEach((k, i) => f.addColorStop(i / 3, k)); g.fillStyle = f; g.fill(body);
  g.fillStyle = '#ffffff55'; g.beginPath(); g.ellipse(490, 390, 60, 26, -.6, 0, TAU); g.fill(); g.strokeStyle = '#5d3a1a'; g.lineWidth = 16; g.lineCap = 'round'; g.beginPath(); g.moveTo(618, 262); g.quadraticCurveTo(620, 220, 650, 196); g.stroke();
  g.fillStyle = '#2f7d3b'; g.fill(new Path2D('M648 200c60-70 170-80 240-20-70 50-170 70-240 20z')); g.strokeStyle = '#1d5427'; g.lineWidth = 5; g.beginPath(); g.moveTo(655, 198); g.quadraticCurveTo(760, 160, 870, 182); g.stroke(); return c;
}

/* Plain ZIP without compression, for files that are already compressed */
const CRC = Array.from({length: 256}, (_, n) => { for (let i = 0; i < 8; i++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; });
async function zipFiles(files) {
  const d = new Date(), time = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, date = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate(), out = [], dir = []; let at = 0, dirLen = 0;
  const bytes = (...f) => { const v = new DataView(new ArrayBuffer(f.reduce((s, [n]) => s + n, 0))); let p = 0; for (const [n, x] of f) { n === 4 ? v.setUint32(p, x, true) : v.setUint16(p, x, true); p += n; } return new Uint8Array(v.buffer); };
  for (const f of files) {
    const data = new Uint8Array(await new Blob([f.data]).arrayBuffer()), nm = new TextEncoder().encode(f.name); let c = ~0; for (const v of data) c = CRC[(c ^ v) & 255] ^ c >>> 8; c = ~c >>> 0;
    const common = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, date], [4, c], [4, data.length], [4, data.length], [2, nm.length], [2, 0]];
    const head = bytes([4, 0x04034b50], ...common), cen = bytes([4, 0x02014b50], [2, 20], ...common, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]);
    out.push(head, nm, data); dir.push(cen, nm); at += head.length + nm.length + data.length; dirLen += cen.length + nm.length;
  }
  return new Blob([...out, ...dir, bytes([4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, dirLen], [4, at], [2, 0])], {type: 'application/zip'});
}

/* Files for tools that take many pictures. Only the one on screen stays decoded, so big batches fit in memory. */
function album() {
  const a = {items: [], at: 0, pic: null, of: null,
    get it() { return a.items[a.at]; },
    async load(files) {
      const list = files.map(f => ({file: f, name: f.name, bytes: f.size, type: f.type})), odd = list.find(i => !i.type.startsWith('image/'));
      if (odd) throw new Error(`${odd.name} is not an image. Choose JPG, PNG or WebP photos.`);
      const pic = await readImage(files[0]); a.items = list; a.at = 0; a.pic = pic; a.of = list[0]; thumb(pic);
    },
    async sample(c, name, type, q) { const b = await toBlob(c, type, q); a.items = [{file: new File([b], name, {type}), name, bytes: b.size, type}]; a.at = 0; a.pic = c; a.of = a.items[0]; thumb(c); },
    async open(it = a.it) { if (a.of !== it) { a.pic = await readImage(it.file); a.of = it; } return a.pic; },
    list(note = () => '') { $('files').innerHTML = a.items.map((i, n) => `<li><span>${esc(i.name)}<br>${note(i)}</span>${a.items.length > 1 ? `<button type="button" class="btn small" data-n="${n}" aria-pressed="${n === a.at}">View</button>` : ''}</li>`).join(''); },
    ready() { $('files').onclick = e => { const b = e.target.closest('button'); if (b) { a.at = +b.dataset.n; jt.run(); } }; },
    /* fn gets one file and its canvas, and returns {name, data} */
    async zip(name, fn) { const out = []; for (const [n, it] of a.items.entries()) { jt.state(`Photo ${n + 1} of ${a.items.length}`); const r = await fn(it, await a.open(it)); out.push({name: `${n + 1}-${r.name}`, data: r.data}); } await a.open(); jt.state(`${out.length} files saved`); dl(await zipFiles(out), name); }
  };
  return a;
}
/* One-page PDF. The JPG is stored once and drawn in every slot. All sizes are in points, slots are [x, y from top, width, height]. */
function picPdf(jpg, iw, ih, W, H, slots, frame) {
  const n = v => +v.toFixed(3), draw = slots.map(([x, y, w, h]) => `q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(H - y - h)} cm /P Do Q` + (frame ? `\n0.6 G 0.3 w ${n(x)} ${n(H - y - h)} ${n(w)} ${n(h)} re S` : '')).join('\n'), parts = [], at = []; let len = 0;
  const put = v => { const u = typeof v === 'string' ? new TextEncoder().encode(v) : v; parts.push(u); len += u.length; };
  put('%PDF-1.4\n');
  [['<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>'], ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
   [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(W)} ${n(H)}] /Resources << /XObject << /P 5 0 R >> >> /Contents 4 0 R >>`], [`<< /Length ${draw.length} >>\nstream\n`, draw, '\nendstream'],
   [`<< /Type /XObject /Subtype /Image /Width ${iw} /Height ${ih} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream']
  ].forEach((body, i) => { at.push(len); put(`${i + 1} 0 obj\n`); body.forEach(put); put('\nendobj\n'); });
  const x = len; put(`xref\n0 6\n0000000000 65535 f \n${at.map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`); return new Blob(parts, {type: 'application/pdf'});
}

/* Magnifier over the preview. get() returns a large canvas of the same picture, or null. */
function lens(el, get) {
  const d = newCanvas(230, 230), g = d.getContext('2d'); let on = false; d.className = 'lens'; d.hidden = true; d.setAttribute('aria-hidden', 'true'); $('frame').append(d);
  el.addEventListener('pointermove', e => {
    const b = on && get(); if (!b) return void (d.hidden = true);
    const r = el.getBoundingClientRect(), p = $('frame').getBoundingClientRect(), s = Math.min(r.width / b.width, r.height / b.height), x = (e.clientX - r.left - (r.width - b.width * s) / 2) / s, y = (e.clientY - r.top - (r.height - b.height * s) / 2) / s;
    d.hidden = x < 0 || y < 0 || x > b.width || y > b.height; if (d.hidden) return; const w = 230 / 4 / s; d.style.left = e.clientX - p.left - 115 + 'px'; d.style.top = e.clientY - p.top - 115 + 'px'; g.fillStyle = '#fff'; g.fillRect(0, 0, 230, 230); g.drawImage(b, x - w / 2, y - w / 2, w, w, 0, 0, 230, 230);
  });
  el.addEventListener('pointerleave', () => d.hidden = true); return v => { on = v; if (!v) d.hidden = true; };
}
/* Passwords */
const strongPw = (n = 16) => Array.from({length: n}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[randInt(56)]).join('');
function strength(p) {
  if (!p) return ''; const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter(r => r.test(p)).length, score = (p.length >= 8) + (p.length >= 12) + (p.length >= 16) + (kinds >= 3);
  return ['Very weak. Easy to guess.', 'Weak. Use 12 or more characters.', 'Fair. Longer is better.', 'Strong.', 'Very strong.'][score];
}

/* Encryption: AES-256-GCM, key from PBKDF2 with 600,000 rounds. Output = salt 16 + iv 12 + data. */
async function aesKey(pw, salt) {
  if (!crypto.subtle) throw new Error('Encryption needs a secure page. Open this page through https.');
  return crypto.subtle.deriveKey({name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 600000}, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']);
}
async function lock(bytes, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), e = new Uint8Array(await crypto.subtle?.encrypt({name: 'AES-GCM', iv}, await aesKey(pw, salt), bytes));
  const o = new Uint8Array(28 + e.length); o.set(salt); o.set(iv, 16); o.set(e, 28); return o;
}
async function unlock(u, pw) {
  const key = await aesKey(pw, u.slice(0, 16));
  try { return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(16, 28)}, key, u.slice(28))); } catch { throw new Error('Wrong password, or the hidden data was changed.'); }
}
const b64 = u => { let s = ''; for (const v of u) s += String.fromCharCode(v); return btoa(s); };
const unb64 = t => { try { return Uint8Array.from(atob(t.replace(/\s/g, '')), c => c.charCodeAt(0)); } catch { throw new Error('This is not a message made by this tool. Copy the full text and paste it again.'); } };
const randInt = n => { const lim = 4294967296 - 4294967296 % n, a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };

/* QR drawing, used by both QR tools. Needs the qrcode-generator library loaded first. */
function qrSvg(t, o) {
  qrcode.stringToBytes = s => [...new TextEncoder().encode(s)]; const q = qrcode(0, o.logo ? 'H' : o.ec || 'M'); q.addData(t); try { q.make(); } catch { throw new Error('This is too long for a QR code. Shorten it.'); }
  const n = q.getModuleCount(), m = 4, W = n + m * 2, H = W + (o.label ? 5 : 0), eye = (r, c) => r < 7 && (c < 7 || c >= n - 7) || r >= n - 7 && c < 7, on = (r, c) => r >= 0 && c >= 0 && r < n && c < n && q.isDark(r, c) && !eye(r, c), f = v => +v.toFixed(2); let d = '';
  /* One dark square with its own corner rounding: top left, top right, bottom right, bottom left */
  const box = (x, y, a, b, c, e) => `M${f(x + a)} ${y}H${f(x + 1 - b)}${b ? `a${b} ${b} 0 0 1 ${b} ${b}` : ''}V${f(y + 1 - c)}${c ? `a${c} ${c} 0 0 1-${c} ${c}` : ''}H${f(x + e)}${e ? `a${e} ${e} 0 0 1-${e}-${e}` : ''}V${f(y + a)}${a ? `a${a} ${a} 0 0 1 ${a}-${a}` : ''}z`;
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (on(r, c)) {
    const x = c + m, y = r + m, u = on(r - 1, c), w = on(r + 1, c), l = on(r, c - 1), g = on(r, c + 1), k = (a, b) => a || b ? 0 : .5;
    d += o.shape === 'dot' ? `M${f(x + .05)} ${y + .5}a.45 .45 0 1 0 .9 0a.45 .45 0 1 0-.9 0z` : o.shape === 'diamond' ? `M${x + .5} ${f(y - .08)}l.58 .58l-.58 .58l-.58-.58z` : o.shape === 'round' ? box(x, y, .3, .3, .3, .3) : o.shape === 'extra' ? box(x, y, k(u, l), k(u, g), k(w, g), k(w, l)) : o.shape === 'classy' ? box(x, y, k(u, l), 0, k(w, g), 0) : `M${x} ${y}h1v1h-1z`;
  }
  const style = o.eye || (o.shape === 'square' ? 'square' : 'round'), [k1, k2] = {square: [0, 0], round: [1.5, .8], dot: [3, 1.5]}[style], id = 'qg' + (o.fg + o.fg2 + o.grad).replace(/\W/g, ''), ink = o.grad ? `url(#${id})` : o.fg, [x2, y2] = {h: [1, 0], v: [0, 1], d: [1, 1]}[o.grad] || [0, 0];
  const eyes = [[m, m], [m + n - 7, m], [m, m + n - 7]].map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="${k1}" fill="none" stroke="${ink}"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${k2}" fill="${ink}"/>`).join(''), L = n * .22, a = (W - L) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" shape-rendering="${o.shape === 'square' && style === 'square' ? 'crispEdges' : 'auto'}">${o.grad ? `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${m}" y1="${m}" x2="${m + x2 * n}" y2="${m + y2 * n}"><stop offset="0" stop-color="${o.fg}"/><stop offset="1" stop-color="${o.fg2}"/></linearGradient></defs>` : ''}<rect width="${W}" height="${H}" fill="${o.bg}"/><path fill="${ink}" d="${d}"/>${eyes}${o.logo ? `<rect x="${a - .7}" y="${a - .7}" width="${L + 1.4}" height="${L + 1.4}" rx="1" fill="${o.bg}"/><image x="${a}" y="${a}" width="${L}" height="${L}" href="${o.logo}"/>` : ''}${o.label ? `<text x="${W / 2}" y="${W + 2.2}" font-family="Segoe UI,Nirmala UI,sans-serif" font-weight="700" font-size="${Math.min(3.6, W * 1.6 / o.label.length)}" text-anchor="middle" fill="${o.fg}">${esc(o.label)}</text>` : ''}</svg>`;
}
async function qrPng(s, w, type = 'image/png') { const [, , a, b] = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), im = new Image(), u = URL.createObjectURL(new Blob([s.replace('<svg ', `<svg width="${w}" height="${w * b / a}" `)], {type: 'image/svg+xml'})); im.src = u; await im.decode(); const c = newCanvas(w, w * b / a); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return toBlob(c, type, .95); }

/* Shell */
function JT(o) {
  const fam = FAMILY[o.family], f = o.file, live = o.live !== false;
  $('frame').innerHTML = o.stage;
  $('menu').innerHTML = o.save.map(([l, s], i) => `<button type="button" data-i="${i}">${l} <small>${s || ''}</small></button>`).join('');
  $('go').textContent = o.go || 'Generate'; if ($('live')) $('live').checked = live;
  $('upbox').innerHTML = f ? `<label class="drop"><input type="file" id="file" ${f.accept ? `accept="${f.accept}"` : ''} ${f.many ? 'multiple' : ''}><span class="pic"><svg viewBox="-13 -13 26 26" fill="currentColor">${fam.mark}</svg></span><span><b>${f.title}</b><span id="fname">${f.hint}</span></span></label>` : `<div class="top">${o.top}</div>`;
  const tools = f?.link ? [...o.tools, ['Use a link', '<input type="text" id="link" inputmode="url" aria-label="Picture link" placeholder="https://">', '<div style="height:8px"></div>', BTN('linkgo', 'Get picture'), HINT('Works only when the other site allows it.')]] : o.tools;
  $('tools').innerHTML = tools.map(([l, ...c]) => `<fieldset><legend>${l}</legend>${c.join('')}</fieldset>`).join('') + '<button type="button" id="reset">Reset tools</button>';
  const form = $('tools'), isLive = () => o.bar ? live : $('live').checked;
  /* Tools can swap the Live switch for their own one, and the status line for a hold button */
  if (o.bar) document.querySelector('.mid .sw').innerHTML = `${o.bar[1]} <input type="checkbox" id="${o.bar[0]}" checked>`;
  if (o.peek) {
    $('state').insertAdjacentHTML('afterend', '<button type="button" id="peek" title="Press and hold to see the original photo">Hold for original</button>'); $('state').hidden = true; const p = $('peek'), on = e => { e.preventDefault(); o.peek(true); }, off = () => o.peek(false);
    p.onpointerdown = () => o.peek(true); for (const e of ['pointerup', 'pointercancel', 'blur']) addEventListener(e, off); p.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') on(e); }; p.onkeyup = p.onblur = off; p.oncontextmenu = e => e.preventDefault();
  }
  document.querySelectorAll('.top input,.top select').forEach(e => e.setAttribute('form', 'tools'));

  const values = () => {
    const v = {};
    for (const e of form.elements) { if (!e.name) continue; if (e.type === 'checkbox') v[e.name] = e.checked; else if (e.type === 'radio') { if (e.checked) v[e.name] = e.value; } else v[e.name] = e.type === 'range' || e.type === 'number' ? (e.value === '' ? NaN : +e.value) : e.value; }
    return v;
  };
  const sync = () => {
    form.querySelectorAll('input[type=range]').forEach(e => { $(e.id + '-o').textContent = e.value + e.dataset.u; e.style.setProperty('--p', (e.value - e.min) / (e.max - e.min) * 100 + '%'); });
    o.sync?.(values());
  };
  let running = null, again = false, due = false, made = false, timer;
  const mark = on => { due = on; $('go').classList.toggle('due', on); };
  /* Runs make() one at a time. A change during a run starts one more run afterwards. */
  async function once(manual) {
    mark(false); const slow = setTimeout(() => { $('go').textContent = 'Working…'; $('go').disabled = true; }, 250);
    try { if (await o.make(values(), {manual}) === false) { mark(true); return made = false; } return made = true; }
    catch (e) { if (e.message) say(e.message); if (!(e instanceof Error) || e.name !== 'Error') console.error(e); mark(true); return made = false; }
    finally { clearTimeout(slow); $('go').textContent = o.go || 'Generate'; $('go').disabled = false; }
  }
  /* Everyone who asks during a run waits for the last one, so Save never gets an old result */
  function run(manual) {
    if (running) { again = true; return running; }
    return running = (async () => { let ok = await once(manual); while (again) { again = false; ok = await once(false); } running = null; return ok; })();
  }
  function changed() { closeMenu(); sync(); if (isLive()) { clearTimeout(timer); timer = setTimeout(() => run(false), o.wait ?? 60); } else mark(true); }
  document.addEventListener('input', e => { if (e.target.form === form && e.target.name) { o.input?.(e.target, values()); changed(); } });
  /* Sample text is selected on the first click, so typing or pasting replaces it */
  document.querySelector('.app').addEventListener('focusin', e => { const t = e.target; if (/^(TEXTAREA|INPUT)$/.test(t.tagName) && /^(textarea|text)$/.test(t.type) && !t.readOnly && !t.dataset.seen) { t.dataset.seen = 1; if (t.value && t.value === t.defaultValue) setTimeout(() => t.select(), 0); } });
  form.addEventListener('submit', e => { e.preventDefault(); run(true); });
  $('go').onclick = () => { closeMenu(); run(true); };
  if (!o.bar) $('live').onchange = e => { if (e.target.checked) run(false); };
  $('reset').onclick = () => {
    for (const e of form.elements) { if (e.closest('#tools')) { if (/checkbox|radio/.test(e.type)) e.checked = e.defaultChecked; else if (e.tagName === 'SELECT') { const d = [...e.options].findIndex(q => q.defaultSelected); e.selectedIndex = Math.max(0, d); } else if (e.name) e.value = e.defaultValue; } }
    o.reset?.(); changed();
  };

  /* Upload */
  async function take(list) {
    if (!list.length) return; const old = $('fname').textContent;
    try { $('fname').textContent = list.length > 1 ? `${list.length} files` : list[0].name; await f.take(f.many ? list : list.slice(0, 1)); changed(); } catch (e) { $('fname').textContent = old; say(e.message); }
  }
  if (f) {
    $('file').onchange = e => { const l = [...e.target.files]; e.target.value = ''; take(l); };
    if (f.link) $('linkgo').onclick = async () => { $('linkgo').disabled = true; try { await take([await fromLink($('link').value)]); } catch (e) { say(e.message); } $('linkgo').disabled = false; };
    addEventListener('dragover', e => { e.preventDefault(); $('upbox').classList.add('over'); });
    addEventListener('dragleave', e => { if (!e.relatedTarget) $('upbox').classList.remove('over'); });
    addEventListener('drop', e => { e.preventDefault(); $('upbox').classList.remove('over'); take([...e.dataTransfer.files]); });
    addEventListener('paste', e => { const l = [...e.clipboardData.files]; if (l.length) { e.preventDefault(); take(l); } });
  }

  /* Save */
  function closeMenu() { $('menu').hidden = true; $('save').setAttribute('aria-expanded', 'false'); }
  $('save').onclick = async () => {
    if (!$('menu').hidden) return closeMenu();
    clearTimeout(timer); if ((!made || due || running || isLive() && !o.random) && !await run(false)) { if ($('toast').hidden) say(`Nothing to save yet. ${$('state').textContent}`); return; }
    $('menu').hidden = false; $('save').setAttribute('aria-expanded', 'true');
  };
  addEventListener('click', e => { if (!e.target.closest('.save')) closeMenu(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('menu').hidden) { closeMenu(); $('save').focus(); } });
  $('menu').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return; closeMenu(); $('save').disabled = true; $('save').textContent = 'Saving…';
    try { await o.save[b.dataset.i][2](values()); } catch (x) { say(x.message); if (x.name !== 'Error') console.error(x); }
    $('save').disabled = false; $('save').textContent = 'Save';
  };

  /* Rail: the family mark, growing down the page */
  new ResizeObserver(() => {
    const h = $('rail').clientHeight; let m = '';
    for (let y = 0; h && y < h; y += 24) for (let x = 0; x < 3; x++) { const k = Math.max(0, (y + 12) / h - .08) ** .9; if (k > .04) m += `<g transform="translate(${(11.2 + x * 22.4).toFixed(1)} ${y + 12}) scale(${k.toFixed(3)})">${fam.mark}</g>`; }
    $('rail').innerHTML = `<g fill="${fam.ink}">${m}</g>`; o.resize?.();
  }).observe($('frame'));
  const api = {run, values, changed, take, state: t => $('state').textContent = t, isDue: () => due, due: mark}; window.jt = api; sync(); o.ready?.();
  api.started = Promise.resolve(o.start?.()).then(() => o.idle ? null : run(false)); return api;
}

window.JTKit = {TAU, $, clamp, esc, num, size, today, base, FAMILY, R, SEG, OPT, CHK, SEL, TXT, AREA, COL, BTN, HINT, pane, facts, table, say, dl, copy, lib, newCanvas, readImage, toBlob, thumb, fromLink, scenePhoto, mangoPhoto, zipFiles, album, picPdf, lens, strongPw, strength, lock, unlock, b64, unb64, randInt, qrSvg, qrPng, JT};
})();
