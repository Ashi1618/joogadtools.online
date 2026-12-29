/* JoogadTools 1.0.0 */
/* Monetag vignette ads, the same zone as the old pages. The script can read the whole page, so pages where people
   type passwords, keys or payment details switch it off with <meta name="jt-ads" content="off"> in the head. */
(() => {
  if (document.querySelector('meta[name="jt-ads"][content="off"]')) return;
  const s = document.createElement('script'); s.dataset.zone = '10826691'; s.src = 'https://n6wxm.com/vignette.min.js'; document.body.append(s);
})();
