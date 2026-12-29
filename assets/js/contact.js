/* JoogadTools 1.0.0 */
(() => {
  const button = document.getElementById('copy'), name = button.textContent; let timer;
  button.addEventListener('click', async () => {
    let done = true;
    try { await navigator.clipboard.writeText('admin@joogadtools.online'); } catch { getSelection().selectAllChildren(document.querySelector('.mail a')); done = document.execCommand('copy'); }
    button.textContent = done ? 'Copied' : 'Press Ctrl+C'; clearTimeout(timer); timer = setTimeout(() => button.textContent = name, 2000);
  });
})();
