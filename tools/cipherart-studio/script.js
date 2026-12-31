/* JoogadTools 1.0.0 */
/* CipherArt Studio. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, num, size, base, R, SEG, OPT, CHK, SEL, TXT, AREA, HINT, say, dl, copy, newCanvas, readImage, thumb, scenePhoto, lens, strength, JT} = JTKit;
{
/* Every grid cell is one bit: cross or first symbol = 0, circle or second symbol = 1.
   Bits: "CA2", payload length (uint32), payload, random filler. Payload: salt 16, iv 12, AES-256-GCM data.
   Plain text: one flag byte (0 = UTF-8, 1 = deflate-raw), then the message. Key: PBKDF2-SHA-256, 600,000 rounds.
   This format is shared with files people already made, so do not change it. */
  // ===== CONSTANTS =====
  const MAGIC = new Uint8Array([0x43, 0x41, 0x32]); // "CA2"
  const HEADER_BYTES = MAGIC.length + 4;
  const SALT_BYTES = 16;
  const IV_BYTES = 12;
  const TAG_BYTES = 16;
  const PAYLOAD_OVERHEAD = SALT_BYTES + IV_BYTES + TAG_BYTES + 1; // +1 = compression flag
  const PBKDF2_ITERATIONS = 600000;
  const IMAGE_MAX_SIZE = 1200;      // longest side used for the grid
  const LARGE_SHAPE_COUNT = 60000;  // warn above this many SVG elements
  const LENS_ZOOM = 4;

  const LEGACY_CRYPTOJS = {
    src: 'https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js',
    integrity: 'sha384-mgWScxWVKP8F7PBbpNp7i/aSb17kN0LcifBpahAplF3Mn0GR4/u1oMpWIm2rD8yY',
  };

  const textEncoder = new TextEncoder();
  const textDecoder = new TextDecoder('utf-8', { fatal: true });
  const $ = (id) => document.getElementById(id);
  const nextFrame = () => new Promise((r) => setTimeout(r, 0));

  // ===== BYTE / BIT HELPERS =====
  function concatBytes(...parts) {
    const total = parts.reduce((n, p) => n + p.length, 0);
    const out = new Uint8Array(total);
    let o = 0;
    for (const p of parts) { out.set(p, o); o += p.length; }
    return out;
  }

  function uint32(n) {
    return new Uint8Array([(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
  }

  function randomBytes(n) {
    const out = new Uint8Array(n);
    // getRandomValues is limited to 65 536 bytes per call
    for (let i = 0; i < n; i += 65536) crypto.getRandomValues(out.subarray(i, Math.min(n, i + 65536)));
    return out;
  }

  function bytesToBits(bytes) {
    const bits = new Uint8Array(bytes.length * 8);
    for (let i = 0; i < bytes.length; i++) {
      const b = bytes[i];
      for (let j = 0; j < 8; j++) bits[i * 8 + j] = (b >> (7 - j)) & 1;
    }
    return bits;
  }

  function bitsToBytes(bits, startBit, byteCount) {
    const out = new Uint8Array(byteCount);
    for (let i = 0; i < byteCount; i++) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[startBit + i * 8 + j];
      out[i] = b;
    }
    return out;
  }

  function escapeXml(s) {
    return String(s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function firstGrapheme(s) {
    s = (s || '').trim();
    if (!s) return '';
    if (window.Intl && Intl.Segmenter) {
      const it = new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(s)[Symbol.iterator]().next();
      return it.done ? '' : it.value.segment;
    }
    return Array.from(s)[0];
  }
  // ===== COMPRESSION (optional, only used if it actually helps) =====
  async function streamBytes(bytes, transform) {
    const stream = new Blob([bytes]).stream().pipeThrough(transform);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function tryDeflate(bytes) {
    if (!('CompressionStream' in window)) return null;
    try { return await streamBytes(bytes, new CompressionStream('deflate-raw')); } catch { return null; }
  }

  async function packPlaintext(message) {
    const raw = textEncoder.encode(message);
    const compressed = await tryDeflate(raw);
    if (compressed && compressed.length < raw.length) return concatBytes(new Uint8Array([1]), compressed);
    return concatBytes(new Uint8Array([0]), raw);
  }

  async function unpackPlaintext(bytes) {
    const flag = bytes[0];
    let body = bytes.subarray(1);
    if (flag === 1) {
      if (!('DecompressionStream' in window)) throw new Error('This browser cannot decompress the message. Try a recent Chrome, Edge, Firefox or Safari.');
      body = await streamBytes(body, new DecompressionStream('deflate-raw'));
    } else if (flag !== 0) {
      throw new Error('Unknown payload format.');
    }
    return textDecoder.decode(body);
  }

  // ===== CRYPTO (Web Crypto: PBKDF2 + AES-256-GCM) =====
  async function deriveKey(password, salt) {
    const base = await crypto.subtle.importKey('raw', textEncoder.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
      base,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /** Returns the full packet (header + payload) as bytes. */
  async function buildPacket(message, password) {
    const plain = await packPlaintext(message);
    const salt = randomBytes(SALT_BYTES);
    const iv = randomBytes(IV_BYTES);
    const key = await deriveKey(password, salt);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: MAGIC }, key, plain));
    const payload = concatBytes(salt, iv, ct);
    return concatBytes(MAGIC, uint32(payload.length), payload);
  }

  async function openPayload(payload, password) {
    const salt = payload.subarray(0, SALT_BYTES);
    const iv = payload.subarray(SALT_BYTES, SALT_BYTES + IV_BYTES);
    const ct = payload.subarray(SALT_BYTES + IV_BYTES);
    const key = await deriveKey(password, salt);
    let plain;
    try {
      plain = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: MAGIC }, key, ct));
    } catch {
      throw new Error('Wrong password, or the artwork was modified after it was created.');
    }
    return unpackPlaintext(plain);
  }

  /** Bytes the packet will need for a message (exact for raw, best of raw/compressed). */
  async function estimatePacketBytes(message) {
    if (!message) return 0;
    const raw = textEncoder.encode(message);
    const compressed = await tryDeflate(raw);
    const body = compressed && compressed.length < raw.length ? compressed.length : raw.length;
    return HEADER_BYTES + PAYLOAD_OVERHEAD + body;
  }

  // ===== SVG READING (shared by decoder and self-check) =====
  /**
   * Reads the shape sequence of an SVG and returns it as bits, or null.
   * Classic art: <path> = 0, <circle> = 1.
   * Text art: the symbol of the first cell is 0 (the magic header always starts with a 0 bit).
   */
  function readShapeBits(svgText) {
    const doc = new DOMParser().parseFromString(svgText, 'image/svg+xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('This file is not a valid SVG.');
    const texts = Array.from(doc.getElementsByTagName('text'));
    if (texts.length) {
      const zero = texts[0].textContent;
      const symbols = new Set();
      const bits = new Uint8Array(texts.length);
      for (let i = 0; i < texts.length; i++) {
        const t = texts[i].textContent;
        symbols.add(t);
        if (symbols.size > 2) return null;
        bits[i] = t === zero ? 0 : 1;
      }
      return bits;
    }
    const shapes = doc.querySelectorAll('path, circle');
    if (!shapes.length) return null;
    const bits = new Uint8Array(shapes.length);
    shapes.forEach((el, i) => { bits[i] = el.localName === 'circle' ? 1 : 0; });
    return bits;
  }

  /** Finds the packet inside a bit sequence. Returns the payload bytes, or null. */
  function payloadFromBits(bits) {
    if (!bits || bits.length < HEADER_BYTES * 8) return null;
    const head = bitsToBytes(bits, 0, HEADER_BYTES);
    for (let i = 0; i < MAGIC.length; i++) if (head[i] !== MAGIC[i]) return null;
    const len = ((head[3] << 24) | (head[4] << 16) | (head[5] << 8) | head[6]) >>> 0;
    if (len < SALT_BYTES + IV_BYTES + TAG_BYTES + 1) return null;
    if ((HEADER_BYTES + len) * 8 > bits.length) return null;
    return bitsToBytes(bits, HEADER_BYTES * 8, len);
  }

  // ===== LEGACY (v1) SUPPORT =====
  let cryptoJsPromise = null;
  function loadCryptoJS() {
    if (window.CryptoJS) return Promise.resolve(window.CryptoJS);
    if (!cryptoJsPromise) {
      cryptoJsPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = LEGACY_CRYPTOJS.src;
        s.integrity = LEGACY_CRYPTOJS.integrity;
        s.crossOrigin = 'anonymous';
        s.referrerPolicy = 'no-referrer';
        s.onload = () => resolve(window.CryptoJS);
        s.onerror = () => { cryptoJsPromise = null; reject(new Error('Could not load the decoder for old v1 files. Check your internet connection.')); };
        document.head.appendChild(s);
      });
    }
    return cryptoJsPromise;
  }

  async function decodeLegacy(binary, password) {
    const CryptoJS = await loadCryptoJS();
    let ciphertext = '';
    for (let i = 0; i + 8 <= binary.length; i += 8) ciphertext += String.fromCharCode(parseInt(binary.slice(i, i + 8), 2));
    let plaintext = '';
    try { plaintext = CryptoJS.AES.decrypt(ciphertext, password).toString(CryptoJS.enc.Utf8); } catch { plaintext = ''; }
    if (!plaintext) throw new Error('Wrong password, or the file is corrupted.');
    return plaintext;
  }

  // ===== IMAGE SAMPLING =====
  /** Downscales the image to cols×rows so every pixel is the average colour of one cell. */
  function sampleCells(img, cols, rows) {
    let src = img;
    let sw = img.naturalWidth || img.width;
    let sh = img.naturalHeight || img.height;
    // Step down by halves for a proper area average (single big downscale aliases).
    while (sw > cols * 2 && sh > rows * 2) {
      const nw = Math.max(cols, Math.floor(sw / 2));
      const nh = Math.max(rows, Math.floor(sh / 2));
      const c = document.createElement('canvas');
      c.width = nw; c.height = nh;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = true;
      cx.imageSmoothingQuality = 'high';
      cx.drawImage(src, 0, 0, sw, sh, 0, 0, nw, nh);
      src = c; sw = nw; sh = nh;
    }
    const out = document.createElement('canvas');
    out.width = cols; out.height = rows;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, 0, 0, sw, sh, 0, 0, cols, rows);
    return ctx.getImageData(0, 0, cols, rows).data;
  }

  // ===== ANIMATIONS =====
  const ANIMATIONS = {
    matrix_rain: {
      css: '.a{opacity:0;animation:rain 2.5s infinite linear}@keyframes rain{0%{opacity:0;transform:translateY(-3px)}5%{opacity:1;transform:translateY(0)}30%{opacity:1}100%{opacity:0;transform:translateY(3px)}}',
      attrs: (x, y) => ` class="a" style="animation-delay:${(y * 0.04 + Math.random() * 0.4).toFixed(2)}s"`,
    },
    cyber_glitch: {
      css: '.a{animation:glitch 4s infinite steps(1)}@keyframes glitch{0%{transform:translate(0)}2%{transform:translate(-2px,1px);filter:hue-rotate(90deg)}4%{transform:translate(2px,-1px);filter:hue-rotate(-90deg)}6%{transform:translate(0)}}',
      attrs: () => (Math.random() > 0.8 ? ` class="a" style="animation-delay:${(Math.random() * 5).toFixed(2)}s"` : ''),
    },
    pulse: {
      css: '.a{animation:pulse 4s infinite ease-in-out;transform-origin:center;transform-box:fill-box}@keyframes pulse{0%,100%{transform:scale(1);opacity:1}50%{transform:scale(1.3);opacity:.6}}',
      attrs: () => ` class="a" style="animation-delay:${(Math.random() * 4).toFixed(2)}s"`,
    },
    hue_shift: {
      // applied once on the group: far smaller than per-shape filters
      css: '.h{animation:hue 10s infinite linear}@keyframes hue{0%{filter:hue-rotate(0deg)}100%{filter:hue-rotate(360deg)}}',
      group: ' class="h"',
      attrs: () => '',
    },
  };
