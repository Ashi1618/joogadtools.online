/* JoogadTools 1.0.0 */
// ============================================
// Blog page: lead post, search, topics, order
// ============================================
(() => {
  const $ = id => document.getElementById(id);
  const posts = JoogadBlog.all();
  const STEP = 9;
  const query = new URLSearchParams(location.search);
  let topic = query.get('tag') || '';
  let shown = STEP;

  const topics = new Map();
  posts.forEach(p => (p.tags || []).forEach(t => topics.set(t, (topics.get(t) || 0) + 1)));
  if (topic) topic = [...topics.keys()].find(t => t.toLowerCase() === topic.toLowerCase()) || '';
  $('blog-search').value = query.get('q') || '';

  const button = (value, label) => {
    const b = JoogadBlog.el('button', 'blog-topic', label);
    b.type = 'button';
    b.addEventListener('click', () => { topic = topic === value ? '' : value; shown = STEP; draw(); });
    b.dataset.topic = value;
    return b;
  };
  $('blog-topics').append(button('', 'All posts'), ...[...topics].sort((a, b) => b[1] - a[1]).map(([t, n]) => button(t, `${t} (${n})`)));

  function draw() {
    const q = $('blog-search').value.trim().toLowerCase();
    const order = $('blog-order').value;
    const list = posts.filter(p => (!topic || (p.tags || []).includes(topic))
      && (!q || [p.title, p.description, p.author, ...(p.tags || [])].join(' ').toLowerCase().includes(q)));
    if (order === 'old') list.reverse();
    if (order === 'az') list.sort((a, b) => a.title.localeCompare(b.title));

    // The lead card shows only on the untouched page: the pinned post, else the newest
    const plain = !q && !topic && order === 'new';
    const lead = plain ? list.find(p => p.featured) || list[0] : null;
    const rest = list.filter(p => p !== lead);
    $('blog-lead').replaceChildren(...(lead ? [JoogadBlog.card(lead, { level: 'h2', wide: true })] : []));
    $('blog-grid').replaceChildren(...rest.slice(0, shown).map(p => JoogadBlog.card(p, { level: 'h2' })));
    $('blog-more').hidden = rest.length <= shown;

    document.querySelectorAll('.blog-topic').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === topic)));
    $('blog-status').textContent = !posts.length ? 'No posts yet. The first one is on its way.'
      : !list.length ? 'No post matches this. Try a shorter word or choose All posts.'
      : plain ? '' : list.length === 1 ? '1 post' : `${list.length} posts`;

    const u = new URLSearchParams();
    if (q) u.set('q', q);
    if (topic) u.set('tag', topic);
    history.replaceState(null, '', location.pathname + (u.size ? '?' + u : ''));
  }

  let timer;
  $('blog-search').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => { shown = STEP; draw(); }, 150); });
  $('blog-order').addEventListener('change', draw);
  $('blog-more').addEventListener('click', () => {
    const first = $('blog-grid').children.length;
    shown += STEP;
    draw();
    $('blog-grid').children[first]?.focus();
  });
  draw();
})();
