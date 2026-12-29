/* JoogadTools 1.0.0 */
// ============================================
// JoogadTools — shared footer for pages that do not draw it themselves.
// Load after js/common.js. The base path comes from the script tag:
//   <script src="../../assets/js/footer-init.js" data-base="../../"></script>
// Use data-base="/" on pages served from any depth (404.html).
// ============================================
(function () {
  if (typeof JoogadTools === 'undefined' || document.getElementById('site-footer')) return;
  const script = document.currentScript;
  const base = (script && script.dataset.base) || './';
  JoogadTools.renderFooter(base);
})();