const Art = { currentImage: null,
    async buildSvg({ bits, cols, rows, cell, mode, symbols, anim, onProgress }) {
      const colors = sampleCells(this.currentImage, cols, rows);
      const W = cols * cell;
      const H = rows * cell;
      const parts = [];
      parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">`);
      if (anim) parts.push(`<style>${anim.css}</style>`);
      parts.push(`<rect width="${W}" height="${H}" fill="${mode === 'monochrome' ? '#ffffff' : '#0c0c0c'}"/>`);

      const isText = !!symbols;
      const groupExtra = anim && anim.group ? anim.group : '';
      if (isText) {
        parts.push(`<g font-family="monospace, sans-serif" font-weight="bold" text-anchor="middle" dominant-baseline="central"${groupExtra}>`);
      } else {
        parts.push(`<g fill="none" stroke-linecap="round"${groupExtra}>`);
      }

      const sym0 = isText ? escapeXml(symbols[0]) : '';
      const sym1 = isText ? escapeXml(symbols[1]) : '';
      const margin = cell * 0.15;
      const radius = +(cell / 2 - margin).toFixed(2);
      const minNorm = 0.08; // every cell must stay drawn, because every cell is a bit
      const half = cell / 2;

      let i = 0;
      for (let y = 0; y < rows; y++) {
        if (y % 25 === 0) {
          onProgress(Math.round((y / rows) * 100));
          await nextFrame();
        }
        for (let x = 0; x < cols; x++, i++) {
          const r = colors[i * 4];
          const g = colors[i * 4 + 1];
          const b = colors[i * 4 + 2];
          const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          let norm = mode === 'monochrome' ? (255 - lum) / 255 : lum / 255;
          norm = Math.max(minNorm, norm);

          let color;
          if (mode === 'monochrome') color = '#000';
          else if (mode === 'neon') color = '#00ff41';
          else color = `rgb(${r},${g},${b})`;

          const cx = x * cell;
          const cy = y * cell;
          const extra = anim ? anim.attrs(x, y) : '';
          const bit = bits[i];

          if (isText) {
            const fs = Math.max(cell * 0.4, norm * cell * 1.2).toFixed(2);
            parts.push(`<text x="${cx + half}" y="${cy + half}" font-size="${fs}" fill="${color}"${extra}>${bit ? sym1 : sym0}</text>`);
          } else {
            const sw = (norm * cell * 0.6).toFixed(2);
            if (bit === 0) {
              const a = +(cx + margin).toFixed(2), c = +(cx + cell - margin).toFixed(2);
              const t = +(cy + margin).toFixed(2), d = +(cy + cell - margin).toFixed(2);
              parts.push(`<path d="M${a} ${t}L${c} ${d}M${c} ${t}L${a} ${d}" stroke="${color}" stroke-width="${sw}"${extra}/>`);
            } else {
              parts.push(`<circle cx="${cx + half}" cy="${cy + half}" r="${radius}" stroke="${color}" stroke-width="${sw}"${extra}/>`);
            }
          }
        }
      }
      onProgress(100);
      parts.push('</g></svg>');
      return parts.join('');
    },
};
let svg = '', opened = null, big = null, url = '', setLens, info = '';
const grid = (c, cell) => { const k = Math.min(1, IMAGE_MAX_SIZE / Math.max(c.width, c.height)); return [Math.floor(c.width * k / cell), Math.floor(c.height * k / cell)]; };
/* Shows the SVG as a picture, so nothing inside an opened file can run */
async function show(text) { const old = url; url = URL.createObjectURL(new Blob([text], {type: 'image/svg+xml'})); const im = $('art'); im.src = url; im.hidden = false; try { await im.decode(); } catch { /* shown when ready */ } if (old) URL.revokeObjectURL(old); big = null; }
const bigArt = () => { if (big === null) { const im = $('art'), w = im.naturalWidth || 1000, h = im.naturalHeight || 1000, k = 2800 / Math.max(w, h); big = newCanvas(w * k, h * k); big.getContext('2d').drawImage(im, 0, 0, big.width, big.height); } return big; };
JT({
  family: 'secret', go: 'Create art',
  file: {accept: 'image/*,.svg', title: 'Upload photo', hint: 'Or a CipherArt SVG to read it.', take: async ([f]) => { if (/svg/.test(f.type) || /\.svg$/i.test(f.name)) { opened = await f.text(); document.querySelector('[name=mode][value=read]').checked = true; $('pw').value = ''; } else { Art.currentImage = await readImage(f); thumb(Art.currentImage); document.querySelector('[name=mode][value=make]').checked = true; } }},
  start: () => { Art.currentImage = scenePhoto(1200); thumb(Art.currentImage); },
  stage: '<img class="fit" id="art" alt="Art made of shapes" hidden><div class="empty" id="first">Write a message and set a password</div>',
  tools: [['What to do', SEG('mode', [['make', 'Hide'], ['read', 'Read']])], ['Message', AREA('msg', 'Secret message', 'Happy birthday. Look behind the big clock.'), HINT('', 'room'), '<output class="wide" id="got" hidden></output>', TXT('pw', 'Password', '', 'text', 'autocomplete="off"'), HINT('', 'how'), HINT('Share the SVG file itself. A screenshot or JPG loses the message.')],
    ['Shapes', OPT('shape', [['classic', 'X and O'], ['matrix', '0 and 1'], ['minimal', '- and +'], ['custom', 'My own']], 'classic', true), `<div class="pair" id="own">${TXT('s0', 'First', '★')}${TXT('s1', 'Second', '♥')}</div>`, R('cell', 'Shape size', 4, 25, 8, ' px')],
    ['Look', SEL('ink', 'Colours', [['original', 'Photo colours'], ['monochrome', 'Black on white'], ['neon', 'Neon green']]), SEL('anim', 'Motion', [['none', 'None'], ['matrix_rain', 'Rain'], ['cyber_glitch', 'Glitch'], ['pulse', 'Pulse'], ['hue_shift', 'Changing colours']]), CHK('lens', 'Magnifier', false)]],
  wait: 500,
  ready() { setLens = lens($('art'), bigArt); },
  async sync(v) {
    const r = v.mode === 'read', f = document.querySelectorAll('#tools fieldset'); document.querySelector('[data-for=msg]').hidden = $('room').hidden = r; $('got').hidden = !r; f[2].hidden = r; $('ink').parentNode.hidden = $('anim').parentNode.hidden = r; $('own').hidden = v.shape !== 'custom'; $('how').textContent = strength(v.pw); $('how').hidden = r || !v.pw; setLens?.(v.lens);
    const c = Art.currentImage; if (r || !c) return; const [a, b] = grid(c, v.cell), need = await estimatePacketBytes(v.msg), have = Math.floor(a * b / 8); $('room').textContent = need > have ? `Too long by about ${num(need - have)} bytes. Shorten it or use smaller shapes.` : `Uses ${Math.max(1, Math.round(need / have * 100))}% of ${num(a * b)} shapes.`; $('room').classList.toggle('low', need > have);
  },
  async make(v, {manual}) {
    const stop = (s, t) => { jt.state(s); if (manual) say(t); return false; };
    if (v.mode === 'read') {
      $('got').textContent = ''; const t = opened || svg; if (!t) return stop('No SVG yet', 'Upload a CipherArt SVG first.'); $('first').hidden = true; await show(t); if (!v.pw) return stop('Enter the password', 'Enter the password of this picture.');
      const old = t.match(/data-stealth="([01]+)"/); if (old) { $('got').textContent = await decodeLegacy(old[1], v.pw); return void jt.state('Opened, old format'); }
      const p = payloadFromBits(readShapeBits(t)); if (!p) throw new Error('No CipherArt message found. The file may have been edited, optimised or converted.'); $('got').textContent = await openPayload(p, v.pw); return void jt.state('Message found');
    }
    if (!v.msg.trim()) return stop('Write a message', 'Write a secret message first.'); if (!v.pw) return stop('Set a password', 'Set a password first.');
    const [cols, rows] = grid(Art.currentImage, v.cell); if (!cols || !rows) throw new Error('This picture is too small for the shape size. Use smaller shapes.');
    let symbols = {matrix: ['0', '1'], minimal: ['-', '+']}[v.shape] || null; if (v.shape === 'custom') { symbols = [firstGrapheme(v.s0), firstGrapheme(v.s1)]; if (!symbols[0] || !symbols[1]) throw new Error('Enter both of your own symbols.'); if (symbols[0] === symbols[1]) throw new Error('The two symbols must be different.'); }
    const packet = await buildPacket(v.msg, v.pw), total = cols * rows; if (packet.length * 8 > total) throw new Error('The message needs more shapes. Shorten it, use smaller shapes or a bigger photo.');
    const bits = new Uint8Array(total), at = packet.length * 8; bits.set(bytesToBits(packet)); bits.set(bytesToBits(randomBytes(Math.ceil((total - at) / 8))).subarray(0, total - at), at);
    const art = await Art.buildSvg({bits, cols, rows, cell: v.cell, mode: v.ink, symbols, anim: ANIMATIONS[v.anim] || null, onProgress: p => jt.state(`Drawing, ${p}%`)});
    /* Read it back before anyone relies on it */ const back = payloadFromBits(readShapeBits(art)), want = packet.subarray(HEADER_BYTES); if (!back || back.length !== want.length || back.some((b, i) => b !== want[i])) throw new Error('These symbols could not be read back. Choose different ones.');
    svg = art; opened = null; $('first').hidden = true; await show(svg); info = size(new Blob([svg]).size); jt.state(`Checked, ${info}`); if (total > LARGE_SHAPE_COUNT && manual) say(`This art has ${num(total)} shapes and may open slowly. Bigger shapes make a lighter file.`);
  },
  save: [['Art with message', 'SVG', v => { if (!svg) throw new Error('Create art first.'); dl(svg, 'cipherart.svg', 'image/svg+xml'); }], ['Copy message', '', v => copy(v.mode === 'read' ? $('got').textContent : v.msg)]]
});
}
})();
