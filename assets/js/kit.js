/* JoogadTools 1.0.0 */
/* Shared shell for the JoogadTools tools.
   A tool page calls JT({...}) with its text, controls and a make() function. This file draws the
   three-panel layout, collects the control values, runs make(), and handles upload and save. */
const KIT_SRC = document.currentScript.src, HOME = new URL('../../', KIT_SRC).href;
const $ = id => document.getElementById(id), TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const num = (n, d = 0) => Number(n).toLocaleString('en-IN', {minimumFractionDigits: d, maximumFractionDigits: d});
const size = b => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(2)} MB`;
const today = (add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(v => String(v).padStart(2, '0')).join('-'); };
const base = n => n.replace(/\.[^.]+$/, '') || 'file';

/* One colour pair per tool family */
const FAMILY = {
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
const libs = {};
function lib(url) {
  return libs[url] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => { delete libs[url]; no(new Error('This tool loads a helper file from the internet. Check your connection and try again.')); }; document.head.append(s); });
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

/* Encryption: AES-256-GCM, key from PBKDF2 with 600,000 rounds. Output = salt 16 + iv 12 + data. */
async function aesKey(pw, salt) {
  if (!crypto.subtle) throw new Error('Encryption needs a secure page. Open this page through https or localhost.');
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
  const n = q.getModuleCount(), m = 4, W = n + m * 2, H = W + (o.label ? 5 : 0), eye = (r, c) => r < 7 && (c < 7 || c >= n - 7) || r >= n - 7 && c < 7; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c) && !eye(r, c)) { const x = c + m, y = r + m; d += o.shape === 'dot' ? `M${x + .05} ${y + .5}a.45 .45 0 1 0 .9 0a.45 .45 0 1 0-.9 0z` : o.shape === 'round' ? `M${x + .3} ${y}h.4a.3.3 0 0 1 .3.3v.4a.3.3 0 0 1-.3.3h-.4a.3.3 0 0 1-.3-.3v-.4a.3.3 0 0 1 .3-.3z` : `M${x} ${y}h1v1h-1z`; }
  const k = o.shape === 'square' ? 0 : 1, eyes = [[m, m], [m + n - 7, m], [m, m + n - 7]].map(([x, y]) => `<rect x="${x + .5}" y="${y + .5}" width="6" height="6" rx="${k * 1.5}" fill="none" stroke="${o.fg}"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3" rx="${k * .8}" fill="${o.fg}"/>`).join(''), L = n * .22, a = (W - L) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" shape-rendering="${o.shape === 'square' ? 'crispEdges' : 'auto'}"><rect width="${W}" height="${H}" fill="${o.bg}"/><path fill="${o.fg}" d="${d}"/>${eyes}${o.logo ? `<rect x="${a - .7}" y="${a - .7}" width="${L + 1.4}" height="${L + 1.4}" rx="1" fill="${o.bg}"/><image x="${a}" y="${a}" width="${L}" height="${L}" href="${o.logo}"/>` : ''}${o.label ? `<text x="${W / 2}" y="${W + 2.2}" font-family="Segoe UI,Nirmala UI,sans-serif" font-weight="700" font-size="${Math.min(3.6, W * 1.6 / o.label.length)}" text-anchor="middle" fill="${o.fg}">${esc(o.label)}</text>` : ''}</svg>`;
}
async function qrPng(s, w, type = 'image/png') { const [, , a, b] = s.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number), im = new Image(), u = URL.createObjectURL(new Blob([s.replace('<svg ', `<svg width="${w}" height="${w * b / a}" `)], {type: 'image/svg+xml'})); im.src = u; await im.decode(); const c = newCanvas(w, w * b / a); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return toBlob(c, type, .95); }

/* Shell */
function JT(o) {
  const fam = FAMILY[o.family], root = document.documentElement.style;
  root.setProperty('--yellow', fam.panel); root.setProperty('--ink', fam.ink); root.setProperty('--coral', fam.cta);
  /* The page icon is also the icon in the browser tab */
  const tint = {yellow: fam.panel, ink: fam.ink, coral: fam.cta}; document.head.append(Object.assign(document.createElement('link'), {rel: 'icon', type: 'image/svg+xml', href: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" fill="${fam.ink}"/>${o.icon.replace(/var\(--(\w+)\)/g, (_, k) => tint[k])}</svg>`)}));
  const f = o.file, live = o.live !== false;
  document.body.innerHTML = `<main class="app tall">
    <div class="rail" aria-hidden="true"><svg id="rail"></svg></div>
    <div class="brand"><a class="jt-logo" href="${HOME}index.html">JoogadTools</a><nav aria-label="Site"><a href="${HOME}about.html">About</a><a href="${HOME}contact.html">Contact</a><a href="${HOME}disclaimer.html">Disclaimer</a></nav></div>
    <section class="info"><svg class="icon" viewBox="0 0 120 120" aria-hidden="true">${o.icon}</svg><h1>${o.title}</h1><p>${o.sub.map(s => `<span>${s}</span>`).join(' ')}</p></section>
    <section class="stage" aria-label="Preview"><div class="frame" id="frame">${o.stage}</div></section>
    <div class="bar"><button id="go">${o.go || 'Generate'}</button><div class="mid"><label class="sw">Live update <input type="checkbox" id="live" ${live ? 'checked' : ''}></label><span id="state"></span></div>
      <div class="save"><button id="save" aria-expanded="false" aria-controls="menu">Save</button><div class="menu" id="menu" hidden>${o.save.map(([l, s], i) => `<button data-i="${i}">${l} <small>${s || ''}</small></button>`).join('')}</div></div></div>
    <section class="upload" id="upbox">${f ? `<label class="drop"><input type="file" id="file" ${f.accept ? `accept="${f.accept}"` : ''} ${f.many ? 'multiple' : ''}><span class="pic"><svg viewBox="-13 -13 26 26" fill="currentColor">${fam.mark}</svg></span><span><b>${f.title}</b><span id="fname">${f.hint}</span></span></label>` : `<div class="top">${o.top}</div>`}</section>
    <form class="tools" id="tools" aria-label="Tools">${o.tools.map(([l, ...c]) => `<fieldset><legend>${l}</legend>${c.join('')}</fieldset>`).join('')}<button type="button" id="reset">Reset tools</button></form>
  </main><div id="toast" role="status" hidden></div>`;
  const form = $('tools');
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
  let running = null, again = false, due = false, timer;
  const mark = on => { due = on; $('go').classList.toggle('due', on); };
  /* Runs make() one at a time. A change during a run starts one more run afterwards. */
  async function once(manual) {
    mark(false); const slow = setTimeout(() => { $('go').textContent = 'Working…'; $('go').disabled = true; }, 250);
    try { await o.make(values(), {manual}); return true; }
    catch (e) { if (e.message) say(e.message); if (!(e instanceof Error) || e.name !== 'Error') console.error(e); mark(true); return false; }
    finally { clearTimeout(slow); $('go').textContent = o.go || 'Generate'; $('go').disabled = false; }
  }
  /* Everyone who asks during a run waits for the last one, so Save never gets an old result */
  function run(manual) {
    if (running) { again = true; return running; }
    return running = (async () => { let ok = await once(manual); while (again) { again = false; ok = await once(false); } running = null; return ok; })();
  }
  function changed() { closeMenu(); sync(); if ($('live').checked) { clearTimeout(timer); timer = setTimeout(() => run(false), o.wait ?? 60); } else mark(true); }
  document.addEventListener('input', e => { if (e.target.form === form) { o.input?.(e.target, values()); changed(); } });
  form.addEventListener('submit', e => { e.preventDefault(); run(true); });
  $('go').onclick = () => { closeMenu(); run(true); };
  $('live').onchange = e => { if (e.target.checked) run(false); };
  $('reset').onclick = () => {
    for (const e of form.elements) { if (e.closest('#tools')) { if (/checkbox|radio/.test(e.type)) e.checked = e.defaultChecked; else if (e.tagName === 'SELECT') { const d = [...e.options].findIndex(q => q.defaultSelected); e.selectedIndex = Math.max(0, d); } else if (e.name) e.value = e.defaultValue; } }
    o.reset?.(); changed();
  };

  /* Upload */
  async function take(list) {
    if (!list.length) return;
    try { $('fname').textContent = list.length > 1 ? `${list.length} files` : list[0].name; await f.take(f.many ? list : list.slice(0, 1)); changed(); } catch (e) { say(e.message); }
  }
  if (f) {
    $('file').onchange = e => { const l = [...e.target.files]; e.target.value = ''; take(l); };
    addEventListener('dragover', e => { e.preventDefault(); $('upbox').classList.add('over'); });
    addEventListener('dragleave', e => { if (!e.relatedTarget) $('upbox').classList.remove('over'); });
    addEventListener('drop', e => { e.preventDefault(); $('upbox').classList.remove('over'); take([...e.dataTransfer.files]); });
    addEventListener('paste', e => { const l = [...e.clipboardData.files]; if (l.length) { e.preventDefault(); take(l); } });
  }

  /* Save */
  function closeMenu() { $('menu').hidden = true; $('save').setAttribute('aria-expanded', 'false'); }
  $('save').onclick = async () => {
    if (!$('menu').hidden) return closeMenu();
    clearTimeout(timer); if ((due || running || $('live').checked && !o.random) && !await run(false)) return;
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
  sync(); o.ready?.(); document.body.append(Object.assign(document.createElement('script'), {src: new URL('motion.js?v=1.0.0', KIT_SRC).href})); const api = {run, values, changed, state: t => $('state').textContent = t, due: mark, isDue: () => due}; window.jt = api;
  api.started = Promise.resolve(o.start?.()).then(() => o.idle ? null : run(true)); return api;
}
