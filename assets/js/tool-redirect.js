/* JoogadTools 1.0.0 */
/* Opens a tool from ?jt.tools=name in the address. Only letters, numbers, - and _ are used. */
(() => {
  const t = new URLSearchParams(location.search).get('jt.tools'), safe = (t || '').toLowerCase().trim().replace(/[^a-z0-9\-_]/g, '');
  if (safe) location.replace('tools/' + safe + '/index.html');
})();
