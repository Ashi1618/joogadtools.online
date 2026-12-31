/* JoogadTools 1.0.0 */
/* Handwriting to Text. Layout, controls and saving come from js/tool-kit.js, cleaning and reading from reader.js,
   PDF, Word and the kept work from files.js.
   Every photo keeps its own text. A word is {start, end, box, low}: its place in the text, its place on the cleaned photo from 0 to 1, and whether it was hard to read.
   other is what the second reading of a number gave, when it was different. */
(() => {
'use strict';
const {$, base, clamp, esc, copy, dl, newCanvas, readImage, say, thumb, toBlob, R, OPT, CHK, SEL, TXT, BTN, HINT, JT} = JTKit, {tidyScan, unline, ocr, unmark} = JTRead, {isPdf, pdfPhotos, wordFile, photoPdf, Keep} = JTFiles;
const MAX = 40, MODEL = 'gemini-3.8-flash', KEY = 'joogad_gemini_key';
const ASK = {
  general: ['Any handwriting', 'Read all handwriting and print in this photo. Keep the line breaks and paragraphs. The text can be English, Hindi, another language or a mix; write each word in the script it is written in and do not translate.'],
  medical: ['Medical note', 'Read all text in this handwritten medical note or prescription, with medicine names, doses and instructions. Keep the line breaks. Never guess a medicine name or a dose.'],
  math: ['Maths', 'Read all handwritten maths and text in this photo. Write the equations clearly as plain text and keep the layout.'],
  receipt: ['Bill or receipt', 'Read all text on this bill or receipt. Put each item on its own line with its quantity and price. Copy every number exactly.']
}, RULES = ' Write [?] for each word you cannot read. Give only the text, without comments. If there is no text, answer exactly NO_TEXT_FOUND.';
let pages = [], cur = 0, at = -1, sample = true, before = '', turnNo = 0, ready = false, timer, full = false;
const kept = v => { try { if (v === undefined) return sessionStorage.getItem(KEY) || ''; v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch { /* storage blocked */ } return ''; };
const page = () => pages[cur], readKey = v => JSON.stringify(v.how === 'gem' ? ['gem', v.ask] : ['own', v.lang, v.clean, v.straight, v.lines, v.contrast, v.twice]), lookKey = (turn, v) => JSON.stringify(v.how === 'gem' ? [turn] : [turn, v.clean, v.straight, v.lines, v.contrast]);
const fullKey = (p, v) => readKey(v) + p.turn, needs = (p, v) => !p.key || p.key !== fullKey(p, v) && !p.edited;

JT({
  family: 'photo', go: 'Read text', live: false, idle: true, wait: 400,
  file: {accept: 'image/*,application/pdf,.pdf', many: true, title: 'Add photos', hint: 'Or a scanned PDF. Sample shown.', take},
  stage: `<div class="panes" id="panes"><div class="pane" id="photo"><b><span id="where"></span><span><button type="button" id="prev" aria-label="Photo before">‹</button> <button type="button" id="after" aria-label="Next photo">›</button> <button type="button" id="zoom" aria-pressed="false">Zoom</button></span></b><div id="sheet"><figure><img id="pic" alt="Photo to read"><i id="box" hidden></i></figure></div></div>
    <div class="pane"><b><label for="text">Text found, edit it here</label> <span id="text-n"></span></b><div class="ink"><div id="marks" aria-hidden="true"></div><textarea id="text" spellcheck="false" readonly placeholder="Press Read text."></textarea></div></div></div>`,
  tools: [
    ['Photos', '<div id="strip"></div>', `<div class="two-up">${BTN('earlier', 'Move earlier')}${BTN('later', 'Move later')}${BTN('turn', 'Turn')}${BTN('remove', 'Remove')}</div>`, BTN('clear', 'Remove all photos'), '<label class="sw">Keep my work here <input type="checkbox" id="keep" form="none"></label>', HINT('', 'keep-note')],
    ['Read with', OPT('how', [['own', 'This device', 'Private'], ['gem', 'Google Gemini', 'Your key']]), HINT('', 'how-note')],
    ['Google Gemini', TXT('key', 'Gemini API key', '', 'password', 'autocomplete="off"'), SEL('ask', 'What is in the photo', Object.entries(ASK).map(([k, [l]]) => [k, l])), HINT('The key stays in this tab only and is sent to nobody but Google. Google may charge its use to your account.')],
    ['Language', OPT('lang', [['eng', 'English'], ['hin', 'Hindi and English'], ['spa', 'Spanish']])],
    ['Clean the photo', CHK('clean', 'Remove shadows', true), CHK('straight', 'Straighten the page', true), CHK('lines', 'Remove notebook lines', true), R('contrast', 'More contrast', 0, 100, 0, '%')],
    ['Check the text', CHK('twice', 'Read numbers twice', true), HINT('', 'check-note'), BTN('swap', ''), BTN('next', 'Next unsure word'), BTN('right', 'This word is right'), BTN('again', 'Read this photo again'), HINT('Reading again replaces your corrections on this photo.')]],
  input: e => { if (e.id === 'key') kept(e.value.trim()); else { show(); keepSoon(); } },
  reset: () => { kept($('key').value = ''); show(); },
  sync: layout,
  ready: wire, start: async () => { $('key').value = kept(); if (!await restore()) await useSample(); ready = true; },
  make,
  save: [
    ['Word file', 'DOCX', async () => { allText(); dl(await wordFile(texts()), `${pages[0].title}.docx`); }],
    ['Photos with text', 'PDF', async () => { allText(); dl(await photoPdf(await readViews(), pages[0].title), `${pages[0].title}.pdf`); }],
    ['Text file', 'TXT', () => dl(allText(), `${pages[0].title}.txt`)], ['Copy text', '', () => copy(allText())]]
});
function layout(v) {
  const f = document.querySelectorAll('#tools fieldset'), g = v.how === 'gem'; f[2].hidden = !g; f[3].hidden = f[4].hidden = g; $('twice').closest('label').hidden = g;
  $('how-note').textContent = g ? 'Better with joined handwriting. Your photos are sent to Google. With a free key, Google also uses them to improve its products, so do not send private papers.' : 'Good for print and neat separate letters. The first run downloads the reader, about 25 MB. The photos stay here.';
}

/* ---- The work stays after the page is closed ---- */
const keepNote = () => { $('keep-note').textContent = !$('keep').checked ? 'Photos and text are gone when you close this page.' : !Keep.mine ? 'This tool is already open in another tab, so only that tab keeps its work.' : full ? 'This browser has no room for the photos. Save your text before you close this page.' : 'Photos and text stay in this browser until you remove them. Anyone who uses this browser can see them.'; };
function keepSoon() { if (!ready || full) return; clearTimeout(timer); timer = setTimeout(keepNow, 500); }
async function keepNow() {
  clearTimeout(timer); timer = 0; if (!ready || full || !Keep.mine || !$('keep').checked) return;
  try { if (sample) return await Keep.clear(); const {key, ...set} = jt.values(); await Keep.save({pages: pages.map(({id, title, thumb, turn, key, text, words, edited, sure, boxKey, how}) => ({id, title, thumb, turn, key, text, words, edited, sure, boxKey, how})), cur, set}, new Map(pages.map(p => [p.id, p.file]))); }
  catch { full = true; keepNote(); say($('keep-note').textContent); }
}
async function restore() {
  $('keep').checked = !Keep.off(); await Keep.claim(); let w = null; if (Keep.mine && $('keep').checked) try { w = await Keep.load(); } catch { full = true; } keepNote(); if (!w) return false;
  for (const [n, x] of Object.entries(w.set)) for (const e of document.querySelectorAll(`#tools [name="${n}"]`)) e.type === 'radio' ? e.checked = e.value === x : e.type === 'checkbox' ? e.checked = x : e.value = x;
  $('contrast-o').textContent = $('contrast').value + '%'; $('contrast').style.setProperty('--p', $('contrast').value + '%'); layout(jt.values()); sample = false; pages = w.pages.map(p => ({...p, view: null, busy: false})); cur = clamp(w.cur, 0, pages.length - 1);
  const im = new Image(); im.src = pages[0].thumb; await im.decode().then(() => thumb(im), () => {}); count(); jt.state('Your last work is back'); await show(); return true;
}
const count = () => { $('fname').textContent = `${pages.length} ${pages.length === 1 ? 'photo' : 'photos'}`; };

/* ---- Photos ---- */
async function newPage(file, title = base(file.name)) {
  if (file.type && !file.type.startsWith('image/')) throw new Error(`${file.name} is not a photo or a PDF. Choose a JPG, PNG, WebP or PDF file.`);
  const c = await readImage(file), m = Math.min(c.width, c.height), t = newCanvas(144, 144); t.getContext('2d').drawImage(c, (c.width - m) / 2, (c.height - m) / 2, m, m, 0, 0, 144, 144); thumb(c); c.width = 1;
  return {id: crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`, title, file, thumb: t.toDataURL('image/jpeg', .8), turn: 0, view: null, key: '', text: '', words: [], edited: false, sure: 0, busy: false};
}
async function take(list) {
  const room = MAX - (sample ? 0 : pages.length); if (!room || list.filter(f => !isPdf(f)).length > room) throw new Error(`Add up to ${MAX} photos. Save these first, then start again.`);
  const fresh = []; let left = 0, late = list.filter(f => !isPdf(f)).length; try { // photos keep their room, a long PDF gets what is left
    for (const f of list) { if (isPdf(f)) { const r = await pdfPhotos(f, room - fresh.length - late); left += r.left; for (const x of r.photos) fresh.push(await newPage(x, base(f.name))); } else { late--; if (list.length > 1) jt.state(`Opening ${fresh.length + 1}`); fresh.push(await newPage(f)); } }
  } catch (e) { jt.state(''); throw e; } if (!fresh.length) throw new Error('This PDF has no pages.'); if (left) say(`${left} ${left === 1 ? 'page was' : 'pages were'} left out. This tool takes ${MAX} photos at a time.`);
  if (sample) { pages.forEach(drop); pages = []; sample = false; } cur = pages.length; pages.push(...fresh); at = -1; show(); jt.state(`${pages.length} ${pages.length === 1 ? 'photo' : 'photos'}`);
}
async function useSample() { const p = await newPage(new File([await toBlob(note())], 'sample-note.png', {type: 'image/png'})); pages.forEach(drop); sample = true; pages = [p]; cur = 0; at = -1; $('fname').textContent = 'Or a scanned PDF. Sample shown.'; await show(); }
const drop = p => { if (p.view) URL.revokeObjectURL(p.view.url); p.gone = true; };

/* The photo as it is shown and read. Google gets the turned photo without cleaning. */
function look(p, v) {
  const key = lookKey(p.turn, v); if (p.view?.key === key) return Promise.resolve(p.view); if (p.making?.key === key) return p.making.job;
  const job = render(p, v, p.turn).then(view => { view.url = URL.createObjectURL(view.blob); if (p.making?.key === key) { if (p.view) URL.revokeObjectURL(p.view.url); p.view = view; p.making = null; if (p.gone) drop(p); } return view; });
  p.making = {key, job}; job.catch(() => { if (p.making?.job === job) p.making = null; }); return job;
}
async function render(p, v, turn) {
    const src = await readImage(p.file), long = Math.max(src.width, src.height), k = long > 2600 ? 2600 / long : long < 1300 ? Math.min(2, 1300 / long) : 1, side = turn % 2, W = src.width * k, H = src.height * k; let c = newCanvas(side ? H : W, side ? W : H), g = c.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.translate(c.width / 2, c.height / 2); g.rotate(turn * Math.PI / 2); g.drawImage(src, -W / 2, -H / 2, W, H); g.setTransform(1, 0, 0, 1, 0, 0); src.width = 1;
    if (v.how !== 'gem') { c = tidyScan(c, v); if (v.lines) c = unline(c); if (v.contrast) { const o = newCanvas(c.width, c.height), q = o.getContext('2d'); q.filter = `contrast(${100 + v.contrast * 2}%)`; q.drawImage(c, 0, 0); c.width = 1; c = o; } }
    const view = {key: lookKey(turn, v), w: c.width, h: c.height, blob: await toBlob(c, 'image/jpeg', .92)}; c.width = 1; return view;
}
/* The photos as they were when they were read, so the words are in the right place in the PDF */
async function readViews() { const out = []; for (const [i, p] of pages.entries()) { jt.state(`Photo ${i + 1} of ${pages.length}`); out.push({view: p.view?.key === p.boxKey ? p.view : await render(p, p.how, p.how.turn), text: p.text, words: p.words}); } jt.state('Done'); return out; }

/* ---- Reading ---- */
async function make(v, {manual}) {
  const list = pages.filter(p => needs(p, v)), gem = v.how === 'gem', left = pages.filter(p => p.edited && p.key !== fullKey(p, v)).length, note = left ? `${left === 1 ? '1 photo you corrected was' : `${left} photos you corrected were`} left as ${left === 1 ? 'it is' : 'they are'}.` : '';
  if (!list.length) { if (manual) say(note ? note + ' To replace the text, press Read this photo again.' : 'All photos are already read.'); return; }
  if (gem && !manual) { if (list.every(p => p.key) || document.activeElement === $('key')) return; throw new Error('Press Read text to send the photos to Google.'); } // never sent without a press
  if (gem && !/^[\x21-\x7e]+$/.test(v.key.trim())) throw new Error('Paste your Gemini API key first, or choose This device.');
  for (const [i, p] of list.entries()) {
    if (p.gone) continue; const of = list.length > 1 ? `Photo ${i + 1} of ${list.length}` : 'Reading'; p.busy = true; if (p === page()) paint();
    try {
      jt.state(`${of}, cleaning`); const key = fullKey(p, v), view = await look(p, v); if (p === page()) picture(); const r = gem ? await gemini(view, v, of) : await own(view, v, of); Object.assign(p, r, {key, boxKey: view.key, edited: false, how: {how: v.how, clean: v.clean, straight: v.straight, lines: v.lines, contrast: v.contrast, turn: JSON.parse(view.key)[0]}});
    } catch (e) { jt.state('Stopped'); throw e; } finally { p.busy = false; if (p === page()) { at = -1; fill(); } strip(); }
  }
  const done = pages.filter(p => p.text.trim()), bad = pages.flatMap(p => p.words).filter(w => w.low).length; jt.state(!done.length ? 'No text found' : gem ? 'Done' : `${Math.round(done.reduce((s, p) => s + p.sure, 0) / done.length)}% sure`);
  if (list.every(p => !p.text.trim())) throw new Error('No text found. Turn the photo the right way up, or take a closer photo.'); if (manual) say(note || (bad ? `${bad} ${bad === 1 ? 'word needs' : 'words need'} a look. Press Next unsure word.` : 'Text is ready. Still check names and numbers.'));
}
async function own(view, v, of) {
  const im = await createImageBitmap(view.blob), c = newCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0); im.close(); const r = await ocr(c, of, {lang: v.lang}), u = unmark(r.text, r.list), low = new Set(u.doubts.map(d => d.start)); let from = 0;
  const words = r.words.map(w => { const i = u.text.indexOf(w.t, from); if (i < 0) return null; from = i + w.t.length; return {start: i, end: from, box: [w.x0, w.y0, w.x1, w.y1], low: low.has(i)}; }).filter(Boolean); if (v.twice) await numbers(c, words, u.text, v, of); c.width = 1; return {text: u.text, sure: r.sure, words};
}
/* Reads the photo once more in a smaller size and compares the numbers. One that comes out differently is unsure.
   Cutting out each number and reading it alone was worse: many more right numbers were doubted. */
const bare = t => t.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '').toLowerCase(), DIGIT = /[\d०-९]/;
async function numbers(c, words, text, v, of) {
  const list = words.filter(w => DIGIT.test(text.slice(w.start, w.end))); if (!list.length) return;
  const s = newCanvas(c.width * .6, c.height * .6), g = s.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(c, 0, 0, s.width, s.height); const r = await own({blob: await toBlob(s, 'image/jpeg', .95)}, {...v, twice: false}, `${of}, second reading,`); s.width = 1;
  for (const w of list) { const x = (w.box[0] + w.box[2]) / 2, y = (w.box[1] + w.box[3]) / 2, m = r.words.find(({box: o}) => o[0] <= x && o[2] >= x && o[1] <= y && o[3] >= y), t = m ? r.text.slice(m.start, m.end) : ''; if (bare(t) === bare(text.slice(w.start, w.end))) continue; w.low = true; if (DIGIT.test(t)) w.other = t; }
}
async function gemini(view, v, of) {
  jt.state(`${of}, sent to Google`); const data = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result.split(',')[1]); f.onerror = no; f.readAsDataURL(view.blob); }); let r, j;
  try { r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {method: 'POST', headers: {'Content-Type': 'application/json', 'x-goog-api-key': v.key.trim()}, body: JSON.stringify({contents: [{parts: [{inlineData: {mimeType: 'image/jpeg', data}}, {text: ASK[v.ask][1] + RULES}]}]})}); j = await r.json(); } catch { throw new Error('Google did not answer. Check your connection and try again.'); }
  if (!r.ok) { const m = j.error?.message || ''; throw new Error(/API.?key/i.test(m + JSON.stringify(j.error?.details || '')) ? 'Google did not accept this API key. Check it and try again.' : r.status === 429 ? 'Google says this key has reached its limit. Wait a little and press Read text again.' : `Google says: ${m.slice(0, 160) || r.status}`); }
  const a = j.candidates?.[0], text = (a?.content?.parts || []).filter(p => !p.thought).map(p => p.text || '').join('').trim(); if (!text) throw new Error(`Google sent no text back${a?.finishReason || j.promptFeedback?.blockReason ? ` (${a?.finishReason || j.promptFeedback.blockReason})` : ''}. Try again.`); if (text === 'NO_TEXT_FOUND') return {text: '', sure: 0, words: []};
  return {text, sure: 0, words: [...text.matchAll(/\[\?\]/g)].map(m => ({start: m.index, end: m.index + 3, box: null, low: true}))};
}
function allText() { const n = pages.filter(p => !p.key).length; if (n === pages.length) throw new Error('Press Read text first.'); if (n) throw new Error(`${n} ${n === 1 ? 'photo is' : 'photos are'} not read yet. Press Read text.`); return texts().join('\n\n') + '\n'; }
const texts = () => pages.map(p => p.text.trim()).filter(Boolean);

/* ---- Photo and text side by side ---- */
async function show() { // draws everything for the photo in view
  const p = page(), mine = ++turnNo; if (!p) return; fill(); strip(); if (p.view) picture();
  try { await look(p, jt.values()); if (mine === turnNo) picture(); } catch (e) { say(e.message); }
}
function picture() { const p = page(); if (!p?.view) return; if ($('pic').src !== p.view.url) { $('pic').width = p.view.w; $('pic').height = p.view.h; $('pic').src = p.view.url; } box(); }
function fill() { const p = page(); $('text').value = before = p.text; paint(); }
function strip() {
  $('strip').replaceChildren(...pages.map((p, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = p.key ? 'read' : ''; b.setAttribute('aria-current', i === cur); b.setAttribute('aria-label', `Photo ${i + 1}, ${p.key ? 'read' : 'not read yet'}`); b.title = p.file.name; b.innerHTML = `<img alt="" src="${p.thumb}"><span>${i + 1}</span>`; b.onclick = () => open(i); return b; }));
  $('where').textContent = `Photo ${cur + 1} of ${pages.length}`; $('prev').disabled = $('earlier').disabled = !cur; $('after').disabled = $('later').disabled = cur === pages.length - 1; $('remove').disabled = $('clear').disabled = sample; keepSoon();
}
function open(i) { cur = clamp(i, 0, pages.length - 1); at = -1; $('sheet').scrollTo(0, 0); $('text').scrollTop = 0; show(); }
function paint() {
  const p = page(), t = p.text, low = p.words.filter(w => w.low).length; let from = 0, h = ''; p.words.forEach((w, i) => { if (!w.low && i !== at) return; h += `${esc(t.slice(from, w.start))}<mark class="${i === at ? 'on' : 'low'}">${esc(t.slice(w.start, w.end))}</mark>`; from = w.end; }); $('marks').innerHTML = h + esc(t.slice(from)) + '\n'; $('marks').scrollTop = $('text').scrollTop; keepSoon();
  $('text').readOnly = !p.key || p.busy; $('text').placeholder = p.key && !p.busy ? 'No text found on this photo.' : 'Press Read text.'; $('text-n').textContent = low ? `${low} ${low === 1 ? 'unsure word' : 'unsure words'}` : ''; $('next').disabled = !pages.some(q => q.words.some(w => w.low)); $('right').disabled = !p.words[at]?.low; $('again').disabled = !p.key || p.busy;
  const o = p.words[at]?.other; $('swap').hidden = !o; $('swap').textContent = `Use ${o}`;
  $('check-note').textContent = o ? `The second reading of this number gave ${o}. Compare it with the photo.` : !p.key ? 'After reading, words that may be wrong are yellow here.' : p.words.some(w => w.box) ? 'Yellow words may be wrong. Click any word to see it on the photo, or click the photo to find it in the text.' : p.words.length ? 'Google marks words it could not read as [?]. It does not say where a word is on the photo.' : 'No unsure words. Still check names and numbers.';
}
function box() {
  const p = page(), w = p.words[at], b = $('box'); b.hidden = !w?.box || p.view?.key !== p.boxKey; if (b.hidden) return; const [x0, y0, x1, y1] = w.box, f = b.parentElement, s = $('sheet');
  b.style.cssText = `left:calc(${x0 * 100}% - 5px);top:calc(${y0 * 100}% - 5px);width:calc(${(x1 - x0) * 100}% + 10px);height:calc(${(y1 - y0) * 100}% + 10px)`; s.scrollTo({top: (y0 + y1) / 2 * f.clientHeight - s.clientHeight / 2, left: (x0 + x1) / 2 * f.clientWidth - s.clientWidth / 2});
}
function choose(i, jump) {
  at = i; paint(); box(); if (!jump || i < 0) return; const m = $('marks').querySelector('.on'), t = $('text'), w = page().words[i]; t.focus({preventScroll: true}); t.setSelectionRange(w.start, w.end); if (m) t.scrollTop = $('marks').scrollTop = m.offsetTop - t.clientHeight / 2;
}
const caret = () => { const i = $('text').selectionStart; return page().words.findIndex(w => w.start <= i && i <= w.end); };
/* Keeps every word in its place while the text is edited. A changed word keeps its box and is no longer unsure. */
function typed() {
  const p = page(), t = $('text').value, n = Math.min(t.length, before.length); let a = 0, b = 0; while (a < n && t[a] === before[a]) a++; while (b < n - a && t[t.length - 1 - b] === before[before.length - 1 - b]) b++; const end = before.length - b, move = t.length - before.length, put = t.slice(a, t.length - b), gap = /^\s|\s$/.test(put) || !put && a === end;
  p.words = p.words.map(w => { if (a === end && (w.end === a || w.start === a) && gap) return w.start >= a ? {...w, start: w.start + move, end: w.end + move} : w; if (w.end < a || w.end === a && a < end) return w; if (w.start > end || w.start === end && (a < end || w.start !== a)) return {...w, start: w.start + move, end: w.end + move}; return w.start <= a && w.end >= end && w.end + move > w.start ? {...w, end: w.end + move, low: false, other: ''} : null; }).filter(Boolean);
  p.words = p.words.filter((w, i, l) => !i || w.start >= l[i - 1].end); p.text = before = t; p.edited = true; at = caret(); paint(); box();
}
function wire() {
  const t = $('text'); t.addEventListener('input', typed); t.addEventListener('scroll', () => { $('marks').scrollTop = t.scrollTop; }); const follow = () => { if (t.selectionStart === t.selectionEnd && caret() !== at) choose(caret()); }; t.addEventListener('click', follow); t.addEventListener('keyup', follow);
  $('sheet').onclick = e => { const p = page(), r = $('pic').getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; if (p.view?.key !== p.boxKey) return; const i = p.words.findIndex(({box: b}) => b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]); if (i >= 0) choose(i, true); };
  $('zoom').onclick = () => { const on = $('sheet').classList.toggle('big'); $('zoom').setAttribute('aria-pressed', on); box(); }; $('prev').onclick = () => open(cur - 1); $('after').onclick = () => open(cur + 1);
  const shift = k => () => { [pages[cur], pages[cur + k]] = [pages[cur + k], pages[cur]]; cur += k; strip(); }; $('earlier').onclick = shift(-1); $('later').onclick = shift(1);
  $('turn').onclick = () => { const p = page(); p.turn = (p.turn + 1) % 4; at = -1; show(); jt.changed(); };
  $('remove').onclick = async () => { if (pages.length === 1) return await useSample(); drop(pages.splice(cur, 1)[0]); cur = Math.min(cur, pages.length - 1); at = -1; show(); count(); };
  let sureTimer = 0; const calmDown = () => { clearTimeout(sureTimer); sureTimer = 0; $('clear').textContent = 'Remove all photos'; }; $('clear').onclick = async () => { if (!sureTimer) { $('clear').textContent = 'Press again to remove all'; sureTimer = setTimeout(calmDown, 4000); return; } calmDown(); await useSample(); };
  $('keep').onchange = async e => { Keep.off(!e.target.checked); full = false; if (e.target.checked) keepNow(); else if (Keep.mine) { clearTimeout(timer); await Keep.clear().catch(() => {}); } keepNote(); }; document.addEventListener('visibilitychange', () => { if (document.hidden && timer) keepNow(); });
  $('swap').onclick = () => { const w = page().words[at], t = $('text'); t.setRangeText(w.other, w.start, w.end, 'end'); typed(); };
  $('next').onclick = () => { for (let k = 0; k <= pages.length; k++) { const n = (cur + k) % pages.length, i = pages[n].words.findIndex((w, i) => w.low && (k || i > at)); if (i < 0) continue; if (n !== cur) open(n); choose(i, true); return; } };
  $('right').onclick = () => { Object.assign(page().words[at], {low: false, other: ''}); paint(); if (!$('next').disabled) $('next').click(); };
  $('again').onclick = async () => { const p = page(), {key, edited} = p; p.key = ''; p.edited = false; await jt.run(true); if (!p.key) { Object.assign(p, {key, edited}); if (p === page()) paint(); strip(); } }; // the old text stays when reading fails
}
function note() {
  const c = newCanvas(1400, 620), g = c.getContext('2d'); g.fillStyle = '#fffdf4'; g.fillRect(0, 0, 1400, 620); g.strokeStyle = '#bcd4ea'; g.lineWidth = 2; for (let y = 120; y < 620; y += 100) { g.beginPath(); g.moveTo(0, y); g.lineTo(1400, y); g.stroke(); }
  g.fillStyle = '#1b2f7a'; g.font = '64px "Segoe Print","Bradley Hand","Comic Sans MS",cursive'; ['Shopping list for Sunday', '2 kg rice and 1 litre milk', 'Call the electrician at 5 pm', 'Pay school fees'].forEach((t, i) => g.fillText(t, 70, 108 + i * 100)); return c;
}
})();
