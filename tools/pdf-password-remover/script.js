/* JoogadTools 1.0.0 */
/* PDF Password Tool. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, size, base, SEG, CHK, TXT, BTN, HINT, facts, say, dl, copy, lib, lock, unlock, randInt, JT} = JTKit;
{
const PL = 'https://cdn.jsdelivr.net/npm/@cantoo/pdf-lib@2.3.2/dist/pdf-lib.min.js'; let src = null, out = null;
/* The library leaves titles, bookmarks, links and form values unlocked. Lock them too, or readers show garbage. */
async function lockStrings(doc) {
  const {PDFString, PDFHexString, PDFDict, PDFArray, PDFStream} = PDFLib; await doc.flush(); const {security, trailerInfo} = doc.context;
  for (const [ref, obj] of doc.context.enumerateIndirectObjects()) {
    if (ref === trailerInfo.Encrypt) continue; const enc = security.getEncryptFn(ref.objectNumber, ref.generationNumber);
    const go = v => { if (v instanceof PDFString || v instanceof PDFHexString) return PDFHexString.of(Array.from(enc(v.asBytes()), b => b.toString(16).padStart(2, '0')).join('')); if (v instanceof PDFStream) go(v.dict); else if (v instanceof PDFDict) v.entries().forEach(([k, x]) => { const n = go(x); if (n !== x) v.set(k, n); }); else if (v instanceof PDFArray) v.asArray().forEach((x, i) => { const n = go(x); if (n !== x) v.set(i, n); }); return v; };
    const n = go(obj); if (n !== obj) doc.context.assign(ref, n);
  }
}
/* Files named .pdf.enc, made by an older version of this tool: "JTPDFENC", salt 16, iv 12, AES-GCM data */
const isOld = u => new TextDecoder('latin1').decode(u.slice(0, 8)) === 'JTPDFENC';
async function openOld(u, pw) {
  const k = await crypto.subtle.deriveKey({name: 'PBKDF2', salt: u.slice(8, 24), iterations: 100000, hash: 'SHA-256'}, await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']), {name: 'AES-GCM', length: 256}, false, ['decrypt']);
  try { return new Uint8Array(await crypto.subtle.decrypt({name: 'AES-GCM', iv: u.slice(24, 36)}, k, u.slice(36))); } catch { return null; }
}
/* Weak passwords that many people use */
const COMMON = ['', ...`1234 12345 123456 1234567 12345678 123456789 1234567890 password Password PASSWORD password1 password123 pass pass1234 admin admin123 Admin Admin123 admin1 root root123 abc123 abc
abcdef abcd1234 qwerty qwerty123 letmein welcome monkey dragon master login princess test test123 guest guest123 user user123 0000 1111 2222 3333 4444 5555 6666 7777 8888 9999 0123
1010 2020 2021 2022 2023 2024 2025 2026 iloveyou sunshine trustno1 football baseball shadow michael jennifer charlie thomas jessica daniel ashley access hello hello123 freedom
whatever nothing secret secret123 qwer1234 pass1 pass12 1q2w3e4r 111111 222222 333333 444444 555555 666666 777777 888888 999999 000000 aaaaaa zzzzzz asdf asdfgh asdf1234 zxcvbn
india india123 India India123 bharat allah allah123 bismillah insha masha google facebook twitter instagram youtube computer internet samsung nokia apple love love123 lovely lover
baby honey star star123 king king123 prince prince123 lucky lucky7 lucky13 diamond gold silver kumar singh khan sharma verma gupta patel rahul amit sanjay vijay raj ravi arun
mumbai delhi pune chennai kolkata bangalore school college student teacher office company cricket hockey tennis chess game mobile phone smart android windows linux money bank
credit debit atm pin jan2024 feb2024 mar2024 jan2025 feb2025 mar2025 apr2025 jan2026 feb2026 mar2026 apr2026 summer winter spring monday friday sunday red blue green white black
yellow orange purple one two three four five six seven eight nine ten a1b2c3 a1b2c3d4 aa1234 bb1234 cc1234 pdf pdf123 file file123 doc doc123 document security secure private
protect locked unlock owner creator author editor viewer reader p@ssw0rd P@ssw0rd p@ss p@ss123 pa$$word pa$$w0rd changeme temp temp123 default default1 102030 112233 121212 131313
141414 252525 aaa111 bbb222 abc111 xyz123 xyz789 super super123 hero hero123 power power123 system system123 server server123 network net123 abcabc xyzxyz qweqwe asdasd`.split(/\s+/)];
async function guess() {
  if (!src) return say('Upload a PDF first.'); const old = isOld(src.u); if (!old && !/\/Encrypt\b/.test(new TextDecoder('latin1').decode(src.u))) return say('This PDF has no password.');
  $('guess').disabled = true; try { await lib(PL); let hit = null; for (const [i, p] of COMMON.entries()) { if (i % 8 === 0) { jt.state(`Trying ${i + 1} of ${COMMON.length}`); await new Promise(r => setTimeout(r, 0)); } if (old ? p && await openOld(src.u, p) : await PDFLib.PDFDocument.load(src.u, {password: p}).then(() => true, () => false)) { hit = p; break; } }
    if (hit === null) { jt.state(''); say('None of the common passwords opened this file.'); } else if (!hit) say('This file opens without a password. Only editing or printing was blocked.'); else { $('pw').value = hit; say(`Found it: ${hit}`); jt.changed(); } } catch (e) { say(e.message); } $('guess').disabled = false;
}
JT({
  family: 'file', go: 'Start',
  file: {accept: '.pdf,.enc,application/pdf', title: 'Upload PDF', hint: 'Click, or drop it on this page.', take: async ([f]) => { src = {name: f.name, u: new Uint8Array(await f.arrayBuffer())}; document.querySelector(`[name=mode][value=${isOld(src.u) || /\/Encrypt\b/.test(new TextDecoder('latin1').decode(src.u)) ? 'open' : 'lock'}]`).checked = true; $('pw').value = ''; }},
  idle: true,
  stage: '<div class="doc" id="doc"><div class="empty">Upload a PDF to lock or unlock it</div></div>',
  tools: [['What to do', SEG('mode', [['lock', 'Add password'], ['open', 'Remove password']])], ['Password', TXT('pw', 'Password', '', 'text', 'autocomplete="off"'), BTN('gen', 'Make a strong password'), HINT('A forgotten password cannot be recovered.'), '<div id="try">' + BTN('guess', 'Try common passwords') + HINT('Forgot the password of your own file? This tries about 280 weak passwords. It cannot find a strong one.') + '</div>'], ['What readers can do', CHK('print', 'Allow printing', true), CHK('copy', 'Allow copying text', true)], ['Please note', HINT('Only remove passwords from files that are yours, or that you may open.')]],
  wait: 400, sync(v) { document.querySelectorAll('#tools fieldset')[2].hidden = $('gen').hidden = v.mode === 'open'; $('try').hidden = v.mode !== 'open'; },
  ready() { $('gen').onclick = () => { $('pw').value = Array.from({length: 16}, () => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789'[randInt(56)]).join(''); jt.changed(); }, $('guess').onclick = guess; },
  async make(v, {manual}) {
    out = null; const wait = t => { $('doc').innerHTML = `<div class="empty">${t}</div>`; jt.state(src ? 'Password needed' : 'No file yet'); if (manual) say(t); return false; };
    if (!src) return wait('Upload a PDF first'); if (!v.pw) return wait(v.mode === 'lock' ? `Set a password for ${esc(src.name)}` : `Enter the password of ${esc(src.name)}`); $('doc').innerHTML = '<div class="empty">No result yet</div>'; await lib(PL); let d;
    const { PDFDocument } = PDFLib; if (v.mode === 'lock') { if (!/^[\x20-\x7e]{1,32}$/.test(v.pw)) throw new Error('Use up to 32 English letters, numbers and symbols in the password.'); try { d = await PDFDocument.load(src.u); } catch (e) { throw new Error(/encrypt|password/i.test(e.message) ? 'This PDF already has a password. Choose Remove password first.' : 'This file is not a readable PDF.'); } d.context.header = PDFLib.PDFHeader.forVersion(1, 7); /* older versions would get weak RC4 */ d.encrypt({userPassword: v.pw, ownerPassword: Array.from({length: 24}, () => randInt(36).toString(36)).join(''), permissions: {printing: v.print ? 'highResolution' : false, copying: v.copy}}); await lockStrings(d); }
    else if (isOld(src.u)) { const u = await openOld(src.u, v.pw); if (!u) throw new Error('Wrong password for this file.'); d = await PDFDocument.load(u, {ignoreEncryption: true}); }
    else { if (!/\/Encrypt\b/.test(new TextDecoder('latin1').decode(src.u))) throw new Error('This PDF has no password.'); try { d = await PDFDocument.load(src.u, {password: v.pw}); } catch (e) { throw new Error(/password|encrypt/i.test(e.message) ? 'Wrong password for this PDF.' : 'This PDF could not be opened.'); } }
    const pages = d.getPageCount(); out = await d.save({useObjectStreams: v.mode !== 'lock', updateFieldAppearances: false}); const locked = v.mode === 'lock'; $('doc').innerHTML = `<p class="lead">${esc(src.name)}</p><p class="hero">${locked ? 'Locked' : 'Unlocked'}</p><p class="say">${locked ? 'Any PDF reader will now ask for the password.' : 'The new copy opens without a password.'} Use Save to download it.</p>${facts([['Pages', pages], ['Before', size(src.u.length)], ['After', size(out.length)]])}`; jt.state(locked ? 'Password added' : 'Password removed');
  },
  save: [['PDF file', '', v => !out ? say('Nothing to save yet. Upload a PDF and enter a password.') : dl(new Blob([out], {type: 'application/pdf'}), `${base(src.name)}-${v.mode === 'lock' ? 'locked' : 'unlocked'}.pdf`)], ['Copy password', '', v => copy(v.pw)]]
});
}
})();
