/* JoogadTools 1.0.0 */
// Newest three posts on the home page. A single post gets one wide card.
(() => {
  const posts = JoogadBlog.all().slice(0, 3), box = document.getElementById('home-posts');
  if (!posts.length) return;
  if (posts.length === 1) box.append(JoogadBlog.card(posts[0], { wide: true }));
  else {
    const grid = JoogadBlog.el('div', 'blog-grid');
    grid.append(...posts.map(p => JoogadBlog.card(p)));
    box.append(grid);
  }
  document.getElementById('blog').hidden = false;
})();
