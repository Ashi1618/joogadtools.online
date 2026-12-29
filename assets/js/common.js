/* JoogadTools 1.0.0 */
// ============================================
// JoogadTools.online — Common Utilities
// ============================================

const JoogadTools = {
  // ---- Safe path sanitizer ----
  // [F-49] The previous implementation stripped anything that was not '.', '/',
  // alphanumeric, '-' or '_'. That permits '.' and '/', which are exactly the
  // characters path traversal needs, so it filtered nothing meaningful while
  // reading as a guarantee. Validate the shape instead: getBasePath only ever
  // legitimately returns './', a run of '../', or '/' (site root, used by
  // 404.html, which GitHub Pages serves at whatever depth was requested).
  _safePath(currentPath) {
    const base = this.getBasePath(currentPath);
    return /^(?:\/|\.\/|(?:\.\.\/)+)$/.test(base) ? base : './';
  },

  // ---- Header Component ----
  renderHeader(currentPath = '') {
    const bp = this._safePath(currentPath);
    const header = document.createElement('header');
    header.className = 'site-header';
    header.id = 'site-header';
    header.setAttribute('role', 'banner');

    // Build header using DOM API to avoid innerHTML with interpolated variables
    const headerInner = document.createElement('div');
    headerInner.className = 'header-inner';

    // Logo
    const logoLink = document.createElement('a');
    logoLink.href = bp + 'index.html';
    logoLink.className = 'logo jt-logo';
    logoLink.id = 'logo-link';
    logoLink.setAttribute('aria-label', 'JoogadTools Home');
    logoLink.textContent = 'JoogadTools';
    headerInner.appendChild(logoLink);

    // Navigation
    const nav = document.createElement('nav');
    nav.className = 'nav-links';
    nav.id = 'nav-links';
    nav.setAttribute('role', 'navigation');
    nav.setAttribute('aria-label', 'Main Navigation');

    // Static nav links
    const navItems = [
      { href: bp + 'index.html', id: 'nav-home', text: 'Home' },
      { href: bp + 'blog.html', id: 'nav-blog', text: 'Blog' },
    ];
    navItems.forEach(item => {
      const a = document.createElement('a');
      a.href = item.href;
      a.id = item.id;
      a.textContent = item.text;
      nav.appendChild(a);
    });

    // Tools dropdown
    const dropdown = document.createElement('div');
    dropdown.className = 'nav-dropdown';
    const toolsLink = document.createElement('a');
    toolsLink.href = bp + 'index.html#tools';
    toolsLink.id = 'nav-tools';
    toolsLink.textContent = 'Tools';
    dropdown.appendChild(toolsLink);

    const dropdownMenu = document.createElement('div');
    dropdownMenu.className = 'dropdown-menu glass-card';
    const dropdownGrid = document.createElement('div');
    dropdownGrid.className = 'dropdown-grid';

    const toolLinks = [
      ['tools/bg-remover/index.html', 'AI Background Remover'],
      ['tools/image-resizer/index.html', 'Image Resizer'],
      ['tools/pdf-merge-split/index.html', 'PDF Merge & Split'],
      ['tools/qr-generator/index.html', 'QR Generator'],
      ['tools/password-generator/index.html', 'Password Generator'],
      ['tools/case-converter/index.html', 'Case Converter'],
      ['tools/color-converter/index.html', 'Color Converter'],
      ['tools/json-csv-converter/index.html', 'JSON/CSV Converter'],
      ['tools/csv-generator/index.html', 'CSV Generator'],
      ['tools/emi-calculator/index.html', 'EMI Calculator'],
      ['tools/gst-calculator/index.html', 'GST Calculator'],
      ['tools/image-quality-checker/index.html', 'Image Quality Checker'],
      ['tools/image-compressor/index.html', 'Image Compressor'],
      ['tools/png-trimmer/index.html', 'PNG Trimmer'],
      ['tools/zip-master/index.html', 'ZIP Master'],
      ['tools/word-counter/index.html', 'Word Counter'],
      ['tools/hash-generator/index.html', 'Hash Generator'],
      ['tools/handwriting-to-text/index.html', 'Handwriting to Text'],
      ['tools/image-grid-splitter/index.html', 'Insta Grid Splitter'],
      ['tools/age-calculator/index.html', 'Age Calculator'],
      ['tools/historical-date-calculator/index.html', 'Date Calculator'],
      ['tools/hindu-panchang/index.html', 'Hindu Panchang'],
      ['tools/chart-generator/index.html', 'Chart Generator'],
      ['tools/bulk-map-qr/index.html', 'Bulk Map QR Codes'],
      ['tools/map-csv-generator/index.html', 'Map to CSV Extractor'],
      ['tools/passport-photo-maker/index.html', 'Passport Photo Maker'],
      ['tools/secret-studio/index.html', 'Secret Studio'],
      ['tools/cipherart-studio/index.html', 'CipherArt Studio'],
      ['tools/ninja-text/index.html', 'Ninja Text'],
      ['tools/halftone-converter/index.html', 'Halftone Converter'],
      ['tools/pdf-password-remover/index.html', 'PDF Password Tool'],
      ['tools/photo-signature-resizer/index.html', 'Photo and Signature Resizer'],
      ['tools/shree-lipi-converter/index.html', 'Shree-Lipi Converter'],
      ['tools/shape-editor/index.html', 'Shape Editor'],
      ['tools/curve-length-calculator/index.html', 'Curve Length Calculator'],
      ['tools/isometric-maker/index.html', 'Isometric Maker'],
      ['tools/document-scanner/index.html', 'Document Scanner'],
      ['tools/image-to-pdf/index.html', 'Image to PDF'],
      ['tools/pdf-compressor/index.html', 'PDF Compressor'],
      ['tools/gst-invoice-maker/index.html', 'GST Invoice Maker'],
      ['tools/upi-qr-maker/index.html', 'UPI QR Maker'],
    ];
    toolLinks.forEach(([path, label]) => {
      const a = document.createElement('a');
      a.href = bp + path;
      a.textContent = label;
      dropdownGrid.appendChild(a);
    });

    dropdownMenu.appendChild(dropdownGrid);
    dropdown.appendChild(dropdownMenu);
    nav.appendChild(dropdown);

    const aboutLink = document.createElement('a');
    aboutLink.href = bp + 'about.html';
    aboutLink.id = 'nav-about';
    aboutLink.textContent = 'About';
    nav.appendChild(aboutLink);

    headerInner.appendChild(nav);

    // Menu toggle
    // [BUG-016] Was a <div>: unreachable by Tab, not activatable by Enter or
    // Space, and never reported its open/closed state. A <button> with
    // aria-expanded fixes all three without changing the look (style.css
    // strips the default button chrome from .menu-toggle).
    const menuToggle = document.createElement('button');
    menuToggle.type = 'button';
    menuToggle.className = 'menu-toggle';
    menuToggle.id = 'menu-toggle';
    menuToggle.setAttribute('aria-label', 'Toggle menu');
    menuToggle.setAttribute('aria-controls', 'nav-links');
    menuToggle.setAttribute('aria-expanded', 'false');
    for (let i = 0; i < 3; i++) menuToggle.appendChild(document.createElement('span'));
    headerInner.appendChild(menuToggle);

    header.appendChild(headerInner);

    document.body.prepend(header);

    // Mobile menu toggle
    const toggle = document.getElementById('menu-toggle');
    const navLinks = document.getElementById('nav-links');
    const setMenu = (open) => {
      toggle.classList.toggle('active', open);
      navLinks.classList.toggle('open', open);
      toggle.setAttribute('aria-expanded', String(open));
    };
    toggle.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navLinks.classList.contains('open')) { setMenu(false); toggle.focus(); }
    });

    // Close menu on link click
    navLinks.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => setMenu(false));
    });

    // Header scroll effect (passive: never blocks scrolling)
    // Colours live in style.css (.site-header.is-scrolled), not here.
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 50);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  },

  // ---- Footer Component ----
  renderFooter(currentPath = '') {
    const bp = this._safePath(currentPath);
    const footer = document.createElement('footer');
    footer.className = 'site-footer';
    footer.id = 'site-footer';
    footer.setAttribute('role', 'contentinfo');

    // Built with the DOM API (no innerHTML with interpolated values).
    // Layout: brand strip, tools sorted into labelled drawers, then a
    // blueprint "title block" (the ruled box in the corner of an engineering
    // drawing) holding facts about the site, beside the policy links.
    const el = (tag, cls, text) => {
      const n = document.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    };
    const link = ([path, id, label]) => {
      const a = el('a', null, label);
      a.href = bp + path;
      a.id = id;
      return a;
    };

    const footerInner = el('div', 'footer-inner');

    // -- Brand strip
    const brand = el('div', 'footer-brand');
    const brandLink = el('a', 'footer-logo jt-logo', 'JoogadTools');
    brandLink.href = bp + 'index.html';
    brandLink.setAttribute('aria-label', 'JoogadTools home');
    const brandText = el('div', 'footer-brand-text');
    brandText.append(brandLink, el('p', 'footer-tagline', 'Small tools for everyday jobs. Your files stay on your device.'));
    const toTop = el('button', 'footer-top', 'Back to top');
    toTop.type = 'button';
    toTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      const logo = document.getElementById('logo-link');
      if (logo) logo.focus({ preventScroll: true });
    });
    brand.append(brandText, toTop);
    footerInner.appendChild(brand);

    // -- Tool drawers (link ids kept from the previous footer)
    const groups = [
      ['images', 'Images', [
        ['tools/bg-remover/index.html', 'footer-bg', 'AI BG Remover'],
        ['tools/image-resizer/index.html', 'footer-resizer', 'Image Resizer'],
        ['tools/image-compressor/index.html', 'footer-image', 'Image Compressor'],
        ['tools/png-trimmer/index.html', 'footer-trimmer', 'PNG Trimmer'],
        ['tools/image-quality-checker/index.html', 'footer-quality', 'Image Quality Checker'],
        ['tools/image-grid-splitter/index.html', 'footer-grid', 'Insta Grid Splitter'],
        ['tools/passport-photo-maker/index.html', 'footer-passport', 'Passport Photo Maker'],
        ['tools/halftone-converter/index.html', 'footer-halftone', 'Halftone Converter'],
        ['tools/handwriting-to-text/index.html', 'footer-ocr', 'Handwriting to Text'],
        ['tools/photo-signature-resizer/index.html', 'footer-photo-signature-resizer', 'Photo and Signature Resizer'],
        ['tools/shape-editor/index.html', 'footer-shape-editor', 'Shape Editor'],
        ['tools/isometric-maker/index.html', 'footer-isometric-maker', 'Isometric Maker'],
      ]],
      ['data', 'Text & data', [
        ['tools/qr-generator/index.html', 'footer-qr', 'QR Generator'],
        ['tools/bulk-map-qr/index.html', 'footer-bulk-map', 'Bulk Map QR'],
        ['tools/word-counter/index.html', 'footer-word', 'Word Counter'],
        ['tools/case-converter/index.html', 'footer-case', 'Case Converter'],
        ['tools/json-csv-converter/index.html', 'footer-json', 'JSON/CSV Converter'],
        ['tools/csv-generator/index.html', 'footer-csv-gen', 'CSV Generator'],
        ['tools/chart-generator/index.html', 'footer-chart', 'Chart Generator'],
        ['tools/color-converter/index.html', 'footer-color', 'Color Converter'],
        ['tools/map-csv-generator/index.html', 'footer-map-csv', 'Map to CSV Extractor'],
        ['tools/shree-lipi-converter/index.html', 'footer-shree-lipi-converter', 'Shree-Lipi Converter'],
        ['tools/upi-qr-maker/index.html', 'footer-upi-qr-maker', 'UPI QR Maker'],
      ]],
      ['files', 'PDF & files', [
        ['tools/pdf-merge-split/index.html', 'footer-pdf', 'PDF Merge & Split'],
        ['tools/pdf-password-remover/index.html', 'footer-pdf-pw', 'PDF Password Tool'],
        ['tools/zip-master/index.html', 'footer-zip', 'ZIP Master'],
        ['tools/document-scanner/index.html', 'footer-document-scanner', 'Document Scanner'],
        ['tools/image-to-pdf/index.html', 'footer-image-to-pdf', 'Image to PDF'],
        ['tools/pdf-compressor/index.html', 'footer-pdf-compressor', 'PDF Compressor'],
      ]],
      ['money', '₹ & dates', [
        ['tools/gst-calculator/index.html', 'footer-gst', 'GST Calculator'],
        ['tools/emi-calculator/index.html', 'footer-emi', 'EMI Calculator'],
        ['tools/age-calculator/index.html', 'footer-age', 'Age Calculator'],
        ['tools/historical-date-calculator/index.html', 'footer-history', 'Date Calculator'],
        ['tools/hindu-panchang/index.html', 'footer-panchang', 'Hindu Panchang'],
        ['tools/curve-length-calculator/index.html', 'footer-curve-length-calculator', 'Curve Length Calculator'],
        ['tools/gst-invoice-maker/index.html', 'footer-gst-invoice-maker', 'GST Invoice Maker'],
      ]],
      ['secure', 'Security', [
        ['tools/password-generator/index.html', 'footer-password', 'Password Generator'],
        ['tools/hash-generator/index.html', 'footer-hash', 'Hash Generator'],
        ['tools/secret-studio/index.html', 'footer-secret', 'Secret Studio'],
        ['tools/cipherart-studio/index.html', 'footer-cipherart', 'CipherArt Studio'],
        ['tools/ninja-text/index.html', 'footer-ninja', 'Ninja Text'],
      ]],
    ];

    const footerNav = el('nav', 'footer-links');
    footerNav.setAttribute('aria-label', 'All tools');
    let toolCount = 0;
    groups.forEach(([key, title, items]) => {
      const drawer = el('div', 'footer-drawer footer-drawer--' + key);
      const head = el('p', 'footer-drawer-title', title + ' ');
      head.appendChild(el('span', 'footer-drawer-count', String(items.length)));
      const list = el('ul', 'footer-drawer-list');
      items.forEach((item) => {
        const li = el('li');
        li.appendChild(link(item));
        list.appendChild(li);
      });
      toolCount += items.length;
      drawer.append(head, list);
      footerNav.appendChild(drawer);
    });
    footerInner.appendChild(footerNav);

    // -- Base: policy links (required on every page for ad-network
    //    compliance) beside the title block
    const base = el('div', 'footer-base');

    const policyNav = el('nav', 'footer-policy-links');
    policyNav.setAttribute('aria-label', 'Policies');
    [
      ['about.html', 'footer-about', 'About'],
      ['contact.html', 'footer-contact', 'Contact'],
      ['privacy-policy.html', 'footer-privacy', 'Privacy Policy'],
      ['terms.html', 'footer-terms', 'Terms of Use'],
      ['disclaimer.html', 'footer-disclaimer', 'Disclaimer'],
    ].forEach((item) => policyNav.appendChild(link(item)));

    const year = new Date().getFullYear();
    const block = el('dl', 'footer-titleblock');
    [
      ['Project', 'JoogadTools.online', 'wide'],
      ['Copyright', '© ' + year, 'stamp'],
      ['Tools', String(toolCount)],
      ['Runs in', 'Your browser'],
      ['Uploads', 'None'],
    ].forEach(([label, value, mod]) => {
      const cell = el('div', 'footer-tb-cell' + (mod ? ' footer-tb-cell--' + mod : ''));
      cell.append(el('dt', null, label), el('dd', null, value));
      block.appendChild(cell);
    });

    base.append(policyNav, block);
    footerInner.appendChild(base);

    footer.appendChild(footerInner);
    document.body.appendChild(footer);
  },

  // ---- Toast Notification System ----
  toastContainer: null,

  showToast(message, type = 'info', duration = 3000) {
    if (!this.toastContainer) {
      this.toastContainer = document.createElement('div');
      this.toastContainer.className = 'toast-container';
      this.toastContainer.id = 'toast-container';
      // [F-33] Toasts are how every tool reports success and failure. Without
      // a live region a screen-reader user is told nothing at all.
      this.toastContainer.setAttribute('role', 'status');
      this.toastContainer.setAttribute('aria-live', 'polite');
      this.toastContainer.setAttribute('aria-atomic', 'true');
      document.body.appendChild(this.toastContainer);
    }

    // Allowlisted icon map — validates type before bracket access (CWE-94)
    const VALID_TYPES = { success: '✓', error: '✕', info: 'ℹ', warning: '⚠' };
    const safeType = Object.prototype.hasOwnProperty.call(VALID_TYPES, type) ? type : 'info';

    const toast = document.createElement('div');
    toast.className = 'toast toast--' + safeType;
    // Escape HTML in message to prevent XSS
    const iconSpan = document.createElement('span');
    iconSpan.textContent = VALID_TYPES[safeType];
    const msgSpan = document.createElement('span');
    msgSpan.textContent = message;
    toast.appendChild(iconSpan);
    toast.appendChild(msgSpan);
    this.toastContainer.appendChild(toast);

    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(100px)';
      toast.style.transition = 'all 0.3s ease';
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  // ---- Copy to Clipboard ----
  async copyToClipboard(text) {
    try {
      await navigator.clipboard.writeText(text);
      this.showToast('Copied to clipboard!', 'success');
      return true;
    } catch (err) {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      try {
        document.execCommand('copy');
        this.showToast('Copied to clipboard!', 'success');
        document.body.removeChild(textarea);
        return true;
      } catch (e) {
        document.body.removeChild(textarea);
        this.showToast('Failed to copy', 'error');
        return false;
      }
    }
  },

  // ---- Download File Utility ----
  downloadFile(content, filename, mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    this.showToast(`Downloaded ${filename}`, 'success');
  },

  // ---- Download Canvas as Image ----
  downloadCanvas(canvas, filename = 'image.png') {
    const url = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    this.showToast(`Downloaded ${filename}`, 'success');
  },

  // ---- Tab System ----
  initTabs(containerSelector = '.tabs') {
    const containers = document.querySelectorAll(containerSelector);
    containers.forEach(container => {
      const buttons = container.querySelectorAll('.tab-btn');
      buttons.forEach(btn => {
        btn.addEventListener('click', () => {
          const target = btn.dataset.tab;
          // Deactivate all buttons
          buttons.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');
          // Show target content
          const parent = container.closest('.tabs-wrapper') || container.parentElement;
          parent.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));
          const targetEl = parent.querySelector(`#${target}`);
          if (targetEl) targetEl.classList.add('active');
        });
      });
    });
  },

  // ---- Helper: Get base path ----
  // Returns the relative prefix that reaches the site root from the current page.
  // Accepts either form callers actually use:
  //   'tools/qr-generator'  -> directory of the page, 2 segments deep -> '../../'
  //   '../../'              -> an already-computed base path, returned as-is
  //   '' or '/'             -> site root -> './'
  // The previous implementation counted SLASHES, so 'tools/qr-generator' (one
  // slash) produced '../' instead of '../../' and every header/footer link on
  // 14 tool pages resolved one directory too shallow and 404'd.
  getBasePath(currentPath) {
    if (!currentPath) return './';
    if (currentPath === '/') return '/';

    // Already a base path (only '.' and '/' characters) — trust and return it.
    if (/^[./]+$/.test(currentPath)) return currentPath;

    // Otherwise treat it as a directory path and count its segments.
    const depth = currentPath.split('/').filter(Boolean).length;
    return depth > 0 ? '../'.repeat(depth) : './';
  },

  // ---- Monetag Ad Injection ----
  injectAd(containerId, adCode) {
    const container = document.getElementById(containerId);
    if (container && adCode) {
      // Parse ad code safely using DOMParser (no direct innerHTML on live DOM)
      const parser = new DOMParser();
      const doc = parser.parseFromString(adCode, 'text/html');
      const fragment = document.createDocumentFragment();

      // Only allow script tags with a src attribute (no arbitrary inline JS)
      doc.querySelectorAll('script').forEach(script => {
        if (script.src) {
          const newScript = document.createElement('script');
          newScript.src = script.src;
          fragment.appendChild(newScript);
        }
        script.remove();
      });

      // [F-48] Removing <script> elements alone does NOT make the rest safe:
      // inline handler attributes (onclick/onerror/onload/...) and
      // <iframe srcdoc> survive and execute the moment the node is appended.
      // The old comment below claimed the remainder was "safe"; it was not.
      doc.body.querySelectorAll('*').forEach(el => {
        [...el.attributes].forEach(attr => {
          const name = attr.name.toLowerCase();
          if (name.startsWith('on') || name === 'srcdoc') el.removeAttribute(attr.name);
          // Also drop javascript: URLs in href/src/action
          if (['href', 'src', 'action', 'formaction'].includes(name) &&
              /^\s*javascript:/i.test(attr.value)) {
            el.removeAttribute(attr.name);
          }
        });
      });

      // Move remaining content from the parsed body
      while (doc.body.firstChild) {
        fragment.appendChild(doc.body.firstChild);
      }

      // Clear container safely and append parsed content
      while (container.firstChild) container.removeChild(container.firstChild);
      container.appendChild(fragment);
    }
  },

  // ---- Debounce Utility ----
  debounce(fn, delay = 300) {
    let timer;
    return (...args) => {
      clearTimeout(timer);
      timer = setTimeout(() => fn(...args), delay);
    };
  },

};

// ---- Monetag Vignette Banner (Zone: 10826691) ----
// ---- Monetag Vignette Banner (Zone: 10826691) ----
// [F-07] Loading this unconditionally gave a third-party ad script — and the
// further scripts it injects, e.g. tzegilo.com/stattag.js — full DOM and
// storage access on every page that includes common.js. That includes the
// tools where users type UPI IDs, Wi-Fi passwords, encryption passphrases and
// API keys. A page can now opt out by declaring, in its <head>:
//
//     <meta name="jt-ads" content="off">
//
// NOTE: this is opt-OUT. A new tool that handles secrets must add the meta tag
// or it will carry ads by default.
(function () {
  var optOut = document.querySelector('meta[name="jt-ads"][content="off"]');
  if (optOut) return;
  var host = [document.documentElement, document.body].filter(Boolean).pop();
  var s = host.appendChild(document.createElement('script'));
  s.dataset.zone = '10826691';
  s.src = 'https://n6wxm.com/vignette.min.js';
})();
