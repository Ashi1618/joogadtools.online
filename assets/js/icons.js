/* JoogadTools 1.0.0 */
// ============================================
// JoogadTools.online — line icons
// One set of 24px stroke icons for every page. This file:
//   1. adds the icon symbols to the page (hidden <svg class="icon-sprite">),
//   2. swaps known emoji in page text for <svg class="icon"> references,
//   3. keeps doing that for text tools write later (button labels, toasts).
// Text in <option>, <textarea>, inputs, <code>/<pre> and editable areas is
// left alone, as are emoji that are data (zodiac signs, flags in lists).
// Pages written with icons already (<use href="#jt-...">) only need step 1.
// Load before js/common.js. No dependencies, no network, CSP-safe.
// ============================================
(function () {
  'use strict';
  if (window.JTIcons) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const DOT = ' fill="currentColor" stroke="none"';

  // id -> inner markup of a 24x24 symbol. Stroke and colour come from the
  // .icon rule in css/style.css (stroke = currentColor).
  const SYMBOLS = {
    // ---- Tools ----
    'bg-remover': '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="2.5 3"/><path d="M12 6.5l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/>',
    'resize': '<rect x="3" y="10" width="11" height="11" rx="1.5"/><path d="M14 3h7v7"/><path d="M21 3l-8.5 8.5"/>',
    'pdf': '<path d="M9 3h6.5L20 7.5V17a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M15 3v5h5"/><path d="M4.5 7v13a1 1 0 0 0 1 1H15"/>',
    'cake': '<path d="M3 21h18"/><path d="M5 21v-7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v7"/><path d="M5 16.5c1.2.8 2.3.8 3.5 0s2.3-.8 3.5 0 2.3.8 3.5 0 2.3-.8 3.5 0"/><path d="M12 12V8.5"/><path d="M12 3.5c.9 1 1.3 1.8 1.3 2.4a1.3 1.3 0 0 1-2.6 0c0-.6.4-1.4 1.3-2.4z"/>',
    'map-qr': '<path d="M12 21.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><rect x="9.75" y="8.25" width="4.5" height="4.5" rx=".5"/>',
    'case': '<path d="M2.5 19l4.75-13L12 19"/><path d="M4.3 14.2h5.9"/><circle cx="17.5" cy="15.6" r="3.4"/><path d="M20.9 12.2V19"/>',
    'chart': '<path d="M3 3v18h18"/><path d="M7 15l4-5 3.5 3L20 6.5"/><circle cx="20" cy="6.5" r="1.4"' + DOT + '/>',
    'secret': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.75"/><path d="M4 3.5l16 17"/>',
    'cipherart': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="2.25"/><path d="M15.5 6l2.6 4.75h-5.2z"/><rect x="6.25" y="13.25" width="4.5" height="4.5" rx=".5"/><circle cx="15.5" cy="15.5" r="1"' + DOT + '/><circle cx="17.75" cy="17.75" r=".7"' + DOT + '/><circle cx="13.25" cy="17.75" r=".7"' + DOT + '/><circle cx="17.75" cy="13.25" r=".7"' + DOT + '/>',
    'ninja': '<circle cx="11" cy="12" r="8.5"/><rect x="4" y="9" width="14" height="5" rx="2.5"/><path d="M7.5 11.5h2.5M12.5 11.5h2.5"/><path d="M18.5 10.5l3.5-2.5M18.5 12.5l3.5 1.25"/>',
    'halftone': '<g' + DOT + '><circle cx="5" cy="19" r="2.6"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="19" r="1.35"/><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="1.35"/><circle cx="19" cy="12" r=".95"/><circle cx="5" cy="5" r="1.35"/><circle cx="12" cy="5" r=".95"/><circle cx="19" cy="5" r=".65"/></g>',
    'palette': '<path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.7-.8 1.7-1.7 0-.5-.2-.8-.4-1.1-.3-.3-.4-.7-.4-1.1 0-.9.7-1.7 1.7-1.7h1.9a4.6 4.6 0 0 0 4.5-4.6C21 6.6 17 3 12 3z"/><g' + DOT + '><circle cx="7.5" cy="11" r="1.25"/><circle cx="9.5" cy="7" r="1.25"/><circle cx="14.5" cy="7" r="1.25"/><circle cx="17" cy="10.5" r="1.25"/></g>',
    'sheet': '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14.5h18M9 4v16"/>',
    'calendar': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/><path d="M7.5 14h2M11 14h2M14.5 14h2M7.5 17.5h2M11 17.5h2"/>',
    'bank': '<path d="M3 9.5L12 4l9 5.5z"/><path d="M5.5 10v7.5M10 10v7.5M14 10v7.5M18.5 10v7.5"/><path d="M4 17.5h16M3 21h18"/>',
    'receipt': '<path d="M5 3h14v18l-2.33-1.5L14.33 21 12 19.5 9.67 21l-2.34-1.5L5 21z"/><path d="M9 14l6-6"/><circle cx="9.5" cy="8.5" r="1.1"' + DOT + '/><circle cx="14.5" cy="13.5" r="1.1"' + DOT + '/>',
    'pen': '<path d="M15 4l5 5-9.5 9.5H5.5v-5z"/><path d="M12.5 6.5l5 5"/><path d="M14 21h7"/>',
    'hash': '<path d="M5 9h15M4 15h15M10.5 3.5l-2 17M15.5 3.5l-2 17"/>',
    'diya': '<path d="M3 13h18a9 6.5 0 0 1-18 0z"/><path d="M12 10.5c-2-1.7-2-4 0-7 2 3 2 5.3 0 7z"/><path d="M9 22h6"/>',
    'compress': '<rect x="3.5" y="8.5" width="17" height="7" rx="1.5"/><path d="M3.5 14l4-3 3.5 2.5 3-2 6.5 3.5"/><path d="M12 1.5v4.5M9.5 3.75L12 6l2.5-2.25"/><path d="M12 22.5V18M9.5 20.25L12 18l2.5 2.25"/>',
    'scissors': '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>',
    'inspect': '<circle cx="10.5" cy="10.5" r="7"/><path d="M21 21l-5.5-5.5"/><path d="M7.5 10.75l2 2 3.75-4.25"/>',
    'grid': '<rect x="3" y="3" width="18" height="18" rx="3.5"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>',
    'braces': '<path d="M8 3H7a2 2 0 0 0-2 2v5a2 2 0 0 1-2 2 2 2 0 0 1 2 2v5a2 2 0 0 0 2 2h1"/><path d="M16 3h1a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2 2 2 0 0 0-2 2v5a2 2 0 0 1-2 2h-1"/>',
    'globe': '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.5 2.5 3.75 5.5 3.75 9S14.5 18.5 12 21c-2.5-2.5-3.75-5.5-3.75-9S9.5 5.5 12 3z"/>',
    'passport': '<rect x="4.5" y="3" width="15" height="18" rx="2"/><circle cx="12" cy="10" r="3"/><path d="M7.75 18c.75-2.1 2.3-3.25 4.25-3.25s3.5 1.15 4.25 3.25"/>',
    'key': '<circle cx="7.5" cy="15.5" r="4"/><path d="M10.4 12.6L20 3M16.5 6.5l3 3M13.5 9.5l2 2"/>',
    'qr': '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM20.5 14v.5M14 20.5h.5M17.5 20.5h3v-3"/>',
    'unlock': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7.5a4 4 0 0 1 7.6-1.75"/><path d="M12 15v2"/>',
    'zip': '<path d="M6 3h8l5 5v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z"/><path d="M10 3v1.5M10 6.5V8M10 10v1.5"/><rect x="8.5" y="13.5" width="3" height="4.5" rx="1"/>',
    'words': '<path d="M4 5h16M4 9.5h16M4 14h9M4 18.5h6"/><path d="M16 14.5v5M19 14.5v5"/>',

    // ---- Badges, features ----
    'fire': '<path d="M12 21.5c-3.9 0-6.5-2.6-6.5-6.2 0-3 2-4.6 3.4-6.5.4 1.6 1.1 2.6 2.1 3.1 0-3.3 1.2-6 3.5-8.4.4 3.7 4 5.6 4 10.9 0 4.1-2.6 7.1-6.5 7.1z"/>',
    'chakra': '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.5"' + DOT + '/><path d="M12 3.5v17M3.5 12h17M6 6l12 12M18 6L6 18"/>',
    'star': '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z"/>',
    'lock': '<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><path d="M12 15v2"/>',
    'bolt': '<path d="M13.5 2.5L4.5 14h7l-1 7.5 9-11.5h-7z"/>',
    'gift': '<rect x="3" y="8" width="18" height="4.5" rx="1"/><path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8v13"/><path d="M12 8C10.5 4 8.5 3.5 7.5 4.5S7.5 8 12 8zM12 8c1.5-4 3.5-4.5 4.5-3.5S16.5 8 12 8z"/>',
    'search': '<circle cx="11" cy="11" r="7"/><path d="M20.5 20.5l-4.5-4.5"/>',

    // ---- Actions ----
    'copy': '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>',
    'download': '<path d="M12 3.5v12M7 10.5l5 5 5-5"/><path d="M4 20.5h16"/>',
    'upload': '<path d="M12 15.5v-12M7 8.5l5-5 5 5"/><path d="M4 20.5h16"/>',
    'save': '<path d="M5 3h11l5 5v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z"/><path d="M7 3v5h8V3M7 21v-7h10v7"/>',
    'trash': '<path d="M4 6.5h16M9.5 6.5V4h5v2.5M6 6.5l1 13.5a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13.5M10 11v6M14 11v6"/>',
    'refresh': '<path d="M20 11.5A8 8 0 0 0 5.6 7M4 12.5A8 8 0 0 0 18.4 17"/><path d="M5 3v4.5h4.5M19 21v-4.5h-4.5"/>',
    'shuffle': '<path d="M3 7h3.5c3 0 4.5 10 8 10H21M3 17h3.5c1.3 0 2.2-1.5 3-3.5M14.5 7H21M18 4l3 3-3 3M18 14l3 3-3 3"/>',
    'link': '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3.2-3.2a4.5 4.5 0 0 0-6.4-6.4l-1.1 1.1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3.2 3.2a4.5 4.5 0 0 0 6.4 6.4l1.1-1.1"/>',
    'plus': '<path d="M12 5v14M5 12h14"/>',
    'minus': '<path d="M5 12h14"/>',
    'x': '<path d="M18 6L6 18M6 6l12 12"/>',
    'eye': '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.75"/>',
    'note': '<path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6"/><path d="M17.5 3.5a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z"/>',
    'printer': '<path d="M7 9V3h10v6"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v7H7z"/>',
    'grip': '<path d="M4 7h16M4 12h16M4 17h16"/>',
    'arrow-right': '<path d="M4 12h15M13.5 6.5L19 12l-5.5 5.5"/>',
    'chevron-left': '<path d="M15 5l-7 7 7 7"/>',
    'chevron-right': '<path d="M9 5l7 7-7 7"/>',
    'arrow-ul': '<path d="M17 17L7 7M15.5 7H7v8.5"/>',
    'arrow-ur': '<path d="M7 17L17 7M8.5 7H17v8.5"/>',
    'arrow-dl': '<path d="M17 7L7 17M7 8.5V17h8.5"/>',
    'arrow-dr': '<path d="M7 7l10 10M17 8.5V17H8.5"/>',

    // ---- Status ----
    'check': '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.75 2.75L16 9.5"/>',
    'error': '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/>',
    'warning': '<path d="M10.3 3.9L2.4 17.5a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4.5M12 17h.01"/>',
    'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    'hourglass': '<path d="M6 3h12M6 21h12"/><path d="M7 3c0 4.5 5 6 5 9s-5 4.5-5 9M17 3c0 4.5-5 6-5 9s5 4.5 5 9"/>',
    'sparkle': '<path d="M10 3l1.9 5.1L17 10l-5.1 1.9L10 17l-1.9-5.1L3 10l5.1-1.9z"/><path d="M18.5 14.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"/>',
    'party': '<path d="M4 20l4.5-12.5 8 8z"/><path d="M13 4.5c.4 1 .2 2-.6 2.8M19.5 11c-1-.4-2-.2-2.8.6M15.5 3.5v.01M20.5 8.5v.01M18 6l1.5-1.5"/>',
    'target': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"' + DOT + '/>',
    'bulb': '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.2 1 2.1h5c0-.9.4-1.7 1-2.1A6 6 0 0 0 12 3z"/>',
    'shield': '<path d="M12 21.5s7.5-3.5 7.5-9.5V5.5L12 2.5l-7.5 3V12c0 6 7.5 9.5 7.5 9.5z"/>',
    'bomb': '<circle cx="10.5" cy="14" r="6.5"/><path d="M15 9.5l2-2M17.5 3.5v2M20.5 6.5h-2M19.6 4.4l-1.2 1.2"/>',
    'dot-green': '<circle cx="12" cy="12" r="6" fill="#3DD68C" stroke="none"/>',
    'dot-red': '<circle cx="12" cy="12" r="6" fill="#FF6B6B" stroke="none"/>',
    'square-green': '<rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="#3DD68C" stroke="none"/>',
    'square-red': '<rect x="5.5" y="5.5" width="13" height="13" rx="2" fill="#FF6B6B" stroke="none"/>',
    'circle-fill': '<circle cx="12" cy="12" r="7"' + DOT + '/>',
    'circle': '<circle cx="12" cy="12" r="7"/>',
    'square': '<rect x="4.5" y="4.5" width="15" height="15" rx="1.5"/>',

    // ---- Things ----
    'file': '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    'folder': '<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    'folder-open': '<path d="M3 18V6a1.5 1.5 0 0 1 1.5-1.5h4l2 2.5h7A1.5 1.5 0 0 1 19 8.5V10"/><path d="M3 18l2.6-6.5A1.5 1.5 0 0 1 7 10.5h14l-3 7.5a1.5 1.5 0 0 1-1.4 1H4.5A1.5 1.5 0 0 1 3 18z"/>',
    'image': '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="1.8"/><path d="M21 15.5l-5-5L5 21"/>',
    'camera': '<path d="M4 7.5h3l1.8-2.5h6.4L17 7.5h3a1.5 1.5 0 0 1 1.5 1.5v9.5A1.5 1.5 0 0 1 20 20H4a1.5 1.5 0 0 1-1.5-1.5V9A1.5 1.5 0 0 1 4 7.5z"/><circle cx="12" cy="13.5" r="3.5"/>',
    'bars': '<path d="M3 21h18"/><rect x="5" y="11" width="3.5" height="7" rx=".75"/><rect x="10.25" y="6" width="3.5" height="12" rx=".75"/><rect x="15.5" y="13.5" width="3.5" height="4.5" rx=".75"/>',
    'package': '<path d="M21 8l-9-5-9 5v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
    'phone': '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18h2"/>',
    'call': '<path d="M5 3.5h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.6 6.6l1.4-2.3 4.5 1.8V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.1 1.5 1.5 0 0 1 5 3.5z"/>',
    'mail': '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3.5 6.5l8.5 6.5 8.5-6.5"/>',
    'chat': '<path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1h-9l-5 4v-4H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z"/>',
    'wifi': '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.5" r="1.1"' + DOT + '/>',
    'card': '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M2.5 10h19M6 15h4"/>',
    'user': '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c1-3.8 4-5.5 7.5-5.5s6.5 1.7 7.5 5.5"/>',
    'pin': '<path d="M12 21.5s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><circle cx="12" cy="10.5" r="2.5"/>',
    'map': '<path d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z"/><path d="M9 4v13.5M15 6.5V20"/>',
    'home': '<path d="M3.5 10.5L12 3.5l8.5 7"/><path d="M5.5 9v11h13V9M10 20v-6h4v6"/>',
    'wrench': '<path d="M15 4a5 5 0 0 0-4.6 6.9L3.5 17.8a1.8 1.8 0 0 0 2.6 2.6l6.9-6.9A5 5 0 0 0 20 9l-3 1-2-1-1-2 1-3z"/>',
    'settings': '<path d="M12 2.5l8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5z"/><circle cx="12" cy="12" r="3.25"/>',
    'timer': '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 2M9.5 2.5h5M12 2.5V6"/>',
    'sun': '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    'moon': '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    'cap': '<path d="M2 9.5l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.4 2.7 3 6 3s6-1.6 6-3v-4.5M22 9.5v5"/>',
    'dice': '<rect x="3.5" y="3.5" width="17" height="17" rx="3"/><g' + DOT + '><circle cx="8.5" cy="8.5" r="1.3"/><circle cx="15.5" cy="8.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="8.5" cy="15.5" r="1.3"/><circle cx="15.5" cy="15.5" r="1.3"/></g>',
    'numbers': '<path d="M4 9.5L6.5 8v8M10 9.5a2 2 0 0 1 4 0c0 2-4 3-4 6.5h4M17 8h3l-2 3a2.5 2.5 0 1 1-1.8 4.3"/>',
    'calc': '<rect x="5" y="2.5" width="14" height="19" rx="2"/><path d="M8.5 6.5h7M8.5 11h.01M12 11h.01M15.5 11h.01M8.5 14.5h.01M12 14.5h.01M15.5 14.5h.01M8.5 18h.01M12 18h.01M15.5 18h.01"/>',
    'tree': '<rect x="3" y="3" width="6" height="5" rx="1"/><rect x="15" y="10" width="6" height="5" rx="1"/><rect x="15" y="17" width="6" height="4" rx="1"/><path d="M6 8v11h9M6 12.5h9"/>',
    'briefcase': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 12.5h18"/>',
    'inbox': '<path d="M3 13.5l2.5-8A1.5 1.5 0 0 1 7 4.5h10a1.5 1.5 0 0 1 1.5 1l2.5 8V19a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 19z"/><path d="M3 13.5h5l1.5 2.5h5l1.5-2.5h5"/>',
    'car': '<path d="M3.5 16.5v-4l2-5A1.5 1.5 0 0 1 6.9 6.5h10.2a1.5 1.5 0 0 1 1.4 1l2 5v4h-2M5.5 16.5h-2M9.5 16.5h5"/><path d="M3.5 12.5h17"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/>',
    'heart': '<path d="M12 20s-8-4.7-8-10.5A4.5 4.5 0 0 1 12 6.7a4.5 4.5 0 0 1 8 2.8C20 15.3 12 20 12 20z"/>',
    'pulse': '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>',
    'wind': '<path d="M3 8.5h11a2.5 2.5 0 1 0-2.5-2.5M3 12.5h16a2.5 2.5 0 1 1-2.5 2.5M3 16.5h7"/>',
    'utensils': '<path d="M7 3v18M4.5 3v5a2.5 2.5 0 0 0 5 0V3M17 21V3c-2.2 1-3.5 3.5-3.5 7h3.5"/>',
    'walk': '<circle cx="13" cy="4.5" r="1.75"/><path d="M9 21l2.5-6.5L14 17v4M8 11.5l2.5-3.5h3l2.5 4 2.5 1M11.5 14.5l1-6"/>',
    'bug': '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M12 11v9M9 4.5l1.5 2.5M15 4.5L13.5 7M3.5 13h3.5M17 13h3.5M4.5 8.5l3 1.5M19.5 8.5l-3 1.5M4.5 18.5l3-1.5M19.5 18.5l-3-1.5"/>',
    'megaphone': '<path d="M3.5 10v4a1 1 0 0 0 1 1H7l9 5V4L7 9H4.5a1 1 0 0 0-1 1z"/><path d="M7 15l1 5h2.5l-1-4.5M19 9.5a3.5 3.5 0 0 1 0 5"/>',
    'rocket': '<path d="M14 4.5c2.5-1.2 4.5-1.5 5.5-1.5 0 1-.3 3-1.5 5.5L12 15l-3-3z"/><path d="M9 12l-3.5-.5L8 8.5h3.5M12 15l.5 3.5 3-2.5v-3.5M6 18c-1 1-1.5 2.5-1.5 2.5S6 20 7 19"/>',
    'laptop': '<rect x="4.5" y="4.5" width="15" height="10.5" rx="1.5"/><path d="M2.5 19h19"/>',
    'flag': '<path d="M5 21V4"/><path d="M5 4h12l-2.5 4L17 12H5"/>'
  };

  // Emoji (without the U+FE0F variation selector) -> icon id.
  // Kept as JSON between the markers so build scripts can read it.
  /*ICON-MAP*/
  const MAP = {
    "📋": "copy", "✅": "check", "❌": "error", "✖": "x", "⚠": "warning", "ℹ": "info",
    "⬇": "download", "📥": "download", "📤": "upload", "💾": "save", "🗑": "trash",
    "🔄": "refresh", "🔃": "refresh", "🔁": "refresh", "🔀": "shuffle", "🔗": "link",
    "➕": "plus", "➖": "minus", "👁": "eye", "🙈": "secret", "🔒": "lock", "🔐": "lock",
    "🔓": "unlock", "🔑": "key", "⏳": "hourglass", "✨": "sparkle", "🔮": "sparkle",
    "🎭": "sparkle", "🎉": "party", "🎯": "target", "💡": "bulb", "🛡": "shield",
    "💣": "bomb", "💪": "bolt", "⚡": "bolt", "🔍": "search", "🔬": "inspect",
    "📄": "file", "📁": "folder", "📂": "folder-open", "🖼": "image", "📸": "camera",
    "📷": "camera", "📊": "bars", "📦": "package", "📱": "phone", "📞": "call",
    "📧": "mail", "💬": "chat", "📶": "wifi", "💳": "card", "👤": "user", "📇": "passport",
    "📍": "pin", "🗺": "map", "🌍": "globe", "🌐": "globe", "🏠": "home", "🔧": "wrench",
    "⚙": "settings", "⏱": "timer", "⏰": "timer", "☀": "sun", "🌙": "moon", "😴": "moon",
    "🎓": "cap", "🎲": "dice", "🔢": "numbers", "💲": "numbers", "🧮": "calc",
    "🔣": "braces", "🌳": "tree", "👔": "briefcase", "📭": "inbox", "🚗": "car",
    "🫀": "heart", "💓": "pulse", "🌬": "wind", "🍽": "utensils", "🚶": "walk",
    "🐞": "bug", "📢": "megaphone", "🚀": "rocket", "💻": "laptop", "🏁": "flag",
    "🖨": "printer", "☰": "grip", "👉": "arrow-right", "◀": "chevron-left",
    "▶": "chevron-right", "↖": "arrow-ul", "↗": "arrow-ur", "↙": "arrow-dl", "↘": "arrow-dr",
    "🟢": "dot-green", "🔴": "dot-red", "🟩": "square-green", "🟥": "square-red",
    "🖤": "circle-fill", "🤍": "circle", "⬜": "square", "📝": "note", "✏": "pen",
    "✍": "pen", "📅": "calendar", "📆": "calendar", "📜": "calendar", "🏛": "bank",
    "🏦": "bank", "🇮🇳": "chakra", "🎨": "palette", "📐": "resize", "✂": "scissors",
    "🔲": "grid", "🔳": "halftone", "🗜": "zip", "🥷": "ninja", "🕉": "diya", "🎂": "cake",
    "🧾": "receipt", "⭐": "star", "🔥": "fire", "🆓": "gift"
  };
  /*END-ICON-MAP*/

  // Name given to a button or link whose only content is the icon
  const LABELS = {
    copy: 'Copy', eye: 'Show', secret: 'Hide', x: 'Remove', trash: 'Delete',
    download: 'Download', upload: 'Upload', save: 'Save', refresh: 'Refresh',
    lock: 'Lock', unlock: 'Unlock', 'chevron-left': 'Previous', 'chevron-right': 'Next',
    hourglass: 'Working', search: 'Search', link: 'Link', plus: 'Add', minus: 'Remove',
    info: 'Information', warning: 'Warning', check: 'Done', error: 'Error', grip: 'Drag to reorder'
  };

  const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const keys = Object.keys(MAP).sort((a, b) => b.length - a.length);
  const EMOJI_RE = new RegExp('(' + keys.map(escapeRe).join('|') + ')\\uFE0F?', 'g');
  const HAS_EMOJI = new RegExp('(?:' + keys.map(escapeRe).join('|') + ')');
  const SKIP = 'script,style,textarea,option,select,optgroup,title,noscript,code,pre,svg,' +
    '[contenteditable=""],[contenteditable="true"],.no-icons';
  const ACTION = 'button,a,[role="button"],[role="tab"]';

  function addSprite() {
    if (document.getElementById('jt-icon-sprite')) return;
    const sprite = document.createElementNS(SVG_NS, 'svg');
    sprite.id = 'jt-icon-sprite';
    sprite.setAttribute('class', 'icon-sprite');
    sprite.setAttribute('aria-hidden', 'true');
    sprite.setAttribute('focusable', 'false');
    // Fixed markup from this file only; no page or user data goes in here.
    sprite.innerHTML = Object.keys(SYMBOLS).map((id) =>
      '<symbol id="jt-' + id + '" viewBox="0 0 24 24">' + SYMBOLS[id] + '</symbol>').join('');
    document.body.insertBefore(sprite, document.body.firstChild);
  }

  function makeIcon(id) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const use = document.createElementNS(SVG_NS, 'use');
    use.setAttribute('href', '#jt-' + id);
    svg.appendChild(use);
    return svg;
  }

  // An icon-only button keeps an accessible name
  function nameControl(el, id) {
    const control = el && el.closest ? el.closest(ACTION) : null;
    if (!control) return;
    if (control.textContent.trim() !== '') {
      // Text came back (e.g. "Hide"): drop a name this file added earlier
      if (control.hasAttribute('data-jt-label')) {
        control.removeAttribute('aria-label');
        control.removeAttribute('data-jt-label');
      }
      return;
    }
    const own = control.hasAttribute('aria-label') && !control.hasAttribute('data-jt-label');
    if (own || control.hasAttribute('title') || control.hasAttribute('aria-labelledby')) return;
    control.setAttribute('aria-label', LABELS[id] || id.replace(/-/g, ' '));
    control.setAttribute('data-jt-label', '');
  }

  function swapText(node) {
    const text = node.nodeValue;
    if (!text || !HAS_EMOJI.test(text)) return;
    const parent = node.parentElement;
    if (!parent || parent.closest(SKIP)) return;
    EMOJI_RE.lastIndex = 0;
    const frag = document.createDocumentFragment();
    let last = 0;
    let match;
    let lastId = null;
    while ((match = EMOJI_RE.exec(text))) {
      if (match.index > last) frag.appendChild(document.createTextNode(text.slice(last, match.index)));
      lastId = MAP[match[1]];
      frag.appendChild(makeIcon(lastId));
      last = match.index + match[0].length;
    }
    if (lastId === null) return;
    if (last < text.length) frag.appendChild(document.createTextNode(text.slice(last)));
    parent.replaceChild(frag, node);
    nameControl(parent, lastId);
  }

  function swapIn(root) {
    if (!root) return;
    if (root.nodeType === 3) { swapText(root); return; }
    if (root.nodeType !== 1 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && root.closest(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const found = [];
    let n;
    while ((n = walker.nextNode())) if (HAS_EMOJI.test(n.nodeValue)) found.push(n);
    found.forEach(swapText);
  }

  function start() {
    addSprite();
    swapIn(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'characterData') swapText(r.target);
        else r.addedNodes.forEach(swapIn);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  window.JTIcons = {
    /** <svg class="icon"> element for an icon id, e.g. JTIcons.icon('copy') */
    icon: makeIcon,
    has: (id) => Object.prototype.hasOwnProperty.call(SYMBOLS, id)
  };

  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
