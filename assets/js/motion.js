/* JoogadTools 1.0.0 */
/* Motion for the three-panel tool pages, built around one idea: the left side is a small printing press.
   - The page icon prints in layers under a moving ink bar. Its layers slip out of register near the pointer.
   - The rail marks swell near the pointer, and an ink wave runs through them when something is printed.
   - Ink floods the "Add files" box from the pointer, as a halftone of the tool's own mark.
   - A click on the icon makes it jump to the top of the rail and folds the name panel away. Another click brings it back.
   Nothing moves by itself after the first print, and nothing runs when the visitor asks for reduced motion.
   Load this after the page is built. It only decorates: every page works the same without it. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)'), one = s => document.querySelector(s), app = one('.app'); if (!app || window.jtMotion) return; window.jtMotion = true;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), NS = 'http://www.w3.org/2000/svg', colour = n => getComputedStyle(app).getPropertyValue('--' + n).trim();
  const sheet = new CSSStyleSheet(); sheet.replaceSync(`
    .drop.inked{position:relative;isolation:isolate}.drop.inked>canvas{position:absolute;inset:0;width:100%;height:100%;border-radius:5px;z-index:-1;pointer-events:none}
    @media(prefers-reduced-motion:no-preference){
      .app .drop.inked:hover,.app .over .drop.inked{background:none}
      .inked .pic{overflow:hidden}.inked .pic svg,.inked>img{transition:scale .25s cubic-bezier(.3,1.6,.5,1),rotate .25s}
      .over .inked .pic svg,.over .inked>img{scale:1.14;rotate:-5deg}
      .icon [data-ink]{transition:translate .18s ease-out}
      .icon.jumps{transition:translate .18s ease-out}.icon.jumps:hover{translate:0 -4px}
    }
    @media(min-width:901px){
      .app{position:relative}.icon.jumps{cursor:pointer}.app>.icon{position:absolute;left:9px;top:12px;width:48px;height:48px;z-index:6}.app>.icon.jumps:hover{translate:0 2px}
      .app.moving .info{overflow:hidden}.app.moving :is(.info,.brand){pointer-events:none}
      .app.folded{grid-template-columns:67px 0 minmax(0,1fr) 290px}.app.folded :is(.info,.brand){visibility:hidden;padding:0;border:0;overflow:hidden}.app.folded .rail{border-right:0}.app.folded .rail svg{margin-left:0}
    }
    @media(min-width:901px) and (max-width:1180px){.app.folded{grid-template-columns:67px 0 minmax(0,1fr) 270px}}`); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];

  /* ---- Icon ---- */
  const icon = one('.info .icon'), layers = icon ? [...icon.querySelectorAll('path,rect,circle,ellipse,text,line,polygon')].filter(e => !e.closest('clipPath,defs,mask')) : []; layers.forEach(e => e.dataset.ink = '');
  let printing = 0;
  function print() {
    if (still.matches || !layers.length || app.classList.contains('moving') || performance.now() - printing < 1100) return; printing = performance.now(); const few = layers.length < 30;
    layers.forEach((e, i) => {
      let b; try { b = e.getBBox(); } catch { return; } const at = 60 + clamp(b.y + b.height / 2, 0, 120) / 120 * 520, a = i * 2.4, x = Math.cos(a) * (few ? 13 : 4), y = Math.sin(a) * (few ? 9 : 4);
      e.animate([{opacity: 0, translate: `${x}px ${y}px`}, {opacity: 1, translate: `${x}px ${y}px`, offset: .18}, {opacity: 1, translate: `${x * .45}px ${y * .45}px`, offset: .55, easing: 'cubic-bezier(.3,1.7,.5,1)'}, {opacity: 1, translate: '0px 0px'}], {duration: 520, delay: at, fill: 'backwards'});
    });
    const bar = document.createElementNS(NS, 'rect'); for (const [k, v] of Object.entries({x: -4, y: -14, width: 128, height: 11})) bar.setAttribute(k, v); bar.style.fill = 'var(--coral)'; icon.append(bar);
    bar.animate([{translate: '0px 0px'}, {translate: '0px 150px'}], {duration: 680, easing: 'cubic-bezier(.5,.1,.5,.9)'}).finished.catch(() => { }).then(() => bar.remove());
  }
  const info = one('.info');
  if (icon) {
    info.addEventListener('pointermove', e => { if (still.matches || e.pointerType === 'touch') return; const r = icon.getBoundingClientRect(), x = clamp((e.clientX - r.x - r.width / 2) / 180, -1, 1), y = clamp((e.clientY - r.y - r.height / 2) / 180, -1, 1), n = Math.min(layers.length, 6); layers.forEach((l, i) => { const d = ((i % n) / Math.max(1, n - 1) - .35) * 7; l.style.translate = `${(x * d).toFixed(1)}px ${(y * d).toFixed(1)}px`; }); });
    info.addEventListener('pointerleave', () => layers.forEach(l => l.style.translate = '0px 0px')); icon.addEventListener('pointerenter', print);
  }

  /* ---- Rail ---- */
  const rail = one('#rail'); let marks = [], waves = [], lens = 0, lensTo = 0, lensY = 0, lensX = 33, railLoop = 0, first = true;
  const number = (s, i) => +s[i] || 0;
  function readRail() {
    const g = rail.children.length === 1 && !rail.firstElementChild.hasAttribute('transform') ? rail.firstElementChild : rail;
    marks = [...g.children].map(e => {
      const base = e.getAttribute('transform') || '', t = base.match(/translate\(([-\d.]+)[ ,]+([-\d.]+)\)/); let x, y;
      if (t) { x = number(t, 1); y = number(t, 2); } else if (e.localName === 'circle') { x = +e.getAttribute('cx'); y = +e.getAttribute('cy'); } else { x = +e.getAttribute('x') + e.getAttribute('width') / 2; y = +e.getAttribute('y') + e.getAttribute('height') / 2; }
      return {e, base, x, y, on: false};
    });
    if (first && marks.length) { first = false; wave(1); } else if (waves.length || lens) turnRail();
  }
  function wave(power = 1, up = false) { if (still.matches || !rail || !rail.clientHeight) return; const t = performance.now(); if (waves.length && t - waves.at(-1).t < (power < 1 ? 650 : 250)) return; waves.push({t, power, up}); turnRail(); }
  function turnRail() { if (!railLoop) railLoop = requestAnimationFrame(drawRail); }
  function drawRail(now) {
    railLoop = 0; const h = rail.clientHeight, coral = colour('coral'); lens += (lensTo - lens) * .16; if (Math.abs(lensTo - lens) < .01) lens = lensTo;
    const run = waves.map(w => { const p = (now - w.t) / 1150; return {p, y: w.up ? h + 90 - p * (h + 180) : p * (h + 180) - 90, power: w.power}; }); waves = waves.filter((w, i) => run[i].p < 1);
    for (const m of marks) {
      let a = 0, crest = 0; for (const w of run) { if (w.p >= 1) continue; const d = (m.y - w.y + Math.sin(m.x * .09) * 12) / 62; if (d > -1 && d < 1) { const c = (Math.cos(d * Math.PI) + 1) / 2 * w.power; a += c; crest = Math.max(crest, c); } }
      if (lens) { const d = Math.hypot(m.x - lensX, m.y - lensY) / 120; if (d < 1) a += (1 - d) ** 2 * lens * .8; }
      if (a < .004) { if (m.on) { m.on = false; m.base ? m.e.setAttribute('transform', m.base) : m.e.removeAttribute('transform'); m.e.style.fill = ''; } continue; }
      m.on = true; const s = 1 + a * .75, dx = crest * 3; m.e.setAttribute('transform', `translate(${(m.x + dx).toFixed(2)} ${m.y}) rotate(${(a * -14).toFixed(1)}) scale(${s.toFixed(3)}) translate(${-m.x} ${-m.y}) ${m.base}`); m.e.style.fill = crest > .55 ? coral : '';
    }
    if (waves.length || lens !== lensTo || run.length) turnRail();
  }
  if (rail) {
    new MutationObserver(readRail).observe(rail, {childList: true}); readRail();
    const follow = e => { if (still.matches || e.pointerType === 'touch') return; const r = rail.getBoundingClientRect(); lensX = clamp(e.clientX - r.x, 0, 67); lensY = e.clientY - r.y; lensTo = 1; turnRail(); if (lens === lensTo) lens -= .02; };
    for (const p of document.querySelectorAll('.rail,.info')) { p.addEventListener('pointermove', follow); p.addEventListener('pointerleave', () => { lensTo = 0; turnRail(); }); }
  }

  /* ---- Fold the name panel ---- */
  const brand = one('.brand'), wide = matchMedia('(min-width:901px)');
  if (icon && rail && brand && !app.classList.contains('maker')) {
    const hole = icon.cloneNode(false); hole.removeAttribute('id'); hole.style.visibility = 'hidden'; let folded = false, moving = false;
    const words = [...brand.children.length ? brand.children : [brand], one('.info h1'), ...document.querySelectorAll('.info p>span')].filter(Boolean), OUT = {opacity: 0, translate: '-46px 0px', rotate: '-3deg'}, IN = {opacity: 1, translate: '0px 0px', rotate: '0deg'};
    const label = () => { icon.setAttribute('aria-expanded', !folded); icon.setAttribute('aria-label', folded ? 'Show the tool name' : 'Hide the tool name'); };
    const role = () => { if (wide.matches) { icon.removeAttribute('aria-hidden'); icon.setAttribute('role', 'button'); icon.setAttribute('tabindex', '0'); icon.classList.add('jumps'); label(); } else { for (const a of ['role', 'tabindex', 'aria-label', 'aria-expanded']) icon.removeAttribute(a); icon.setAttribute('aria-hidden', 'true'); icon.classList.remove('jumps'); } };
    const place = (node, home) => { const held = document.activeElement === icon; if (home) hole.replaceWith(icon); else { icon.replaceWith(hole); app.append(icon); } if (held) icon.focus({preventScroll: true}); };
    const set = on => { folded = on; app.classList.toggle('folded', on); label(); };
    const columns = () => getComputedStyle(app).gridTemplateColumns.split(' ').map(parseFloat);
    /* From one place to the other along an arc, with a squash before the jump and after the landing */
    const jump = (a, b) => {
      const at = icon.getBoundingClientRect(), cx = at.x + at.width / 2, cy = at.y + at.height / 2, p = r => [r.x + r.width / 2 - cx, r.y + r.height / 2 - cy, r.width / at.width], [x0, y0, s0] = p(a), [x1, y1, s1] = p(b), top = -cy + app.getBoundingClientRect().y + 34, frames = [], N = 20, go = .16, land = .8, turn = x1 < x0 ? -360 : 360;
      const pose = (offset, x, y, s, r = 0, sx = 1, sy = 1) => frames.push({offset, transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${r.toFixed(1)}deg) scale(${(s * sx).toFixed(3)},${(s * sy).toFixed(3)})`});
      pose(0, x0, y0, s0); pose(go * .7, x0, y0 + a.height * .09, s0, 0, 1.12, .82);
      for (let i = 0; i <= N; i++) { const k = i / N, e = k * k * (3 - 2 * k), lift = 4 * k * (1 - k), y = Math.max(y0 + (y1 - y0) * e - lift * 110, Math.min(y0, y1, top)); pose(go + k * (land - go), x0 + (x1 - x0) * e, y, s0 + (s1 - s0) * e, turn * e, 1 - lift * .08, 1 + lift * .08); }
      pose(.87, x1, y1 + b.height * .08, s1, turn, 1.16, .8); pose(.94, x1, y1 - b.height * .1, s1, turn, .96, 1.06); pose(1, x1, y1, s1, turn);
      return icon.animate(frames, {duration: 820, fill: 'both'});
    };
    async function toggle() {
      if (moving || !wide.matches) return; const on = !folded; if (still.matches) { set(on); place(icon, !on); return; }
      moving = true; layers.forEach(l => l.style.translate = '0px 0px'); icon.style.translate = '0px 0px'; const runs = [], from = icon.getBoundingClientRect(); let was = columns(), to, now, pad = getComputedStyle(info).paddingLeft;
      if (on) { place(icon, false); set(true); to = icon.getBoundingClientRect(); now = columns(); set(false); }
      else { set(false); place(icon, true); to = icon.getBoundingClientRect(); now = columns(); pad = getComputedStyle(info).paddingLeft; place(icon, false); }
      app.classList.add('moving'); folded = on; label(); const track = c => `${c[0]}px ${c[1]}px minmax(0px, 1fr) ${c[3]}px`, open = {paddingLeft: pad, paddingRight: pad}, shut = {paddingLeft: '0px', paddingRight: '0px'}, slide = {duration: 440, delay: on ? 230 : 60, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'both'};
      runs.push(app.animate([{gridTemplateColumns: track(was)}, {gridTemplateColumns: track(now)}], slide), info.animate(on ? [open, shut] : [shut, open], slide), jump(from, to));
      words.forEach((w, i) => runs.push(w.animate(on ? [IN, OUT] : [OUT, IN], {duration: on ? 210 : 340, delay: on ? i * 28 : 400 + i * 45, easing: on ? 'ease-in' : 'cubic-bezier(.2,1.4,.4,1)', fill: 'both'})));
      setTimeout(() => wave(1), 600); await Promise.all(runs.map(r => r.finished.catch(() => { }))); if (!on) place(icon, true); set(on); runs.forEach(r => r.cancel()); app.classList.remove('moving'); icon.style.translate = ''; moving = false; if (!wide.matches) narrow();
    }
    /* A narrow screen has no rail, so the icon goes home */
    const narrow = () => { if (moving) return; if (!wide.matches && folded) { set(false); place(icon, true); } role(); };
    icon.addEventListener('click', toggle); icon.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } }); wide.addEventListener('change', narrow); role();
  }

  /* ---- Add files ---- */
  const drop = one('.upload .drop'); let sweep = () => { };
  if (drop) {
    const c = document.createElement('canvas'), x = c.getContext('2d'), STEP = 15, BAND = 110; c.setAttribute('aria-hidden', 'true'); drop.prepend(c); drop.classList.add('inked'); let w = 0, h = 0, p = 0, to = 0, ox = 0, oy = 0, last = 0, loop = 0, swept = 0, mark = null, ink = '', hot = '';
    /* The tool's own mark as canvas paths, centred and 18 units wide */
    const readMark = () => {
      const src = drop.querySelector('.pic svg') || rail?.querySelector('g[transform]') || rail?.querySelector('rect,circle'); let b; try { b = src.getBBox(); } catch { } if (!b?.width) return null; const k = 18 / Math.max(b.width, b.height), parts = [];
      for (const e of src.children.length ? src.querySelectorAll('path,rect,circle') : [src]) { const n = a => +e.getAttribute(a) || 0, q = new Path2D(); if (e.localName === 'path') q.addPath(new Path2D(e.getAttribute('d'))); else if (e.localName === 'rect') q.rect(n('x'), n('y'), n('width'), n('height')); else q.arc(n('cx'), n('cy'), n('r'), 0, 7); parts.push([q, parts.length > 0 && e.hasAttribute('fill')]); }
      return {parts, k, x: b.x + b.width / 2, y: b.y + b.height / 2};
    };
    const stamp = (cx, cy, s, fill) => { if (!mark) { x.fillStyle = fill; x.beginPath(); x.arc(cx, cy, 8 * s, 0, 7); x.fill(); return; } x.save(); x.translate(cx, cy); x.scale(s * mark.k, s * mark.k); x.translate(-mark.x, -mark.y); for (const [q, hole] of mark.parts) { x.fillStyle = hole ? '#fff' : fill; x.fill(q); } x.restore(); };
    const draw = now => {
      loop = 0; const dt = last ? now - last : 16; last = now; p = to > p ? Math.min(to, p + dt / 480) : Math.max(to, p - dt / 380); const s = swept ? (now - swept) / 620 : 1; if (s >= 1) swept = 0; const ratio = Math.min(2, devicePixelRatio || 1); if (c.width !== Math.round(w * ratio) || c.height !== Math.round(h * ratio)) { c.width = Math.round(w * ratio); c.height = Math.round(h * ratio); }
      x.setTransform(ratio, 0, 0, ratio, 0, 0); x.clearRect(0, 0, w, h); const far = Math.hypot(Math.max(ox, w - ox), Math.max(oy, h - oy)) + BAND, reach = p * p * (3 - 2 * p) * far, sx = s * (w + 160) - 80;
      if (p >= 1) { x.fillStyle = ink; x.fillRect(0, 0, w, h); }
      for (let cy = STEP / 2, r = 0; cy < h + STEP; cy += STEP, r++) for (let cx = r % 2 ? 0 : STEP / 2; cx < w + STEP; cx += STEP) {
        if (p > 0 && p < 1) { const k = clamp((reach - Math.hypot(cx - ox, cy - oy)) / BAND, 0, 1); if (k > .02) { if (k < .72) stamp(cx, cy, k * 1.15, ink); else { stamp(cx, cy, .83, ink); const q = (k - .72) / .28 * (STEP + 1); x.fillStyle = ink; x.fillRect(cx - q / 2, cy - q / 2, q, q); } } }
        if (swept) { const k = 1 - Math.abs(cx - sx + (cy - h / 2) * .35) / 74; if (k > 0) stamp(cx, cy, k * 1.05, hot); }
      }
      if (p !== to || swept) turn(); else last = 0;
    };
    const turn = () => { if (!loop) loop = requestAnimationFrame(draw); };
    const point = e => { const r = drop.getBoundingClientRect(); w = drop.clientWidth; h = drop.clientHeight; ox = clamp(e.clientX - r.x, 0, w); oy = clamp(e.clientY - r.y, 0, h); };
    const ready = () => { w = drop.clientWidth; h = drop.clientHeight; ink = colour('yellow'); hot = colour('coral'); mark ||= readMark(); };
    const flood = (on, e) => { if (still.matches) { to = p = 0; x.clearRect(0, 0, w, h); return; } if (on && to) return; ready(); if (e) point(e); to = on ? 1 : 0; turn(); };
    drop.addEventListener('pointerenter', e => flood(true, e)); drop.addEventListener('pointerleave', e => flood(false, e));
    let seen = 0; addEventListener('dragover', e => { seen = 1; flood(true, e); }); addEventListener('dragleave', e => { if (!e.relatedTarget && seen) { seen = 0; flood(false); } }); addEventListener('dragend', () => flood(false));
    /* The ink bar for a new file, then the paper slides in */
    sweep = () => { if (still.matches) return; seen = 0; if (!drop.matches(':hover')) flood(false); ready(); swept = performance.now(); turn(); drop.querySelector('.pic svg')?.animate([{translate: '0 0'}, {translate: '0 -76px', offset: .45, easing: 'steps(1)'}, {translate: '0 76px', offset: .46}, {translate: '0 0'}], {duration: 620, easing: 'ease-in-out'}); };
    new ResizeObserver(() => { if (p > 0 || to > 0) { w = drop.clientWidth; h = drop.clientHeight; turn(); } }).observe(drop);
  }

  /* ---- When it prints ---- */
  const fed = () => { sweep(); wave(1); print(); };
  addEventListener('drop', e => { if (e.dataTransfer?.files.length && drop) fed(); }, true); addEventListener('paste', e => { if (e.clipboardData?.files.length && drop) fed(); });
  drop?.querySelector('input[type=file]')?.addEventListener('change', fed); addEventListener('click', e => { if (e.target.closest?.('#go')) { wave(1, true); print(); } }, true); one('.tools')?.addEventListener('input', () => wave(.5));
  print();
})();
