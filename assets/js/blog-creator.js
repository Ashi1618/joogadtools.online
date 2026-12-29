/* JoogadTools 1.0.0 */
// ============================================
// JoogadTools — Blog Creator: the page controls.
// Drafts live in this browser (IndexedDB). Publishing writes to the website
// folder on this computer; nothing is sent anywhere.
// ============================================
(() => {
  const B = BlogBuild, { esc } = B;
  const $ = id => document.getElementById(id);
  const body = $('body');
  let toastTimer;
  const say = t => { const b = $('toast'); (document.querySelector('dialog[open]') || document.body).append(b); b.textContent = t; b.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => b.hidden = true, 4500); };
  const wait = (f, ms) => { let t; const g = () => { clearTimeout(t); t = setTimeout(f, ms); }; g.now = () => { clearTimeout(t); f(); }; return g; };

  // ---- Storage in this browser ----
  const open = new Promise((ok, no) => {
    const r = indexedDB.open('joogadtools-demos-blog', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('drafts', { keyPath: 'id' }); r.result.createObjectStore('keep'); };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
  async function store(name, mode, f) {
    const tx = (await open).transaction(name, mode), r = f(tx.objectStore(name));
    return new Promise((ok, no) => { tx.oncomplete = () => ok(r?.result); tx.onerror = tx.onabort = () => no(tx.error); });
  }

  // ---- The draft ----
  const fresh = () => ({ id: crypto.randomUUID?.() || String(Date.now()), title: '', slug: '', autoSlug: true, body: '<p></p>', summary: '', seoTitle: '', phrase: '', date: B.today(), updated: '', author: localStorage.getItem('blog-author') || 'JoogadTools Team', tags: [], cover: { src: '', alt: '' }, lang: 'en', toc: true, share: true, featured: false, images: {}, live: '' });
  let d = fresh(), dirty = false, loaded = false;
  const TEXTS = ['slug', 'date', 'lang', 'author', 'summary', 'seoTitle', 'phrase'], FLAGS = ['toc', 'share', 'featured'];
  const isEmpty = x => !x.title.trim() && !B.textOf(x.body) && !/<(img|iframe|table)/.test(x.body) && !x.cover.src;

  const save = wait(async () => {
    if (!dirty || !loaded) return;
    dirty = false;
    // Forget pictures that are no longer in the post
    const all = d.body + d.cover.src + past.map(h => h.html).join('') + next.map(h => h.html).join('');
    const images = Object.fromEntries(Object.entries(d.images).filter(([k]) => all.includes('img:' + k)));
    const row = { ...d, images, saved: Date.now() };
    if (isEmpty(row) && !d.live) return void ($('state').textContent = 'New post');
    try {
      await store('drafts', 'readwrite', s => s.put(row));
      localStorage.setItem('blog-last', row.id);
      if (!dirty) $('state').textContent = 'Draft saved in this browser';
    } catch (e) {
      dirty = true;
      $('state').textContent = 'Draft is not saved. The browser is out of space';
    }
  }, 700);
  const touch = () => { dirty = true; $('state').textContent = 'Saving'; save(); paint(); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) { read.now(); save.now(); } });
  addEventListener('beforeunload', e => { if (dirty) { save.now(); e.preventDefault(); } });

  // ---- Pictures ----
  const blobs = {};
  function urlOf(src) { // address that works on this page
    if (src.startsWith('img:')) {
      const k = src.slice(4);
      if (!d.images[k]) return '';
      return blobs[k] ||= URL.createObjectURL(new Blob([Uint8Array.from(atob(d.images[k].split(',')[1]), c => c.charCodeAt(0))], { type: /^data:([^;]+)/.exec(d.images[k])[1] }));
    }
    return src.startsWith('../') ? src.slice(3) : src;
  }
  const keep = data => { const k = B.keyOf(data); d.images[k] = data; return 'img:' + k; };
  const asData = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  async function shrink(canvas, type) {
    const make = t => new Promise(ok => canvas.toBlob(ok, t, 0.85));
    let b = await make(type);
    if (!b || b.type !== type) b = await make('image/jpeg');
    return asData(b);
  }
  // Photos are made smaller here so the page loads fast. Covers are cut to 1200 by 630.
  async function addFile(file, cover) {
    if (!/^image\//.test(file.type)) throw new Error('This file is not a picture.');
    if (file.type === 'image/gif' && !cover && file.size < 4e6) return { src: keep(await asData(file)) };
    const img = new Image(), u = URL.createObjectURL(file);
    img.src = u;
    try { await img.decode(); } catch { throw new Error('This picture cannot be opened. Try JPG, PNG or WebP.'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    const w = img.naturalWidth || 1200, h = img.naturalHeight || 630, c = document.createElement('canvas'), x = c.getContext('2d');
    if (cover) {
      c.width = 1200; c.height = 630;
      const k = Math.max(1200 / w, 630 / h);
      x.fillStyle = '#fff'; x.fillRect(0, 0, 1200, 630);
      x.drawImage(img, (1200 - w * k) / 2, (630 - h * k) / 2, w * k, h * k);
    } else {
      const k = Math.min(1, 1600 / w);
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      x.drawImage(img, 0, 0, c.width, c.height);
    }
    return { src: keep(await shrink(c, cover ? 'image/jpeg' : 'image/webp')), width: c.width, height: c.height };
  }
  function choose(accept, many) {
    return new Promise(ok => {
      const p = $('pick');
      p.accept = accept; p.multiple = !!many; p.value = '';
      p.onchange = () => ok([...p.files]);
      p.click();
    });
  }

  // ---- Between stored HTML and the editing area ----
  const ATOMS = 'figure,.video,.cta,.tool-link,hr';
  function hydrate(html) {
    const t = document.createElement('template');
    t.innerHTML = B.clean(html);
    const top = t.content;
    top.querySelectorAll('img').forEach(i => {
      let s = i.getAttribute('src');
      if (s.startsWith('data:')) s = keep(s);
      i.dataset.src = s;
      i.src = urlOf(s);
    });
    top.querySelectorAll(':scope>p>img:only-child').forEach(i => { const p = i.parentNode; if (p.textContent.trim()) return; const f = document.createElement('figure'); f.append(i); p.replaceWith(f); });
    top.querySelectorAll(ATOMS).forEach(n => n.contentEditable = 'false');
    top.querySelectorAll('details').forEach(n => n.open = true);
    top.querySelectorAll('p,li,h2,h3,h4,td,th,summary').forEach(n => { if (!n.childNodes.length) n.append(document.createElement('br')); });
    return top;
  }
  function rawHTML() {
    const c = body.cloneNode(true);
    c.querySelectorAll('img').forEach(i => { if (i.dataset.src) i.setAttribute('src', i.dataset.src); });
    return c.innerHTML;
  }
  function tail() { // there is always a line to type on at the end
    const l = body.lastElementChild;
    if (!l || l.localName !== 'p' || l.className || l.querySelector('img')) { const p = document.createElement('p'); p.innerHTML = '<br>'; body.append(p); }
    body.classList.toggle('blank', body.children.length === 1 && !body.textContent.trim() && !body.querySelector('img'));
  }
  function setBody(html) { body.replaceChildren(hydrate(html)); tail(); cur = null; }

  // ---- Undo ----
  let past = [], next = [];
  function caretAt() {
    const s = getSelection();
    if (!s.rangeCount || !body.contains(s.anchorNode)) return null;
    const r = document.createRange();
    r.setStart(body, 0); r.setEnd(s.anchorNode, s.anchorOffset);
    return r.toString().length;
  }
  function caretTo(n) {
    const w = document.createTreeWalker(body, NodeFilter.SHOW_TEXT);
    let t, last = null;
    while ((t = w.nextNode())) { last = t; if (n <= t.length) break; n -= t.length; }
    if (last) getSelection().collapse(last, Math.min(n, last.length));
  }
  const read = wait(() => {
    const html = B.clean(rawHTML());
    if (html === d.body) return;
    d.body = html;
    past.push({ html, at: caretAt() });
    if (past.length > 100) past.shift();
    next = [];
    touch();
  }, 350);
  function changed() { tail(); mark(); read.now(); }
  function travel(from, to) {
    read.now();
    if (from === past ? past.length < 2 : !next.length) return;
    to.push(from.pop());
    const h = from === past ? past.at(-1) : past.at(-1);
    setBody(h.html);
    d.body = h.html;
    body.focus();
    if (h.at != null) caretTo(h.at);
    touch();
  }

  // ---- Selection and the current block ----
  let cur = null, held = null;
  const topOf = n => { while (n && n.parentNode !== body) n = n.parentNode; return n && n.nodeType === 1 ? n : null; };
  function hold() { const s = getSelection(); if (s.rangeCount && body.contains(s.anchorNode)) held = s.getRangeAt(0).cloneRange(); }
  function release() { hold(); body.focus({ preventScroll: true }); if (held && body.contains(held.startContainer)) { const s = getSelection(); s.removeAllRanges(); s.addRange(held); } }
  function mark(n = cur) {
    if (n && n.parentNode !== body) n = null;
    body.querySelectorAll('[data-on]').forEach(x => { if (x !== n) x.removeAttribute('data-on'); });
    cur = n;
    if (n) n.dataset.on = '';
    $('block').hidden = !n;
    $('cells').hidden = n?.localName !== 'table';
    document.querySelector('[data-cmd=edit]').hidden = !n?.matches('figure,.video,.cta,.tool-link');
  }
  function put(n, end) { const s = getSelection(), r = document.createRange(); r.selectNodeContents(n); r.collapse(!end); s.removeAllRanges(); s.addRange(r); }
  function pickBlock(n) {
    if (!n) return;
    body.focus({ preventScroll: true });
    if (n.contentEditable === 'false') getSelection().removeAllRanges(); else put(n.querySelector('p,summary,td,th,li') || n);
    mark(n);
    n.scrollIntoView({ block: 'nearest' });
  }
  const inside = tag => { let n = getSelection().anchorNode; while (n && n !== body) { if (n.localName === tag) return n; n = n.parentNode; } return null; };
  document.addEventListener('selectionchange', () => {
    const s = getSelection();
    if (!s.rangeCount || !body.contains(s.anchorNode) || s.anchorNode === body) return;
    hold();
    mark(topOf(s.anchorNode));
    for (const c of ['bold', 'italic', 'underline', 'strikeThrough', 'insertUnorderedList', 'insertOrderedList']) document.querySelector(`[data-cmd=${c}]`).setAttribute('aria-pressed', String(document.queryCommandState(c)));
    for (const [c, t] of [['mark', 'mark'], ['code', 'code'], ['link', 'a']]) document.querySelector(`[data-cmd=${c}]`).setAttribute('aria-pressed', String(!!inside(t)));
    $('kind').value = ['h2', 'h3', 'h4', 'pre', 'blockquote'].find(inside) || 'p';
  });
  body.addEventListener('click', e => {
    const a = e.target.closest(ATOMS), n = topOf(e.target);
    if (a && n) { e.preventDefault(); getSelection().removeAllRanges(); mark(n); }
    else if (e.target.closest('a')) e.preventDefault();
  });
  body.addEventListener('dblclick', e => { if (e.target.closest(ATOMS) && cur) edit(); });
  body.addEventListener('toggle', e => { if (e.target.localName === 'details') e.target.open = true; }, true);

  // ---- Putting things in ----
  function insert(html) {
    const frag = hydrate(html), nodes = [...frag.children];
    if (!nodes.length) return;
    const at = cur && body.contains(cur) ? cur : held ? topOf(held.startContainer) : null;
    const spot = at || body.lastElementChild;
    if (spot && spot.localName === 'p' && !spot.textContent.trim() && !spot.querySelector('img,svg')) spot.replaceWith(frag);
    else if (spot) spot.after(frag);
    else body.append(frag);
    tail();
    body.focus({ preventScroll: true });
    const n = nodes.at(-1);
    if (n.contentEditable === 'false') { getSelection().removeAllRanges(); mark(n.matches('figure') ? n : n.nextElementSibling || n); if (cur !== n) put(cur); }
    else { put(nodes[0].querySelector('p,summary,td,th,li') || nodes[0], nodes.length === 1); mark(n); }
    n.scrollIntoView({ block: 'nearest' });
    changed();
  }
  function paste(html) {
    const frag = document.createElement('template');
    frag.innerHTML = B.clean(html);
    const k = [...frag.content.children];
    if (k.length === 1 && k[0].localName === 'p' && !k[0].className && !k[0].querySelector('img')) { document.execCommand('insertHTML', false, k[0].innerHTML); return changed(); }
    insert(html);
  }
  body.addEventListener('paste', e => {
    const t = e.clipboardData, files = [...t.files].filter(f => /^image\//.test(f.type)), html = t.getData('text/html');
    if (inside('pre')) { e.preventDefault(); document.execCommand('insertText', false, t.getData('text/plain')); return; }
    if (files.length && !B.textOf(html || '')) { e.preventDefault(); return addPictures(files); }
    if (html) { e.preventDefault(); return paste(html); }
    const text = t.getData('text/plain');
    if (/\n\s*\n/.test(text) || /^https?:\/\/\S+$/.test(text.trim())) {
      e.preventDefault();
      const v = B.youtube(text);
      if (v && /^\S+$/.test(text.trim())) return insert(B.videoHTML(v));
      if (/^https?:\/\/\S+$/.test(text.trim())) {
        const u = esc(text.trim()), s = String(getSelection());
        document.execCommand('insertHTML', false, `<a href="${u}">${s ? esc(s) : u}</a>`);
        return changed();
      }
      paste(text.split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join(''));
    }
  });
  async function addPictures(files) {
    for (const f of files) {
      try {
        const i = await addFile(f);
        insert(`<figure><img src="${i.src}" alt="" ${i.width ? `width="${i.width}" height="${i.height}"` : ''}></figure>`);
      } catch (e) { say(e.message, 'error'); }
    }
    if (files.length) say('Picture added. Choose Edit to describe it');
  }
  const dropZone = (el, f) => {
    const files = e => [...(e.dataTransfer?.files || [])].filter(x => /^image\//.test(x.type));
    el.addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); el.classList.add('over'); } });
    el.addEventListener('dragleave', () => el.classList.remove('over'));
    el.addEventListener('drop', e => { el.classList.remove('over'); if (!e.dataTransfer.files.length) return; e.preventDefault(); const l = files(e); if (l.length) f(l, e); else say('Drop a picture file here', 'error'); });
  };
  dropZone(body, (l, e) => { mark(topOf(e.target) || body.lastElementChild); addPictures(l); });
  dropZone($('cover-box'), l => setCover(l[0]));

  // Browsers put a new list inside the paragraph. Take it out and keep the caret.
  function lift() {
    const s = getSelection(), a = s.anchorNode, o = s.anchorOffset, l = body.querySelectorAll('p>ul,p>ol');
    if (!l.length) return;
    l.forEach(x => { const p = x.parentNode; if (!p) return; p.replaceWith(...[...p.childNodes].filter(n => n.nodeType === 1 && n.localName !== 'br' || n.textContent.trim())); });
    if (a && body.contains(a)) s.collapse(a, Math.min(o, a.nodeType === 3 ? a.length : a.childNodes.length));
    mark(topOf(s.anchorNode));
  }

  // ---- Text commands ----
  function wrap(tag) {
    const s = getSelection(), old = inside(tag);
    if (old) { const f = document.createRange(); const first = old.firstChild, last = old.lastChild; old.replaceWith(...old.childNodes); if (first) { f.setStartBefore(first); f.setEndAfter(last); s.removeAllRanges(); s.addRange(f); } return changed(); }
    if (!s.rangeCount || s.isCollapsed) return say('Select some text first');
    const r = s.getRangeAt(0);
    if (topOf(r.startContainer) !== topOf(r.endContainer)) return say('Select text inside one paragraph');
    const n = document.createElement(tag);
    n.append(r.extractContents());
    r.insertNode(n);
    r.selectNodeContents(n);
    changed();
  }
  function kind(tag) {
    release();
    const old = inside('blockquote') || inside('pre');
    if (old && old.localName !== tag) {
      const p = document.createElement('p');
      p.append(...(old.localName === 'pre' ? [old.textContent] : old.childNodes));
      if (p.querySelector('p')) old.replaceWith(...p.childNodes); else old.replaceWith(p);
      put(p.isConnected ? p : cur && body.contains(cur) ? cur : body.lastElementChild, true);
    }
    if (tag === 'pre') {
      const n = topOf(getSelection().anchorNode);
      if (!n || inside('pre')) return;
      const pre = document.createElement('pre'), c = document.createElement('code');
      c.textContent = n.textContent || '\n';
      pre.append(c); n.replaceWith(pre); put(c, true); mark(pre);
    } else document.execCommand('formatBlock', false, tag);
    changed();
  }
  const shift = up => { const o = up ? cur?.previousElementSibling : cur?.nextElementSibling; if (!o) return; up ? o.before(cur) : o.after(cur); cur.scrollIntoView({ block: 'nearest' }); changed(); };
  function cells(what) {
    const t = cur?.localName === 'table' ? cur : null;
    if (!t) return;
    const cell = inside('td') || inside('th') || t.rows[0].cells[0], row = cell.parentNode, at = cell.cellIndex;
    if (what === 'row') { const r = document.createElement('tr'); for (const c of row.cells) { const n = document.createElement('td'); n.colSpan = c.colSpan; n.innerHTML = '<br>'; r.append(n); } const b = t.tBodies[0] || t.appendChild(document.createElement('tbody')); row.parentNode.localName === 'thead' ? b.prepend(r) : row.after(r); put(r.cells[at] || r.cells[0]); }
    if (what === 'col') for (const r of t.rows) { const n = document.createElement(r.cells[at]?.localName || 'td'); n.innerHTML = '<br>'; r.cells[at] ? r.cells[at].after(n) : r.append(n); }
    if (what === 'delrow' || what === 'delcol') {
      if (what === 'delrow' ? t.rows.length < 2 : row.cells.length < 2) { t.remove(); cur = null; }
      else if (what === 'delrow') row.remove();
      else for (const r of [...t.rows]) r.cells[at]?.remove();
    }
    changed();
  }
  const COMMANDS = {
    undo: () => travel(past, next), redo: () => { if (!next.length) return; const h = next.pop(); past.push(h); setBody(h.html); d.body = h.html; body.focus(); if (h.at != null) caretTo(h.at); touch(); },
    mark: () => wrap('mark'), code: () => wrap('code'), link: () => linkBox(),
    plain: () => { document.execCommand('removeFormat'); document.execCommand('unlink'); ['mark', 'code'].forEach(t => inside(t) && wrap(t)); changed(); },
    up: () => shift(true), down: () => shift(false), edit: () => edit(),
    remove: () => { const n = cur?.nextElementSibling || cur?.previousElementSibling; cur?.remove(); cur = null; tail(); pickBlock(n || body.firstElementChild); changed(); },
    row: () => cells('row'), col: () => cells('col'), delrow: () => cells('delrow'), delcol: () => cells('delcol')
  };
  const run = c => { if (COMMANDS[c]) return COMMANDS[c](); document.execCommand(c); lift(); changed(); };
  document.querySelectorAll('.edit-bar button').forEach(b => b.addEventListener('mousedown', e => e.preventDefault()));
  document.querySelectorAll('[data-cmd]').forEach(b => b.addEventListener('click', () => { if (cur?.contentEditable !== 'false') release(); run(b.dataset.cmd); }));
  $('kind').addEventListener('change', e => kind(e.target.value));

  body.addEventListener('input', e => {
    // "## " and friends at the start of a line
    if (e.inputType === 'insertText' && e.data === ' ' && cur?.localName === 'p') {
      const s = cur.textContent.replace(/\u00a0/g, ' '), k = { '## ': 'h2', '### ': 'h3', '#### ': 'h4', '> ': 'blockquote', '- ': 'ul', '* ': 'ul', '1. ': 'ol' }[s];
      if (k) {
        cur.innerHTML = '<br>';
        put(cur);
        if (k === 'ul' || k === 'ol') document.execCommand(k === 'ul' ? 'insertUnorderedList' : 'insertOrderedList'); else document.execCommand('formatBlock', false, k);
        lift();
      }
    }
    tail();
    read();
  });
  body.addEventListener('beforeinput', e => { if (e.inputType === 'historyUndo' || e.inputType === 'historyRedo') { e.preventDefault(); run(e.inputType === 'historyUndo' ? 'undo' : 'redo'); } });
  const below = n => { const p = document.createElement('p'); p.innerHTML = '<br>'; n.after(p); put(p); mark(p); changed(); };
  body.addEventListener('keydown', e => {
    const k = e.key, ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && k === 'Enter' && cur) { e.preventDefault(); return below(cur); }
    if (cur?.contentEditable === 'false' && !getSelection().rangeCount) {
      if (k === 'Backspace' || k === 'Delete') { e.preventDefault(); return run('remove'); }
      if (k === 'Enter') { e.preventDefault(); return cur.matches('hr') ? below(cur) : edit(); }
    }
    if (k === 'Enter' && !e.shiftKey && !ctrl) {
      if (inside('pre')) { e.preventDefault(); document.execCommand('insertLineBreak'); return; }
      const sum = inside('summary');
      if (sum) { e.preventDefault(); let p = sum.nextElementSibling; if (!p) { p = document.createElement('p'); p.innerHTML = '<br>'; sum.after(p); } return put(p); }
      const p = inside('p'), box = p && p.parentNode !== body ? p.parentNode : null;
      // An empty line at the end of a box leaves the box
      if (box && !p.textContent.trim() && box === cur && p === box.lastElementChild && box.children.length > 1) { e.preventDefault(); p.remove(); return below(box); }
      if (cur?.localName === 'p' && cur.textContent.trim() === '---') { e.preventDefault(); const h = document.createElement('hr'); h.contentEditable = 'false'; cur.before(h); cur.innerHTML = '<br>'; put(cur); return changed(); }
      const q = inside('blockquote');
      if (q && !q.textContent.trim()) { e.preventDefault(); const n = document.createElement('p'); n.innerHTML = '<br>'; q.replaceWith(n); put(n); return changed(); }
    }
    if (e.altKey && !ctrl && (k === 'ArrowUp' || k === 'ArrowDown') && cur) {
      e.preventDefault();
      if (e.shiftKey) shift(k === 'ArrowUp'); else pickBlock(k === 'ArrowUp' ? cur.previousElementSibling : cur.nextElementSibling);
    }
  });
  document.addEventListener('keydown', e => {
    if (!(e.ctrlKey || e.metaKey) || document.querySelector('dialog[open]')) return;
    const k = e.key.toLowerCase(), on = body.contains(document.activeElement);
    if (k === 's') { e.preventDefault(); read.now(); dirty = true; save.now(); say('Draft saved'); }
    if (!on) return;
    if (k === 'k') { e.preventDefault(); linkBox(); }
    if (k === 'z') { e.preventDefault(); run(e.shiftKey ? 'redo' : 'undo'); }
    if (k === 'y') { e.preventDefault(); run('redo'); }
    const h = e.altKey && { Digit0: 'p', Digit2: 'h2', Digit3: 'h3', Digit4: 'h4' }[e.code];
    if (h) { e.preventDefault(); kind(h); }
  });

  // ---- One dialog for every question ----
  const dlg = $('dlg');
  let onYes = null;
  function ask(title, html, yes, f, { big = false, no = 'Cancel' } = {}) {
    hold();
    $('dlg-title').textContent = title;
    $('dlg-body').innerHTML = html;
    $('dlg-error').textContent = '';
    $('dlg-yes').textContent = yes || '';
    $('dlg-yes').hidden = !yes;
    $('dlg-yes').disabled = false;
    $('dlg-no').textContent = no;
    dlg.classList.toggle('big', big);
    onYes = f;
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
    dlg.querySelector('input:not([type=radio]),textarea,select')?.focus();
    return $('dlg-body');
  }
  const shut = () => dlg.close();
  $('dlg-no').addEventListener('click', shut);
  dlg.querySelector('form').addEventListener('submit', async e => {
    e.preventDefault();
    if (!onYes) return shut();
    const f = onYes, v = Object.fromEntries(new FormData(e.target)), b = $('dlg-yes');
    b.disabled = true;
    $('dlg-error').textContent = '';
    try { if (await f(v) !== false && onYes === f) shut(); }
    catch (err) { if (err.name !== 'AbortError') $('dlg-error').textContent = err.message; }
    b.disabled = false;
  });
  const F = (name, label, val = '', more = '') => `<label class="f"><span class="l">${label}</span><input type="text" name="${name}" value="${esc(val)}" ${more}></label>`;
  const A = (name, label, val = '', rows = 4, cls = '') => `<label class="f"><span class="l">${label}</span><textarea name="${name}" rows="${rows}" class="${cls}">${esc(val)}</textarea></label>`;
  const S = (name, label, list, on) => `<label class="f"><span class="l">${label}</span><select name="${name}">${list.map(([v, t]) => `<option value="${esc(v)}" ${v === on ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></label>`;
  const C = (name, label, on) => `<label class="sw"><input type="checkbox" name="${name}" ${on ? 'checked' : ''}> ${label}</label>`;

  // Every tool on the site: address as seen from a post, name, one line
  const TOOLS = [
    ["../tools/halftone-converter/index.html","Halftone Shape Converter","Turn a photo into dots, hearts and other shapes."],
    ["../tools/image-grid-splitter/index.html","Insta Grid Splitter","Cut one photo into tiles for an Instagram grid."],
    ["../tools/passport-photo-maker/index.html","Passport Photo Maker","Crop passport photos and fill a print sheet."],
    ["../tools/image-compressor/index.html","Image Compressor","Make JPG, PNG and WebP photos smaller in the browser and compare before and after."],
    ["../tools/photo-signature-resizer/index.html","Photo and Signature Resizer","Make a photo and signature in the exact size and KB that an online form asks for."],
    ["../tools/image-resizer/index.html","Image Resizer","Resize photos to exact pixels or ready social media sizes, with fit, crop and sharpen."],
    ["../tools/image-quality-checker/index.html","Image Quality Checker","Check resolution, sharpness, light, colours and print size of a photo."],
    ["../tools/png-trimmer/index.html","PNG Trimmer","Cut empty space around logos, signatures and product photos."],
    ["../tools/bg-remover/index.html","Background Remover","Remove a photo background and replace it with clear, white or any colour."],
    ["../tools/shree-lipi-converter/index.html","Shree-Lipi Converter","Change Hindi between Shree-Lipi, Kruti Dev and Unicode, in Office files, PDFs, photos and SVG drawings."],
    ["../tools/handwriting-to-text/index.html","Handwriting to Text","Read text from photos of notes, printed pages and screenshots."],
    ["../tools/curve-length-calculator/index.html","Curve Length Calculator","Find the length of any curve, arc or shape, and the length between two points on it."],
    ["../tools/shape-editor/index.html","Shape Editor","Bend any shape with nodes and handles, then save it as SVG, PNG or JPG."],
    ["../tools/isometric-maker/index.html","Isometric Maker","Build isometric drawings from blocks, shapes, text and your own SVG, then save them as SVG, PNG or JPG."],
    ["../tools/color-converter/index.html","Colour Converter","Convert HEX, RGB, HSL and CMYK, check contrast and build palettes."],
    ["../tools/word-counter/index.html","Word Counter","Count words, characters, sentences and reading time, and see the most used words."],
    ["../tools/case-converter/index.html","Case Converter","Change text to upper, lower, title, sentence and programming cases."],
    ["../tools/ninja-text/index.html","Ninja Text","Hide a secret message inside normal text with invisible characters, with password protection."],
    ["../tools/json-csv-converter/index.html","JSON CSV Converter","Convert JSON to CSV and back, format, minify and browse data as a tree."],
    ["../tools/csv-generator/index.html","CSV Generator","Make sample Indian customer, staff, product and invoice data for testing."],
    ["../tools/chart-generator/index.html","Chart Generator","Turn a short list of numbers into a clean bar, line, pie or radar chart."],
    ["../tools/emi-calculator/index.html","EMI Calculator","Find the monthly loan payment, total interest and year by year balance."],
    ["../tools/gst-invoice-maker/index.html","GST Invoice Maker","Make a GST invoice with CGST, SGST or IGST, amount in words and a UPI QR code."],
    ["../tools/gst-calculator/index.html","GST Calculator","Add or remove GST and see the CGST, SGST or IGST split."],
    ["../tools/age-calculator/index.html","Age Calculator","Find your exact age, next birthday, zodiac sign and life in numbers."],
    ["../tools/historical-date-calculator/index.html","Historical Date Calculator","Count years between BCE and CE dates, find weekdays, add days and check leap years."],
    ["../tools/hindu-panchang/index.html","Hindu Panchang","Tithi, nakshatra, yoga, karana, moon phase and Rahu Kaal for any date and city."],
    ["../tools/password-generator/index.html","Password Generator","Make strong random passwords or easy to remember passphrases, one or many."],
    ["../tools/hash-generator/index.html","Hash Generator","Create SHA-256, SHA-512, SHA-1 and MD5 hashes of text or files and compare them."],
    ["../tools/secret-studio/index.html","Secret Studio","Lock text with AES-256 or hide a message inside the pixels of a photo."],
    ["../tools/cipherart-studio/index.html","CipherArt Studio","Turn a photo into art made of two shapes that secretly spell an encrypted message."],
    ["../tools/document-scanner/index.html","Document Scanner","Turn photos of paper into flat, clean scans. Save many pages as one PDF, or both sides of an ID card on one sheet."],
["../tools/image-to-pdf/index.html","Image to PDF","Join photos and scans into one PDF, in the order, page size and file size you need."],
    ["../tools/pdf-compressor/index.html","PDF Compressor","Make scanned and photo-heavy PDFs smaller, or fit them under a KB limit."],
    ["../tools/pdf-merge-split/index.html","PDF Merge and Split","Join, split, rotate, reorder and number PDF pages in the browser."],
    ["../tools/pdf-password-remover/index.html","PDF Password Tool","Remove a known password from a PDF, or add one to keep it private."],
    ["../tools/zip-master/index.html","ZIP Master","Make, open and password protect ZIP files in the browser."],
    ["../tools/qr-generator/index.html","QR Code Generator","Make QR codes for links, UPI, WiFi, WhatsApp and contacts, with colours and a logo."],
    ["../tools/upi-qr-maker/index.html","UPI QR Maker","Make printable UPI payment cards for a shop, with a fixed amount or one QR per item."],
    ["../tools/bulk-map-qr/index.html","Bulk Map QR Codes","Turn a list of places into map QR codes and download them together."],
    ["../tools/map-csv-generator/index.html","Map to CSV","Click places on a map and save their coordinates as CSV, JSON or KML."]
  ];
  const web = u => { u = u.trim(); return /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(u) && !/\.html?$/i.test(u) ? 'https://' + u : /^blog\/|^[\w-]+\.html$/.test(u) ? '../' + u : u; };

  function linkBox() {
    const a = inside('a'), s = getSelection();
    const places = [['', 'Choose a page'], ...TOOLS, ...JoogadBlog.all().map(p => [p.slug + '.html', 'Post: ' + p.title])];
    const box = ask(a ? 'Change link' : 'Add link', F('href', 'Address', a?.getAttribute('href') || '', 'placeholder="https://"') + S('page', 'Or a page on this site', places, '') + F('text', 'Text to show', a ? a.textContent : String(s)) + C('ad', 'Paid or affiliate link', /sponsored/.test(a?.rel || '')) + (a ? '<button type="button" class="btn" id="unlink">Remove link</button>' : ''), a ? 'Change link' : 'Add link', v => {
      const href = B.safeLink(web(v.href));
      if (!href) throw new Error('Type an address that starts with https:// or choose a page.');
      const text = v.text.trim() || v.href.trim(), rel = v.ad ? 'sponsored nofollow' : '';
      if (a) { a.setAttribute('href', href); a.setAttribute('rel', rel); if (a.textContent !== text) a.textContent = text; shut(); release(); return changed(); }
      shut(); release();
      const n = document.createElement('a'), r = getSelection().rangeCount ? getSelection().getRangeAt(0) : null;
      n.setAttribute('href', href); n.setAttribute('rel', rel);
      if (!r || !body.contains(r.startContainer)) return insert(`<p>${(n.textContent = text, n.outerHTML)}</p>`);
      const one = topOf(r.startContainer) === topOf(r.endContainer), whole = one && String(r).trim() === text;
      if (whole) n.append(r.extractContents()); else { if (one) r.deleteContents(); else r.collapse(false); n.textContent = text; }
      n.querySelectorAll('a').forEach(x => x.replaceWith(...x.childNodes));
      r.insertNode(n); r.setStartAfter(n); r.collapse(true); s.removeAllRanges(); s.addRange(r);
      changed();
    });
    box.querySelector('[name=page]').addEventListener('change', e => { if (!e.target.value) return; box.querySelector('[name=href]').value = e.target.value; const t = box.querySelector('[name=text]'); if (!t.value) t.value = e.target.selectedOptions[0].text.replace(/^Post: /, ''); });
    box.querySelector('#unlink')?.addEventListener('click', () => { a.replaceWith(...a.childNodes); shut(); changed(); });
  }

  function pictureBox(fig) {
    const img = fig?.querySelector('img'), src = img?.dataset.src || '';
    let file = null;
    const box = ask(fig ? 'Change picture' : 'Add picture',
      `<div class="pair f"><button type="button" class="btn" id="p-file">${fig ? 'Choose another file' : 'Choose a file'}</button><span id="p-name" style="align-self:center">${fig ? 'Picture is set' : 'JPG, PNG, WebP or GIF'}</span></div>` +
      F('url', 'Or a web link to a picture', /^http/.test(src) ? src : '', 'placeholder="https://"') + F('alt', 'Describe the picture for people who cannot see it', img?.alt || '') + F('caption', 'Text under the picture', fig?.querySelector('figcaption')?.textContent || '') +
      S('size', 'Size', [['', 'Full width'], ['medium', 'Medium'], ['small', 'Small']], fig?.className || ''), fig ? 'Change picture' : 'Add picture', async v => {
        let pic = { src, width: img?.getAttribute('width'), height: img?.getAttribute('height') };
        if (file) pic = await addFile(file);
        else if (v.url.trim() && v.url.trim() !== src) { pic = { src: B.safeImage(v.url) }; if (!/^http/.test(pic.src)) throw new Error('The picture link must start with https://'); }
        if (!pic.src) throw new Error('Choose a file or paste a picture link.');
        const html = `<figure class="${v.size}"><img src="${esc(pic.src)}" alt="${esc(v.alt.trim())}" ${pic.width ? `width="${pic.width}" height="${pic.height}"` : ''}>${v.caption.trim() ? `<figcaption>${esc(v.caption.trim())}</figcaption>` : ''}</figure>`;
        shut();
        swap(fig, html);
      });
    box.querySelector('#p-file').addEventListener('click', async () => { [file] = await choose('image/*'); if (file) box.querySelector('#p-name').textContent = file.name; });
  }
  function swap(old, html) {
    if (!old) return insert(html);
    const n = hydrate(html).firstElementChild;
    old.replaceWith(n);
    mark(n);
    changed();
  }
  function videoBox(old) {
    const f = old?.querySelector('iframe');
    ask(old ? 'Change video' : 'Add YouTube video', F('url', 'YouTube link', f ? 'https://youtu.be/' + B.youtube(f.src) : '', 'placeholder="https://youtu.be/"') + F('title', 'What the video is about', f && f.title !== 'YouTube video' ? f.title : ''), old ? 'Change video' : 'Add video', v => {
      const id = B.youtube(v.url);
      if (!id) throw new Error('This is not a YouTube video link.');
      shut(); swap(old, B.videoHTML(id, v.title.trim()));
    });
  }
  function buttonBox(old) {
    const a = old?.querySelector('a');
    ask(old ? 'Change button' : 'Add button', F('text', 'Text on the button', a?.textContent || '') + F('href', 'Address it opens', a?.getAttribute('href') || '', 'placeholder="https://"'), old ? 'Change button' : 'Add button', v => {
      const href = B.safeLink(web(v.href));
      if (!v.text.trim() || !href) throw new Error('Fill in both the text and the address.');
      shut(); swap(old, `<p class="cta"><a href="${esc(href)}">${esc(v.text.trim())}</a></p>`);
    });
  }
  function toolBox(old) {
    const a = old?.querySelector('a'), now = a?.getAttribute('href') || TOOLS[3][0], line = a ? a.textContent.replace(a.querySelector('strong')?.textContent || '', '').trim() : '';
    ask(old ? 'Change tool card' : 'Link card to a tool', S('tool', 'Tool', TOOLS, now) + F('line', 'One line about it', line || TOOLS[3][2]), old ? 'Change card' : 'Add card', v => {
      const t = TOOLS.find(x => x[0] === v.tool);
      shut(); swap(old, `<div class="tool-link"><a href="${esc(t[0])}"><strong>${esc(t[1])}</strong><br>${esc(v.line.trim())}</a></div>`);
    });
  }
  function edit() {
    if (!cur) return;
    if (cur.matches('figure')) pictureBox(cur);
    else if (cur.matches('.video')) videoBox(cur);
    else if (cur.matches('.cta')) buttonBox(cur);
    else if (cur.matches('.tool-link')) toolBox(cur);
  }
  const ADD = {
    image: () => pictureBox(), video: () => videoBox(), button: () => buttonBox(), tool: () => toolBox(),
    table: () => ask('Add table', '<div class="pair">' + F('cols', 'Columns', 3, 'inputmode="numeric"') + F('rows', 'Rows', 3, 'inputmode="numeric"') + '</div>', 'Add table', v => {
      const c = Math.min(12, Math.max(1, +v.cols || 3)), r = Math.min(60, Math.max(1, +v.rows || 3));
      shut();
      insert(`<table><thead><tr>${'<th></th>'.repeat(c)}</tr></thead><tbody>${`<tr>${'<td></td>'.repeat(c)}</tr>`.repeat(r)}</tbody></table>`);
    }),
    tip: () => insert('<div class="callout tip"><p></p></div>'), warn: () => insert('<div class="callout warn"><p></p></div>'), note: () => insert('<div class="callout"><p></p></div>'),
    faq: () => insert('<details><summary>Question</summary><p>Answer</p></details>'), hr: () => insert('<hr>'),
    icon: () => {
      const ids = [...document.querySelectorAll('symbol[id^="jt-"]')].map(s => s.id);
      const box = ask('Add icon', `<div class="icons">${ids.map(i => `<button type="button" data-i="${i}" title="${i.slice(3).replace(/-/g, ' ')}" aria-label="${i.slice(3).replace(/-/g, ' ')}"><svg class="icon" aria-hidden="true"><use href="#${i}"/></svg></button>`).join('')}</div>`, '', null);
      box.querySelectorAll('[data-i]').forEach(b => b.addEventListener('click', () => {
        shut(); release();
        const s = getSelection(), t = document.createElement('template');
        t.innerHTML = `<svg class="icon" aria-hidden="true" focusable="false"><use href="#${b.dataset.i}"/></svg>`;
        const n = t.content.firstChild, space = document.createTextNode('\u00a0');
        if (!s.rangeCount || !body.contains(s.anchorNode)) return;
        const r = s.getRangeAt(0); r.collapse(true); r.insertNode(space); r.insertNode(n); r.setStartAfter(space); r.collapse(true); s.removeAllRanges(); s.addRange(r);
        changed();
      }));
    },
    html: () => ask('Add HTML', '<p>Scripts, forms and styles are removed. Text, links, pictures, tables and YouTube videos stay.</p>' + A('html', 'HTML', '', 10, 'mono'), 'Add HTML', v => { if (!B.textOf(v.html) && !/<(img|iframe|hr)/i.test(v.html)) throw new Error('There is nothing to add.'); shut(); insert(v.html); })
  };
  document.querySelectorAll('[data-add]').forEach(b => b.addEventListener('click', () => { closeMenus(); if (cur?.contentEditable !== 'false') release(); ADD[b.dataset.add](); }));

  // ---- Menus ----
  const closeMenus = () => document.querySelectorAll('[data-menu]').forEach(b => { b.setAttribute('aria-expanded', 'false'); $(b.dataset.menu).hidden = true; });
  document.querySelectorAll('[data-menu]').forEach(b => b.addEventListener('click', e => {
    const m = $(b.dataset.menu), show = m.hidden;
    closeMenus();
    if (!show) return;
    m.hidden = false; m.style.translate = '';
    b.setAttribute('aria-expanded', 'true');
    if (getComputedStyle(m).position === 'fixed') { const at = b.getBoundingClientRect(); m.style.left = at.left + 'px'; m.style.top = at.bottom + 6 + 'px'; }
    const r = m.getBoundingClientRect(), over = r.right - innerWidth + 8;
    if (over > 0) m.style.translate = -over + 'px'; else if (r.left < 8) m.style.translate = 8 - r.left + 'px';
    if (!e.detail) m.querySelector('button').focus();
  }));
  document.addEventListener('click', e => { if (!e.target.closest('.has-menu')) closeMenus(); });
  document.addEventListener('keydown', e => { if (e.key !== 'Escape') return; const b = document.querySelector('[data-menu][aria-expanded=true]'); if (b) { closeMenus(); b.focus(); } });

  addEventListener('scroll', e => { if (!e.target.closest?.('.pop')) closeMenus(); }, true);

  // Rail: the same growing dots as on the tool pages
  new ResizeObserver(() => {
    const h = $('rail').clientHeight;
    let dots = '';
    for (let y = 12; y < h; y += 24) for (let i = 0; i < 3; i++) { const k = Math.max(0, y / h - .08) ** .9; if (k > .04) dots += '<circle cx="' + (11.2 + i * 22.4) + '" cy="' + y + '" r="' + (k * 11).toFixed(1) + '"/>'; }
    $('rail').innerHTML = '<g fill="var(--ink)">' + dots + '</g>';
  }).observe($('rail'));

  // ---- Settings panel ----
  const tabs = [...document.querySelectorAll('[role=tab]')];
  function tab(t, focus) { tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $(x.getAttribute('aria-controls')).hidden = !on; }); if (focus) t.focus(); }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => tab(t));
    t.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) tab(tabs[(i + s + tabs.length) % tabs.length], true); });
  });

  const grow = () => { const t = $('title'); t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; };
  addEventListener('resize', grow);
  document.fonts?.ready.then(grow);
  $('title').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); body.focus(); put(body.firstElementChild); } });
  $('title').addEventListener('input', e => {
    d.title = e.target.value.replace(/\s*\n\s*/g, ' ');
    if (d.autoSlug && !d.live) $('slug').value = d.slug = B.slugify(d.title);
    grow(); touch();
  });
  TEXTS.forEach(k => $(k).addEventListener('input', e => {
    d[k] = e.target.value;
    if (k === 'slug') d.autoSlug = !e.target.value;
    if (k === 'author') localStorage.setItem('blog-author', d.author);
    touch();
  }));
  $('slug').addEventListener('change', e => { e.target.value = d.slug = B.slugify(e.target.value || d.title); touch(); });
  $('date').addEventListener('change', () => { if (!B.isDay($('date').value)) { $('date').value = d.date = B.today(); touch(); } });
  FLAGS.forEach(k => $(k).addEventListener('change', e => { d[k] = e.target.checked; touch(); }));
  const splitTags = s => [...new Map(s.split(',').map(t => t.trim()).filter(Boolean).map(t => [t.toLowerCase(), t])).values()];
  $('tags').addEventListener('input', e => { d.tags = splitTags(e.target.value); touch(); });
  $('cover-alt').addEventListener('input', e => { d.cover.alt = e.target.value; touch(); });
  $('summary-auto').addEventListener('click', () => {
    const p = [...B.parse(d.body).querySelectorAll('p')].map(x => x.textContent.replace(/\s+/g, ' ').trim()).find(t => t.length > 30);
    if (!p) return say('Write a first paragraph, then try again');
    const cut = p.length <= 158 ? p : p.slice(0, 158).replace(/\s+\S*$/, '').replace(/[,;:.\s]+$/, '') + '…';
    $('summary').value = d.summary = cut;
    touch();
  });

  // ---- Cover ----
  async function setCover(file) { try { const c = await addFile(file, true); d.cover = { src: c.src, alt: '' }; $('cover-alt').value = ''; touch(); $('cover-alt').focus(); } catch (e) { say(e.message, 'error'); } }
  const pickCover = async () => { const [f] = await choose('image/*'); if (f) setCover(f); };
  $('cover-box').addEventListener('click', pickCover);
  $('cover-view').addEventListener('click', pickCover);
  $('cover-off').addEventListener('click', () => { d.cover = { src: '', alt: '' }; $('cover-alt').value = ''; touch(); });
  $('cover-link').addEventListener('click', () => ask('Cover from a web link', F('url', 'Picture link', /^http/.test(d.cover.src) ? d.cover.src : '', 'placeholder="https://"') + '<p>The picture stays on the other website. If they remove it, your cover is gone too. Uploading is safer.</p>', 'Use this picture', v => {
    const u = B.safeImage(v.url);
    if (!/^https:/.test(u)) throw new Error('The link must start with https://');
    d.cover = { src: u, alt: d.cover.alt }; touch();
  }));
  // Cover drawn like the tool panels: one flat colour and a field of growing dots
  function drawCover(c, text, small, [panel, ink, accent], dark) {
    const x = c.getContext('2d'), face = '"Familjen Grotesk","Segoe UI","Nirmala UI",sans-serif';
    c.width = 1200; c.height = 630;
    x.fillStyle = dark ? ink : panel; x.fillRect(0, 0, 1200, 630);
    const dot = dark ? panel : ink;
    for (let i = 0; i < 12; i++) for (let j = 0; j < 14; j++) {
      const r = (i + j - 8) * 1.25;
      if (r <= 1) continue;
      x.fillStyle = (i * 7 + j * 5) % 11 === 0 ? accent : dot;
      x.beginPath(); x.arc(714 + i * 45, 22 + j * 45, Math.min(r, 20), 0, 7); x.fill();
    }
    x.textBaseline = 'alphabetic';
    // Largest size at which the title fits on the left
    let lines, size = 112;
    for (; size > 34; size -= 4) {
      x.font = `700 ${size}px ${face}`; lines = [];
      let l = '';
      for (const w of text.split(/\s+/)) { const t = l ? l + ' ' + w : w; if (x.measureText(t).width > 760 && l) { lines.push(l); l = w; } else l = t; }
      lines.push(l);
      if (lines.length * size * 1.02 <= 430 && lines.every(t => x.measureText(t).width <= 760)) break;
    }
    const bg = dark ? ink : panel, on = dark ? '#fff' : ink;
    lines.forEach((t, i) => { // a strip of the panel colour keeps the words clear of the dots
      const y = 64 + size * .84 + i * size * 1.02;
      x.fillStyle = bg; x.fillRect(48, y - size * .9, x.measureText(t).width + 40, size * 1.16);
    });
    x.fillStyle = on;
    lines.forEach((t, i) => x.fillText(t, 64, 64 + size * .84 + i * size * 1.02));
    x.font = `600 34px ${face}`;
    x.fillText(small, 64, 566);
  }
  $('cover-make').addEventListener('click', async () => {
    const box = ask('Make a cover', '<canvas></canvas>' + F('text', 'Text on the cover', d.title) + F('small', 'Small text', 'JoogadTools Blog') + `<div class="inks" role="radiogroup" aria-label="Colour">${JoogadBlog.FAMILIES.map((c, i) => `<label style="--c:${c[0]};--d:${c[1]}"><input type="radio" name="ink" value="${i}" aria-label="Colour ${i + 1}" ${i ? '' : 'checked'}></label>`).join('')}</div>` + C('dark', 'Dark background', false), 'Use this cover', async v => {
      if (!v.text.trim()) throw new Error('Type the text for the cover.');
      paintIt();
      d.cover = { src: keep(await shrink(box.querySelector('canvas'), 'image/jpeg')), alt: v.text.trim() };
      $('cover-alt').value = d.cover.alt; touch();
    });
    const paintIt = () => { const v = Object.fromEntries(new FormData(dlg.querySelector('form'))); drawCover(box.querySelector('canvas'), v.text.trim() || 'Your title', v.small, JoogadBlog.FAMILIES[v.ink], !!v.dark); };
    box.addEventListener('input', paintIt);
    paintIt();
    try { await document.fonts.load('700 40px "Familjen Grotesk"'); if (dlg.open && box.querySelector('canvas')) paintIt(); } catch { /* system font is fine */ }
  });

  // ---- Everything that shows the state of the draft ----
  const paint = wait(() => {
    const src = d.cover.src ? urlOf(d.cover.src) : '', box = $('cover-box');
    if ((box.querySelector('img')?.getAttribute('src') || '') !== src) {
      box.querySelector('.pic,img').outerHTML = src ? '<img alt="">' : '<span class="pic"></span>';
      $('cover-hint').textContent = src ? 'Choose another picture' : 'Choose a file or drop it here';
      if (src) box.querySelector('img').src = $('cover-view').querySelector('img').src = src;
    }
    $('cover-view').hidden = !src;
    $('cover-off').disabled = !src;
    const slug = B.slugify(d.slug);
    $('slug-note').textContent = d.live ? `joogadtools.online/blog/${d.live}.html. This post is on the website, so its address stays the same.` : `joogadtools.online/blog/${slug || 'your-post'}.html`;

    const n = (id, len, lo, hi) => { const o = $(id + '-n'); o.textContent = len ? `${len} of ${hi}` : ''; o.className = len && (len < lo || len > hi) ? 'off' : ''; };
    n('summary', d.summary.length, 70, 160); n('seoTitle', d.seoTitle.length, 20, 60);
    const head = d.seoTitle.trim() || (d.title.trim() || 'Post title') + B.SUFFIX, cut = (s, m) => s.length > m ? s.slice(0, m).replace(/\s+\S*$/, '') + ' ...' : s;
    const [a, b, c] = $('g').children;
    a.textContent = `joogadtools.online › blog › ${slug || 'your-post'}`; b.textContent = cut(head, 62); c.textContent = cut(d.summary || 'Your summary shows here.', 160);
    const card = JoogadBlog.card({ title: d.title || 'Post title', slug: slug || 'x', description: d.summary, date: d.date, tags: d.tags, minutes: r().minutes, image: '' }, { level: 'p' });
    card.tabIndex = -1; card.removeAttribute('href');
    if (src) { const i = document.createElement('img'); i.alt = ''; i.src = src; card.querySelector('.blog-cover').append(i); }
    $('card').replaceChildren(card);

    const x = r(), todo = x.list.filter(i => !i.ok);
    $('todo').textContent = todo.length || '';
    $('count').textContent = `${x.words} words, ${x.minutes} min read`;
    $('stats').textContent = `${x.words} words, ${x.minutes} min read, ${x.images} ${x.images === 1 ? 'picture' : 'pictures'}, ${x.links} ${x.links === 1 ? 'link' : 'links'}`;
    $('checks').replaceChildren(...[...todo.filter(i => i.must), ...todo.filter(i => !i.must), ...x.list.filter(i => i.ok)].map(i => { const l = document.createElement('li'); l.className = i.ok ? 'ok' : i.must ? 'must' : ''; l.textContent = i.text; return l; }));
    $('outline').replaceChildren(...x.headings.map((h, i) => { const l = document.createElement('li'), t = document.createElement('button'); l.className = 'l' + h.level; t.type = 'button'; t.textContent = h.text || 'Empty heading'; t.addEventListener('click', () => { const e = body.querySelectorAll('h2,h3,h4')[i]; if (e) { e.scrollIntoView({ block: 'center' }); put(e); body.focus({ preventScroll: true }); } }); l.append(t); return l; }));
    if (!x.headings.length) $('outline').innerHTML = '<li>Headings you add show up here.</li>';

    const known = [...new Set(JoogadBlog.all().flatMap(p => p.tags || []).concat(['Guides', 'PDF', 'Images', 'QR codes', 'Privacy', 'News']))].filter(t => !d.tags.some(y => y.toLowerCase() === t.toLowerCase())).slice(0, 8);
    $('tag-picks').replaceChildren(...known.map(t => { const e = document.createElement('button'); e.type = 'button'; e.textContent = t; e.addEventListener('click', () => { d.tags = [...d.tags, t]; $('tags').value = d.tags.join(', '); touch(); }); return e; }));
  }, 120);
  const r = () => B.checks(d);

  function show(x) {
    save.now();
    d = { ...fresh(), ...x, images: { ...(x.images || {}) }, cover: { src: '', alt: '', ...(x.cover || {}) } };
    dirty = false; loaded = true;
    $('title').value = d.title;
    TEXTS.forEach(k => $(k).value = d[k] || '');
    FLAGS.forEach(k => $(k).checked = !!d[k]);
    $('tags').value = d.tags.join(', ');
    $('cover-alt').value = d.cover.alt;
    $('slug').readOnly = !!d.live;
    setBody(d.body);
    d.body = B.clean(rawHTML());
    past = [{ html: d.body, at: 0 }]; next = [];
    mark(null); grow(); paint.now();
    $('state').textContent = d.live ? 'Editing a post from the website' : isEmpty(d) ? 'New post' : 'Draft saved in this browser';
    scrollTo(0, 0); $('sheet').scrollTop = 0;
  }

  // ---- New post from a layout ----
  const L = (...a) => a.join('');
  const LAYOUTS = {
    blank: ['Empty page', 'Start from nothing', ''],
    how: ['How-to guide', 'Steps, tips and common questions', L('<p>Say what the reader will be able to do at the end, and how long it takes.</p>', '<h2>What you need</h2><ul><li>First thing</li><li>Second thing</li></ul>', '<h2>Step 1: Do the first thing</h2><p>Explain one action. Add a picture if it helps.</p><h2>Step 2: Do the next thing</h2><p>Explain the next action.</p><h2>Step 3: Finish</h2><p>Say how to know that it worked.</p>', '<div class="callout tip"><p>Share one tip that saves time.</p></div>', '<h2>Common questions</h2><details><summary>First question</summary><p>Short answer.</p></details><details><summary>Second question</summary><p>Short answer.</p></details>')],
    list: ['List post', 'Best ways, ideas or mistakes', L('<p>Say who this list is for and how you chose the items.</p>', [1, 2, 3, 4, 5].map(i => `<h2>${i}. Item name</h2><p>What it is, and when to use it.</p>`).join(''), '<h2>Which one should you pick?</h2><p>Give one clear answer.</p>')],
    tool: ['Tool guide', 'Show how one of your tools helps', L('<p>Describe the problem the reader has right now.</p>', `<div class="tool-link"><a href="${TOOLS[3][0]}"><strong>${esc(TOOLS[3][1])}</strong><br>${esc(TOOLS[3][2])}</a></div>`, '<h2>How to use it</h2><ol><li>Open the tool</li><li>Add your file</li><li>Save the result</li></ol><h2>When it helps most</h2><ul><li>First case</li><li>Second case</li></ul><h2>Is it safe?</h2><p>Say where the file is processed.</p>', '<h2>Common questions</h2><details><summary>Is it free?</summary><p>Short answer.</p></details>')],
    versus: ['Comparison', 'Two or more options side by side', L('<p>Name the options and give the short answer first.</p>', '<h2>At a glance</h2><table><thead><tr><th>What matters</th><th>Option A</th><th>Option B</th></tr></thead><tbody><tr><td>Price</td><td></td><td></td></tr><tr><td>Ease of use</td><td></td><td></td></tr><tr><td>Best for</td><td></td><td></td></tr></tbody></table>', '<h2>Option A</h2><p>What it does well, and where it falls short.</p><h2>Option B</h2><p>What it does well, and where it falls short.</p><h2>Which one to choose</h2><p>Give one clear answer for each kind of reader.</p>')],
    news: ['News', 'A new tool or a change on the site', L('<p>Say what is new in one sentence.</p>', '<h2>What changed</h2><ul><li>First change</li><li>Second change</li></ul><h2>How to try it</h2><p>Give the steps.</p><h2>What comes next</h2><p>Say what you are working on.</p>')]
  };
  $('new').addEventListener('click', () => {
    read.now(); save.now();
    const box = ask('Start a new post', `<p>The post you have open stays in Posts.</p><div class="choices">${Object.entries(LAYOUTS).map(([k, [n, t]]) => `<button type="button" data-l="${k}"><b>${n}</b><span>${t}</span></button>`).join('')}</div>`, '', null, { big: true });
    box.querySelectorAll('[data-l]').forEach(b => b.addEventListener('click', () => { shut(); show({ ...fresh(), body: LAYOUTS[b.dataset.l][2] || '<p></p>' }); $('title').focus(); }));
  });

  // ---- The website folder on this computer ----
  const canFolder = 'showDirectoryPicker' in window;
  async function folder(fresh) {
    let h = fresh ? null : await store('keep', 'readonly', s => s.get('site-folder')).catch(() => null);
    if (h && await h.queryPermission?.({ mode: 'readwrite' }) !== 'granted' && await h.requestPermission?.({ mode: 'readwrite' }) !== 'granted') h = null;
    if (!h) h = await window.showDirectoryPicker({ id: 'joogadtools-site', mode: 'readwrite' });
    try { await fileAt(h, 'assets/js/blog-data.js'); await fileAt(h, 'assets/js/blog-cards.js'); }
    catch { await store('keep', 'readwrite', s => s.delete('site-folder')); throw new Error('That is not the blog folder. Choose the joogadtools.online folder, the one with index.html in it.'); }
    await store('keep', 'readwrite', s => s.put(h, 'site-folder')).catch(() => {});
    return h;
  }
  async function fileAt(root, path, create) {
    const parts = path.split('/'), name = parts.pop();
    for (const p of parts) root = await root.getDirectoryHandle(p, { create: !!create });
    return root.getFileHandle(name, { create: !!create });
  }
  const readFile = async (root, path) => (await (await fileAt(root, path)).getFile()).text();
  async function writeFile(root, path, data) { const w = await (await fileAt(root, path, true)).createWritable(); await w.write(data); await w.close(); }
  const fromSite = async path => { const a = await fetch(path, { cache: 'no-store' }); if (!a.ok) throw new Error(path + ' could not be read.'); return a.text(); };
  const download = (data, name, type) => { const a = document.createElement('a'), u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type })); a.href = u; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(u), 10000); };

  function ready() {
    read.now();
    const miss = r().list.filter(i => i.must && !i.ok);
    if (miss.length) { tab($('t-checks')); throw new Error(miss.map(i => i.text).join('. ') + '.'); }
    if (d.live) d.updated = B.today();
    return B.build(d);
  }
  function wentOut(out) {
    d.live = d.slug = out.slug; d.autoSlug = false;
    // Pictures now have an address on the site, but the copy here stays until the files are online
    $('slug').value = d.slug; $('slug').readOnly = true;
    dirty = true; save.now(); paint();
  }
  async function toFolder(replace) {
    const out = ready(), root = await folder();
    const page = `blog/${out.slug}.html`;
    // Read and work out everything first, so a bad file stops us before any write
    const data = await readFile(root, 'assets/js/blog-data.js');
    const taken = await fileAt(root, page).then(() => true, () => false);
    if (taken && !d.live && !replace) return page;
    const crlf = (was, now) => was.includes('\r\n') ? now.replace(/\r?\n/g, '\r\n') : now;
    const files = [...out.files.slice(1), out.files[0], { path: 'assets/js/blog-data.js', data: crlf(data, B.addEntry(data, out.entry)) }];
    for (const f of files) await writeFile(root, f.path, f.data);
    wentOut(out);
    ask('Saved in the project folder', `<p>The post is on your computer. Push the project to GitHub to put it online.</p><h3>Files</h3><ul class="rows">${files.map(f => `<li><code>${esc(f.path)}</code></li>`).join('')}</ul>`, '', null, { no: 'Close' });
    return '';
  }
  async function toZip() {
    const out = ready(), files = [...out.files];
    try {
      const data = await fromSite('assets/js/blog-data.js');
      files.push({ path: 'assets/js/blog-data.js', data: B.addEntry(data, out.entry) });
    } catch { files.push({ path: 'add-to-blog-data.txt', data: 'Paste this at the top of the list in assets/js/blog-data.js:\n\n' + JSON.stringify(out.entry, null, 2) + ',\n' }); }
    files.push({ path: `drafts/${out.slug}.md`, data: B.markdownFile(forText()) });
    download(B.zip(files), out.slug + '.zip');
    return out;
  }
  $('go').addEventListener('click', () => {
    read.now();
    const x = r(), must = x.list.filter(i => i.must && !i.ok), rest = x.list.filter(i => !i.must && !i.ok);
    if (must.length) { tab($('t-checks')); $('t-checks').scrollIntoView({ block: 'nearest' }); return ask('Not ready yet', `<p>Finish these first:</p><ul class="checks">${must.map(i => `<li class="must">${esc(i.text)}</li>`).join('')}</ul>`, '', null, { no: 'Back to the post' }); }
    const notes = rest.length ? `<h3>You can still improve</h3><ul class="checks">${rest.map(i => `<li>${esc(i.text)}</li>`).join('')}</ul>` : '';
    const box = ask(d.live ? 'Update this post' : 'Publish this post', (canFolder ? `<p>This writes the post, its pictures and the blog list into your project folder. The browser asks which folder the first time.</p>` : `<p>This browser cannot write to a folder. Download the ZIP and unpack it over your project folder. Chrome and Edge on a computer can save straight into the folder.</p>`) + '<label class="sw" id="again" hidden><input type="checkbox" name="replace"> Replace the page that is there</label>' + (canFolder ? '<p><button type="button" class="btn" id="as-zip">Download as ZIP instead</button></p>' : '') + notes, canFolder ? 'Save to project folder' : 'Download ZIP', async v => {
      if (!canFolder) { const out = await toZip(); wentOut(out); return; }
      const page = await toFolder(!!v.replace);
      if (page) { box.querySelector('#again').hidden = false; throw new Error(`${page} already exists. Change the web address, or tick Replace.`); }
      return false;
    });
    box.querySelector('#as-zip')?.addEventListener('click', async () => { try { await toZip(); shut(); say('ZIP downloaded. Unpack it over your project folder', 'success'); } catch (e) { $('dlg-error').textContent = e.message; } });
  });

  // ---- Posts: drafts and what is on the website ----
  $('posts').addEventListener('click', async () => {
    read.now(); save.now();
    const drafts = (await store('drafts', 'readonly', s => s.getAll())).sort((a, b) => b.saved - a.saved);
    let site = JoogadBlog.all();
    try { site = B.readData(await fromSite('assets/js/blog-data.js')).list; } catch { /* keep the loaded list */ }
    const when = t => new Date(t).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
    const row = (name, note, acts) => `<li><div><b>${esc(name)}</b><small>${esc(note)}</small></div>${acts}</li>`;
    const box = ask('Posts', `<h3>Drafts in this browser</h3><ul class="rows">${drafts.map((x, i) => row(x.title || 'No title', (x.id === d.id ? 'Open now. ' : '') + 'Saved ' + when(x.saved), `<button type="button" class="btn" data-open="${i}">Open</button><button type="button" class="btn" data-copy="${i}">Copy</button><button type="button" class="btn" data-del="${i}">Delete</button>`)).join('') || '<li>No drafts yet. They are saved as you type.</li>'}</ul>
      <h3>On the website</h3><ul class="rows">${site.map((p, i) => row(p.title, B.niceDay(p.date), `<button type="button" class="btn" data-site="${i}">Edit</button><button type="button" class="btn" data-take="${i}">Remove</button>`)).join('') || '<li>No posts yet.</li>'}</ul>`, '', null, { big: true, no: 'Close' });
    const on = (k, f) => box.querySelectorAll(`[data-${k}]`).forEach(b => b.addEventListener('click', async () => { try { $('dlg-error').textContent = ''; await f(+b.dataset[k]); } catch (e) { if (e.name !== 'AbortError') $('dlg-error').textContent = e.message; } }));
    on('open', i => { shut(); show(drafts[i]); });
    on('copy', i => { shut(); const x = drafts[i], t = x.title + ' copy'; show({ ...x, id: fresh().id, title: t, slug: B.slugify(t), autoSlug: true, live: '', date: B.today(), updated: '', featured: false }); touch(); });
    on('del', i => ask('Delete this draft?', `<p>“${esc(drafts[i].title || 'No title')}” will be gone from this browser. You cannot get it back. A published page stays on the website.</p>`, 'Delete draft', async () => { const x = drafts[i]; if (x.id === d.id) { dirty = false; loaded = false; } await store('drafts', 'readwrite', s => s.delete(x.id)); if (x.id === d.id) show(fresh()); say('Draft deleted'); }));
    on('site', async i => {
      const p = site[i], mine = drafts.find(x => x.live === p.slug);
      if (mine) { shut(); return show(mine); }
      let html;
      try { html = await fromSite(`blog/${B.slugify(p.slug)}.html`); } catch (e) { if (!canFolder) throw e; html = await readFile(await folder(), `blog/${p.slug}.html`); }
      const x = B.readPost(html, p);
      if (!x) throw new Error('This page has a different layout and cannot be opened here.');
      shut(); show({ ...x, live: p.slug, autoSlug: false });
    });
    on('take', i => {
      const p = site[i];
      if (!canFolder) throw new Error('Open Blog Creator in Chrome or Edge on a computer to remove a post.');
      ask('Remove this post?', `<p>This deletes <code>blog/${esc(p.slug)}.html</code> from your website folder and takes “${esc(p.title)}” off the blog list. Links to it will stop working. Its pictures stay in <code>blog-images</code>.</p>`, 'Remove post', async () => {
        const root = await folder(), data = await readFile(root, 'assets/js/blog-data.js'), list = B.dropEntry(data, p.slug);
        const dir = await root.getDirectoryHandle('blog');
        await writeFile(root, 'assets/js/blog-data.js', data.includes('\r\n') ? list.replace(/\r?\n/g, '\r\n') : list);
        await dir.removeEntry(p.slug + '.html').catch(e => { if (e.name !== 'NotFoundError') throw e; });
        if (d.live === p.slug) { d.live = ''; $('slug').readOnly = false; touch(); }
        say('Post removed from the folder. Push to GitHub to take it offline', 'success');
      });
    });
  });

  // ---- Preview ----
  $('save').addEventListener('click', () => {
    read.now();
    const { html } = B.build({ ...d, title: d.title || 'Post title' }, { inline: true });
    const base = new URL('blog/', location.href).href;
    $('look-frame').srcdoc = html.replace('<head>', `<head><base href="${esc(base)}"><style>a,button,iframe{pointer-events:none}</style>`);
    $('look').showModal();
  });
  $('look-no').addEventListener('click', () => $('look').close());
  document.querySelectorAll('[data-size]').forEach(b => b.addEventListener('click', () => { $('look-frame').style.width = b.dataset.size || '100%'; document.querySelectorAll('[data-size]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); }));

  // ---- Files ----
  function forText() { // pictures get the address they have after publishing
    const slug = B.slugify(d.slug) || 'draft', ext = k => (/^data:image\/(\w+)/.exec(d.images[k] || '') || [])[1]?.replace('jpeg', 'jpg') || 'png';
    return { ...d, body: d.body.replace(/src="img:(\w+)"/g, (_, k) => `src="../blog-images/${slug}-${k}.${ext(k)}"`) };
  }
  let marked;
  const markdown = () => marked ||= new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = 'https://cdnjs.cloudflare.com/ajax/libs/marked/12.0.1/marked.min.js';
    s.integrity = 'sha384-3zf4Pen4fXU90jGg3cxmo7BF4dq8HMtF2s07c/Hhd1Fh+Encm6ApPvNm8vrMJbWu';
    s.crossOrigin = 'anonymous'; s.referrerPolicy = 'no-referrer';
    s.onload = () => ok(window.marked);
    s.onerror = () => { marked = null; s.remove(); no(new Error('Markdown files need an internet connection the first time.')); };
    document.head.append(s);
  });
  async function importFile(f) {
    const text = await f.text(), x = fresh();
    if (/\.html?$/i.test(f.name)) {
      const post = B.readPost(text, { slug: B.slugify(f.name.replace(/\.html?$/i, '')) });
      if (post) return show({ ...x, ...post, autoSlug: false, date: post.date || x.date });
      const doc = new DOMParser().parseFromString(text, 'text/html'), h = doc.querySelector('h1');
      x.title = (h?.textContent || doc.title || '').trim();
      x.summary = doc.querySelector('meta[name=description]')?.content || '';
      h?.remove();
      doc.querySelectorAll('nav,header,footer,aside').forEach(n => n.remove());
      x.body = (doc.querySelector('article') || doc.querySelector('main') || doc.body).innerHTML;
    } else {
      const { meta, text: t } = B.frontMatter(text), doc = B.parse((await markdown()).parse(t)), h = doc.querySelector('h1');
      x.title = String(meta.title || h?.textContent || f.name.replace(/\.\w+$/, '')).trim();
      if (h && h.textContent.trim() === x.title) h.remove();
      x.summary = String(meta.description || meta.summary || ''); x.slug = B.slugify(meta.slug);
      if (B.isDay(meta.date)) x.date = meta.date;
      if (meta.author) x.author = meta.author;
      if (meta.tags) x.tags = Array.isArray(meta.tags) ? meta.tags : splitTags(meta.tags);
      x.body = doc.innerHTML;
    }
    x.autoSlug = !x.slug; x.slug ||= B.slugify(x.title);
    show(x); touch();
  }
  const FILES = {
    import: () => {
      const box = ask('Open text from somewhere else', '<p>From Word or Google Docs: copy the text there and paste it into the post. Headings, lists, links and tables come along.</p><p><button type="button" class="btn" id="i-file">Choose a Markdown or HTML file</button></p>', '', null, { no: 'Close' });
      box.querySelector('#i-file').addEventListener('click', async () => { const [f] = await choose('.md,.markdown,.txt,.html,.htm'); if (!f) return; try { await importFile(f); shut(); } catch (e) { $('dlg-error').textContent = e.message; } });
    },
    html: () => { const o = ready(); download(o.html, o.slug + '.html', 'text/html;charset=utf-8'); if (o.files.length > 1) say('Pictures are separate files. Use the ZIP to get them too'); },
    md: () => { read.now(); download(B.markdownFile(forText()), (B.slugify(d.slug) || 'draft') + '.md', 'text/markdown;charset=utf-8'); },
    zip: async () => { await toZip(); say('ZIP downloaded', 'success'); },
    backup: async () => { read.now(); dirty = true; save.now(); const l = await store('drafts', 'readonly', s => s.getAll()); if (!l.length) return say('There are no drafts to back up'); download(JSON.stringify({ app: 'joogadtools-blog', drafts: l }), `blog-drafts-${B.today()}.json`, 'application/json'); },
    restore: async () => {
      const [f] = await choose('.json');
      if (!f) return;
      let l;
      try { const j = JSON.parse(await f.text()); if (j.app === 'joogadtools-blog') l = j.drafts; } catch { /* handled below */ }
      if (!Array.isArray(l)) throw new Error('This is not a Blog Creator backup.');
      const have = new Map((await store('drafts', 'readonly', s => s.getAll())).map(x => [x.id, x])), str = v => typeof v === 'string' ? v : '';
      let n = 0;
      for (const x of l) {
        if (!x || typeof x.id !== 'string' || have.get(x.id)?.saved >= x.saved || x.id === d.id) continue; // never put an older copy over a newer one
        const images = Object.fromEntries(Object.entries(x.images || {}).filter(([k, v]) => /^\w+$/.test(k) && B.safeImage(v).startsWith('data:')));
        const row = { ...fresh(), id: x.id, saved: +x.saved || Date.now(), images, body: B.clean(str(x.body)), tags: (Array.isArray(x.tags) ? x.tags : []).map(String), cover: { src: B.safeImage(x.cover?.src), alt: str(x.cover?.alt) }, autoSlug: !!x.autoSlug, live: B.slugify(str(x.live)) };
        ['title', ...TEXTS, 'updated'].forEach(k => row[k] = str(x[k])); FLAGS.forEach(k => row[k] = !!x[k]);
        await store('drafts', 'readwrite', s => s.put(row));
        n++;
      }
      say(n ? `${n} ${n === 1 ? 'draft' : 'drafts'} restored. Open them from Posts` : 'These drafts are already here', 'success');
    }
  };
  document.querySelectorAll('[data-do]').forEach(b => b.addEventListener('click', async () => { closeMenus(); try { await FILES[b.dataset.do](); } catch (e) { say(e.message, 'error'); } }));

  // ---- Start ----
  document.execCommand('defaultParagraphSeparator', false, 'p');
  document.execCommand('styleWithCSS', false, false);
  (async () => {
    let last = null;
    try { const id = localStorage.getItem('blog-last'); last = id ? await store('drafts', 'readonly', s => s.get(id)) : null; }
    catch { say('This browser does not keep drafts in private windows. Download your work before you close it', 'error'); }
    show(last || fresh());
  })();
})();
