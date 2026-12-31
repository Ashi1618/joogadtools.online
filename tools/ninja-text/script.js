/* JoogadTools 1.0.0 */
/* Ninja Text. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, num, SEG, SEL, TXT, AREA, BTN, HINT, pane, say, dl, copy, lib, lock, unlock, b64, unb64, JT} = JTKit;
{
/* Secret bytes become invisible characters, two bits each, placed after the first word. First byte: 0 open, 1 locked. */
const Z = ['\u200b', '\u200c', '\u200d', '\u2060'], enc = new TextEncoder(), dec = new TextDecoder(); let result = '', link = '';
const hide = u => Array.from(u, b => Z[b >> 6] + Z[b >> 4 & 3] + Z[b >> 2 & 3] + Z[b & 3]).join(''), find = t => { const q = [...t].map(c => Z.indexOf(c)).filter(i => i >= 0), u = new Uint8Array(q.length >> 2); for (let i = 0; i < u.length; i++) u[i] = q[i * 4] << 6 | q[i * 4 + 1] << 4 | q[i * 4 + 2] << 2 | q[i * 4 + 3]; return u; };
const url64 = u => b64(u).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), un64 = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=')), bad = () => new Error('No hidden message found. Copy the complete text or link and paste it again.');
/* Messages from the first version of this tool: 8 characters a letter, with a joiner between letters */
const oldText = t => { const p = [...t].filter(c => Z.indexOf(c) >= 0 && c !== Z[3]).join('').split(Z[2]).filter(Boolean); return p.length > 20 && p.every(x => x.length === 8) ? p.map(x => String.fromCharCode(parseInt([...x].map(c => Z.indexOf(c)).join(''), 2))).join('') : ''; };
async function openOld(s, pw) { await lib('https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js'); let j; try { j = JSON.parse(CryptoJS.AES.decrypt(s, pw || 'ninja-default-key').toString(CryptoJS.enc.Utf8)); } catch { throw new Error(pw ? 'Wrong password for this message.' : 'This message is locked. Enter the password.'); } if (j.t && Date.now() > j.t) throw new Error('This message has expired.'); return j.m; }
function openRaw(raw) { const until = new DataView(raw.buffer, raw.byteOffset).getUint32(0); if (until && Date.now() / 1000 > until) throw new Error('This message has expired.'); return dec.decode(raw.slice(4)); }
JT({
  family: 'text',
  file: {accept: '.txt,text/*', title: 'Open text file', hint: 'Opens in the first box.', take: async ([f]) => { $('cover').value = await f.text(); }},
  stage: `<div class="panes">${pane('cover', 'Text everyone sees', 'Are we still meeting for tea this evening?')}${pane('out', 'Copy this and send it', '', '', 'readonly')}</div>`,
  tools: [['What to do', SEG('mode', [['hide', 'Hide'], ['link', 'Make link'], ['show', 'Reveal']])], ['Secret', AREA('secret', 'Secret message', 'The gift is in the blue cupboard.'), TXT('pw', 'Password', '', 'text', 'autocomplete="off"'), SEL('exp', 'Stops working after', [['0', 'Never'], ['1', '1 hour'], ['24', '24 hours'], ['168', '7 days']]), HINT('', 'tip')], ['Send it', `<div class="pair">${BTN('wa', 'WhatsApp')}${BTN('tg', 'Telegram')}${BTN('x', 'X')}${BTN('share', 'More apps')}</div>`, HINT('These open the app with your text filled in. You choose who gets it.')]],
  wait: 250,
  ready() {
    const send = u => () => { const t = $('out').value; if (!t) return say('Make a message first.'); open(u + encodeURIComponent(t), '_blank', 'noopener'); };
    $('wa').onclick = send('https://wa.me/?text='); $('tg').onclick = send('https://t.me/share/url?url='); $('x').onclick = send('https://twitter.com/intent/tweet?text=');
    $('share').onclick = async () => { const t = $('out').value; if (!t) return say('Make a message first.'); if (!navigator.share) return copy(t); try { await navigator.share({text: t}); } catch { /* closed by the user */ } };
    /* Someone opened a secret link */ const h = () => { if (!/^#(secure|s)=/.test(location.hash)) return; $('cover').value = location.href; document.querySelector('[name=mode][value=show]').checked = true; jt.changed(); $('pw').focus(); say('This link holds a secret message. Enter its password.'); }; addEventListener('hashchange', h); setTimeout(h, 0);
  },
  sync(v) {
    const s = v.mode === 'show', f = document.querySelectorAll('#tools fieldset'); document.querySelector('[data-for=secret]').hidden = s; $('exp').parentNode.hidden = f[2].hidden = s; document.querySelector('label[for=cover]').textContent = s ? 'Paste the text or link you received' : v.mode === 'link' ? 'Text before the link, optional' : 'Text everyone sees'; document.querySelector('label[for=out]').textContent = s ? 'Secret message' : 'Copy this and send it'; document.querySelector('[data-for=pw] span').textContent = v.mode === 'hide' ? 'Password, optional' : 'Password';
    $('tip').textContent = s ? 'Leave the password empty if the sender did not set one.' : v.mode === 'link' ? 'The secret travels inside the link and is never stored. Send the password separately. The time limit stops the message from opening here, but it is not a guarantee.' : 'Without a password, anyone who pastes the text here can read the secret. Some apps strip invisible characters, so send yourself a test first.';
  },
  input(e, v) { if (e.name === 'mode') { if (v.mode === 'show' && result) $('cover').value = result; else if (v.mode !== 'show') $('cover').value = v.cover.replace(/[\u200b-\u200d\u2060]/g, '').replace(/\s*https?:\S+#(secure|s)=\S+/g, ''); } },
  async make(v, {manual}) {
    $('out').value = '';
    if (v.mode !== 'show') {
      if (!v.secret) throw new Error('Write a secret message first.'); if (v.mode === 'hide' && !v.cover.trim()) throw new Error('Write the text everyone sees first.'); if (v.mode === 'link' && !v.pw) { jt.state('Set a password'); if (manual) say('A link always needs a password.'); return false; }
      const until = +v.exp ? Math.round(Date.now() / 1000 + v.exp * 3600) : 0, raw = new Uint8Array(4 + enc.encode(v.secret).length); new DataView(raw.buffer).setUint32(0, until); raw.set(enc.encode(v.secret), 4);
      const body = v.pw ? await lock(raw, v.pw) : raw, t = v.cover.replace(/[\u200b-\u200d\u2060]/g, '');
      if (v.mode === 'link') { link = `${location.origin}${location.pathname}#s=${url64(body)}`; $('out').value = result = (t.trim() ? t.trim() + '\n' : '') + link; return void jt.state(`Link, ${num(link.length)} characters`); }
      const u = new Uint8Array(body.length + 1); u[0] = v.pw ? 1 : 0; u.set(body, 1); const i = t.trimStart().search(/\s/), at = i < 0 ? t.length : t.length - t.trimStart().length + i;
      $('out').value = result = t.slice(0, at) + hide(u) + t.slice(at); jt.state(`${num(u.length * 4)} invisible characters`);
    } else {
      const h = v.cover.match(/#(secure|s)=([^\s#]+)/), old = h ? h[1] === 'secure' && decodeURIComponent(h[2]) : oldText(v.cover); let m;
      if (h && !v.pw) { jt.state('Enter the password'); if (manual) say('Enter the password of this link.'); return false; }
      if (old) m = await openOld(old, v.pw); else if (h) m = openRaw(await unlock(un64(h[2]), v.pw));
      else { const u = find(v.cover); if (u.length < 6 || u[0] > 1) throw bad(); if (u[0] && !v.pw) throw new Error('This message is locked. Enter the password.'); m = openRaw(u[0] ? await unlock(u.slice(1), v.pw) : u.slice(1)); }
      $('out').value = m; jt.state('Secret found');
    }
  },
  save: [['Copy result', '', () => copy($('out').value)], ['Text file', 'TXT', () => dl($('out').value, 'ninja-text.txt')]]
});
}
})();
