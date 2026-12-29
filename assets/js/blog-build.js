/* JoogadTools 1.0.0 */
// ============================================
// JoogadTools — Blog Creator: turns a draft into website files.
// No page controls in here, only input and output:
//   clean()      keep known-good HTML, drop everything else
//   build()      draft to post page, card entry and picture files
//   readPost()   post page back to a draft
//   data         edit blog-data.js as text
//   toMarkdown(), zip(), checks()
//
// Links inside a draft are written as seen from /blog/ ("../tools/x/").
// A picture that is not on the site yet is "img:<key>" and its data sits in
// draft.images[key].
// ============================================
const BlogBuild = (() => {
  const SITE = 'https://joogadtools.online/';
  const HOME = 'https://joogadtools.online/';
  const SUFFIX = ' | JoogadTools Blog';

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const parse = html => new DOMParser().parseFromString('<body>' + html, 'text/html').body;
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const isDay = s => /^\d{4}-\d\d-\d\d$/.test(s || '') && !isNaN(new Date(s + 'T00:00:00'));
  const niceDay = s => isDay(s) ? new Date(s + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  // ---- Web address. Hindi titles are written out in English letters. ----
  const HI = { 'अ':'a','आ':'aa','इ':'i','ई':'ee','उ':'u','ऊ':'oo','ऋ':'ri','ए':'e','ऐ':'ai','ओ':'o','औ':'au','ऑ':'o','ऍ':'e',
    'क':'k','ख':'kh','ग':'g','घ':'gh','ङ':'n','च':'ch','छ':'chh','ज':'j','झ':'jh','ञ':'n','ट':'t','ठ':'th','ड':'d','ढ':'dh','ण':'n',
    'त':'t','थ':'th','द':'d','ध':'dh','न':'n','प':'p','फ':'ph','ब':'b','भ':'bh','म':'m','य':'y','र':'r','ल':'l','ळ':'l','व':'v','श':'sh','ष':'sh','स':'s','ह':'h' };
  const SIGN = { 'ा':'a','ि':'i','ी':'i','ु':'u','ू':'u','ृ':'ri','े':'e','ै':'ai','ो':'o','ौ':'au','ॉ':'o','ॅ':'e','्':'' };
  function latin(s) {
    const c = [...s.normalize('NFD').replace(/\u093c/g, '').normalize('NFC')];
    let out = '';
    c.forEach((ch, i) => {
      if (ch in SIGN) return void (out += SIGN[ch]);
      if (ch === 'ं' || ch === 'ँ') return void (out += 'n');
      if (ch === 'ः') return void (out += 'h');
      if (ch >= '०' && ch <= '९') return void (out += ch.charCodeAt(0) - 0x966);
      if (!(ch in HI)) return void (out += ch);
      out += HI[ch];
      // A consonant carries a short "a" unless a sign follows or the word ends
      const next = c[i + 1] || '';
      if (ch >= 'क' && ch <= 'ह' && (next in HI || next === 'ं' || next === 'ँ')) out += 'a';
    });
    return out;
  }
  const slugify = s => latin(String(s || '')).normalize('NFKD').replace(/[\u0300-\u036f'’]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80).replace(/-+$/, '');

  // ---- Allowed links and pictures ----
  function safeLink(u) {
    u = String(u || '').trim();
    if (/[\u0000-\u0020]/.test(u)) u = u.replace(/[\u0000-\u0020]/g, c => c === ' ' ? '%20' : '');
    if (/^(https?:\/\/|mailto:|tel:|#)/i.test(u)) return u;
    if (!u || /^[a-z][a-z0-9+.-]*:/i.test(u) || /^[\\/]{2}/.test(u)) return '';
    return u;
  }
  function safeImage(u) {
    u = String(u || '').trim();
    return /^(https?:\/\/\S+|img:[a-z0-9]+|\.\.\/[\w./%-]+|data:image\/(png|jpeg|webp|gif);base64,[a-z0-9+/=]+)$/i.test(u) ? u : '';
  }
  const youtube = u => (/(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:\S*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})(?![\w-])/.exec(String(u || '')) || [])[1] || '';
  const videoHTML = (id, title) => `<div class="video"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="${esc(title || 'YouTube video')}" loading="lazy" allowfullscreen></iframe></div>`;

  // ---- Cleaner: rebuilds the HTML from a fixed list of tags and attributes ----
  const KEEP = new Set('p h2 h3 h4 strong em u s mark code pre sub sup br hr a ul ol li blockquote figure figcaption table thead tbody tr th td details summary'.split(' '));
  const RENAME = { h1: 'h2', h5: 'h4', h6: 'h4', b: 'strong', i: 'em', strike: 's', del: 's', ins: 'u', dl: 'ul', dt: 'li', dd: 'li' };
  const DROP = new Set('script style template noscript meta link title object embed input select textarea button audio video canvas math'.split(' '));
  const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,ul,ol,blockquote,pre,figure,table,details,div,section,article,hr';
  const BLOCK_TAGS = new Set('p h2 h3 h4 ul ol blockquote pre figure table details div hr'.split(' '));

  function clean(html) {
    const doc = document.implementation.createHTMLDocument('');
    const make = (tag, attrs = {}) => { const n = doc.createElement(tag); for (const k in attrs) if (attrs[k]) n.setAttribute(k, attrs[k]); return n; };
    const kids = (from, to) => from.childNodes.forEach(n => {
      if (n.nodeType === 3) to.append(n.data); else if (n.nodeType === 1) one(n, to);
    });
    function one(el, to) {
      let tag = el.localName;
      if (tag === 'svg') {
        const id = /^#jt-[a-z0-9-]+$/.exec(el.querySelector('use')?.getAttribute('href') || '');
        if (id) { const t = doc.createElement('template'); t.innerHTML = `<svg class="icon" aria-hidden="true" focusable="false"><use href="${id[0]}"></use></svg>`; to.append(t.content); }
        return;
      }
      if (DROP.has(tag)) return;
      if (tag === 'iframe' || el.classList.contains('video')) {
        const f = tag === 'iframe' ? el : el.querySelector('iframe'), id = youtube(f?.getAttribute('src'));
        if (id) { const t = doc.createElement('template'); t.innerHTML = videoHTML(id, f.title); to.append(t.content); }
        return;
      }
      const look = el.getAttribute('style') || '';
      if (tag === 'b' && /font-weight:\s*(normal|400)/.test(look)) return kids(el, to);
      if (tag === 'span' || tag === 'font') {
        let at = to;
        if (/font-weight:\s*(bold|[6-9]00)/.test(look) && !el.closest('h1,h2,h3,h4,h5,h6')) { const s = make('strong'); at.append(s); at = s; }
        if (/font-style:\s*italic/.test(look)) { const s = make('em'); at.append(s); at = s; }
        return kids(el, at);
      }
      tag = RENAME[tag] || tag;
      if (tag === 'img') {
        const src = safeImage(el.getAttribute('src')), n = k => (/^\d{1,5}$/.exec(el.getAttribute(k) || '') || [])[0];
        if (!src) return;
        const img = make('img', { src, width: n('width'), height: n('height') });
        img.setAttribute('alt', el.getAttribute('alt') || '');
        return void to.append(img);
      }
      if (tag === 'a') {
        const href = safeLink(el.getAttribute('href'));
        if (!href) return kids(el, to);
        const ad = /\b(sponsored|nofollow)\b/.test(el.getAttribute('rel') || '');
        const away = /^https?:/i.test(href) && !href.startsWith(HOME);
        const a = make('a', { href, title: el.getAttribute('title'), target: away && '_blank', rel: [away && 'noopener noreferrer', ad && 'sponsored nofollow'].filter(Boolean).join(' ') });
        kids(el, a);
        return void to.append(a);
      }
      const cls = el.classList;
      if (cls.contains('callout')) { const d = make('div', { class: 'callout' + (cls.contains('tip') ? ' tip' : cls.contains('warn') ? ' warn' : '') }); kids(el, d); return void to.append(d); }
      if (cls.contains('tool-link')) { const d = make('div', { class: 'tool-link' }); kids(el, d); return void to.append(d); }
      if (!KEEP.has(tag)) {
        // Unknown wrapper: a lone line of text becomes a paragraph
        if (/^(div|section|article|main|header|footer|aside|center|address)$/.test(tag) && !el.querySelector(BLOCKS) && el.textContent.trim() + (el.querySelector('img') ? 1 : '') && !to.closest?.('p,li,td,th,h2,h3,h4,a')) { const p = make('p'); kids(el, p); return void to.append(p); }
        return kids(el, to);
      }
      const n = make(tag);
      if (tag === 'figure') n.className = cls.contains('small') ? 'small' : cls.contains('medium') ? 'medium' : '';
      if (tag === 'p' && cls.contains('cta')) n.className = 'cta';
      if (!n.className) n.removeAttribute('class');
      for (const k of ['colspan', 'rowspan', 'start']) if (/^\d{1,3}$/.test(el.getAttribute(k) || '')) n.setAttribute(k, el.getAttribute(k));
      if (tag === 'pre') { // line breaks inside code are plain new lines
        el.querySelectorAll('br').forEach(b => b.replaceWith('\n'));
        const c = make('code');
        c.textContent = el.textContent.replace(/\n$/, '');
        n.append(c);
        return void to.append(n);
      }
      kids(el, n);
      to.append(n);
    }
    kids(parse(html), doc.body);
    // Loose text at the top level goes into paragraphs
    const tidy = parse(doc.body.innerHTML);
    let p = null;
    [...tidy.childNodes].forEach(n => {
      if (n.nodeType === 1 && BLOCK_TAGS.has(n.localName)) { p = null; return; }
      if (!p && n.nodeType === 3 && !n.data.trim()) return n.remove();
      if (!p) { p = tidy.ownerDocument.createElement('p'); n.before(p); }
      p.append(n);
    });
    return tidy.innerHTML;
  }

  // ---- Plain text and numbers ----
  const textOf = html => { const b = parse(html); b.querySelectorAll(BLOCKS + ',li,td,th,summary,br,figcaption').forEach(n => n.append(' ')); return b.textContent.replace(/\s+/g, ' ').trim(); };
  const countWords = t => (t.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu) || []).length;
  const minutes = html => Math.max(1, Math.round(countWords(textOf(html)) / 200));

  // ---- Pictures ----
  function keyOf(s) { // short, steady name for a picture's content
    let a = 0xdeadbeef, b = 0x41c6ce57;
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
    return ((a >>> 0).toString(36) + (b >>> 0).toString(36)).slice(0, 10);
  }
  const extOf = url => ({ jpeg: 'jpg' }[/^data:image\/(\w+)/.exec(url)?.[1]] || /^data:image\/(\w+)/.exec(url)?.[1] || 'png');
  const bytesOf = url => Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), c => c.charCodeAt(0));

  // ---- Draft to files ----
  const ICON = `<link rel="icon" type="image/svg+xml" href="../assets/icon/favicon.svg?v=1.0.0">`;
  const ld = o => `  <script type="application/ld+json">\n${JSON.stringify(o, null, 2).replace(/</g, '\\u003c')}\n  </script>`;

  // Loading rules and ads, as on every other page. The preview leaves them out.
  const SETUP = `\n  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; base-uri 'self'; object-src 'none'; script-src 'self' https://www.googletagmanager.com https://www.google-analytics.com https://analytics.ahrefs.com https://*.monetag.com https://n6wxm.com https://omg10.com https://*.googleadservices.com https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://*.rtmark.net https://ldrws.com https://tzegilo.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https:; font-src 'self' data: https://fonts.gstatic.com; connect-src 'self' https://www.google-analytics.com https://analytics.ahrefs.com https://region1.google-analytics.com https://www.googletagmanager.com https://*.monetag.com https://www.google.com https://ad.doubleclick.net https://*.rtmark.net https://ldrws.com https://fleraprt.com; frame-src https://www.youtube-nocookie.com 'self' https://*.monetag.com https://googleads.g.doubleclick.net https://tpc.googlesyndication.com; worker-src 'self' blob:; media-src 'self' blob: data:; manifest-src 'self'; form-action 'self';">
  <meta name="referrer" content="strict-origin-when-cross-origin">`, ADS = `\n  <script src="../assets/js/ads.js?v=1.0.0"></script>`;

  // inline: true puts picture data straight into the page (for the preview)
  function build(d, { inline = false } = {}) {
    const slug = slugify(d.slug) || slugify(d.title) || 'draft';
    const url = `${SITE}blog/${slug}.html`;
    const files = [], used = {};
    const place = (src, cover) => {
      if (!src.startsWith('img:')) return src;
      const key = src.slice(4), data = d.images[key];
      if (!data) return '';
      if (inline) return data;
      const path = `blog-images/${slug}-${cover ? 'cover-' : ''}${key}.${extOf(data)}`;
      if (!used[path]) { used[path] = 1; files.push({ path, data: bytesOf(data) }); }
      return '../' + path;
    };

    // Body: ids for headings, sizes for pictures, wide tables that scroll
    const body = parse(clean(d.body));
    body.querySelectorAll('p,h2,h3,h4,li,blockquote,ul,ol').forEach(n => { if (!n.textContent.trim() && !n.querySelector('img,svg,iframe')) n.remove(); });
    const ids = new Set(), toc = [];
    body.querySelectorAll('h2,h3,h4').forEach((h, i) => {
      const base = slugify(h.textContent) || 'part-' + (i + 1);
      let id = base;
      for (let n = 2; ids.has(id); n++) id = base + '-' + n;
      ids.add(h.id = id);
      if (h.localName !== 'h4') toc.push({ id, text: h.textContent.trim(), sub: h.localName === 'h3' });
    });
    body.querySelectorAll('img').forEach(i => { const s = place(i.getAttribute('src')); if (!s) return i.remove(); i.setAttribute('src', s); i.loading = 'lazy'; i.decoding = 'async'; });
    body.querySelectorAll('table').forEach(t => { const w = document.createElement('div'); w.className = 'table-wrap'; t.replaceWith(w); w.append(t); t.querySelectorAll('th').forEach(h => h.setAttribute('scope', h.parentNode.querySelector('td') ? 'row' : 'col')); });
    const faq = [...body.querySelectorAll('details')].map(x => { const c = x.cloneNode(true), q = c.querySelector('summary'); const name = q?.textContent.trim() || ''; q?.remove(); return { '@type': 'Question', name, acceptedAnswer: { '@type': 'Answer', text: textOf(c.innerHTML) } }; }).filter(q => q.name && q.acceptedAnswer.text);
    const article = body.innerHTML.replace(/(<\/(?:p|h[234]|ul|ol|li|figure|div|details|pre|blockquote|tr|summary)>|<hr>)(?=<)/g, '$1\n');

    const cover = d.cover?.src ? place(d.cover.src, true) : '';
    const coverAbs = /^https?:/.test(cover) ? cover : cover.startsWith('../') ? SITE + cover.slice(3) : '';
    const share = coverAbs || HOME + 'assets/og-cover.jpg';
    const sized = !coverAbs || cover.startsWith('../');
    const day = isDay(d.date) ? d.date : today();
    const changed = isDay(d.updated) && d.updated > day ? d.updated : '';
    const head = d.seoTitle?.trim() || d.title.trim() + SUFFIX;
    const read = minutes(d.body);
    const author = d.author?.trim() || 'JoogadTools Team';
    const tags = d.tags || [];
    const say = encodeURIComponent(d.title.trim()), at = encodeURIComponent(url);

    let list = '';
    if (d.toc && toc.length > 1) {
      const groups = [];
      toc.forEach(t => t.sub && groups.length ? groups.at(-1).in.push(t) : groups.push({ ...t, in: [] }));
      const link = t => `<a href="#${t.id}">${esc(t.text)}</a>`;
      list = `      <details class="toc" open>\n        <summary>In this post</summary>\n        <ol>\n${groups.map(g => `          <li>${link(g)}${g.in.length ? `<ul>${g.in.map(s => `<li>${link(s)}</li>`).join('')}</ul>` : ''}</li>`).join('\n')}\n        </ol>\n      </details>\n\n`;
    }

    const html = `<!DOCTYPE html>
<html lang="${d.lang === 'hi' ? 'hi' : 'en'}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="version" content="1.0.0">${inline ? '' : SETUP}
  <title>${esc(head)}</title>
  <meta name="description" content="${esc(d.summary)}">
  <meta name="author" content="${esc(author)}">${tags.length ? `\n  <meta name="keywords" content="${esc(tags.join(', '))}">` : ''}
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="JoogadTools">
  <meta property="og:title" content="${esc(head)}">
  <meta property="og:description" content="${esc(d.summary)}">
  <meta property="og:url" content="${url}">
  <meta property="og:image" content="${esc(share)}">${sized ? '\n  <meta property="og:image:width" content="1200">\n  <meta property="og:image:height" content="630">' : ''}
  <meta property="og:image:alt" content="${esc(d.cover?.alt || d.title)}">
  <meta property="article:published_time" content="${day}">${changed ? `\n  <meta property="article:modified_time" content="${changed}">` : ''}
  <meta name="twitter:card" content="summary_large_image">
  ${ICON}
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:ital,wght@0,400..700;1,400..700&amp;display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/kit.css?v=1.0.0">
  <link rel="stylesheet" href="../assets/css/blog.css?v=1.0.0">
${ld({
    '@context': 'https://schema.org', '@type': 'BlogPosting', headline: d.title.trim(), description: d.summary, image: [share],
    datePublished: day, dateModified: changed || day, inLanguage: d.lang === 'hi' ? 'hi' : 'en', wordCount: countWords(textOf(d.body)), keywords: tags.join(', ') || undefined,
    mainEntityOfPage: url,
    author: [author === 'JoogadTools Team' ? { '@type': 'Organization', name: author, url: HOME + 'about.html' } : { '@type': 'Person', name: author }],
    publisher: { '@type': 'Organization', name: 'JoogadTools', url: HOME }
  })}${faq.length ? '\n' + ld({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq }) : ''}
</head>
<body>
  <main>
    <article class="post"${d.phrase ? ` data-phrase="${esc(d.phrase)}"` : ''}>
      <header class="blog-head">
        <nav class="blog-nav" aria-label="Site"><a class="jt-logo" href="../index.html">JoogadTools</a><a class="article-back" href="../blog.html">All posts</a></nav>
        <h1 class="article-title">${esc(d.title.trim())}</h1>
        <p class="article-meta">By ${esc(author)}, <time datetime="${day}">${niceDay(day)}</time>, ${read} min read${changed ? `. Updated <time datetime="${changed}">${niceDay(changed)}</time>` : ''}</p>
      </header>
${cover ? `\n      <img src="${esc(cover)}" alt="${esc(d.cover.alt)}" class="header-image" width="1200" height="630">\n` : ''}
${list}      <div class="article-content">
${article}
      </div>
      <footer class="post-foot">
${tags.length ? `        <div class="blog-tags">${tags.map(t => `<a class="blog-tag" href="../blog.html?tag=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</div>\n` : ''}        <div class="share">${d.share ? `<b>Share</b><a href="https://wa.me/?text=${say}%20${at}" target="_blank" rel="noopener noreferrer">WhatsApp</a><a href="https://www.facebook.com/sharer/sharer.php?u=${at}" target="_blank" rel="noopener noreferrer">Facebook</a><a href="https://twitter.com/intent/tweet?text=${say}&amp;url=${at}" target="_blank" rel="noopener noreferrer">X</a>` : ''}<button type="button" id="copy-link">Copy link</button></div>
      </footer>
    </article>
    <section class="related" id="related" hidden></section>
  </main>
  <footer class="site-foot"><a class="jt-logo" href="../index.html">JoogadTools</a><nav aria-label="Site pages"><a href="../index.html">All tools</a><a href="../blog.html">Blog</a><a href="../about.html">About</a><a href="../contact.html">Contact</a><a href="../privacy-policy.html">Privacy Policy</a><a href="../terms.html">Terms of Use</a><a href="../disclaimer.html">Disclaimer</a></nav></footer>

  <script src="../assets/js/icons.js?v=1.0.0"></script>
  <script src="../assets/js/blog-data.js?v=1.0.0"></script>
  <script src="../assets/js/blog-cards.js?v=1.0.0"></script>
  <script src="../assets/js/blog-post.js?v=1.0.0"></script>${inline ? '' : ADS}
</body>
</html>
`;
    const entry = { title: d.title.trim(), slug, description: d.summary, date: day, image: cover.replace(/^\.\.\//, ''), tags, author, minutes: read };
    if (d.featured) entry.featured = true;
    return { slug, url, html, files: [{ path: `blog/${slug}.html`, data: html }, ...files], entry, day: changed || day };
  }

  // ---- Post page back to a draft ----
  function readPost(html, entry = {}) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const box = doc.querySelector('.article-content');
    if (!box) return null;
    const meta = n => doc.querySelector(`meta[name="${n}"],meta[property="${n}"]`)?.content || '';
    const title = doc.querySelector('h1')?.textContent.trim() || entry.title || '';
    const img = doc.querySelector('.header-image'), head = doc.title.trim();
    const src = safeImage(img?.getAttribute('src'));
    return {
      title, slug: entry.slug || '', body: clean(box.innerHTML), summary: meta('description') || entry.description || '',
      seoTitle: head === title + SUFFIX ? '' : head, phrase: doc.querySelector('article')?.dataset.phrase || '',
      date: entry.date || doc.querySelector('time')?.getAttribute('datetime') || '', updated: '', author: entry.author || meta('author') || 'JoogadTools Team',
      tags: [...(entry.tags || [])], cover: { src, alt: src ? img.alt : '' }, lang: doc.documentElement.lang === 'hi' ? 'hi' : 'en',
      toc: !!doc.querySelector('.toc'), share: !!doc.querySelector('.share a'), featured: !!entry.featured, images: {}
    };
  }

  // ---- blog-data.js: read the list without running the file ----
  function readData(src) {
    const m = /\b(?:const|let|var)\s+blogPosts\s*=\s*/.exec(src);
    if (!m) throw new Error('blog-data.js has no blogPosts list.');
    let i = m.index + m[0].length;
    const bad = () => { throw new Error(`blog-data.js could not be read near line ${src.slice(0, i).split('\n').length}. Nothing was changed.`); };
    const gap = () => { const g = /(?:\s|\/\/[^\n]*|\/\*[\s\S]*?\*\/)*/y; g.lastIndex = i; i += g.exec(src)[0].length; };
    const take = re => { const g = new RegExp(re, 'y'); g.lastIndex = i; const r = g.exec(src); if (r) i += r[0].length; return r; };
    function text() {
      const q = src[i++];
      let out = '';
      for (; i < src.length && src[i] !== q; i++) {
        if (src[i] !== '\\') { if (q === '`' && src.startsWith('${', i)) bad(); out += src[i]; continue; }
        const c = src[++i];
        if (c === 'u' || c === 'x') { const r = /^(?:u\{([0-9a-f]+)\}|u([0-9a-f]{4})|x([0-9a-f]{2}))/i.exec(src.slice(i, i + 12)) || bad(); out += String.fromCodePoint(parseInt(r[1] || r[2] || r[3], 16)); i += r[0].length - 1; }
        else if (c === '\r') { if (src[i + 1] === '\n') i++; }
        else if (c !== '\n') out += { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' }[c] ?? c;
      }
      if (src[i++] !== q) bad();
      return out;
    }
    function value() {
      gap();
      const c = src[i];
      if (c === '"' || c === "'" || c === '`') return text();
      if (c === '[') {
        const a = []; i++;
        for (gap(); src[i] !== ']'; gap()) { a.push(value()); gap(); if (src[i] === ',') i++; else if (src[i] !== ']') bad(); }
        i++; return a;
      }
      if (c === '{') {
        const o = {}; i++;
        for (gap(); src[i] !== '}'; gap()) {
          const k = /["'`]/.test(src[i]) ? text() : (take('[A-Za-z_$][\\w$]*') || bad())[0];
          gap(); if (src[i++] !== ':') bad();
          const v = value();
          if (k !== '__proto__') o[k] = v;
          gap(); if (src[i] === ',') i++; else if (src[i] !== '}') bad();
        }
        i++; return o;
      }
      const w = take('-?\\d+(?:\\.\\d+)?|true|false|null') || bad();
      return JSON.parse(w[0]);
    }
    const start = i, list = value();
    if (!Array.isArray(list)) bad();
    return { list, start, end: i };
  }
  function writeData(src, list) {
    const { start, end } = readData(src);
    const item = o => '  {\n' + Object.entries(o).map(([k, v]) => `    ${/^[A-Za-z_$][\w$]*$/.test(k) ? k : JSON.stringify(k)}: ${Array.isArray(v) ? '[' + v.map(x => JSON.stringify(x)).join(', ') + ']' : JSON.stringify(v)}`).join(',\n') + '\n  }';
    return src.slice(0, start) + (list.length ? '[\n' + list.map(item).join(',\n') + '\n]' : '[]') + src.slice(end);
  }
  function addEntry(src, entry) {
    const { list } = readData(src);
    if (entry.featured) list.forEach(p => delete p.featured); // one pinned post at a time
    const at = list.findIndex(p => p.slug === entry.slug);
    if (at < 0) list.unshift(entry);
    else { const { featured, ...old } = list[at]; list[at] = { ...old, ...entry }; }
    return writeData(src, list);
  }
  const dropEntry = (src, slug) => writeData(src, readData(src).list.filter(p => p.slug !== slug));

  // ---- Markdown out ----
  function toMarkdown(html) {
    const inline = n => [...n.childNodes].map(c => {
      if (c.nodeType === 3) return c.data.replace(/\s+/g, ' ').replace(/([\\`*_[\]<])/g, '\\$1');
      const t = inline(c), wrap = m => t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${m}$2${m}$3`) : t;
      switch (c.localName) {
        case 'strong': return wrap('**');
        case 'em': return wrap('*');
        case 's': return wrap('~~');
        case 'code': return '`' + c.textContent + '`';
        case 'br': return '  \n';
        case 'a': return `[${t}](${c.getAttribute('href').replace(/[()]/g, x => x === '(' ? '%28' : '%29')})`;
        case 'img': return `![${c.alt.replace(/[[\]]/g, '')}](${c.getAttribute('src')})`;
        case 'svg': return '';
        case 'u': case 'mark': case 'sub': case 'sup': return `<${c.localName}>${t}</${c.localName}>`;
        default: return t;
      }
    }).join('');
    const list = (el, pad) => [...el.children].map((li, i) => {
      const c = li.cloneNode(true), inner = [...c.children].filter(x => /^[uo]l$/.test(x.localName));
      inner.forEach(x => x.remove());
      const mark = el.localName === 'ol' ? `${i + (+el.getAttribute('start') || 1)}. ` : '- ';
      return pad + mark + inline(c).trim() + inner.map(x => '\n' + list(x, pad + ' '.repeat(mark.length))).join('');
    }).join('\n');
    const block = el => {
      const t = () => inline(el).trim();
      switch (el.localName) {
        case 'h2': return '## ' + t();
        case 'h3': return '### ' + t();
        case 'h4': return '#### ' + t();
        case 'ul': case 'ol': return list(el, '');
        case 'hr': return '---';
        case 'pre': return '```\n' + el.textContent + '\n```';
        case 'blockquote': return (el.querySelector('p') ? [...el.children].map(block).join('\n\n') : t()).split('\n').map(l => '> ' + l).join('\n');
        case 'p': return el.className ? el.outerHTML : t();
        case 'table': {
          const rows = [...el.rows].map(r => [...r.cells].map(c => inline(c).trim().replace(/\|/g, '\\|')));
          if (!rows.length) return '';
          return [rows[0], rows[0].map(() => '---'), ...rows.slice(1)].map(r => `| ${r.join(' | ')} |`).join('\n');
        }
        default: return el.outerHTML.replace(/\n\s*\n/g, '\n'); // boxes, questions, videos and pictures stay HTML
      }
    };
    return [...parse(clean(html)).children].map(block).filter(Boolean).join('\n\n') + '\n';
  }
  function markdownFile(d) {
    const q = s => JSON.stringify(String(s || ''));
    return `---\ntitle: ${q(d.title)}\nslug: ${q(d.slug)}\ndescription: ${q(d.summary)}\ndate: ${d.date}\nauthor: ${q(d.author)}\ntags: [${(d.tags || []).map(q).join(', ')}]\n---\n\n${toMarkdown(d.body)}`;
  }
  // Title, summary and so on from the block between --- lines
  function frontMatter(text) {
    const m = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(text);
    if (!m) return { meta: {}, text: text.replace(/^\uFEFF/, '') };
    const un = s => { s = s.trim(); if (/^".*"$/.test(s)) try { return JSON.parse(s); } catch { /* keep as typed */ } return s.replace(/^(['"])(.*)\1$/, '$2'); };
    const meta = {};
    m[1].split(/\r?\n/).forEach(l => {
      const r = /^([\w-]+)\s*:\s*(.*)$/.exec(l);
      if (!r) return;
      const v = r[2].trim();
      meta[r[1].toLowerCase()] = /^\[.*\]$/.test(v) ? (v.slice(1, -1).match(/"(?:[^"\\]|\\.)*"|'[^']*'|[^,]+/g) || []).map(un).filter(Boolean) : un(v);
    });
    return { meta, text: text.slice(m[0].length) };
  }

  // ---- ZIP without compression (pictures are compressed already) ----
  const TABLE = Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n; });
  function zip(files) {
    const enc = new TextEncoder(), parts = [], dir = [];
    let at = 0;
    const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, day = (now.getFullYear() - 1980) << 9 | (now.getMonth() + 1) << 5 | now.getDate();
    const rec = (sig, nums) => { const v = new DataView(new ArrayBuffer(4 + nums.reduce((s, [b]) => s + b, 0))); v.setUint32(0, sig, true); let o = 4; nums.forEach(([b, n]) => { b === 2 ? v.setUint16(o, n, true) : v.setUint32(o, n, true); o += b; }); return new Uint8Array(v.buffer); };
    files.forEach(f => {
      const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, name = enc.encode(f.path);
      let crc = -1;
      for (const b of data) crc = TABLE[(crc ^ b) & 255] ^ (crc >>> 8);
      crc = ~crc >>> 0;
      const same = [[2, 20], [2, 0x800], [2, 0], [2, time], [2, day], [4, crc], [4, data.length], [4, data.length], [2, name.length], [2, 0]];
      const head = rec(0x04034b50, same);
      parts.push(head, name, data);
      dir.push(rec(0x02014b50, [[2, 20], ...same, [2, 0], [2, 0], [2, 0], [4, 0], [4, at]]), name);
      at += head.length + name.length + data.length;
    });
    const size = dir.reduce((s, b) => s + b.length, 0);
    return new Blob([...parts, ...dir, rec(0x06054b50, [[2, 0], [2, 0], [2, files.length], [2, files.length], [4, size], [4, at], [2, 0]])], { type: 'application/zip' });
  }

  // ---- Checks before publishing. must: the post cannot go out without it. ----
  function checks(d) {
    const body = parse(clean(d.body)), text = textOf(d.body), words = countWords(text), out = [];
    const add = (ok, good, bad, must) => out.push({ ok: !!ok, text: ok ? good : bad, must: !!must });
    const t = d.title.trim(), head = d.seoTitle?.trim() || t, s = (d.summary || '').trim();
    add(t, 'Post has a title', 'Write a title', true);
    add(slugify(d.slug), 'Web address is set', 'Set the web address', true);
    add(words, 'Post has text', 'Write the post', true);
    add(s, 'Summary is written', 'Write a summary. It shows on cards and in Google', true);
    if (t) add(head.length >= 20 && head.length <= 65, 'Search title has a good length', head.length > 65 ? `Search title is ${head.length} letters. Google cuts it near 60` : 'Search title is very short');
    if (s) add(s.length >= 70 && s.length <= 165, 'Summary has a good length', s.length > 165 ? `Summary is ${s.length} letters. Keep it under 160` : 'Summary is short. Aim for 70 to 160 letters');
    add(d.cover?.src, 'Cover picture is set', 'Add a cover picture');
    if (d.cover?.src) add(d.cover.alt?.trim(), 'Cover picture is described', 'Describe the cover picture');
    add(d.tags?.length, 'Topics are set', 'Add one or two topics');
    if (words) add(words >= 300, `${words} words`, `Only ${words} words. Guides do better above 300`);
    const hs = [...body.querySelectorAll('h2,h3,h4')];
    if (words > 300) add(hs.length > 1, 'Text is split by headings', 'Add headings to split the text');
    if (hs.length) add(hs.every((h, i) => +h.localName[1] - (i ? +hs[i - 1].localName[1] : 1) <= 1), 'Headings are in order', 'A heading level is skipped. Use Heading, then Subheading');
    const imgs = [...body.querySelectorAll('img')], bare = imgs.filter(i => !i.alt.trim()).length;
    if (imgs.length) add(!bare, 'All pictures are described', bare === 1 ? '1 picture has no description' : `${bare} pictures have no description`);
    const long = [...body.querySelectorAll('p')].filter(p => countWords(p.textContent) > 120).length;
    if (words) add(!long, 'Paragraphs are easy to read', `${long === 1 ? '1 paragraph is' : long + ' paragraphs are'} over 120 words. Split ${long === 1 ? 'it' : 'them'}`);
    const inside = [...body.querySelectorAll('a')].some(a => /^\.\.\/|^https:\/\/joogadtools\.online/.test(a.getAttribute('href')));
    if (words) add(inside, 'Links to a page on this site', 'Link to one of your tools or posts');
    const phrase = (d.phrase || '').trim().toLowerCase();
    if (phrase) {
      const has = x => String(x).toLowerCase().includes(phrase);
      add(has(head), 'Search phrase is in the title', 'Use the search phrase in the title');
      add(has(s), 'Search phrase is in the summary', 'Use the search phrase in the summary');
      add(has(text.slice(0, 700)), 'Search phrase is near the start', 'Use the search phrase in the first paragraph');
    }
    if (d.date > today()) add(false, '', `Dated ${niceDay(d.date)}. The card stays hidden until then, but the page opens for anyone with the link`);
    return { list: out, words, minutes: minutes(d.body), headings: hs.map(h => ({ level: +h.localName[1], text: h.textContent.trim() })), images: imgs.length, links: body.querySelectorAll('a').length };
  }

  return { SITE, SUFFIX, esc, parse, clean, slugify, safeLink, safeImage, youtube, videoHTML, keyOf, textOf, today, isDay, niceDay, build, readPost, readData, addEntry, dropEntry, toMarkdown, markdownFile, frontMatter, zip, checks };
})();
