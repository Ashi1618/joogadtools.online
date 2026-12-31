/* JoogadTools 1.0.0 */
/* Scans pages straight from the camera. Uses kit.js and page-flatten.js.
   Camera.open(host, {shot, done}): shot gets one photo as a File, done gets the number of photos. Video is never recorded or sent. */
const Camera = (() => {
let live = null;
const COL = k => getComputedStyle(document.documentElement).getPropertyValue('--' + k).trim();
function why(e) { return {NotAllowedError: 'The camera is blocked. Allow it for this site in the browser settings, or add photos instead.', NotFoundError: 'No camera was found on this device. Add photos instead.', NotReadableError: 'Another app is using the camera. Close that app and try again.'}[e.name] || 'The camera did not start. Add photos instead.'; }
async function start(s, facing) {
  s.stream?.getTracks().forEach(t => t.stop()); const stream = await navigator.mediaDevices.getUserMedia({audio: false, video: {facingMode: {ideal: facing}, width: {ideal: 3840}, height: {ideal: 2160}}}); if (live !== s) { stream.getTracks().forEach(t => t.stop()); return false; }
  s.stream = stream; s.facing = facing; s.video.srcObject = stream; await s.video.play(); return true;
}
async function open(host, {shot, done}) {
  if (live) return; if (!navigator.mediaDevices?.getUserMedia) throw new Error('The camera needs a secure page. Open this page through https, or add photos instead.');
  const el = document.createElement('div'); el.className = 'cam'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Camera'); el.innerHTML = `<div class="cam-view"><video muted playsinline></video><canvas></canvas></div><p class="cam-note" role="status">Starting the camera</p><div class="cam-bar"><button type="button" class="btn" data-a="close">Done</button><button type="button" class="btn cam-take" data-a="take" disabled>Take photo</button><button type="button" class="btn" data-a="swap" disabled>Switch</button><label class="sw">Take when steady <input type="checkbox"></label></div>`; host.append(el);
  const q = k => el.querySelector(k), s = live = {el, shot, done, video: q('video'), over: q('canvas'), note: q('.cam-note'), auto: q('input'), take: q('[data-a=take]'), swap: q('[data-a=swap]'), count: 0, still: 0, last: null, taken: null, busy: false, tiny: newCanvas(1, 1), o: null, from: document.activeElement};
  el.onclick = e => { const a = e.target.closest('button')?.dataset.a; if (a === 'close') close(); else if (a === 'take') snapNow(s); else if (a === 'swap') { s.swap.disabled = true; start(s, s.facing === 'user' ? 'environment' : 'user').catch(e => say(why(e))).finally(() => { s.swap.disabled = false; }); } }; el.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  try { if (!await start(s, 'environment')) return; } catch (e) { close(); throw new Error(why(e)); } s.take.disabled = s.swap.disabled = false; s.take.focus(); look(s);
}
/* Finds the page again and again, with a pause as long as the search itself, so the phone stays quick */
function look(s) {
  if (live !== s) return; const v = s.video, t0 = performance.now(); if (v.videoWidth && !s.busy) {
    const k = Math.min(1, 520 / Math.max(v.videoWidth, v.videoHeight)), c = s.tiny; c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext('2d', {willReadFrequently: true}).drawImage(v, 0, 0, c.width, c.height); let r = null; try { r = Flat.detect(c); } catch {} const o = r?.sure === 'page' ? r.o : null, move = (a, b) => a && b ? Math.max(...a.c.map((p, i) => Flat.dist(p, b.c[i]))) : 1;
    s.still = o && move(o, s.last) < .014 ? s.still + 1 : 0; s.last = s.o = o; if (s.taken && move(o, s.taken) > .06) s.taken = null; draw(s); s.note.textContent = `${o ? s.taken ? 'Taken. Put the next page here.' : s.auto.checked ? 'Page found. Hold still.' : 'Page found.' : 'Looking for a page. Show all four edges.'}${s.count ? ` ${s.count} taken.` : ''}`;
    if (s.auto.checked && s.still >= 4 && !s.taken) snapNow(s);
  } setTimeout(() => look(s), Math.max(70, performance.now() - t0));
}
function draw(s) {
  const b = s.over.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1), c = s.over, w = s.video.videoWidth, h = s.video.videoHeight, k = Math.min(b.width / w, b.height / h), x = (b.width - w * k) / 2, y = (b.height - h * k) / 2; c.width = b.width * d; c.height = b.height * d; if (!s.o) return; const g = c.getContext('2d'), p = Flat.outline(s.o, q => [x + q.x * w * k, y + q.y * h * k]); g.scale(d, d); g.lineJoin = 'round'; g.fillStyle = COL('yellow') + '40'; g.fill(p); g.strokeStyle = '#fff'; g.lineWidth = 7; g.stroke(p); g.strokeStyle = COL('ink'); g.lineWidth = 3; g.stroke(p);
}
async function snapNow(s) {
  if (s.busy || live !== s || !s.video.videoWidth) return; s.busy = true; s.take.disabled = true; s.taken = s.o; s.note.textContent = 'Taking the photo. Hold still.';
  try {
    let file = null; const track = s.stream.getVideoTracks()[0]; if (window.ImageCapture) try { const b = await Promise.race([new ImageCapture(track).takePhoto(), new Promise((_, no) => setTimeout(no, 4000))]); if (b?.size) file = b; } catch {} // a real photo has more detail than the video
    if (!file) { const c = newCanvas(s.video.videoWidth, s.video.videoHeight); c.getContext('2d').drawImage(s.video, 0, 0); file = await toBlob(c, 'image/jpeg', .95); c.width = 1; }
    if (live !== s) return; await s.shot(new File([file], `camera-${s.count + 1}.jpg`, {type: file.type || 'image/jpeg'})); s.count++; s.el.classList.add('flash'); setTimeout(() => s.el.classList.remove('flash'), 160);
  } catch (e) { say(e.message || 'The photo did not work. Try again.'); s.taken = null; } finally { s.busy = false; s.still = 0; s.take.disabled = false; if (live === s) s.take.focus(); }
}
function close() { const s = live; if (!s) return; live = null; s.stream?.getTracks().forEach(t => t.stop()); s.video.srcObject = null; s.el.remove(); s.from?.focus?.(); s.done(s.count); }
document.addEventListener('visibilitychange', () => { if (document.hidden) close(); }); addEventListener('pagehide', close);
return {open, close, get on() { return !!live; }};
})();
