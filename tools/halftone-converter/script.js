/* JoogadTools 1.0.0 */
/* Halftone Shape Converter. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {TAU, $, clamp, esc, num, size, base, R, SEG, CHK, SEL, TXT, COL, dl, copy, newCanvas, readImage, toBlob, thumb, lens, JT} = JTKit;
{
const poly = (n, f) => Array.from({length: n}, (_, i) => f(i / n * TAU, i));

/* Each shape is a point list at unit size. Circle is drawn as a true circle. */
const SHAPES = {
  Circle: null,
  Square: [[-.89,-.89],[.89,-.89],[.89,.89],[-.89,.89]],
  Diamond: [[0,-1.25],[1.25,0],[0,1.25],[-1.25,0]],
  Triangle: [[0,-1.25],[1.2,.85],[-1.2,.85]],
  Line: 'line',
  Star: poly(10, (a, i) => { const r = i % 2 ? .62 : 1.4; return [Math.sin(a) * r, -Math.cos(a) * r]; }),
  Heart: poly(20, a => [1.18 * Math.sin(a) ** 3, -(13*Math.cos(a) - 5*Math.cos(2*a) - 2*Math.cos(3*a) - Math.cos(4*a)) / 13.5]),
  Plus: [[-.42,-1.2],[.42,-1.2],[.42,-.42],[1.2,-.42],[1.2,.42],[.42,.42],[.42,1.2],[-.42,1.2],[-.42,.42],[-1.2,.42],[-1.2,-.42],[-.42,-.42]]
};
const CHARS = {xo: ['X', 'O'], bits: ['0', '1'], pm: ['-', '+']}, ASCII = '@#S%?*+;:,.'.split(''), W = 1000;
const LOOKS = {violet: ['Violet on white', 'ink', '#221a7a', '#ffffff'], black: ['Black on white', 'ink', '#000000', '#ffffff'], red: ['Red on blush', 'ink', '#d81e4a', '#ffe3dc'], teal: ['Teal on mint', 'ink', '#00695f', '#c9f2e4'], night: ['Yellow on violet', 'ink', '#ffd12e', '#221a7a', 1], neon: ['Neon green', 'ink', '#00ff41', '#0c0c0c', 1], photo: ['Photo colours', 'photo', '#221a7a', '#ffffff'], dark: ['Photo colours on black', 'photo', '#221a7a', '#0c0c0c', 1], pink: ['Pink and blue', 'duo', '#ff00aa', '#0c0c0c', 1, '#00ffff'], cyber: ['Cyberpunk', 'duo', '#390099', '#0c0c0c', 1, '#00ffcc'], cmyk: ['Four-colour print, CMYK', 'cmyk', '#221a7a', '#ffffff']};
const first = s => { s = s.trim(); if (!s) return ''; return window.Intl?.Segmenter ? new Intl.Segmenter(undefined, {granularity: 'grapheme'}).segment(s)[Symbol.iterator]().next().value.segment : [...s][0]; };
/* Sample photo: an eye, drawn here so the page needs no image file */
function sample() {
  const c = document.createElement('canvas'); c.width = 1280; c.height = 1040;
  const g = c.getContext('2d');
  const rad = (x, y, r0, r1, st) => { const q = g.createRadialGradient(x, y, r0, x, y, r1); st.forEach(([p, k]) => q.addColorStop(p, k)); return q; };
  g.fillStyle = rad(700, 480, 120, 900, [[0,'#f3c2a0'],[.55,'#e9ae8a'],[1,'#8d4f3c']]); g.fillRect(0, 0, 1280, 1040);
  g.filter = 'blur(26px)';
  g.strokeStyle = '#7a3f33'; g.lineWidth = 60; g.beginPath(); g.moveTo(110, 560); g.bezierCurveTo(330, 230, 880, 180, 1190, 520); g.stroke();
  g.strokeStyle = '#b87459'; g.lineWidth = 40; g.beginPath(); g.moveTo(230, 760); g.bezierCurveTo(480, 960, 880, 960, 1120, 690); g.stroke();
  g.filter = 'none';
  const lid = () => { g.beginPath(); g.moveTo(140, 630); g.bezierCurveTo(370, 300, 880, 270, 1160, 560); g.bezierCurveTo(940, 840, 430, 880, 140, 630); g.closePath(); };
  g.save(); lid(); g.clip();
  g.fillStyle = rad(650, 590, 180, 560, [[0,'#ffffff'],[.6,'#efe6e4'],[1,'#a98a88']]); g.fillRect(0, 0, 1280, 1040);
  g.fillStyle = rad(660, 570, 60, 225, [[0,'#e8b04a'],[.4,'#4f9c8c'],[.8,'#2b6f86'],[1,'#0d2736']]); g.beginPath(); g.arc(660, 570, 225, 0, TAU); g.fill();
  for (let i = 0; i < 130; i++) { const a = i / 130 * TAU, r = 165 + (i * 37 % 45); g.strokeStyle = i % 3 ? 'rgba(230,245,225,.34)' : 'rgba(5,25,35,.5)'; g.lineWidth = 3; g.beginPath(); g.moveTo(660 + 95*Math.cos(a), 570 + 95*Math.sin(a)); g.lineTo(660 + r*Math.cos(a), 570 + r*Math.sin(a)); g.stroke(); }
  g.fillStyle = '#050509'; g.beginPath(); g.arc(660, 570, 96, 0, TAU); g.fill();
  g.filter = 'blur(20px)'; g.strokeStyle = 'rgba(25,8,14,.75)'; g.lineWidth = 70; g.beginPath(); g.moveTo(140, 620); g.bezierCurveTo(370, 290, 880, 260, 1160, 550); g.stroke(); g.filter = 'none';
  g.fillStyle = '#fff'; g.beginPath(); g.ellipse(735, 490, 46, 36, -.5, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.arc(590, 670, 20, 0, TAU); g.fill();
  g.restore();
  g.lineCap = 'round'; g.strokeStyle = '#1a0a10'; g.lineWidth = 20; g.beginPath(); g.moveTo(140, 630); g.bezierCurveTo(370, 300, 880, 270, 1160, 560); g.stroke();
  g.lineWidth = 6; g.beginPath(); g.moveTo(140, 630); g.bezierCurveTo(430, 880, 940, 840, 1160, 560); g.stroke();
  const bz = (t, a, b, c, d) => (1-t)**3*a + 3*(1-t)**2*t*b + 3*(1-t)*t*t*c + t**3*d;
  for (let i = 1; i < 30; i++) {
    const t = i / 30, x = bz(t,140,370,880,1160), y = bz(t,630,300,270,560), dx = (t - .4) * 190, L = 85 + 60*Math.sin(t*3);
    g.lineWidth = 9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + dx*.35, y - L*.4, x + dx, y - L); g.stroke();
    const y2 = bz(t,630,880,840,560), x2 = bz(t,140,430,940,1160);
    g.lineWidth = 4; g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + dx*.35, y2 + 42); g.stroke();
  }
  for (let i = 0; i < 150; i++) { const t = i / 150, x = 150 + t*1010, y = 225 - 130*Math.sin(t*2.5) + (i*53 % 60); g.strokeStyle = 'rgba(45,20,18,.85)'; g.lineWidth = 8; g.beginPath(); g.moveTo(x, y + 25); g.lineTo(x + 46, y - 22 + t*36); g.stroke(); }
  return c;
}
let grow = true, src, name = 'sample-eye', art = null, anim = 0, peeking = false, big = null, setLens, view;
const mixHex = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, '0')).join('');
/* Photo and settings become layers. A layer has one screen angle and a list of {x, y, r, f: colour, s: shape, c: character}. */
function build(o) {
  const H = W * src.height / src.width, cell = W / o.cols, sw = Math.min(src.width, Math.round(o.cols * 1.5)), sh = Math.max(1, Math.round(sw * H / W)), c = newCanvas(sw, sh), g = c.getContext('2d', {willReadFrequently: true}); g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, sw, sh);
  const px = g.getImageData(0, 0, sw, sh).data, n = Math.ceil(Math.hypot(W, H) / 2 / cell) + 1, k = o.contrast >= 0 ? 1 + o.contrast / 50 : 1 + o.contrast / 100, pair = o.shape === 'own' ? [first(o.c0) || 'A', first(o.c1) || first(o.c0) || 'B'] : CHARS[o.shape];
  const screen = (angle, channel, fill) => {
    const a = angle * Math.PI / 180, co = Math.cos(a), si = Math.sin(a), list = [];
    for (let j = -n; j <= n; j++) for (let i = -n; i <= n; i++) {
      const u = (i + (o.grid === 'offset' && j & 1 ? .5 : 0)) * cell, v = j * cell; let x = W / 2 + u * co - v * si, y = H / 2 + u * si + v * co; if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const p = 4 * (Math.floor(y / H * sh) * sw + Math.floor(x / W * sw)), al = px[p + 3] / 255; if (al < .05) continue; const rgb = [0, 1, 2].map(q => px[p + q] / 255 * al + 1 - al), l = .2126 * rgb[0] + .7152 * rgb[1] + .0722 * rgb[2]; let d;
      if (channel === undefined) d = 1 - ((l - .5) * k + .5 + o.bright / 100); else { const black = 1 - Math.max(...rgb); d = channel === 3 ? black : black > .999 ? 0 : (1 - rgb[channel] - black) / (1 - black); d = (d - .5) * k + .5 - o.bright / 100; }
      d = clamp(o.invert && channel === undefined ? 1 - d : d, 0, 1); const r = (o.shape === 'Line' ? d : Math.sqrt(d)) * cell / 2 * o.size / 100; if (r < cell * .05) continue;
      if (o.bend === 'wave') { const x0 = x; x += Math.sin(y / H * TAU * 2) * cell * 1.5; y += Math.cos(x0 / W * TAU * 2) * cell * 1.5; } if (o.bend === 'fish') { const dx = x - W / 2, dy = y - H / 2, f = 1 + Math.hypot(dx, dy) / Math.hypot(W / 2, H / 2) * .8; x = W / 2 + dx * f; y = H / 2 + dy * f; if (x < 0 || y < 0 || x > W || y > H) continue; }
      list.push({x, y, r, f: fill || (o.fill === 'photo' ? '#' + [0, 1, 2].map(q => (px[p + q] >> 4).toString(16)).join('') : o.fill === 'duo' ? mixHex(o.ink, o.ink2, l) : o.ink), s: o.shape === 'mix' ? d > .667 ? 'Square' : d > .333 ? 'Triangle' : 'Circle' : o.shape, c: o.shape === 'ascii' ? ASCII[Math.round((1 - d) * 10)] : pair ? pair[(i + j) & 1] : ''});
    }
    return {co, si, list, one: !!fill || o.fill === 'ink'};
  };
  const layers = o.fill === 'cmyk' ? [['#00ffff', 15], ['#ff00ff', 75], ['#ffff00', 0], ['#000000', 45]].map(([f, a], i) => screen(a + o.angle, i, f)) : [screen(o.angle)]; return {o, H, cell, layers, n: layers.reduce((s, l) => s + l.list.length, 0)};
}
function points(A, L, q, r) { const t = SHAPES[q.s], h = A.cell / 2 + .3, p = t === 'line' ? [[-h, -r], [h, -r], [h, r], [-h, r]] : t.map(([x, y]) => [x * r, y * r]); return p.map(([x, y]) => [q.x + x * L.co - y * L.si, q.y + x * L.si + y * L.co]); }
function paint(g, A, scale, ox, oy, t = 1) {
  g.save(); g.translate(ox, oy); g.scale(scale, scale); g.beginPath(); g.rect(0, 0, W, A.H); g.clip(); if (!A.o.clear) { g.fillStyle = A.o.paper; g.fillRect(0, 0, W, A.H); } const far = Math.hypot(W, A.H) / 2; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const L of A.layers) {
    if (A.layers.length > 1) g.globalCompositeOperation = 'multiply'; g.fillStyle = L.list[0]?.f; g.beginPath();
    for (const q of L.list) {
      let r = q.r; if (t < 1) { r *= clamp(t * 2 - Math.hypot(q.x - W / 2, q.y - A.H / 2) / far, 0, 1); if (!r) continue; }
      if (q.c) { g.fillStyle = q.f; g.font = `700 ${(r * 2.5).toFixed(1)}px Consolas,monospace,sans-serif`; g.fillText(q.c, q.x, q.y); continue; }
      if (!L.one) { g.beginPath(); g.fillStyle = q.f; } if (q.s === 'Circle') { g.moveTo(q.x + r, q.y); g.arc(q.x, q.y, r, 0, TAU); } else { points(A, L, q, r).forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); } if (!L.one) g.fill();
    }
    if (L.one) g.fill();
  }
  g.restore();
}
function toSVG(A) {
  const n = v => +v.toFixed(1), H = n(A.H), multi = A.layers.length > 1, txt = !!A.layers[0].list[0]?.c;
  const body = A.layers.map(L => `<g fill="${L.list[0]?.f || '#000'}"${multi ? ' style="mix-blend-mode:multiply"' : ''}${txt ? ' font-family="Consolas,monospace,sans-serif" font-weight="700" text-anchor="middle" dominant-baseline="central"' : ''}>\n${L.list.map(q => { const f = L.one ? '' : ` fill="${q.f}"`; return q.c ? `<text${f} x="${n(q.x)}" y="${n(q.y)}" font-size="${n(q.r * 2.5)}">${esc(q.c)}</text>` : q.s === 'Circle' ? `<circle${f} cx="${n(q.x)}" cy="${n(q.y)}" r="${+q.r.toFixed(2)}"/>` : `<path${f} d="M${points(A, L, q, q.r).map(p => p.map(n).join(' ')).join('L')}Z"/>`; }).join('\n')}\n</g>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">\n${A.o.clear ? '' : `<rect width="${W}" height="${H}" fill="${A.o.paper}"/>\n`}${body}\n</svg>`;
}
function show(t = 1) {
  const c = view, dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr); if (!w || !h || !art) return; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const g = c.getContext('2d'); g.clearRect(0, 0, w, h); const H = peeking ? W * src.height / src.width : art.H, sc = Math.min(w / W, h / H), ox = (w - W * sc) / 2, oy = (h - H * sc) / 2; if (peeking) return void g.drawImage(src, ox, oy, W * sc, H * sc);
  if (art.o.clear) { const q = 10 * dpr; g.save(); g.beginPath(); g.rect(ox, oy, W * sc, H * sc); g.clip(); g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.fillStyle = '#dedaf3'; for (let y = 0; y < h; y += q) for (let x = (y / q % 2) * q; x < w; x += 2 * q) g.fillRect(x, y, q, q); g.restore(); } paint(g, art, sc, ox, oy, t);
}
const picture = w => { const c = newCanvas(w, w * art.H / W); paint(c.getContext('2d'), art, w / W, 0, 0); return c; };
JT({
  family: 'dots',
  file: {accept: 'image/*', link: true, title: 'Upload photo', hint: 'Sample shown. Click, drop or paste.', take: async ([f]) => { const c = await readImage(f), k = Math.min(1, 1600 / Math.max(c.width, c.height)); src = newCanvas(c.width * k, c.height * k); const g = src.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, src.width, src.height); name = base(f.name); thumb(src); grow = true; }},
  start: () => { src = sample(); thumb(src); },
  stage: '<canvas id="view" role="img" aria-label="Halftone preview" style="cursor:default;touch-action:auto"></canvas><span class="tag" id="tag" hidden>Original photo</span>',
  tools: [
    ['Shape', `<div class="shapes">${Object.entries(SHAPES).map(([n, p], i) => `<label title="${n}"><input type="radio" name="shape" value="${n}" aria-label="${n}" ${i ? '' : 'checked'}><svg viewBox="-1.5 -1.5 3 3">${!p ? '<circle r="1.1"/>' : p === 'line' ? '<path d="M-1.4-1.1h2.8v.35h-2.8zM-1.4-.3h2.8v.6h-2.8zM-1.4.75h2.8v.35h-2.8z"/>' : `<path d="M${p.join('L')}Z"/>`}</svg></label>`).join('')}${[['xo', 'XO', 'X and O'], ['bits', '01', '0 and 1'], ['pm', '-+', 'Minus and plus'], ['ascii', '@#', 'Letters by darkness'], ['mix', 'Mix', 'Square, triangle and circle by darkness'], ['own', 'Own', 'Your own letters or emoji']].map(([v, l, t]) => `<label title="${t}"><input type="radio" name="shape" value="${v}" aria-label="${t}"><b>${l}</b></label>`).join('')}</div>`, `<div class="pair" id="chars" style="margin-top:10px">${TXT('c0', 'First', '★')}${TXT('c1', 'Second', '♥')}</div>`],
    ['Grid', SEG('grid', [['straight', 'Straight'], ['offset', 'Offset rows']]), R('cols', 'Shapes across', 20, 250, 90), R('size', 'Shape size', 40, 160, 110, '%'), R('angle', 'Angle', 0, 90, 45, '°'), SEL('bend', 'Bend', [['none', 'None'], ['wave', 'Wave'], ['fish', 'Fisheye']])],
    ['Tone', R('contrast', 'Contrast', -50, 100, 15), R('bright', 'Brightness', -60, 60, 0), CHK('invert', 'Invert light and dark', false)],
    ['Colour', SEL('look', 'Ready looks', [...Object.entries(LOOKS).map(([k, [l]]) => [k, l]), ['mine', 'My own']]), SEL('fill', 'Colour by', [['ink', 'One ink'], ['photo', 'Photo colours'], ['duo', 'Two inks'], ['cmyk', 'CMYK layers']]), COL('ink', 'Ink', '#221a7a'), COL('ink2', 'Ink for light areas', '#00ffff'), COL('paper', 'Paper', '#ffffff'), CHK('clear', 'Transparent paper', false)],
    ['Look closer', CHK('lens', 'Magnifier', false)]],
  peek: on => { if (peeking === on) return; cancelAnimationFrame(anim); peeking = on; $('tag').hidden = !on; show(); },
  ready() { view = $('view'); setLens = lens(view, () => art && !peeking && (big ||= picture(2600))); }, resize: () => { if (view) show(); },
  sync(v) { $('chars').hidden = v.shape !== 'own'; $('ink').parentNode.hidden = v.fill === 'photo' || v.fill === 'cmyk'; $('ink2').parentNode.hidden = v.fill !== 'duo'; $('paper').disabled = v.clear; $('invert').parentNode.hidden = v.fill === 'cmyk'; setLens?.(v.lens); },
  input(e, v) { if (e.name === 'look' && v.look !== 'mine') { const [, fill, ink, paper, inv, ink2] = LOOKS[v.look]; $('fill').value = fill; $('ink').value = ink; $('paper').value = paper; $('invert').checked = !!inv; $('clear').checked = false; if (ink2) $('ink2').value = ink2; } else if (/^(fill|ink|ink2|paper|clear)$/.test(e.name)) $('look').value = 'mine'; },
  make(v, {manual}) {
    cancelAnimationFrame(anim); art = build(v); big = null; jt.state(`${num(art.n)} shapes`); const move = manual || grow; grow = false; if (!move || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
    const t0 = performance.now(), step = now => { const t = clamp((now - t0) / 650, 0, 1); show(1 - (1 - t) ** 2); if (t < 1) anim = requestAnimationFrame(step); }; anim = requestAnimationFrame(step);
  },
  save: [['SVG file', '', () => dl(toSVG(art), `${name}-halftone.svg`, 'image/svg+xml')], ['PNG image', '2400 px', async () => dl(await toBlob(picture(2400)), `${name}-halftone.png`)], ['Copy SVG code', '', () => copy(toSVG(art))]]
});
}
})();
