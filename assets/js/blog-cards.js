/* JoogadTools 1.0.0 */
// ============================================
// Blog cards for index.html, blog.html and every post. Load after blog-data.js.
// ============================================
const JoogadBlog = (() => {
  // Panel, ink and accent colours, the same sets as in kit.css
  const FAMILIES = [['#ffd12e', '#221a7a', '#ff5a64'], ['#ff9ac1', '#0f4740', '#ffd12e'], ['#86d0ff', '#5c1026', '#ffc53d'], ['#ffa45c', '#3b1248', '#ffe14d'], ['#c9b3ff', '#2a1458', '#ff8f70'], ['#7fe0c0', '#0d3b4a', '#ff9a70'], ['#c8ec5a', '#1f3d12', '#ff9ccb'], ['#9db8ff', '#14246b', '#ffb43d'], ['#6fd8e6', '#0c3550', '#ffcf3f']];
  const el = (tag, cls, text) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  };
  const slugOf = p => String(p.slug || '').replace(/[^a-zA-Z0-9\-_]/g, '');
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const day = d => {
    const t = new Date(d + 'T00:00:00');
    return isNaN(t) ? '' : t.toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  // Newest first. A post with a future date stays off the lists until that day.
  function all() {
    const list = typeof blogPosts === 'undefined' || !Array.isArray(blogPosts) ? [] : blogPosts;
    return list.filter(p => p && slugOf(p) && !(p.date > today())).sort((a, b) => String(b.date).localeCompare(String(a.date)));
  }

  function card(post, { base = '', level = 'h3', wide = false } = {}) {
    const a = el('a', 'blog-card' + (wide ? ' blog-card--wide' : ''));
    a.href = base + 'blog/' + slugOf(post) + '.html';

    // Coloured cover with the first letter; the photo sits on top once it loads
    const cover = el('div', 'blog-cover', [...String(post.title || 'J').trim()][0]);
    cover.setAttribute('aria-hidden', 'true');
    const family = FAMILIES[[...slugOf(post)].reduce((s, c) => s + c.charCodeAt(0), 0) % FAMILIES.length];
    ['--yellow', '--ink', '--coral'].forEach((k, i) => a.style.setProperty(k, family[i]));
    const src = /^https:\/\//.test(post.image || '') ? post.image : /^blog-images\/[\w./-]+$/.test(post.image || '') ? base + post.image : '';
    if (src) {
      const img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      img.addEventListener('error', () => img.remove());
      img.src = src;
      cover.append(img);
    }

    const body = el('div', 'blog-card-body');
    const meta = [day(post.date), post.minutes ? post.minutes + ' min read' : ''].filter(Boolean).join(', ');
    body.append(el('p', 'blog-meta', meta), el(level, 'blog-card-title', post.title || ''), el('p', 'blog-card-desc', post.description || ''));
    if (post.tags && post.tags.length) {
      const tags = el('div', 'blog-tags');
      post.tags.slice(0, 4).forEach(t => tags.append(el('span', 'blog-tag', t)));
      body.append(tags);
    }
    a.append(cover, body);
    return a;
  }

  return { all, card, el, day, FAMILIES };
})();
