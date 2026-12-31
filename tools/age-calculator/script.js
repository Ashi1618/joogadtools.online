/* JoogadTools 1.0.0 */
/* Age Calculator. Layout, controls and saving come from js/tool-kit.js. */
(() => {
'use strict';
const {$, clamp, num, today, R, TXT, facts, say, dl, copy, JT} = JTKit;
{
const D = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }, days = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5), long = d => d.toLocaleDateString('en-IN', {weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'}), s = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`; let sum = '', ticks;
/* The Chinese year starts in January or February, so ask the browser's Chinese calendar for it */
const chinese = d => { let y = d.getFullYear(); try { const p = new Intl.DateTimeFormat('en-u-ca-chinese', {year: 'numeric'}).formatToParts(d).find(x => x.type === 'relatedYear'), r = parseInt(p?.value); if (Math.abs(r - y) <= 1) y = r; } catch { /* calendar missing: close enough */ } return ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'][((y - 2020) % 12 + 12) % 12]; };
JT({
  family: 'money', go: 'Calculate',
  top: '<label class="lab" for="dob">Date of birth</label><input type="date" id="dob" name="dob" value="1998-08-15" style="font-size:21px">',
  stage: '<div class="doc" id="doc"></div>',
  tools: [['Age on', TXT('on', 'Date', today(), 'date')], ['Life progress', R('life', 'Life span to compare', 50, 110, 75, ' years')], ['Fun numbers', R('bpm', 'Heartbeats a minute', 50, 100, 72), R('sleep', 'Sleep each day', 4, 12, 8, ' hours')]],
  make(v) {
    if (!v.dob || !v.on) throw new Error('Choose both dates.'); const a = D(v.dob), b = D(v.on), n = days(a, b); if (n < 0) throw new Error('The date of birth is after the other date.');
    /* Same day of a later month, or that month's last day */ const on = n => { const x = new Date(a.getFullYear(), a.getMonth() + n, 1); x.setDate(Math.min(a.getDate(), new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate())); return x; };
    let all = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (days(on(all), b) < 0) all--; const y = Math.floor(all / 12), m = all % 12, d = days(on(all), b);
    const bd = Y => { const x = new Date(Y, a.getMonth(), a.getDate()); return x.getMonth() === a.getMonth() ? x : new Date(Y, 1, 28); }; let nx = bd(b.getFullYear()); if (days(b, nx) < 0) nx = bd(b.getFullYear() + 1); const left = days(b, nx), md = (a.getMonth() + 1) * 100 + a.getDate(), Z = [[120, 'Capricorn'], [219, 'Aquarius'], [321, 'Pisces'], [420, 'Aries'], [521, 'Taurus'], [621, 'Gemini'], [723, 'Cancer'], [823, 'Leo'], [923, 'Virgo'], [1023, 'Libra'], [1122, 'Scorpio'], [1222, 'Sagittarius'], [1232, 'Capricorn']].find(z => md < z[0])[1], p = Math.min(100, n / 365.2425 / v.life * 100);
    $('doc').innerHTML = `<p class="hero">${s(y, 'year')}</p><p class="say" style="font-size:24px;font-weight:700">${s(m, 'month')} and ${s(d, 'day')}</p><p class="say">Born on ${long(a)}. ${left ? `Next birthday in ${s(left, 'day')}, on a ${nx.toLocaleDateString('en-IN', {weekday: 'long'})}.` : 'Happy birthday!'}</p><div class="split" role="img" aria-label="${Math.round(p)}% of ${v.life} years"><i style="width:${p}%"></i><i style="flex:1;background:var(--tint)"></i></div><span>${p.toFixed(1)}% of ${v.life} years</span>${facts([['Months', num(y * 12 + m)], ['Weeks', num(Math.floor(n / 7))], ['Days', num(n)], ['Hours', num(n * 24)], ['Minutes', num(n * 1440)], ['Seconds', num(n * 86400)], ['Sun sign', Z], ['Chinese sign', chinese(a)]])}${left && v.on === today() ? `<h2>Until the next birthday</h2><p class="hero" id="count" style="font-size:clamp(28px,4vw,52px);font-variant-numeric:tabular-nums"></p>` : ''}<h2>About this many so far</h2>${facts([['Heartbeats', num(n * 1440 * v.bpm)], ['Breaths', num(n * 1440 * 15)], ['Hours asleep', num(n * v.sleep)], ['Meals', num(n * 3)], ['Blinks', num(n * 24 * 1200)], ['Steps', num(n * 7500)]])}`;
    clearInterval(ticks); const tick = () => { const q = Math.max(0, Math.floor((nx - Date.now()) / 1000)); $('count').textContent = `${Math.floor(q / 86400)} d ${Math.floor(q / 3600) % 24} h ${Math.floor(q / 60) % 60} min ${q % 60} s`; if (!q) { clearInterval(ticks); $('on').value = today(); jt.run(); } }; if ($('count')) { tick(); ticks = setInterval(tick, 1000); }
    sum = `${s(y, 'year')}, ${s(m, 'month')}, ${s(d, 'day')} (${num(n)} days)\nBorn: ${long(a)}\nNext birthday: ${long(nx)}\nSun sign: ${Z}\nChinese sign: ${chinese(a)}`; jt.state(`${num(n)} days`);
  },
  save: [['Copy result', '', () => copy(sum)], ['Text file', 'TXT', () => dl(sum, 'age.txt')]]
});
}
})();
