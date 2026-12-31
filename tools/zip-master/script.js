/* JoogadTools 1.0.0 */
/* ZIP Master. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, esc, size, base, R, SEG, TXT, BTN, HINT, say, dl, lib, zipFiles, strongPw, unlock, JT} = JTKit;
{
const ZL = 'https://unpkg.com/@zip.js/zip.js@2.7.45/dist/zip.min.js'; let files = [], out = null, inside = [];
/* Weak passwords that many people use */
const COMMON = ['', ...`1234 12345 123456 1234567 12345678 123456789 1234567890 password Password PASSWORD password1 password123 pass pass1234 admin admin123 Admin Admin123 admin1 root root123 abc123 abc
abcdef abcd1234 qwerty qwerty123 letmein welcome monkey dragon master login princess test test123 guest guest123 user user123 0000 1111 2222 3333 4444 5555 6666 7777 8888 9999 0123
1010 2020 2021 2022 2023 2024 2025 2026 iloveyou sunshine trustno1 football baseball shadow michael jennifer charlie thomas jessica daniel ashley access hello hello123 freedom
whatever nothing secret secret123 qwer1234 pass1 pass12 1q2w3e4r 111111 222222 333333 444444 555555 666666 777777 888888 999999 000000 aaaaaa zzzzzz asdf asdfgh asdf1234 zxcvbn
india india123 India India123 bharat allah allah123 bismillah insha masha google facebook twitter instagram youtube computer internet samsung nokia apple love love123 lovely lover
baby honey star star123 king king123 prince prince123 lucky lucky7 lucky13 diamond gold silver kumar singh khan sharma verma gupta patel rahul amit sanjay vijay raj ravi arun
mumbai delhi pune chennai kolkata bangalore school college student teacher office company cricket hockey tennis chess game mobile phone smart android windows linux money bank
credit debit atm pin summer winter spring monday friday sunday red blue green white black yellow orange purple one two three four five six seven eight nine ten pdf pdf123 file
file123 doc doc123 document security secure private protect locked unlock owner creator author editor viewer reader p@ssw0rd P@ssw0rd p@ss p@ss123 pa$$word pa$$w0rd changeme temp
temp123 default default1 102030 112233 121212 131313 141414 252525 aaa111 bbb222 abc111 xyz123 xyz789 super super123 hero hero123 power power123 system system123 server server123
network net123`.split(/\s+/)];
/* Opens the smallest locked file with each weak password until one fits */
async function guess() {
  const f = files.find(isZip); if (!f) return say('Add a ZIP file first.'); $('guess').disabled = true;
  try { await lib(ZL); zip.configure({useWebWorkers: false}); const [, es] = await R0(f), e = es.filter(x => x.encrypted).sort((a, b) => a.compressedSize - b.compressedSize)[0]; if (!e) { say('This ZIP has no password.'); } else { let hit = ''; for (const [i, p] of COMMON.entries()) { if (!p) continue; if (i % 8 === 0) { jt.state(`Trying ${i + 1} of ${COMMON.length}`); await new Promise(r => setTimeout(r, 0)); } try { await e.getData(new zip.Uint8ArrayWriter(), {password: p, checkSignature: true}); hit = p; break; } catch { /* next one */ } } if (hit) { $('pw').value = hit; say(`Found it: ${hit}`); jt.changed(); } else { jt.state(''); say('None of the common passwords opened this ZIP.'); } } } catch (e) { say(e.message); } $('guess').disabled = false;
}
const isZip = f => /\.zip$/i.test(f.name), R0 = async (f, pw) => { const r = new zip.ZipReader(new zip.BlobReader(f), pw ? {password: pw} : {}); try { return [r, (await r.getEntries()).filter(e => !e.directory)]; } catch { throw new Error(`${f.name} is not a readable ZIP file.`); } };
JT({
  family: 'file', go: 'Start',
  file: {many: true, title: 'Add files', hint: 'Any files, or one ZIP to open.', take: async l => { const z = l.length === 1 && isZip(l[0]) && !files.length; files = z || jt.values().mode === 'open' ? l : [...files, ...l]; if (z) $('pw').value = ''; document.querySelector(`[name=mode][value=${z || l.length === 1 && isZip(l[0]) && jt.values().mode === 'open' ? 'open' : 'pack'}]`).checked = true; }},
  stage: '<div class="doc" id="doc"></div>',
  tools: [['What to do', SEG('mode', [['pack', 'Make ZIP'], ['open', 'Open ZIP']])], ['Password', TXT('pw', 'Password, optional', '', 'text', 'autocomplete="off"'), BTN('gen', 'Make a strong password'), HINT('Locks with AES-256. Windows File Explorer cannot open locked ZIPs of this kind. Use 7-Zip or WinRAR. File names stay visible.', 'note'), BTN('guess', 'Try common passwords')], ['Files', BTN('folder', 'Add a folder'), '<input type="file" id="dir" webkitdirectory multiple hidden aria-label="Choose a folder">', BTN('clear', 'Remove all files')], ['Make ZIP', TXT('name', 'File name', 'my-files'), R('lev', 'Compression', 0, 9, 6)]],
  wait: 300, sync(v) { const o = v.mode === 'open'; document.querySelectorAll('#tools fieldset')[3].hidden = $('folder').hidden = $('gen').hidden = $('note').hidden = o; $('guess').hidden = !o; },
  ready() {
    $('doc').onclick = async e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.r) { files.splice(+b.dataset.r, 1); return jt.run(); } dl(new Blob([inside[b.dataset.n].data]), inside[b.dataset.n].name.split('/').pop()); };
    $('gen').onclick = () => { $('pw').value = strongPw(); jt.changed(); }; $('guess').onclick = guess; $('folder').onclick = () => $('dir').click(); $('dir').onchange = e => { const l = [...e.target.files]; e.target.value = ''; if (l.length) jt.take(l); }; $('clear').onclick = () => { files = []; jt.changed(); };
  },
  async make(v, {manual}) {
    out = null; inside = []; if (!files.length || v.mode === 'open' && !files.some(isZip)) { const t = v.mode === 'open' ? 'Add a ZIP file to open it' : 'Add files to pack them'; $('doc').innerHTML = `<div class="empty">${t}</div>`; jt.state('No files yet'); if (manual) say(t); return false; } await lib(ZL); zip.configure({useWebWorkers: false}); const row = (n, s, b = '') => `<li><span>${esc(n)}<br>${s}</span>${b}</li>`;
    if (v.mode === 'pack') {
      const w = new zip.ZipWriter(new zip.BlobWriter('application/zip'), {level: v.lev, ...(v.pw ? {password: v.pw, encryptionStrength: 3} : {})}), seen = {}; for (const f of files) { let n = f.webkitRelativePath || f.name; if (seen[n]) n = `${base(n)} (${seen[n]++})${(n.match(/\.[^.]+$/) || [''])[0]}`; else seen[n] = 1; await w.add(n, new zip.BlobReader(f)); } out = await w.close(); const a = files.reduce((s, f) => s + f.size, 0);
      $('doc').innerHTML = `<p class="lead">${esc(v.name || 'my-files')}.zip</p><p class="hero">${size(out.size)}</p><p class="say">${files.length} ${files.length === 1 ? 'file' : 'files'}, ${size(a)} before${v.pw ? '. Locked with your password' : ''}.</p><ul class="list">${files.map((f, i) => row(f.webkitRelativePath || f.name, size(f.size), `<button type="button" class="btn small" data-r="${i}">Remove</button>`)).join('')}</ul>`; jt.state(v.pw ? 'Locked ZIP ready' : 'ZIP ready');
    } else {
      const f = files.find(isZip); if (!f) { $('doc').innerHTML = '<div class="empty">Add a ZIP file to open it</div>'; throw new Error('Add a ZIP file first.'); } const [r, es] = await R0(f, v.pw), lockd = es.some(e => e.encrypted); $('doc').innerHTML = `<p class="lead">${esc(f.name)}</p><p class="hero">${es.length} ${es.length === 1 ? 'file' : 'files'}</p><ul class="list">${es.map(e => row(e.filename, size(e.uncompressedSize))).join('')}</ul>`; if (lockd && !v.pw) { jt.state('Password needed'); say('This ZIP is locked. Enter its password.'); return false; }
      try { for (const e of es) inside.push({name: e.filename, data: await e.getData(new zip.Uint8ArrayWriter())}); } catch { inside = []; throw new Error(lockd ? 'Wrong password for this ZIP.' : 'A file inside this ZIP is damaged.'); } await r.close(); $('doc').querySelector('ul').innerHTML = inside.map((x, i) => row(x.name, size(x.data.length), `<button type="button" class="btn" style="width:auto;margin:0" data-n="${i}">Save</button>`)).join(''); jt.state(lockd ? 'Unlocked' : 'Opened');
    }
  },
  save: [['ZIP file', '', async v => { if (v.mode === 'open') { if (!inside.length) throw new Error('Open a ZIP first.'); dl(await zipFiles(inside), `${base(files.find(isZip).name)}-unlocked.zip`); } else dl(out, `${v.name || 'my-files'}.zip`); }]]
});
}
})();
