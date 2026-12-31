/* JoogadTools 1.0.0 */
/* Hash Generator. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, size, base, SEG, CHK, AREA, HINT, pane, dl, copy, b64, JT} = JTKit;
{
let file = null, out = [];
function md5(u) {
  const K = Array.from({length: 64}, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], n = (u.length + 8 >> 6) + 1 << 6, b = new Uint8Array(n), v = new DataView(b.buffer); b.set(u); b[u.length] = 128; v.setUint32(n - 8, u.length * 8 >>> 0, true); v.setUint32(n - 4, Math.floor(u.length / 536870912), true); let A = 0x67452301, B = 0xefcdab89 | 0, C = 0x98badcfe | 0, D = 0x10325476;
  for (let o = 0; o < n; o += 64) { let a = A, c = B, d = C, e = D; for (let i = 0; i < 64; i++) { const r = i >> 4; let f, g; if (r === 0) { f = c & d | ~c & e; g = i; } else if (r === 1) { f = e & c | ~e & d; g = (5 * i + 1) & 15; } else if (r === 2) { f = c ^ d ^ e; g = (3 * i + 5) & 15; } else { f = d ^ (c | ~e); g = 7 * i & 15; } f = f + a + K[i] + v.getInt32(o + g * 4, true) | 0; a = e; e = d; d = c; const s = S[r * 4 + (i & 3)]; c = c + (f << s | f >>> 32 - s) | 0; } A = A + a | 0; B = B + c | 0; C = C + d | 0; D = D + e | 0; }
  const r = new DataView(new ArrayBuffer(16)); [A, B, C, D].forEach((x, i) => r.setInt32(i * 4, x, true)); return new Uint8Array(r.buffer);
}
JT({
  family: 'secret',
  file: {title: 'Upload file', hint: 'Any file. Or type in the preview.', take: async ([f]) => { file = {name: f.name, u: new Uint8Array(await f.arrayBuffer())}; $('text').value = ''; $('text').placeholder = `Using ${f.name}. Type here to use text again.`; }},
  stage: `<div class="panes">${pane('text', 'Text', 'JoogadTools')}<div class="pane"><div class="fill" id="res"></div></div></div>`,
  tools: [['Show', SEG('form', [['hex', 'Hex'], ['b64', 'Base64']]), CHK('up', 'Capital letters in hex', false)], ['Compare', AREA('want', 'Paste the hash you expect', '', 3), HINT('Paste a hash here to check that a download is not damaged or changed.', 'match')], ['Which one to use', HINT('Use SHA-256 for checks. MD5 and SHA-1 are old and unsafe for security, but many sites still list them.')]],
  wait: 150, input: e => { if (e.name === 'text') { file = null; $('text').placeholder = ''; } },
  async make(v) {
    if (!crypto.subtle) throw new Error('Hashing needs a secure page. Open this page through https.'); const u = file ? file.u : new TextEncoder().encode(v.text), f = b => v.form === 'b64' ? b64(b) : (s => v.up ? s.toUpperCase() : s)([...b].map(x => x.toString(16).padStart(2, '0')).join('')), raw = [['MD5', md5(u)]]; for (const a of ['SHA-1', 'SHA-256', 'SHA-512']) raw.push([a, new Uint8Array(await crypto.subtle.digest(a, u))]); raw.reverse(); out = raw.map(([n, b]) => [n, f(b)]);
    $('res').innerHTML = out.map(([n, h]) => `<p style="margin:0 0 12px"><b>${n}</b><output class="wide" style="background:#fff">${esc(h)}</output></p>`).join(''); jt.state(size(u.length));
    const w = v.want.replace(/\s/g, ''), hit = w && raw.find(([, b]) => w.toLowerCase() === [...b].map(x => x.toString(16).padStart(2, '0')).join('') || w === b64(b)); $('match').textContent = !w ? 'Paste a hash here to check that a download is not damaged or changed.' : hit ? `Match. It is the same ${hit[0]} hash.` : 'No match. The text or file is different from the one you expect.'; $('match').classList.toggle('low', !!w && !hit);
  },
  save: [['Copy SHA-256', '', () => copy(out.find(x => x[0] === 'SHA-256')[1])], ['All hashes', 'TXT', () => dl(out.map(x => x.join(': ')).join('\n'), `${file ? base(file.name) : 'text'}-hashes.txt`)]]
});
}
})();
