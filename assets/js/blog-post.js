/* JoogadTools 1.0.0 */
// Blog post: copy link and related posts.
(() => {
  const copy = document.getElementById('copy-link');
  if (copy) copy.addEventListener('click', async () => {
    const link = document.querySelector('link[rel=canonical]')?.href || location.href;
    try { await navigator.clipboard.writeText(link); copy.textContent = 'Link copied'; } catch { copy.textContent = 'Copy blocked by browser'; }
    setTimeout(() => copy.textContent = 'Copy link', 2500);
  });

  // Posts that share the most topics come first, then the newest
  const box = document.getElementById('related');
  if (!box || typeof JoogadBlog === 'undefined') return;
  const slug = location.pathname.split('/').pop().replace(/\.html$/, '');
  const posts = JoogadBlog.all();
  const mine = posts.find(p => p.slug === slug)?.tags || [];
  const score = p => (p.tags || []).filter(t => mine.includes(t)).length;
  const list = posts.filter(p => p.slug !== slug).sort((a, b) => score(b) - score(a)).slice(0, 3);
  if (!list.length) return;
  const grid = JoogadBlog.el('div', 'blog-grid');
  grid.append(...list.map(p => JoogadBlog.card(p, { base: '../' })));
  box.append(JoogadBlog.el('h2', null, 'Read next'), grid);
  box.hidden = false;
})();
